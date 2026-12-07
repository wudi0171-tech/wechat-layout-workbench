// Bento v3 回归测试：月度聚合接口 home-metrics、5×7 点阵解码、双态毛玻璃主题契约。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectHomeMetrics } from '../../server/routes/features/home-metrics.mjs';
import { decodeDotMatrix, DOT_GLYPHS } from '../../public/js/dot-matrix.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, '..', '..');
const pub = path.join(appDir, 'public');

test('5×7 点阵位图：每个字符均为 7 行 × 5 列且解码宽度一致', () => {
  for (const [ch, rows] of Object.entries(DOT_GLYPHS)) {
    assert.equal(rows.length, 7, `字符 ${ch} 应为 7 行`);
    for (const r of rows) assert.equal(r.length, 5, `字符 ${ch} 每行应为 5 列`);
  }
  const d1 = decodeDotMatrix('70', { minCols: 17 });
  assert.equal(d1.rowCount, 7);
  assert.equal(d1.cols, 17);
  const d2 = decodeDotMatrix('8m', { minCols: 17 });
  assert.equal(d2.rowCount, 7);
  assert.equal(d2.cols, 17);
  const lit = d1.rows.flat().filter(Boolean).length;
  assert.ok(lit > 10, '数字 70 应点亮足够圆点');
});

test('home-metrics：按近 6 个月准确汇总篇数、字数、块数与环比增量', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-bento-metrics-'));
  try {
    const docsDir = path.join(dir, 'docs');
    fs.mkdirSync(docsDir, { recursive: true });
    const now = new Date('2026-11-28T10:00:00+08:00');
    const novTs = new Date('2026-11-28T09:00:00+08:00').getTime();
    const octTs = new Date('2026-10-15T12:00:00+08:00').getTime();

    fs.writeFileSync(path.join(docsDir, 'd1.json'), JSON.stringify({
      id: 'd1', title: '十一月长文', mode: 'wechat', wordCount: 2800,
      blocks: new Array(14).fill({ componentId: 'body-paragraph', params: {} }),
      createdAt: novTs, updatedAt: novTs
    }));
    fs.writeFileSync(path.join(docsDir, 'd2.json'), JSON.stringify({
      id: 'd2', title: '十月卡片', mode: 'xhs', wordCount: 700,
      blocks: new Array(5).fill({ componentId: 'body-paragraph', params: {} }),
      createdAt: octTs, updatedAt: octTs
    }));

    const res = await collectHomeMetrics(dir, {
      months: 6,
      now,
      counts: { components: 60, templates: 14, assets: 445 }
    });
    assert.equal(res.months.length, 6);
    assert.equal(res.totals.docs, 2);
    assert.equal(res.totals.wechat, 1);
    assert.equal(res.totals.xhs, 1);
    assert.equal(res.totals.words, 3500);
    assert.equal(res.totals.updatedToday, 1);
    assert.equal(res.totals.components, 60);

    const oct = res.months[4];
    const nov = res.months[5];
    assert.equal(oct.key, '2026-10');
    assert.equal(oct.docCount, 1);
    assert.equal(oct.wordCount, 700);
    assert.equal(nov.key, '2026-11');
    assert.equal(nov.docCount, 1);
    assert.equal(nov.wordCount, 2800);
    assert.equal(nov.deltaWords, 2100);
    assert.equal(nov.topDoc?.id, 'd1');
    assert.equal(nov.dailyBuckets.length, 16);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Grove 双态主题与 Bento 首页关键结构契约齐全', () => {
  const tokens = fs.readFileSync(path.join(pub, 'css', 'tokens.css'), 'utf8');
  assert.match(tokens, /:root\[data-ui-theme="grove-light"\]/);
  assert.match(tokens, /:root\[data-ui-theme="grove-dark"\]/);
  assert.match(tokens, /--c-focal-green:/);
  assert.match(tokens, /--c-focal-amber:/);
  assert.match(tokens, /--c-focal-pink:/);

  const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  for (const id of ['home-timeline', 'home-timeline-popover', 'home-dot-score', 'home-dot-read', 'home-dot-hist', 'home-radar-card', 'home-monitor-modal', 'home-history-modal', 'home-mode-quick-toggle']) {
    assert.ok(html.includes(`id="${id}"`), `缺少 Bento 关键节点 #${id}`);
  }
});
