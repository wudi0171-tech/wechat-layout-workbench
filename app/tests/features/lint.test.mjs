// B1 发布前体检：规则按 mode 分组，每条规则至少一个正例和一个反例。
// 运行：node --test "app/tests/**/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  lintHtml,
  lintBlocks,
  summarize,
  lintXhsPages,
  contrastRatio,
  invertHex,
  darkModeContrast,
  RULES,
} from '../../features/lint/index.mjs';
import { templates } from '../../lib/ai-library.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(fs.readFileSync(path.join(here, '..', 'golden.json'), 'utf8'));

const has = (issues, rule) => issues.some((i) => i.rule === rule);
const rulesOf = (issues) => [...new Set(issues.map((i) => i.rule))];

// ---------------------------------------------------------------------------
// 规则正反例
// ---------------------------------------------------------------------------
const CASES = [
  { rule: 'script-tag', level: 'error', mode: 'wechat', bad: '<section><script>alert(1)</script></section>', good: '<section><p>script 只是文字</p></section>' },
  { rule: 'iframe-tag', level: 'error', mode: 'wechat', bad: '<section><iframe src="https://example.com"></iframe></section>', good: '<section><p>iframe 只是文字</p></section>' },
  { rule: 'form-tag', level: 'error', mode: 'wechat', bad: '<form action="/x"><input></form>', good: '<section><p>form 只是文字</p></section>' },
  { rule: 'inline-event-handler', level: 'error', mode: 'wechat', bad: '<p onclick="alert(1)">点我</p>', good: '<p>onclick 只是文案</p>' },
  { rule: 'javascript-url', level: 'error', mode: 'wechat', bad: '<a href="javascript:alert(1)">x</a>', good: '<a href="https://mp.weixin.qq.com/s/abc">x</a>' },
  { rule: 'style-tag', level: 'error', mode: 'wechat', bad: '<section><style>.a{color:red}</style></section>', good: '<p style="color: #333333;">x</p>' },
  { rule: 'link-tag', level: 'error', mode: 'wechat', bad: '<link rel="stylesheet" href="https://example.com/a.css">', good: '<p>正文没有 link 标签</p>' },
  { rule: 'image-src', level: 'error', mode: 'wechat', bad: '<section><img src="" alt="x"></section>', good: '<img src="https://mmbiz.qpic.cn/a.png">' },
  { rule: 'svg-id-duplicate', level: 'error', mode: 'wechat', bad: '<svg><g id="dup"></g></svg><svg><g id="dup"></g></svg>', good: '<svg><g id="a"></g></svg><svg><g id="b"></g></svg>' },
  { rule: 'class-attr', level: 'warn', mode: 'wechat', bad: '<section class="card"><p>hi</p></section>', good: '<section><p>hi</p></section>' },
  { rule: 'position-fixed', level: 'warn', mode: 'wechat', bad: '<section style="position: fixed; top: 0;">x</section>', good: '<section style="position: relative;">x</section>' },
  { rule: 'css-var', level: 'warn', mode: 'wechat', bad: '<p style="color: var(--ink);">x</p>', good: '<p style="color: #333333;">x</p>' },
  { rule: 'foreign-object', level: 'warn', mode: 'wechat', bad: '<svg><foreignObject><div>x</div></foreignObject></svg>', good: '<svg><text>hi</text></svg>' },
  { rule: 'external-link', level: 'warn', mode: 'wechat', bad: '<a href="https://example.com/x">x</a>', good: '<a href="https://mp.weixin.qq.com/s/abc">x</a>' },
  { rule: 'gradient-fallback', level: 'warn', mode: 'wechat', bad: '<section style="background: linear-gradient(to top, rgba(0,0,0,0.7), rgba(0,0,0,0));">x</section>', good: '<section style="background: linear-gradient(to top, #111111, #222222); background-color: #111111;">x</section>' },
  { rule: 'gradient-dark-contrast', level: 'warn', mode: 'wechat', bad: '<section style="background: linear-gradient(to top, #fefefe, #fdfdfd); background-color: #ffffff;">x</section>', good: '<section style="background: linear-gradient(to top, #000000, #222222); background-color: #ffffff;">x</section>' },
];

for (const c of CASES) {
  test(`规则 ${c.rule}：命中`, () => {
    const issues = lintHtml(c.bad, { mode: c.mode });
    const hit = issues.find((i) => i.rule === c.rule);
    assert.ok(hit, `未命中，实际规则：${rulesOf(issues).join(',') || '无'}`);
    assert.equal(hit.level, c.level);
    assert.equal(typeof hit.message, 'string');
    assert.ok(hit.message.length > 0);
  });

  test(`规则 ${c.rule}：不误报`, () => {
    const issues = lintHtml(c.good, { mode: c.mode });
    assert.equal(has(issues, c.rule), false, `误报：${issues.filter((i) => i.rule === c.rule).map((i) => i.message).join('; ')}`);
  });
}

test('图片 src：空、裸素材 id、localhost、127.0.0.1、相对路径全部判 error', () => {
  const badSrcs = ['', 'a1wjppas', '/media/x.png', './x.png', '../x.png', 'http://127.0.0.1:5230/media/x.png', 'http://localhost:5230/media/x.png', 'https://localhost/x.png'];
  for (const src of badSrcs) {
    const issues = lintHtml(`<img src="${src}" alt="x">`, { mode: 'wechat' });
    assert.ok(has(issues, 'image-src'), `src=${JSON.stringify(src)} 未命中`);
  }
  assert.ok(has(lintHtml('<img alt="无 src">', { mode: 'wechat' }), 'image-src'), '缺少 src 未命中');
});

test('图片 src：https、协议相对、data URI 不报错', () => {
  for (const src of ['https://mmbiz.qpic.cn/a.png', '//mmbiz.qpic.cn/a.png', 'data:image/png;base64,iVBORw0KGgo=']) {
    const issues = lintHtml(`<img src="${src}">`, { mode: 'wechat' });
    assert.equal(has(issues, 'image-src'), false, `src=${src} 误报`);
  }
});

test('已登记的 /media/<id> 不算裂图；未登记或缺少素材表仍报错', () => {
  const assetsById = new Map([['u1', { bytes: 10, type: 'image/png' }]]);
  assert.equal(has(lintHtml('<img src="/media/u1">', { mode: 'wechat', assetsById }), 'image-src'), false);
  assert.ok(has(lintHtml('<img src="/media/u2">', { mode: 'wechat', assetsById }), 'image-src'));
  assert.ok(has(lintHtml('<img src="/media/u1">', { mode: 'wechat' }), 'image-src'));
});

test('R5 底色声明在渐变简写之前不算兜底', () => {
  const html = '<section style="background-color: #ffffff; background: linear-gradient(to top, #111111, #222222);">x</section>';
  assert.ok(has(lintHtml(html, { mode: 'wechat' }), 'gradient-fallback'));
});

test('R5 渐变简写之后的 background-color 才算兜底', () => {
  const html = '<section style="background: linear-gradient(to top, #000000, #222222); background-color: #ffffff;">x</section>';
  assert.equal(has(lintHtml(html, { mode: 'wechat' }), 'gradient-fallback'), false);
});

test('R5 渐变写在 background-image 时，任意位置的底色都算兜底', () => {
  const html = '<section style="background-color: #ffffff; background-image: linear-gradient(to top, #000000, #222222);">x</section>';
  assert.equal(has(lintHtml(html, { mode: 'wechat' }), 'gradient-fallback'), false);
});

// ---------------------------------------------------------------------------
// mode 分组
// ---------------------------------------------------------------------------
test('xhs 模式关闭微信专属规则，保留安全与图片规则', () => {
  const wechatOnlySamples = [
    '<section style="position: fixed;">x</section>',
    '<section style="background: linear-gradient(to top, #111111, #222222);">x</section>',
    '<a href="https://example.com/x">x</a>',
    '<p style="color: var(--ink);">x</p>',
    '<svg><foreignObject><div>x</div></foreignObject></svg>',
  ];
  for (const html of wechatOnlySamples) {
    const wechat = lintHtml(html, { mode: 'wechat' });
    const xhs = lintHtml(html, { mode: 'xhs' });
    assert.ok(wechat.length > 0, `wechat 模式应命中：${html}`);
    assert.deepEqual(rulesOf(xhs), [], `xhs 模式不应命中：${html}`);
  }
  assert.ok(has(lintHtml('<script>alert(1)</script>', { mode: 'xhs' }), 'script-tag'));
  assert.ok(has(lintHtml('<img src="a1wjppas">', { mode: 'xhs' }), 'image-src'));
  assert.ok(has(lintHtml('<section class="card">x</section>', { mode: 'xhs' }), 'class-attr'));
});

test('xhs 3:4 分页溢出接口：超高页面报 warn，页面数据缺失时为空', () => {
  const issues = lintXhsPages([{ index: 0, width: 300, height: 401 }]);
  assert.ok(has(issues, 'xhs-page-overflow'));
  assert.equal(issues.find((i) => i.rule === 'xhs-page-overflow').level, 'warn');
  assert.deepEqual(lintXhsPages([{ index: 0, width: 300, height: 400 }]), []);
  assert.deepEqual(lintXhsPages([]), []);
  assert.deepEqual(lintXhsPages(undefined), []);
});

// ---------------------------------------------------------------------------
// 数值上限（出处见 features/lint/limits.mjs）
// ---------------------------------------------------------------------------
test('单图超过 10MB 报 error（官方素材库上限）', () => {
  const assetsById = new Map([['a', { size: 11 * 1024 * 1024, type: 'image/jpeg' }]]);
  const issues = lintHtml('<img src="a">', { mode: 'wechat', assetsById });
  const hit = issues.find((i) => i.rule === 'image-size');
  assert.ok(hit);
  assert.equal(hit.level, 'error');
});

test('GIF 超过 10MB 报 warn', () => {
  const assetsById = new Map([['g', { size: 11 * 1024 * 1024, type: 'image/gif' }]]);
  const issues = lintHtml('<img src="g">', { mode: 'wechat', assetsById });
  assert.ok(has(issues, 'gif-size'));
  assert.equal(issues.find((i) => i.rule === 'gif-size').level, 'warn');
});

test('总体积超过未查证阈值 3MB 报 warn', () => {
  const assetsById = new Map([
    ['a', { size: 2 * 1024 * 1024, type: 'image/jpeg' }],
    ['b', { size: 2 * 1024 * 1024, type: 'image/png' }],
  ]);
  const issues = lintHtml('<img src="a"><img src="b">', { mode: 'wechat', assetsById });
  assert.ok(has(issues, 'total-size'));
});

test('体积未知时不猜测：普通 https 图片不报体积规则', () => {
  const issues = lintHtml('<img src="https://mmbiz.qpic.cn/a.png">', { mode: 'wechat' });
  assert.equal(has(issues, 'image-size'), false);
  assert.equal(has(issues, 'gif-size'), false);
  assert.equal(has(issues, 'total-size'), false);
});

test('正文字数上限只在 draft-api 场景检查，粘贴场景不报', () => {
  const html = '<section><p>' + '字'.repeat(20001) + '</p></section>';
  assert.equal(has(lintHtml(html, { mode: 'wechat' }), 'content-chars'), false, '粘贴场景不应报');
  const issues = lintHtml(html, { mode: 'wechat', target: 'draft-api' });
  assert.ok(has(issues, 'content-chars'));
  assert.equal(issues.find((i) => i.rule === 'content-chars').level, 'warn');
});

test('R2 warm-life 无图 24k 字符：粘贴场景不报，draft-api 场景报', () => {
  const html = golden.html['templates/warm-life.wechat.html'];
  assert.ok(html.length >= 20000, '前提：warm-life 模板本身超过 2 万字符');
  assert.equal(has(lintHtml(html, { mode: 'wechat' }), 'content-chars'), false);
  assert.ok(has(lintHtml(html, { mode: 'wechat', target: 'draft-api' }), 'content-chars'));
});

test('R2 计数剔除 data URI 载荷', () => {
  const html = '<section>' + '字'.repeat(19500) + '<img src="data:image/png;base64,' + 'A'.repeat(50000) + '"></section>';
  assert.ok(html.length > 20000, '前提：原始 HTML 超过 2 万字符');
  assert.equal(has(lintHtml(html, { mode: 'wechat', target: 'draft-api' }), 'content-chars'), false);
});

test('R2 lintBlocks 把 target 透传给文档级规则', () => {
  const html = golden.html['templates/warm-life.wechat.html'];
  const doc = { mode: 'wechat', blocks: [{ uid: 'u0', componentId: 'title-card', params: {} }] };
  assert.equal(has(lintBlocks([html], doc), 'content-chars'), false);
  assert.ok(has(lintBlocks([html], doc, { target: 'draft-api' }), 'content-chars'));
});

test('xhs 模式不跑微信数值上限', () => {
  const assetsById = new Map([['a', { size: 11 * 1024 * 1024, type: 'image/jpeg' }]]);
  const issues = lintHtml('<img src="a">', { mode: 'xhs', assetsById });
  assert.equal(has(issues, 'image-size'), false);
  assert.equal(has(issues, 'total-size'), false);
});

test('R3 素材体积优先读 bytes（store/seed 实际字段），size 作后备', () => {
  const assetsById = new Map([
    ['big-bytes', { bytes: 11 * 1024 * 1024, size: 1024, type: 'image/jpeg' }],
    ['small-bytes', { bytes: 1024, size: 11 * 1024 * 1024, type: 'image/jpeg' }],
  ]);
  assert.ok(has(lintHtml('<img src="big-bytes">', { mode: 'wechat', assetsById }), 'image-size'));
  assert.equal(has(lintHtml('<img src="small-bytes">', { mode: 'wechat', assetsById }), 'image-size'), false);
  const totals = new Map([
    ['x', { bytes: 2 * 1024 * 1024, type: 'image/jpeg' }],
    ['y', { bytes: 2 * 1024 * 1024, type: 'image/png' }],
  ]);
  assert.ok(has(lintHtml('<img src="x"><img src="y">', { mode: 'wechat', assetsById: totals }), 'total-size'));
});

// ---------------------------------------------------------------------------
// 结构规则（lintBlocks）
// ---------------------------------------------------------------------------
const docOf = (ids, uids) => ({
  mode: 'wechat',
  blocks: ids.map((componentId, i) => ({ uid: (uids || ids.map((_, j) => 'u' + j))[i], componentId, params: {} })),
});

test('结构：首块不是标题类报 warn', () => {
  const bad = lintBlocks([], docOf(['body-paragraph', 'title-card']));
  const hit = bad.find((i) => i.rule === 'first-block-not-heading');
  assert.ok(hit);
  assert.equal(hit.blockIndex, 0);
  assert.equal(has(lintBlocks([], docOf(['title-card', 'body-paragraph'])), 'first-block-not-heading'), false);
});

test('结构：连续两个分隔块报 warn', () => {
  const issues = lintBlocks([], docOf(['title-card', 'static-divider', 'motion-divider', 'body-paragraph']));
  const hit = issues.find((i) => i.rule === 'consecutive-dividers');
  assert.ok(hit);
  assert.equal(hit.blockIndex, 2);
  assert.equal(has(lintBlocks([], docOf(['title-card', 'static-divider', 'body-paragraph'])), 'consecutive-dividers'), false);
});

test('结构：uid 重复报 warn', () => {
  const issues = lintBlocks([], docOf(['title-card', 'body-paragraph'], ['same', 'same']));
  assert.ok(has(issues, 'uid-duplicate'));
  assert.equal(has(lintBlocks([], docOf(['title-card', 'body-paragraph'])), 'uid-duplicate'), false);
});

test('结构：渲染后无文字的块报空块 warn，图片块不算空', () => {
  const doc = docOf(['static-divider', 'pure-image', 'body-paragraph']);
  const rendered = [
    '<section style="padding: 4px;"><section style="height: 1px;"></section></section>',
    '<section><img src="https://mmbiz.qpic.cn/a.png"></section>',
    '<section><p>有内容</p></section>',
  ];
  const issues = lintBlocks(rendered, doc);
  const empty = issues.filter((i) => i.rule === 'empty-block');
  assert.equal(empty.length, 1);
  assert.equal(empty[0].blockIndex, 0);
});

test('lintBlocks 把逐块 HTML 问题带上 blockIndex', () => {
  const issues = lintBlocks(['<script>alert(1)</script>', '<p>ok</p>'], docOf(['body-paragraph', 'body-paragraph']));
  const hit = issues.find((i) => i.rule === 'script-tag');
  assert.ok(hit);
  assert.equal(hit.blockIndex, 0);
});

test('整篇 SVG 内部 id 重复跨块也能查出', () => {
  const rendered = ['<svg><g id="dup"></g></svg>', '<svg><g id="dup"></g></svg>'];
  const issues = lintBlocks(rendered, docOf(['body-paragraph', 'body-paragraph']));
  const hit = issues.find((i) => i.rule === 'svg-id-duplicate');
  assert.ok(hit);
  assert.equal(hit.blockIndex, 0);
});

test('R4 同一个块内部 id 重复也要报，并带 blockIndex', () => {
  const rendered = ['<svg><g id="dup"></g><g id="dup"></g></svg>', '<p>ok</p>'];
  const issues = lintBlocks(rendered, docOf(['body-paragraph', 'body-paragraph']));
  const hits = issues.filter((i) => i.rule === 'svg-id-duplicate');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].blockIndex, 0);
  assert.match(hits[0].message, /块内/);
});

test('R4 反例：同块内 id 各不相同不报', () => {
  const rendered = ['<svg><g id="a"></g><g id="b"></g></svg>'];
  assert.equal(has(lintBlocks(rendered, docOf(['body-paragraph'])), 'svg-id-duplicate'), false);
});

// ---------------------------------------------------------------------------
// golden 快照
// ---------------------------------------------------------------------------
test('golden 14 个 wechat 模板：除图片 src 外没有别的 error', () => {
  const keys = Object.keys(golden.html).filter((k) => k.startsWith('templates/') && k.endsWith('.wechat.html'));
  assert.equal(keys.length, 14);
  for (const key of keys) {
    const html = golden.html[key];
    const issues = lintHtml(html, { mode: 'wechat' });
    const errors = issues.filter((i) => i.level === 'error');
    // 快照生成时没有素材：模板里的 <img> 全部是裸素材 id，判“图片必然裂”属预期。
    const imgCount = (html.match(/<img\b/g) || []).length;
    for (const e of errors) assert.equal(e.rule, 'image-src', `${key} 出现非预期 error：${e.rule} ${e.message}`);
    assert.equal(errors.length, imgCount, `${key} 图片规则数量与 <img> 数量不一致`);
  }
});

test('golden xhs 模板同样只有图片 src error', () => {
  const keys = Object.keys(golden.html).filter((k) => k.startsWith('templates/') && k.endsWith('.xhs.html'));
  assert.equal(keys.length, 14);
  for (const key of keys) {
    const issues = lintHtml(golden.html[key], { mode: 'xhs' });
    const errors = issues.filter((i) => i.level === 'error');
    for (const e of errors) assert.equal(e.rule, 'image-src', `${key} 出现非预期 error：${e.rule}`);
  }
});

test('golden 渐变遮罩：wechat 报 warn，xhs 不报', () => {
  for (const id of ['finance', 'tech', 'travel']) {
    const wechat = lintHtml(golden.html[`templates/${id}.wechat.html`], { mode: 'wechat' });
    assert.ok(has(wechat, 'gradient-fallback'), `${id} 应报渐变兜底 warn`);
    const xhs = lintHtml(golden.html[`templates/${id}.xhs.html`], { mode: 'xhs' });
    assert.equal(has(xhs, 'gradient-fallback'), false);
  }
});

test('golden 模板结构体检：无 error、无 uid 重复、无连续分隔', () => {
  for (const t of templates) {
    const doc = { mode: 'wechat', blocks: t.blocks.map((b, i) => ({ uid: 'g' + i, componentId: b.componentId, params: b.params || {} })) };
    const issues = lintBlocks([], doc);
    assert.equal(issues.filter((i) => i.level === 'error').length, 0, t.id);
    assert.equal(has(issues, 'uid-duplicate'), false, t.id);
    assert.equal(has(issues, 'consecutive-dividers'), false, t.id);
  }
});

// ---------------------------------------------------------------------------
// 统计与暗黑对比度工具
// ---------------------------------------------------------------------------
test('summarize 统计图片、SVG、SMIL、字数与字节数', () => {
  const html = '<section><p>你好，世界！</p><img src="https://mmbiz.qpic.cn/a.png"><svg><animate></animate><animateTransform></animateTransform></svg></section>';
  const s = summarize(html);
  assert.equal(s.images, 1);
  assert.equal(s.svgs, 1);
  assert.ok(s.smil >= 2);
  assert.equal(s.textChars, 6);
  assert.equal(s.htmlChars, html.length);
  assert.equal(s.bytes, Buffer.byteLength(html, 'utf8'));
  assert.ok(s.readingMinutes >= 1);
});

test('WCAG 对比度与反色工具', () => {
  assert.ok(Math.abs(contrastRatio('#000000', '#ffffff') - 21) < 0.01);
  assert.equal(invertHex('#000000'), '#ffffff');
  assert.equal(invertHex('#123456'), '#edcba9');
  assert.ok(darkModeContrast('#eeeeee', '#dddddd') < 1.5, '浅灰配浅灰反色后仍低对比');
  assert.ok(darkModeContrast('#000000', '#ffffff') > 20, '黑白反色后仍是高对比');
});

// ---------------------------------------------------------------------------
// 浏览器兼容：lint 模块不能依赖 Node 专属写法（阶段 2 体检弹窗要在浏览器里跑）
// ---------------------------------------------------------------------------
test('lint 模块不出现 Buffer/process/require(/node: 等 Node 专属写法', () => {
  const dir = path.join(here, '..', '..', 'features', 'lint');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs'));
  assert.ok(files.length >= 4, 'lint 目录文件不全');
  for (const file of files) {
    const src = fs.readFileSync(path.join(dir, file), 'utf8');
    for (const token of ['Buffer', 'process', 'require(', 'node:']) {
      assert.equal(src.includes(token), false, `${file} 含 Node 专属写法：${token}`);
    }
  }
});

// ---------------------------------------------------------------------------
// 规则目录
// ---------------------------------------------------------------------------
test('RULES 目录包含全部规则且字段齐全', () => {
  const expected = [
    'script-tag', 'iframe-tag', 'form-tag', 'inline-event-handler', 'javascript-url', 'style-tag', 'link-tag', 'image-src', 'svg-id-duplicate',
    'class-attr', 'position-fixed', 'css-var', 'foreign-object', 'external-link', 'gradient-fallback', 'gradient-dark-contrast',
    'image-size', 'gif-size', 'total-size', 'content-chars',
    'empty-block', 'first-block-not-heading', 'consecutive-dividers', 'uid-duplicate', 'xhs-page-overflow',
  ];
  const ids = new Set(RULES.map((r) => r.id));
  for (const id of expected) assert.ok(ids.has(id), `缺少规则 ${id}`);
  for (const r of RULES) {
    assert.ok(['error', 'warn', 'info'].includes(r.level), r.id);
    assert.ok(Array.isArray(r.modes) && r.modes.length > 0, r.id);
    assert.equal(typeof r.desc, 'string');
  }
});