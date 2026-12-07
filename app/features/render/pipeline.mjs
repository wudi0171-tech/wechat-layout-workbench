// D3 渲染管线：导入结果 → 同构引擎；素材内嵌为 data URI（CLI 与预览服务共用）。
// 只调用 shared/engine.mjs，不复制渲染逻辑。
import { renderArticleHtml, renderComponentHtml, resolveChapterAssetId } from '../../shared/engine.mjs';
import { WECHAT_IMAGE_MAX_BYTES } from '../lint/limits.mjs';

export function collectAssetIds(blocks, { componentsById, assetsById, chapterIndex = [] } = {}) {
  const ids = new Set();
  for (const block of blocks || []) {
    for (const value of Object.values(block?.params || {})) {
      if (typeof value === 'string' && assetsById?.has(value)) ids.add(value);
    }
    const comp = componentsById?.get(block?.componentId);
    if (comp?.resolve?.kind === 'chapter') {
      const id = resolveChapterAssetId(comp, block.params, chapterIndex);
      if (id) ids.add(id);
    }
  }
  return ids;
}

export function buildDataUriMap(ids, { resolveMedia, readFile, maxInlineBytes = WECHAT_IMAGE_MAX_BYTES } = {}) {
  const dataUriMap = new Map();
  const warnings = [];
  for (const id of ids || []) {
    const media = resolveMedia?.(id);
    if (!media) {
      warnings.push(`素材 ${id} 未找到，已跳过内嵌`);
      continue;
    }
    let buffer;
    try {
      buffer = readFile(media.abs);
    } catch {
      warnings.push(`素材 ${id} 读取失败，已跳过内嵌`);
      continue;
    }
    const size = buffer.byteLength ?? buffer.length ?? 0;
    if (size > maxInlineBytes) {
      warnings.push(`素材 ${id} ${(size / 1024 / 1024).toFixed(1)}M，超过 ${(maxInlineBytes / 1024 / 1024).toFixed(0)}M 内嵌阈值，仍写入（输出会很大）`);
    }
    dataUriMap.set('/media/' + id, `data:${media.mime || 'application/octet-stream'};base64,${buffer.toString('base64')}`);
  }
  return { dataUriMap, warnings };
}

export function renderImportedDoc(blocks, { componentsById, assetsById, chapterIndex = [], mode = 'wechat', dataUriMap = null } = {}) {
  const ctx = { assetsById, chapterIndex, dataUriMap, forExport: true, mode };
  const renderedBlocks = (blocks || []).map((block, i) =>
    renderComponentHtml(componentsById?.get(block.componentId), block.params, { ...ctx, uid: block.uid || `b${i}` })
  );
  const html = renderArticleHtml(blocks || [], componentsById, ctx);
  return { html, blocks: renderedBlocks };
}