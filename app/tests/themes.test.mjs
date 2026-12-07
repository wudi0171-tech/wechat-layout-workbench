// A2 回归：统一主题表。常量与改造前逐值相同；换肤结果与改造前逐块相同（14 模板 × 4 皮肤）；
// 新增「只换未手改过的色」选项；一键排版解析器已搬到 shared（其输出由 m0b.test.mjs 的快照锁定）。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SKIN_PRESETS, SKIN_ROLE, TEMPLATE_SLOTS, AUTO_FORMAT_STYLES, applySkinToParams, buildThemeTable, SLOT_KEYS,
} from '../shared/themes.mjs';
import { AUTO_FORMAT_STYLES as LEGACY_AF } from './legacy/autoformat-legacy.mjs';
import { mergeComponentParams } from '../shared/engine.mjs';
import { aiComponents, templates } from '../lib/ai-library.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const legacy = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'legacy-themes.json'), 'utf8'));
const byId = new Map(aiComponents.map((c) => [c.id, c]));

test('常量逐值与改造前相同：SKIN_PRESETS / SKIN_ROLE / TEMPLATE_SLOTS / AUTO_FORMAT_STYLES', () => {
  assert.deepEqual(SKIN_PRESETS, legacy.SKIN_PRESETS);
  assert.deepEqual(SKIN_ROLE, legacy.SKIN_ROLE);
  assert.deepEqual(TEMPLATE_SLOTS, legacy.TEMPLATE_SLOTS);
  assert.deepEqual(AUTO_FORMAT_STYLES, LEGACY_AF);
});

test('模板挂载的色槽与改造前相同（ai-library 改为从 shared/themes 取）', () => {
  assert.deepEqual(Object.fromEntries(templates.map((t) => [t.id, t.slots])), legacy.templateSlots);
});

test('换肤结果与改造前逐块相同（14 模板 × 4 皮肤 = 56 组）', () => {
  let n = 0;
  for (const t of templates) {
    for (const p of SKIN_PRESETS) {
      const blocks = t.blocks.map((b, i) => ({ uid: 'g' + i, componentId: b.componentId, params: mergeComponentParams(byId.get(b.componentId), b.params || {}) }));
      const got = blocks.map((b) => ({ ...b, params: applySkinToParams(byId.get(b.componentId), b.params, p.slots) }));
      assert.deepEqual(got, legacy.skinApplied[`${t.id}.${p.id}`], `${t.id}.${p.id}`);
      n += 1;
    }
  }
  assert.equal(n, 56);
});

test('换肤：没有皮肤或无变化时返回原对象（引用相等，撤销计数依赖此行为）', () => {
  const comp = byId.get('title-card');
  const params = mergeComponentParams(comp, {});
  assert.equal(applySkinToParams(comp, params, null), params);
  const once = applySkinToParams(comp, params, SKIN_PRESETS[0].slots);
  assert.notEqual(once, params);
  assert.equal(applySkinToParams(comp, once, SKIN_PRESETS[0].slots), once);
});

test('只换未手改过的色：手改过的颜色保留，其余跟随新皮肤', () => {
  const comp = byId.get('title-card');
  const warm = SKIN_PRESETS.find((s) => s.id === 'warm').slots;
  const cold = SKIN_PRESETS.find((s) => s.id === 'cold').slots;
  const skinned = applySkinToParams(comp, mergeComponentParams(comp, {}), warm);
  const edited = { ...skinned, accentColor: '#123456' }; // 用户手改了强调色
  const next = applySkinToParams(comp, edited, cold, { onlyUntouched: true, prevSlots: warm });
  assert.equal(next.accentColor, '#123456', '手改的保留');
  assert.equal(next.bgColor, cold.bgSoft, '未手改的跟随');
  const full = applySkinToParams(comp, edited, cold);
  assert.equal(full.accentColor, cold.primary, '默认（全部重刷）行为不变');
});

test('只换未手改过的色（无上一套皮肤）：以组件默认值判断', () => {
  const comp = byId.get('title-card');
  const base = mergeComponentParams(comp, { titleColor: '#abcdef' });
  const cold = SKIN_PRESETS.find((s) => s.id === 'cold').slots;
  const next = applySkinToParams(comp, base, cold, { onlyUntouched: true });
  assert.equal(next.titleColor, '#abcdef');
  assert.equal(next.accentColor, cold.primary);
});

test('统一主题表：14 模板 + 4 皮肤 + 8 一键排版 = 26 行，id 唯一，六槽齐全且为合法色值', () => {
  const rows = buildThemeTable(templates);
  assert.equal(rows.length, 26);
  assert.deepEqual(rows.map((r) => r.kind).reduce((m, k) => ({ ...m, [k]: (m[k] || 0) + 1 }), {}), { template: 14, skin: 4, autoformat: 8 });
  assert.equal(new Set(rows.map((r) => r.id)).size, 26);
  for (const r of rows) {
    assert.deepEqual(Object.keys(r.slots).sort(), [...SLOT_KEYS].sort(), r.id);
    for (const v of Object.values(r.slots)) assert.match(v, /^#[0-9a-fA-F]{3,8}$/, `${r.id}: ${v}`);
  }
});

test('shared/themes.mjs 与 shared/autoformat.mjs 不依赖浏览器或 Node 专有对象', () => {
  for (const f of ['themes.mjs', 'autoformat.mjs']) {
    const code = fs.readFileSync(path.join(here, '..', 'shared', f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    // 用词边界匹配：'urban-documentary'、'bodyBuffer' 之类的普通标识符不算
    for (const re of [/\bdocument\./, /\bwindow\./, /\blocalStorage\b/, /\bfetch\(/, /\bBuffer\./, /\bprocess\./, /\brequire\(/, /from 'node:/]) {
      assert.ok(!re.test(code), `${f} 出现 ${re}`);
    }
  }
});

test('前端不再自带主题常量与解析器实现', () => {
  const jsDir = path.join(here, '..', 'public', 'js');
  const appJs = [path.join(here, '..', 'public', 'app.js'), ...fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).map((f) => path.join(jsDir, f))]
    .map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  for (const s of ['const SKIN_ROLE', 'SKIN_PRESETS = [', 'AUTO_FORMAT_STYLES = [', 'const FONT_SERIF_INLINE', 'isHeadingLine']) assert.ok(!appJs.includes(s), `app.js 仍有 ${s}`);
  assert.match(appJs, /from '(\.\.?\/)+shared\/themes\.mjs'/);
  assert.match(appJs, /from '(\.\.?\/)+shared\/autoformat\.mjs'/);
});
