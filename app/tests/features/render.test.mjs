// D3 渲染管线：收集素材 id、内嵌 data URI、用同构引擎渲染文档。
import test from 'node:test';
import assert from 'node:assert/strict';
import { aiComponents } from '../../lib/ai-library.mjs';
import { collectAssetIds, buildDataUriMap, renderImportedDoc } from '../../features/render/pipeline.mjs';

const componentsById = new Map(aiComponents.map((c) => [c.id, c]));

test('collectAssetIds：图片参数与章节解析都能收集到素材 id', () => {
  const blocks = [
    { uid: 'u0', componentId: 'pure-image', params: { image: 'a1' } },
    { uid: 'u1', componentId: 'dual-image-grid', params: { imageLeft: 'a2', imageRight: 'unknown' } },
    { uid: 'u2', componentId: 'chapter-gif', params: { style: 'quiet_serif', number: '1' } },
  ];
  const assetsById = new Map([['a1', {}], ['a2', {}], ['c9', {}]]);
  const chapterIndex = [{ id: 'quiet_serif', numbers: { 1: 'c9' } }];
  const ids = collectAssetIds(blocks, { componentsById, assetsById, chapterIndex });
  assert.deepEqual([...ids].sort(), ['a1', 'a2', 'c9']);
});

test('buildDataUriMap：mime + base64，缺失素材与超大素材只给警告', () => {
  const files = {
    '/x/a.png': Buffer.from('abc'),
    '/x/big.gif': { byteLength: 11 * 1024 * 1024, toString: () => 'BIG' },
  };
  const requests = [];
  const { dataUriMap, warnings } = buildDataUriMap(['a', 'big', 'missing'], {
    resolveMedia: (id) => {
      requests.push(id);
      if (id === 'missing') return null;
      return { abs: '/x/' + (id === 'a' ? 'a.png' : 'big.gif'), mime: id === 'a' ? 'image/png' : 'image/gif' };
    },
    readFile: (abs) => files[abs],
    maxInlineBytes: 10 * 1024 * 1024,
  });
  assert.equal(dataUriMap.get('/media/a'), 'data:image/png;base64,YWJj');
  assert.ok(dataUriMap.get('/media/big').startsWith('data:image/gif;base64,'));
  assert.equal(dataUriMap.has('/media/missing'), false);
  assert.equal(warnings.length, 2);
  assert.ok(warnings.some((w) => w.includes('超过')));
  assert.ok(warnings.some((w) => w.includes('未找到')));
  assert.deepEqual(requests, ['a', 'big', 'missing']);
});

test('renderImportedDoc：整篇用引擎渲染，dataUriMap 生效、xhs 容器 420', () => {
  const blocks = [{ uid: 'u0', componentId: 'pure-image', params: { image: 'a1', caption: '图' } }];
  const assetsById = new Map([['a1', { url: '/media/a1' }]]);
  const dataUriMap = new Map([['/media/a1', 'data:image/png;base64,YWJj']]);
  const wechat = renderImportedDoc(blocks, { componentsById, assetsById, chapterIndex: [], mode: 'wechat', dataUriMap });
  assert.equal(wechat.blocks.length, 1);
  assert.ok(wechat.html.includes('data:image/png;base64,YWJj'));
  assert.equal(wechat.html.includes('/media/a1'), false);
  assert.ok(wechat.html.includes('max-width: 677px'));
  const xhs = renderImportedDoc(blocks, { componentsById, assetsById, chapterIndex: [], mode: 'xhs', dataUriMap });
  assert.ok(xhs.html.includes('max-width: 420px'));
});