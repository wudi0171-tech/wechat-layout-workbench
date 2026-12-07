// A3 回归：组件按分类拆文件后，拼回的组件表与改造前逐字段、逐顺序相同。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { components, COMPONENT_ORDER } from '../lib/ai-components.js';
import { aiComponents, categories } from '../lib/ai-library.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const legacy = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'legacy-components.json'), 'utf8'));
const dir = path.join(here, '..', 'lib', 'components');

test('拼回的组件表保留改造前全部 60 个组件（字段、模板串、顺序一致）', () => {
  assert.ok(components.length >= legacy.length);
  const base = components.slice(0, legacy.length);
  assert.deepEqual(base.map((c) => c.id), legacy.map((c) => c.id));
  assert.deepEqual(JSON.parse(JSON.stringify(base)), legacy);
});

test('ai-library 透出的就是同一份组件表', () => {
  assert.equal(aiComponents, components);
});

test('COMPONENT_ORDER 无重复、无遗漏、无多余', () => {
  assert.equal(new Set(COMPONENT_ORDER).size, COMPONENT_ORDER.length);
  assert.deepEqual([...COMPONENT_ORDER].sort(), components.map((c) => c.id).sort());
});

test('每个分类文件只放本分类的组件，且分类都在 ai-library 的分类表里', async () => {
  const known = new Set(categories.map((c) => c.id));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs'));
  let total = 0;
  for (const f of files) {
    const cat = f.replace(/\.mjs$/, '');
    assert.ok(known.has(cat), `未知分类文件 ${f}`);
    const mod = await import(pathToFileURL(path.join(dir, f)).href);
    for (const c of mod.components) assert.equal(c.categoryId, cat, `${c.id} 放错了文件（应在 ${c.categoryId}.mjs）`);
    total += mod.components.length;
  }
  assert.equal(total, components.length, '分类文件里的组件总数与组件表不一致');
});

test('组件 id 全局唯一', () => {
  assert.equal(new Set(components.map((c) => c.id)).size, components.length);
});
