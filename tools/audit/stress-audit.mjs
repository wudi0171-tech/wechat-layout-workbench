// 依赖 Playwright（不在项目依赖内）：PLAYWRIGHT_MODULE 可设为包名或 playwright/index.mjs 的 file URL。
// BASE 指向已启动的隔离服务；AUDIT_OUT 可覆盖输出目录（默认写入系统临时目录）。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.BASE || 'http://127.0.0.1:5278';
const out = path.resolve(process.env.AUDIT_OUT || path.join(os.tmpdir(), 'gzh-ui-audit-stress'));
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const failures = [];
for (const [width, height] of [[1440, 900], [1280, 800]]) {
  await page.setViewportSize({ width, height });
  await page.goto(`${base}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.continue-title');
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const title = document.querySelector('.continue-title');
    title.textContent = '这是一条用于压力检查的很长文稿标题，用来验证两行标题不会压到摘句、操作按钮、照片校样与下一屏内容';
  });
  await page.waitForTimeout(300);
  const result = await page.evaluate(() => {
    const rect = (element) => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
    const overlap = (a, b) => a.x < b.right - 1 && a.right > b.x + 1 && a.y < b.bottom - 1 && a.bottom > b.y + 1;
    const textRects = (element) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const ranges = [];
      let node;
      while ((node = walker.nextNode())) {
        if (!node.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) ranges.push({ x: r.x, y: r.y, right: r.right, bottom: r.bottom });
      }
      return ranges;
    };
    const selectors = ['.home-date-rail', '.home-continue', '.continue-title', '.story-meta', '.story-quote', '.continue-actions', '.home-proof', '.home-photo-cap', '.home-new-row'];
    const elements = selectors.map((selector) => ({ selector, element: document.querySelector(selector), rect: rect(document.querySelector(selector)) }));
    const collisions = [];
    for (let i = 0; i < elements.length; i += 1) {
      for (let j = i + 1; j < elements.length; j += 1) {
        const a = elements[i];
        const b = elements[j];
        if (a.element.contains(b.element) || b.element.contains(a.element)) continue;
        if (a.selector === '.home-proof' || b.selector === '.home-proof') {
          const other = a.selector === '.home-proof' ? b : a;
          if (textRects(other.element).some((textRect) => overlap(a.selector === '.home-proof' ? a.rect : b.rect, textRect))) collisions.push(`${a.selector} / ${b.selector}`);
          continue;
        }
        if (a.selector === '.home-proof' && b.selector === '.home-photo-cap') continue;
        if (overlap(a.rect, b.rect)) collisions.push(`${a.selector} / ${b.selector}`);
      }
    }
    return { collisions, hero: rect(document.querySelector('.home-hero')), newRow: rect(document.querySelector('.home-new-row')), emptyImages: [...document.images].filter((image) => !image.getAttribute('src')).map((image) => image.className || image.alt || 'img') };
  });
  await page.screenshot({ path: path.join(out, `home-long-title-${width}x${height}.png`) });
  failures.push(...result.collisions.map((entry) => `${width}x${height}: ${entry}`), ...result.emptyImages.map((entry) => `${width}x${height}: empty image ${entry}`));
  console.log(`${width}x${height}`, JSON.stringify(result));
}
await browser.close();
process.exitCode = failures.length ? 1 : 0;
