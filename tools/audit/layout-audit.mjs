// 依赖 Playwright（不在项目依赖内）：PLAYWRIGHT_MODULE 可设为包名或 playwright/index.mjs 的 file URL。
// BASE 指向已启动的隔离服务；AUDIT_OUT 可覆盖输出目录（默认写入系统临时目录）。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.BASE || 'http://127.0.0.1:5278';
const out = path.resolve(process.env.AUDIT_OUT || path.join(os.tmpdir(), 'gzh-ui-audit-layout'));
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

const selectors = {
  home: ['.topbar', '.home-greeting', '.home-date-rail', '.home-continue', '.continue-title', '.story-meta', '.story-quote', '.continue-actions', '.home-photo-img', '.home-proof', '.home-photo-cap', '.home-new-row', '.home-recent', '.home-section-head', '.home-recent-grid', '.home-tools'],
  docs: ['.topbar', '.docs-header', '.docs-title-wrap', '.docs-toolbar', '.docs-grid', '.docs-trash'],
  editor: ['.topbar', '.workbench-subbar', '.subbar-left', '.subbar-right', '.workspace', '.panel-left', '.panel-center', '.panel-right', '.canvas-toolbar', '.canvas-meta', '.canvas-toolbar-actions']
};

const results = [];
for (const [width, height] of [[1440, 900], [1280, 800], [1920, 1080], [390, 844]]) {
  await page.setViewportSize({ width, height });
  for (const view of ['home', 'docs', 'editor']) {
    const hash = view === 'editor' ? '#/editor/armwq3ycw9dln8' : `#/${view === 'home' ? '' : view}`;
    await page.goto(`${base}/${hash}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    await page.waitForFunction((view) => {
      if (view === 'home') return !!document.querySelector('.continue-title, .home-empty-title');
      if (view === 'docs') return document.querySelectorAll('#archive-grid .doc-card').length > 0;
      return document.querySelectorAll('#canvas-blocks .canvas-block').length > 0;
    }, view, { timeout: 30000 });
    await page.waitForTimeout(800);

    const measurement = await page.evaluate(({ view, selectors }) => {
      const round = (value) => Math.round(value * 10) / 10;
      const rect = (element) => {
        const r = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return { x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height), right: round(r.right), bottom: round(r.bottom), display: style.display, visibility: style.visibility, opacity: style.opacity, overflowX: style.overflowX, overflowY: style.overflowY };
      };
      const visible = (element) => {
        const r = element.getBoundingClientRect();
        const s = getComputedStyle(element);
        return r.width > 1 && r.height > 1 && s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.01;
      };
      const textRects = (element) => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const ranges = [];
        let node;
        while ((node = walker.nextNode())) {
          if (!node.textContent.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const r of range.getClientRects()) {
            if (r.width > 1 && r.height > 1) ranges.push({ x: round(r.x), y: round(r.y), right: round(r.right), bottom: round(r.bottom) });
          }
        }
        return ranges;
      };
      const label = (element) => `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${typeof element.className === 'string' && element.className ? `.${element.className.trim().split(/\s+/).join('.')}` : ''}`;
      const intersects = (a, b, tolerance = 1) => a.x < b.right - tolerance && a.right > b.x + tolerance && a.y < b.bottom - tolerance && a.bottom > b.y + tolerance;
      const elements = selectors[view].map((selector) => document.querySelector(selector)).filter(Boolean).filter(visible);
      const collisions = [];
      for (let i = 0; i < elements.length; i += 1) {
        for (let j = i + 1; j < elements.length; j += 1) {
          const a = elements[i];
          const b = elements[j];
          if (a.contains(b) || b.contains(a)) continue;
          if (a.closest('.home-proof') && b.closest('.home-photo')) continue;
          if (b.closest('.home-proof') && a.closest('.home-photo')) continue;
          if (a.closest('.home-recent-grid') && b.closest('.home-recent-grid')) continue;
          if (b.closest('.home-recent-grid') && a.closest('.home-recent-grid')) continue;
          const ra = rect(a);
          const rb = rect(b);
          const aProof = a.matches('.home-proof');
          const bProof = b.matches('.home-proof');
          if (aProof || bProof) {
            const proof = aProof ? a : b;
            const other = aProof ? b : a;
            const proofRect = rect(proof);
            const overlapsText = textRects(other).some((textRect) => intersects(proofRect, textRect));
            if (overlapsText) collisions.push({ a: label(a), b: label(b), aRect: ra, bRect: rb });
            continue;
          }
          if (intersects(ra, rb)) collisions.push({ a: label(a), b: label(b), aRect: ra, bRect: rb });
        }
      }

      const interactive = [...document.querySelectorAll('button, a[href], input, select')].filter(visible).filter((element) => !element.disabled && getComputedStyle(element).pointerEvents !== 'none');
      const blocked = [];
      for (const element of interactive) {
        const r = element.getBoundingClientRect();
        if (r.right < 0 || r.left > innerWidth || r.bottom < 48 || r.top > innerHeight) continue;
        const x = Math.max(0, Math.min(innerWidth - 1, r.x + r.width / 2));
        const y = Math.max(0, Math.min(innerHeight - 1, r.y + r.height / 2));
        const hit = document.elementFromPoint(x, y);
        if (hit && !element.contains(hit) && !hit.contains(element)) {
          blocked.push({ element: label(element), text: element.textContent?.trim().slice(0, 30), hit: label(hit), hitText: hit.textContent?.trim().slice(0, 30) });
        }
      }

      const textOverflow = [...document.querySelectorAll('body *')].filter(visible).filter((element) => {
        if (element.children.length > 0 || !element.textContent?.trim()) return false;
        const s = getComputedStyle(element);
        return element.scrollWidth > element.clientWidth + 2 && s.textOverflow !== 'ellipsis' && s.overflowX !== 'auto' && s.overflowX !== 'scroll';
      }).map((element) => ({ element: label(element), text: element.textContent.trim().slice(0, 50), client: element.clientWidth, scroll: element.scrollWidth }));

      const home = document.querySelector('#view-home');
      const docs = document.querySelector('#view-docs');
      const active = view === 'home' ? home : view === 'docs' ? docs : document.querySelector('#view-editor');
      const sections = selectors[view].map((selector) => document.querySelector(selector)).filter(Boolean).map((element) => ({ selector: element.id ? `#${element.id}` : `.${String(element.className).trim().split(/\s+/).join('.')}`, rect: rect(element) })).filter((entry) => entry.rect.display !== 'none');
      return {
        viewport: { width: innerWidth, height: innerHeight },
        horizontalOverflow: document.documentElement.scrollWidth > innerWidth + 2,
        activeScroll: active ? { clientHeight: active.clientHeight, scrollHeight: active.scrollHeight, clientWidth: active.clientWidth, scrollWidth: active.scrollWidth } : null,
        sections,
        collisions,
        blocked,
        textOverflow,
        counts: {
          visibleButtons: interactive.filter((element) => element.tagName === 'BUTTON').length,
          visibleText: [...document.querySelectorAll('body *')].filter(visible).filter((element) => element.children.length === 0 && element.textContent?.trim()).length
        }
      };
    }, { view, selectors });

    const name = `${view}-${width}x${height}`;
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    if (measurement.collisions.length || measurement.blocked.length) {
      await page.evaluate(({ collisions, blocked }) => {
        document.querySelectorAll('[data-audit-box]').forEach((element) => element.remove());
        const colors = ['#e5484d', '#f76b15'];
        const draw = (selector, color, index) => {
          const element = document.querySelector(selector);
          if (!element) return;
          const r = element.getBoundingClientRect();
          const box = document.createElement('div');
          box.dataset.auditBox = String(index);
          Object.assign(box.style, { position: 'fixed', left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px`, border: `2px solid ${color}`, zIndex: '9999', pointerEvents: 'none' });
          document.body.appendChild(box);
        };
        collisions.forEach((entry, index) => { draw(entry.a, colors[0], index); draw(entry.b, colors[0], index); });
        blocked.forEach((entry, index) => { draw(entry.element, colors[1], index); });
      }, measurement);
      await page.screenshot({ path: path.join(out, `${name}-marked.png`) });
    }
    results.push({ name, ...measurement });
  }
}

fs.writeFileSync(path.join(out, 'measurements.json'), JSON.stringify({ base, errors, results }, null, 2));
const failures = results.flatMap((result) => [
  ...result.collisions.map((entry) => `${result.name}: collision ${entry.a} / ${entry.b}`),
  ...result.blocked.map((entry) => `${result.name}: blocked ${entry.element} by ${entry.hit}`),
  ...(result.horizontalOverflow ? [`${result.name}: horizontal overflow`] : []),
  ...result.textOverflow.map((entry) => `${result.name}: text overflow ${entry.element}`)
]);
console.log(JSON.stringify({ errors, failures, summary: results.map(({ name, collisions, blocked, textOverflow, horizontalOverflow, activeScroll }) => ({ name, collisions: collisions.length, blocked: blocked.length, textOverflow: textOverflow.length, horizontalOverflow, activeScroll })) }, null, 2));
await browser.close();
process.exitCode = failures.length ? 1 : 0;
