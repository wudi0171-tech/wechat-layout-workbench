// 依赖 Playwright（不在项目依赖内）：PLAYWRIGHT_MODULE 可设为包名或 playwright/index.mjs 的 file URL。
// BASE 指向已启动且已加载测试文稿的隔离服务；IDS 为逗号分隔文稿 id；CSS_REF 指定对照版本（默认 HEAD）。
import { execFileSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.BASE || 'http://127.0.0.1:5278';
const cssRef = process.env.CSS_REF || 'HEAD';
const splitCssFiles = ['tokens.css', 'base.css', 'layout.css', 'components.css', 'views-home.css', 'views-docs.css', 'views-editor.css', 'drawer.css'];
let baselineCss = '';
try {
  baselineCss = execFileSync('git', ['show', `${cssRef}:app/public/css/styles.css`], { encoding: 'utf8' });
} catch {
  baselineCss = splitCssFiles.map((file) => execFileSync('git', ['show', `${cssRef}:app/public/css/${file}`], { encoding: 'utf8' })).join('\n');
}
const ids = (process.env.IDS || 'armwq3ycw9dln8,armwq3jhs4z0jp,armwq3n2vicfby').split(',').filter(Boolean);
const browser = await chromium.launch({ headless: true });
const results = [];
for (const width of [1440, 375]) {
  const page = await browser.newPage({ viewport: { width, height: width === 375 ? 812 : 900 } });
  const errors = [];
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', (error) => errors.push(error.message));
  for (const id of ids) {
    await page.goto(`${base}/#/editor/${id}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelectorAll('#canvas-blocks .block-render-inner').length > 0, null, { timeout: 60000 });
    await page.waitForTimeout(1000);
    await page.evaluate(() => {
      document.querySelectorAll('svg').forEach((svg) => { try { svg.pauseAnimations(); } catch {} });
      for (const animation of document.getAnimations()) {
        const timing = animation.effect?.getTiming?.() || {};
        if (timing.iterations === Infinity) { animation.pause(); animation.currentTime = 0; }
        else { try { animation.finish(); } catch {} }
      }
    });
    const snapshot = () => page.evaluate(() => {
      const roots = [...document.querySelectorAll('#canvas-blocks .block-render-inner')];
      const elements = roots.flatMap((root) => [root, ...root.querySelectorAll('*')]);
      const values = [];
      for (const element of elements) {
        for (const pseudo of [null, '::before', '::after']) {
          const style = getComputedStyle(element, pseudo);
          if (pseudo && (style.content === 'none' || style.content === 'normal')) { values.push(null); continue; }
          const item = {};
          for (let i = 0; i < style.length; i += 1) {
            const property = style[i];
            if (!property.startsWith('--')) item[property] = style.getPropertyValue(property);
          }
          values.push(item);
        }
      }
      return { values, labels: elements.map((element) => element.tagName.toLowerCase()) };
    });
    await page.evaluate(() => {
      document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => { link.disabled = true; });
      if (!document.getElementById('__baseline_css')) {
        const style = document.createElement('style');
        style.id = '__baseline_css';
        document.head.appendChild(style);
      }
    });
    await page.addStyleTag({ content: baselineCss });
    await page.waitForTimeout(350);
    const before = await snapshot();
    await page.evaluate(() => {
      document.getElementById('__baseline_css')?.remove();
      document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => { link.disabled = false; });
    });
    await page.waitForTimeout(350);
    const after = await snapshot();
    const diffs = [];
    for (let i = 0; i < before.values.length; i += 1) {
      const a = before.values[i];
      const b = after.values[i];
      if (!a || !b) {
        if (a !== b) diffs.push({ element: before.labels[Math.floor(i / 3)], property: 'pseudo', before: !!a, after: !!b });
        continue;
      }
      for (const property of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (a[property] !== b[property]) diffs.push({ element: before.labels[Math.floor(i / 3)], property, before: a[property], after: b[property] });
      }
    }
    results.push({ width, id, elements: before.labels.length, diffCount: diffs.length, sample: diffs.slice(0, 8) });
    console.log(`${width}px ${id}: ${before.labels.length} elements, ${diffs.length} diffs`);
  }
  results.push(...errors.map((error) => ({ width, error })));
  await page.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 2));
process.exitCode = results.some((result) => result.diffCount || result.error) ? 1 : 0;
