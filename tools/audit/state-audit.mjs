// 依赖 Playwright（不在项目依赖内）：PLAYWRIGHT_MODULE 可设为包名或 playwright/index.mjs 的 file URL。
// BASE/GALLERY_BASE 指向已启动的隔离服务；DOC_ID 为测试文稿；AUDIT_OUT 可覆盖输出目录。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.BASE || 'http://127.0.0.1:5280';
const galleryBase = process.env.GALLERY_BASE || base;
const docId = process.env.DOC_ID || 'armwq3ycw9dln8';
const out = path.resolve(process.env.AUDIT_OUT || path.join(os.tmpdir(), 'gzh-ui-audit-state'));
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
const errors = [];

async function capture(name, url, viewport, action, verify) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (error) => errors.push(`${name}: ${error.message}`));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(`${name}: ${message.text()}`); });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1400);
  if (action) await action(page);
  await page.waitForTimeout(500);
  const result = await verify(page);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(name, JSON.stringify(result));
  await page.close();
  return result;
}

const mobile = { width: 390, height: 844 };
const desktop = { width: 1440, height: 900 };

await capture('import-mobile', `${base}/#/`, mobile, async (page) => {
  await page.evaluate(() => document.querySelector('#home-import-tile').click());
}, async (page) => {
  const result = await page.evaluate(() => {
    const drawer = document.querySelector('#import-drawer');
    const inputs = [...drawer.querySelectorAll('input, select, textarea')].filter((element) => {
      const r = element.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && getComputedStyle(element).display !== 'none';
    });
    const primary = drawer.querySelector('.af-generate-btn');
    const rect = primary.getBoundingClientRect();
    const style = getComputedStyle(drawer.querySelector('.af-style-desc'));
    return {
      visible: !drawer.hidden,
      drawerWidth: drawer.getBoundingClientRect().width,
      viewportWidth: innerWidth,
      inputFonts: inputs.map((element) => ({ id: element.id, font: getComputedStyle(element).fontSize })).filter((entry) => parseFloat(entry.font) < 16),
      descColor: style.color,
      primaryVisible: rect.top >= 0 && rect.bottom <= innerHeight,
      focusInside: drawer.contains(document.activeElement)
    };
  });
  check(result.visible, 'import-mobile: drawer not visible');
  check(result.drawerWidth === result.viewportWidth, 'import-mobile: drawer should fill viewport');
  check(result.inputFonts.length === 0, `import-mobile: inputs below 16px: ${JSON.stringify(result.inputFonts)}`);
  check(result.primaryVisible, 'import-mobile: primary action not visible');
  return result;
});

await capture('palette-mobile', `${base}/#/`, mobile, async (page) => {
  await page.evaluate(() => document.querySelector('#cmdk-btn').click());
}, async (page) => {
  const result = await page.evaluate(() => {
    const palette = document.querySelector('#command-palette');
    const input = document.querySelector('#cmdk-input');
    const rect = palette.getBoundingClientRect();
    return {
      visible: !palette.hidden,
      focused: document.activeElement === input,
      inputFont: getComputedStyle(input).fontSize,
      results: palette.querySelectorAll('.cmdk-item').length,
      withinViewport: rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight
    };
  });
  check(result.visible, 'palette-mobile: palette not visible');
  check(result.focused, 'palette-mobile: input not focused');
  check(parseFloat(result.inputFont) >= 16, 'palette-mobile: input below 16px');
  check(result.results > 0, 'palette-mobile: no results');
  check(result.withinViewport, 'palette-mobile: palette outside viewport');
  return result;
});

await capture('gallery-mobile', `${galleryBase}/#/`, mobile, async (page) => {
  await page.evaluate(() => document.querySelector('#home-gallery-tile').click());
}, async (page) => {
  const result = await page.evaluate(() => {
    const gallery = document.querySelector('#template-gallery');
    const card = gallery.querySelector('.tpl-card');
    const grid = gallery.querySelector('#tpl-gallery-grid');
    const rect = gallery.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    return {
      visible: !gallery.hidden,
      focusedCard: document.activeElement === card,
      cards: gallery.querySelectorAll('.tpl-card').length,
      columns: getComputedStyle(grid).gridTemplateColumns,
      withinViewport: rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight,
      firstCardVisible: cardRect.top >= rect.top && cardRect.bottom <= innerHeight
    };
  });
  check(result.visible, 'gallery-mobile: gallery not visible');
  check(result.focusedCard, 'gallery-mobile: first card not focused');
  check(result.cards >= 10, 'gallery-mobile: template count unexpected');
  check(result.withinViewport, 'gallery-mobile: gallery outside viewport');
  check(result.firstCardVisible, 'gallery-mobile: first card not visible');
  return result;
});

await capture('editor-mobile', `${base}/#/editor/${docId}`, mobile, null, async (page) => {
  const result = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('#view-editor input, #view-editor select, #view-editor textarea')].filter((element) => {
      const r = element.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && getComputedStyle(element).display !== 'none' && getComputedStyle(element).visibility !== 'hidden';
    });
    return {
      inputFonts: inputs.map((element) => ({ id: element.id, font: getComputedStyle(element).fontSize })).filter((entry) => parseFloat(entry.font) < 16),
      inspectorHidden: document.querySelector('#inspector-pane').classList.contains('is-hidden'),
      label: document.querySelector('#toggle-inspector-btn').innerText.trim()
    };
  });
  check(result.inputFonts.length === 0, `editor-mobile: inputs below 16px: ${JSON.stringify(result.inputFonts)}`);
  return result;
});

await capture('editor-inspector-mobile', `${base}/#/editor/${docId}`, mobile, async (page) => {
  await page.evaluate(() => document.querySelector('#toggle-inspector-btn').click());
}, async (page) => {
  const result = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('#inspector-pane input, #inspector-pane select, #inspector-pane textarea')].filter((element) => {
      const r = element.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && getComputedStyle(element).display !== 'none' && getComputedStyle(element).visibility !== 'hidden';
    });
    const pane = document.querySelector('#inspector-pane').getBoundingClientRect();
    return {
      inputFonts: inputs.map((element) => ({ id: element.id, font: getComputedStyle(element).fontSize })).filter((entry) => parseFloat(entry.font) < 16),
      paneWithinViewport: pane.left >= 0 && pane.right <= innerWidth && pane.top >= 0 && pane.bottom <= innerHeight,
      label: document.querySelector('#toggle-inspector-btn').innerText.trim()
    };
  });
  check(result.inputFonts.length === 0, `editor-inspector-mobile: inputs below 16px: ${JSON.stringify(result.inputFonts)}`);
  check(result.paneWithinViewport, 'editor-inspector-mobile: pane outside viewport');
  return result;
});

fs.writeFileSync(path.join(out, 'state-measurements.json'), JSON.stringify({ failures, errors }, null, 2));
console.log(JSON.stringify({ failures, errors }, null, 2));
await browser.close();
process.exitCode = failures.length || errors.length ? 1 : 0;
