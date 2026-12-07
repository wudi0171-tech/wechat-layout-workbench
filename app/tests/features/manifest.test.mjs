// D1 独立窗口：manifest 与图标（不做 sw.js）。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { probeImage } from '../../lib/images.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');
const publicDir = path.join(repoRoot, 'app', 'public');
const manifest = JSON.parse(fs.readFileSync(path.join(publicDir, 'manifest.webmanifest'), 'utf8'));

test('manifest：standalone、根路径、无 service worker', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.name, 'InkPress · 排版工作台');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
  assert.equal(fs.existsSync(path.join(publicDir, 'sw.js')), false, '按方案不做 sw.js');
  assert.equal(JSON.stringify(manifest).includes('serviceworker'), false);
});

test('manifest 图标：文件存在、PNG 尺寸与声明一致', async () => {
  for (const icon of manifest.icons) {
    assert.match(icon.type, /^image\/png$/);
    const abs = path.join(publicDir, icon.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(abs), `缺少图标 ${icon.src}`);
    const meta = await probeImage(abs);
    const [w, h] = icon.sizes.split('x').map(Number);
    assert.equal(meta.width, w, `${icon.src} 宽度`);
    assert.equal(meta.height, h, `${icon.src} 高度`);
  }
});