// M0b 补基线回归：导出内嵌 / 一键排版 / 真实数据 三类快照 + 平台契约。
// 运行：node --test "app/tests/**/*.test.mjs"
// 引擎：优先 app/shared/engine.mjs（A1 之后），否则用改造前冻结的 golden-legacy-engine.mjs。
// 一键排版：优先 app/shared/autoformat.mjs 的 createAutoFormat({ componentsById, year })，
//           否则用改造前冻结的 legacy/autoformat-legacy.mjs（签名相同）。
// 刻意更新快照：node app/tests/m0b.test.mjs --update（会改写两份 golden-m0b-*.json，必须在 devlog 说明原因）。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildM0bCases } from './m0b-cases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const pick = (...cands) => cands.find((p) => fs.existsSync(p));
const enginePath = pick(path.join(here, '..', 'shared', 'engine.mjs'), path.join(here, 'golden-legacy-engine.mjs'));
const afPath = pick(path.join(here, '..', 'shared', 'autoformat.mjs'), path.join(here, 'legacy', 'autoformat-legacy.mjs'));

const { renderArticleHtml } = await import(pathToFileURL(enginePath).href);
const afMod = await import(pathToFileURL(afPath).href);
const createAutoFormat = afMod.createAutoFormat || afMod.createLegacyAutoFormat;
const { aiComponents: components, templates } = await import(pathToFileURL(path.join(here, '..', 'lib', 'ai-library.mjs')).href);

const fixtureDir = path.join(here, 'fixtures', 'data');
const readFixture = (f) => JSON.parse(fs.readFileSync(path.join(fixtureDir, f), 'utf8'));
const fixtures = { archives: readFixture('archives.json'), state: readFixture('state.json') };

const componentsById = new Map(components.map((c) => [c.id, c]));
const args = {
  renderArticleHtml,
  parseAutoFormat: createAutoFormat({ componentsById, year: 2026 }),
  AUTO_FORMAT_STYLES: afMod.AUTO_FORMAT_STYLES,
  AF_SAMPLE_TEXT: afMod.AF_SAMPLE_TEXT,
  components,
  templates,
  fixtures,
};

const FILES = {
  export: path.join(here, 'golden-m0b-export.json'),
  rest: path.join(here, 'golden-m0b-af-fixtures.json'),
};
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const split = (all) => {
  const exp = {}, rest = {};
  for (const k of Object.keys(all).sort()) (k.startsWith('export/') ? exp : rest)[k] = all[k];
  return { export: exp, rest };
};

if (process.argv.includes('--update')) {
  const parts = split(buildM0bCases(args));
  for (const [name, obj] of Object.entries(parts)) {
    const keys = Object.keys(obj).sort();
    const g = {
      meta: { generatedAt: new Date().toISOString().slice(0, 10), engine: path.relative(here, enginePath), autoformat: path.relative(here, afPath), count: keys.length },
      sha256: Object.fromEntries(keys.map((k) => [k, sha(obj[k])])),
      html: obj,
    };
    fs.writeFileSync(FILES[name], JSON.stringify(g));
    console.log(`${path.basename(FILES[name])} 已更新：${keys.length} 项`);
  }
  process.exit(0);
}

const golden = {};
for (const f of Object.values(FILES)) Object.assign(golden, JSON.parse(fs.readFileSync(f, 'utf8')).html);
const goldenSha = {};
for (const f of Object.values(FILES)) Object.assign(goldenSha, JSON.parse(fs.readFileSync(f, 'utf8')).sha256);
const actual = buildM0bCases(args);

test('M0b 用例集合与基线一致', () => {
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(golden).sort());
});

test('M0b 基线自身完整（内容与 sha256 对得上）', () => {
  for (const [k, h] of Object.entries(goldenSha)) assert.equal(sha(golden[k]), h, k);
});

for (const group of ['export/templates', 'export/components', 'af/', 'fixtures/']) {
  test(`M0b 逐字节一致：${group}`, () => {
    const keys = Object.keys(golden).filter((k) => k.startsWith(group));
    assert.ok(keys.length > 0, `${group} 没有用例`);
    const bad = keys.filter((k) => actual[k] !== golden[k]);
    assert.equal(bad.length, 0, `${bad.length} 项不一致：${bad.slice(0, 8).join(', ')}`);
  });
}

test('导出内嵌：embed 版不残留 /media/ 路径，noembed 版不出现伪 data URI', () => {
  for (const [k, h] of Object.entries(actual)) {
    if (k.endsWith('.embed.html') || k.endsWith('.chapter-resolve.html')) assert.ok(!/src="\/media\//.test(h), `${k} 残留 /media/`);
    if (k.endsWith('.noembed.html')) assert.ok(!/data:image\/gif;base64,FX/.test(h), `${k} 出现伪 data URI`);
  }
});

test('章节 GIF：不填 image 时能按章节索引解析出素材', () => {
  const h = actual['export/components/chapter-gif.wechat.chapter-resolve.html'];
  assert.ok(h && /<img[^>]+src="data:image\/gif;base64,FX/.test(h), '章节 GIF 未解析出图');
  assert.ok(!h.includes('未在章节索引中找到'), '出现了占位提示');
});

test('一键排版：落款年份由注入决定，不读系统时间', () => {
  const blocks = JSON.parse(actual['af/minimal-editorial.blocks.json']);
  const signoff = blocks.find((b) => b.componentId === 'end-signoff');
  assert.ok(signoff, '缺少落款块');
  assert.match(String(signoff.params.date), /^2026 /);
});

// ---- 平台契约：所有快照（M0 + M0b）都必须满足 ----
const m0 = JSON.parse(fs.readFileSync(path.join(here, 'golden.json'), 'utf8')).html;
const allHtml = Object.entries({ ...m0, ...actual }).filter(([k]) => k.endsWith('.html'));

test('契约：输出不含 class / <script> / <style> / on* 事件属性', () => {
  const bad = [];
  for (const [k, h] of allHtml) {
    if (/<[^>]+\sclass\s*=/.test(h)) bad.push(`${k}: class`);
    if (/<script\b/i.test(h)) bad.push(`${k}: script`);
    if (/<style\b/i.test(h)) bad.push(`${k}: style`);
    if (/<[^>]+\son[a-z]+\s*=/i.test(h)) bad.push(`${k}: on*`);
  }
  assert.deepEqual(bad, []);
});

test('契约：单组件渲染时 SVG 内部 id 都带实例 uid（同篇多实例不串触发）', () => {
  const bad = [];
  for (const [k, h] of Object.entries(m0)) {
    if (!/^(components|variants)\//.test(k)) continue;
    for (const svg of h.match(/<svg[\s\S]*?<\/svg>/g) || []) {
      for (const m of svg.matchAll(/\sid="([^"]+)"/g)) if (!m[1].includes('g0')) bad.push(`${k}: ${m[1]}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('真实数据夹具未被改动', () => {
  const expected = {
    'state.json': '0c8607ebe7cbb60530d1c6d8d9c307938b17de0f54ddde14da188c06c81b5889',
    'archives.json': 'ed972843b36aa7e25efdb93453fe14e953fc5a4ca3a8fa6f00c960993cb96373',
    'assets.json': '7adc1414751413a1272bac3704f8434b68047e53ade3cdc6d74e54beb65744fc',
  };
  for (const [f, h] of Object.entries(expected)) assert.equal(sha(fs.readFileSync(path.join(fixtureDir, f))), h, f);
});
