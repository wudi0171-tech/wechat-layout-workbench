// B2 导入：Markdown / 项目文章 JSON → 块序列，并保留 source 原文。
// 约束：componentId 与参数 key 必须存在于 ai-library.mjs；uid 唯一且确定。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { fromMarkdown, fromArticleJson, ImportError } from '../../features/import/index.mjs';
import { aiComponents } from '../../lib/ai-library.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');
const byId = new Map(aiComponents.map((c) => [c.id, c]));

function assertBlocksValid(blocks) {
  const uids = new Set();
  for (const b of blocks) {
    const comp = byId.get(b.componentId);
    assert.ok(comp, `未知组件 ${b.componentId}`);
    const keys = new Set((comp.params || []).map((p) => p.key));
    for (const key of Object.keys(b.params || {})) assert.ok(keys.has(key), `${b.componentId} 不存在参数 ${key}`);
    assert.equal(typeof b.uid, 'string');
    assert.ok(b.uid.length > 0);
    assert.equal(uids.has(b.uid), false, `uid 重复：${b.uid}`);
    uids.add(b.uid);
  }
}

const isInputError = (code) => (e) => e instanceof ImportError && e.code === code;

// ---------------------------------------------------------------------------
// Markdown
// ---------------------------------------------------------------------------
test('Markdown：空稿与纯空白是输入错误', () => {
  assert.throws(() => fromMarkdown(''), isInputError('E_INPUT'));
  assert.throws(() => fromMarkdown('  \n\n\t \n'), isInputError('E_INPUT'));
  assert.throws(() => fromMarkdown(null), isInputError('E_INPUT'));
});

test('Markdown：标题、署名、导语、段落与 == 高亮', () => {
  const md = '# 把早晨过得慢一点\n文 / 编辑部\n导语：给自己十分钟，把早晨过得慢一点。\n\n第一段。\n\n第二段，==慢一点==。\n';
  const r = fromMarkdown(md);
  assert.equal(r.mode, 'wechat');
  assert.equal(r.source, md);
  assert.equal(r.title, '把早晨过得慢一点');
  assert.equal(r.blocks[0].componentId, 'title-card');
  assert.equal(r.blocks[0].params.title, '把早晨过得慢一点');
  assert.equal(r.blocks[0].params.author, '文 / 编辑部');
  assert.equal(r.blocks[0].params.subtitle, '给自己十分钟，把早晨过得慢一点。');
  assert.deepEqual(r.blocks.slice(1).map((b) => b.componentId), ['body-paragraph', 'body-paragraph']);
  assert.match(r.blocks[2].params.content, /==慢一点==/);
  assertBlocksValid(r.blocks);
});

test('Markdown：小标题、引用、分隔线、图片、加粗映射', () => {
  const md = [
    '# 标题',
    '',
    '## 第一节',
    '',
    '第一段',
    '第二段',
    '',
    '> 引用一句 —— 某人',
    '',
    '---',
    '',
    '![图注](https://example.com/a.png)',
    '',
    '**重点**文本',
  ].join('\n');
  const r = fromMarkdown(md);
  assert.deepEqual(
    r.blocks.map((b) => b.componentId),
    ['title-card', 'section-heading', 'body-paragraph', 'quote-highlight', 'static-divider', 'pure-image', 'body-paragraph'],
  );
  const heading = r.blocks[1].params;
  assert.equal(heading.title, '第一节');
  assert.equal(heading.index, '01');
  assert.equal(r.blocks[2].params.content, '第一段\n第二段');
  assert.equal(r.blocks[3].params.quote, '引用一句');
  assert.equal(r.blocks[3].params.source, '—— 某人');
  assert.equal(r.blocks[4].params.symbol, '· · ·');
  assert.equal(r.blocks[5].params.image, 'https://example.com/a.png');
  assert.equal(r.blocks[5].params.caption, '图注');
  assert.match(r.blocks[6].params.content, /==重点==文本/);
  assertBlocksValid(r.blocks);
});

test('Markdown：示例长文全文可导入，保留原文与高亮', () => {
  const md = fs.readFileSync(path.join(here, '..', 'fixtures', 'samples', 'sample-essay.md'), 'utf8');
  const r = fromMarkdown(md);
  assert.equal(r.source, md);
  assert.equal(r.title, '光阴手记');
  assert.equal(r.blocks[0].componentId, 'title-card');
  assert.equal(r.blocks[0].params.author, '文 / 编辑部');
  assert.match(r.blocks[0].params.subtitle, /^时间没有声音/);
  assert.ok(r.blocks.some((b) => b.componentId === 'body-paragraph' && b.params.content.includes('==我们的日子为什么一去不复返呢？==')));
  assert.ok(r.blocks.length >= 5);
  assertBlocksValid(r.blocks);
});

test('Markdown：纯文本走启发式（数字小标题、短行标题、引号引用）', () => {
  const plain = [
    '把日子过慢一点',
    '文 / InkPress',
    '导语：慢一点，日子才追得上你。',
    '',
    '第一段正文。',
    '',
    '01 先喝温水',
    '',
    '第二段正文。',
    '',
    '「慢一点，日子才追得上你。」',
  ].join('\n');
  const r = fromMarkdown(plain);
  const ids = r.blocks.map((b) => b.componentId);
  assert.equal(ids[0], 'title-card');
  assert.ok(ids.includes('section-heading'));
  assert.ok(ids.includes('quote-highlight'));
  const h = r.blocks.find((b) => b.componentId === 'section-heading');
  assert.equal(h.params.title, '先喝温水');
  assert.equal(h.params.index, '01');
  assertBlocksValid(r.blocks);
});

test('Markdown：mode 可覆盖为 xhs', () => {
  const r = fromMarkdown('# 标题\n\n正文。\n', { mode: 'xhs' });
  assert.equal(r.mode, 'xhs');
});

// ---------------------------------------------------------------------------
// 项目文章 JSON
// ---------------------------------------------------------------------------
test('文章 JSON：title/intro/chapters 映射，返回原文', () => {
  const raw = fs.readFileSync(path.join(here, '..', 'fixtures', 'samples', 'sample-article-1.json'), 'utf8');
  const article = JSON.parse(raw);
  const r = fromArticleJson(article, { source: raw });
  assert.equal(r.title, article.title);
  assert.equal(r.source, raw);
  assert.equal(r.mode, 'wechat');
  assert.equal(r.blocks[0].componentId, 'title-card');
  assert.equal(r.blocks[0].params.title, article.title);
  const ids = r.blocks.map((b) => b.componentId);
  assert.ok(ids.filter((id) => id === 'section-heading').length === 3);
  assert.ok(ids.includes('image-text-card'));
  const imageBlock = r.blocks.find((b) => b.componentId === 'image-text-card');
  assert.equal(imageBlock.params.image, 'sample-preview.png');
  assert.equal(imageBlock.params.caption, '一张可辨认的页面截图');
  const bodyTexts = r.blocks.filter((b) => b.componentId === 'body-paragraph').map((b) => b.params.content).join('\n');
  assert.match(bodyTexts, /==先看见，再判断==/);
  assert.equal(bodyTexts.includes('<strong>'), false);
  assertBlocksValid(r.blocks);
});

test('文章 JSON：接受 JSON 字符串，source 即原始文本', () => {
  const raw = fs.readFileSync(path.join(here, '..', 'fixtures', 'samples', 'sample-article-2.json'), 'utf8');
  const r = fromArticleJson(raw);
  assert.equal(r.source, raw);
  assert.equal(r.title, '把早晨过得慢一点');
  assertBlocksValid(r.blocks);
});

test('文章 JSON：坏 schema 是输入错误', () => {
  for (const bad of [null, 42, '不是 JSON', '{}', { title: '' }, { title: 'x' }, { title: 'x', chapters: 'no' }, {}]) {
    let error;
    try {
      fromArticleJson(bad);
    } catch (e) {
      error = e;
    }
    assert.ok(error instanceof ImportError, `应抛 ImportError：${JSON.stringify(bad)}`);
    assert.equal(error.code, 'E_INPUT');
  }
});

test('文章 JSON：内置示例稿全部可导入且组件参数合法', () => {
  const files = ['sample-article-1.json', 'sample-article-2.json'];
  for (const jsonFile of files) {
    const raw = fs.readFileSync(path.join(here, '..', 'fixtures', 'samples', jsonFile), 'utf8');
    const r = fromArticleJson(raw);
    assert.ok(r.blocks.length >= 5, `${jsonFile} 块数过少`);
    assert.equal(r.blocks[0].componentId, 'title-card');
    assertBlocksValid(r.blocks);
  }
});