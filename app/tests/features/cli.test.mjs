// D3 CLI：参数解析、按扩展名分发、lint / components / themes / render（接同构引擎）。
// 退出码：0 成功 / 1 输入错误 / 2 IO 失败 / 4 内部错误。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Store } from '../../lib/store.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');
const cliPath = path.join(repoRoot, 'app', 'cli.mjs');
const golden = JSON.parse(fs.readFileSync(path.join(repoRoot, 'app', 'tests', 'golden.json'), 'utf8'));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-cli-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const run = (...args) => spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8', cwd: repoRoot });

const writeTmp = (name, content) => {
  const p = path.join(tmp, name);
  fs.writeFileSync(p, content, 'utf8');
  return p;
};

// CLI 每次用全新的临时 DATA_DIR，素材 id = hashId(rel)；测试也用全新临时目录取同一个 id。
let sharedAssetPromise = null;
const pickAsset = () => {
  if (!sharedAssetPromise) {
    sharedAssetPromise = (async () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-cli-assets-'));
      try {
        const store = await new Store(repoRoot, dir).init();
        return store.assets.find((a) => a.type && a.bytes > 0 && a.bytes < 2 * 1024 * 1024) || null;
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    })();
  }
  return sharedAssetPromise;
};

test('components --json 列出组件清单', () => {
  const r = run('components', '--json');
  assert.equal(r.status, 0, r.stderr);
  const list = JSON.parse(r.stdout);
  assert.ok(Array.isArray(list));
  assert.equal(list.length, 61);
  const title = list.find((c) => c.id === 'title-card');
  assert.ok(title);
  assert.ok(title.params.includes('title'));
});

test('themes --json 列出 14 个内置模板', () => {
  const r = run('themes', '--json');
  assert.equal(r.status, 0, r.stderr);
  const list = JSON.parse(r.stdout);
  assert.equal(list.length, 14);
  assert.ok(list.some((t) => t.id === 'liubai'));
});

test('lint 直接体检 HTML 文件（含 golden 模板）', () => {
  const html = golden.html['templates/liubai.wechat.html'];
  const file = writeTmp('liubai.html', html);
  const r = run('lint', file, '--json');
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.ok(Array.isArray(out.issues));
  assert.ok(out.summary.svgs !== undefined);
  assert.ok(out.summary.smil !== undefined);
  assert.ok(out.summary.textChars > 0);
});

test('lint Markdown：导入后的结构体检，报告块数与字数', () => {
  const md = fs.readFileSync(path.join(repoRoot, 'app', 'tests', 'fixtures', 'samples', 'sample-essay.md'), 'utf8');
  const file = writeTmp('sample-essay.md', md);
  const r = run('lint', file, '--json');
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.ok(out.summary.blocks >= 5);
  assert.ok(out.summary.textChars > 0);
});

test('lint 不存在的文件返回 2', () => {
  const r = run('lint', path.join(tmp, '不存在.md'));
  assert.equal(r.status, 2);
});

test('lint 空稿返回 1', () => {
  const file = writeTmp('empty.md', '   \n\n');
  const r = run('lint', file);
  assert.equal(r.status, 1);
});

test('lint 坏 JSON 返回 1', () => {
  const file = writeTmp('bad.json', '{不是 JSON');
  const r = run('lint', file);
  assert.equal(r.status, 1);
});

test('lint 不支持的扩展名返回 1', () => {
  const file = writeTmp('x.docx', 'x');
  const r = run('lint', file);
  assert.equal(r.status, 1);
});

test('render Markdown → HTML，已登记素材内嵌 data URI', async () => {
  const asset = await pickAsset();
  assert.ok(asset, '需要至少一个可用素材（worktree 素材目录已补齐）');
  const file = writeTmp('render.md', `# 标题\n\n![图注](${asset.id})\n\n正文。\n`);
  const out = path.join(tmp, 'out.html');
  const r = run('render', file, '--out', out, '--json');
  assert.equal(r.status, 0, r.stderr);
  const summary = JSON.parse(r.stdout);
  assert.equal(summary.out, out);
  assert.equal(summary.mode, 'wechat');
  assert.ok(summary.blocks >= 3);
  const html = fs.readFileSync(out, 'utf8');
  assert.ok(html.includes('<section'));
  assert.ok(html.includes('data:image/'), '图片应内嵌为 data URI');
  assert.equal(html.includes('/media/' + asset.id), false);
  assert.equal(html.includes('{{'), false);
});

test('render：--theme 校验、--json 需要 --out、--out 指向目录报 IO', () => {
  const file = writeTmp('render-args.md', '# 标题\n\n正文。\n');
  assert.equal(run('render', file, '--theme', 'nope').status, 1);
  assert.equal(run('render', file, '--json').status, 1);
  assert.equal(run('render', file, '--out', tmp).status, 2);
  const out = path.join(tmp, 'theme.html');
  const r = run('render', file, '--theme', 'liubai', '--out', out, '--json');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).theme, 'liubai');
});

test('lint Markdown 走引擎渲染：已登记素材不误报 image-src', async () => {
  const asset = await pickAsset();
  assert.ok(asset);
  const file = writeTmp('lint-render.md', `# 标题\n\n![图注](${asset.id})\n\n正文。\n`);
  const r = run('lint', file, '--json');
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.ok(out.summary.blocks >= 3);
  assert.equal(out.issues.some((i) => i.rule === 'image-src'), false);
});

test('lint Markdown 渲染后的 HTML 会报 image-src（本机地址）', () => {
  const file = writeTmp('lint-bad-image.md', '# 标题\n\n![图注](http://127.0.0.1:1/x.png)\n\n正文。\n');
  const r = run('lint', file, '--json');
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.ok(out.issues.some((i) => i.rule === 'image-src'));
});

test('render 缺少文件参数返回 1', () => {
  const r = run('render');
  assert.equal(r.status, 1);
});

test('未知命令返回 1', () => {
  const r = run('未知命令');
  assert.equal(r.status, 1);
});

test('非法 --mode 返回 1', () => {
  const file = writeTmp('m.md', '# 标题\n\n正文。\n');
  const r = run('lint', file, '--mode', 'weibo');
  assert.equal(r.status, 1);
});

test('R6 USAGE 声明内部错误退出码 4，不再有「功能未接入 3」', () => {
  const r = run();
  assert.equal(r.status, 1);
  assert.match(r.stderr, /4 内部错误/);
  assert.equal(r.stderr.includes('3 功能未接入'), false);
});

test('R6 未预期异常映射为退出码 4，与输入错误分开', async () => {
  const { EXIT, handleError } = await import('../../cli.mjs');
  assert.equal(EXIT.INTERNAL, 4);
  const originalWrite = process.stderr.write;
  const chunks = [];
  process.stderr.write = (chunk) => {
    chunks.push(String(chunk));
    return true;
  };
  const previous = process.exitCode;
  let mapped;
  try {
    handleError(new Error('boom'));
    mapped = process.exitCode;
  } finally {
    process.stderr.write = originalWrite;
    process.exitCode = previous;
  }
  assert.equal(mapped, 4, '内部错误应映射为 4');
  assert.equal(chunks.join('').includes('内部错误'), true);
  assert.equal(EXIT.INPUT, 1);
});