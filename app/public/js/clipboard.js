// InkPress · 排版工作台 — 前端模块 clipboard.js（A7 · 2026-11-25：由 app.js 按段原文拆出，逻辑未改）
import { escapeHtml, renderArticleHtml, renderComponentHtml } from '../shared/engine.mjs';
import { $, buildEmbeddedDataUriMap, cloneBlocks, dom, showToast, state } from './core.js';
import { featureHooks } from './features-api.js';

// ============================================================================
// 4. 复制与导出
// ============================================================================

export function htmlToPlainText(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return (tmp.textContent || tmp.innerText || '').replace(/\n{3,}/g, '\n\n').trim();
}

export async function writeRichHtmlToClipboard(html) {
  const plainText = htmlToPlainText(html);

  if (navigator.clipboard && typeof window.ClipboardItem !== 'undefined') {
    try {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' })
      });
      await navigator.clipboard.write([item]);
      return true;
    } catch (err) {
      console.warn('ClipboardItem 写入失败，尝试 execCommand 兜底:', err);
    }
  }

  // 兜底：离屏选区 + execCommand('copy')
  const sandbox = document.createElement('div');
  sandbox.contentEditable = 'true';
  sandbox.style.position = 'fixed';
  sandbox.style.left = '-99999px';
  sandbox.style.top = '0';
  sandbox.style.opacity = '0';
  sandbox.innerHTML = html;
  document.body.appendChild(sandbox);

  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(sandbox);
  selection.removeAllRanges();
  selection.addRange(range);

  let ok = false;
  try {
    ok = document.execCommand('copy');
  } finally {
    selection.removeAllRanges();
    sandbox.remove();
  }
  return ok;
}

export async function copySingleBlock(componentId, customParams) {
  const comp = state.componentsById.get(componentId);
  if (!comp) return;
  try {
    const pseudoBlock = { componentId, params: customParams };
    const dataUriMap = await buildEmbeddedDataUriMap([pseudoBlock]);
    const html = renderComponentHtml(comp, customParams, {
      assetsById: state.allAssetsById,
      chapterIndex: state.chapterIndex,
      dataUriMap,
      forExport: true,
      mode: state.mode
    });
    const ok = await writeRichHtmlToClipboard(html);
    if (ok) {
      showToast(`已复制「${comp.name}」富文本，可直接粘贴至编辑器`, 'success');
    } else {
      showToast('剪贴板权限受限，请尝试导出 HTML', 'error');
    }
  } catch (err) {
    showToast(`复制失败：${err.message}`, 'error');
  }
}

export async function copyFullArticle() {
  // M2 · C1：复制永远是「当前文稿」（一键排版不再有独立的第二份画布）
  const targetBlocks = state.blocks;
  const targetMode = state.mode;

  if (targetBlocks.length === 0) {
    showToast('当前画布为空，请先加入或生成组件', 'error');
    return;
  }

  // 功能扩展：复制前钩子（例如发布前体检）。任一钩子返回 false 即取消复制；钩子出错不阻塞复制。
  for (const hook of featureHooks.beforeCopy) {
    try {
      if ((await hook({ blocks: cloneBlocks(targetBlocks), mode: targetMode })) === false) return;
    } catch (err) {
      console.warn('[features] beforeCopy 钩子出错，已跳过：', err);
    }
  }

  const prevLabel = dom.copyAllBtn.textContent;
  dom.copyAllBtn.disabled = true;
  dom.copyAllBtn.textContent = '正在内嵌图片…';

  try {
    const dataUriMap = await buildEmbeddedDataUriMap(targetBlocks);
    const html = renderArticleHtml(targetBlocks, state.componentsById, {
      assetsById: state.allAssetsById,
      chapterIndex: state.chapterIndex,
      dataUriMap,
      forExport: true,
      mode: targetMode
    });
    const ok = await writeRichHtmlToClipboard(html);
    if (ok) {
      showToast('已复制全文富文本（图片已内嵌），请前往公众号后台 Ctrl+V 粘贴', 'success');
    } else {
      showToast('浏览器阻止了剪贴板写入，请使用「导出 HTML」', 'error');
    }
  } catch (err) {
    showToast(`复制失败：${err.message}`, 'error');
  } finally {
    dom.copyAllBtn.disabled = false;
    dom.copyAllBtn.textContent = prevLabel;
  }
}

export async function exportHtmlFile() {
  if (state.blocks.length === 0) {
    showToast('画布为空，暂无可导出内容', 'error');
    return;
  }
  const prevLabel = dom.exportHtmlBtn.textContent;
  dom.exportHtmlBtn.disabled = true;
  dom.exportHtmlBtn.textContent = '打包中…';

  try {
    const dataUriMap = await buildEmbeddedDataUriMap(state.blocks);
    const bodyHtml = renderArticleHtml(state.blocks, state.componentsById, {
      assetsById: state.allAssetsById,
      chapterIndex: state.chapterIndex,
      dataUriMap,
      forExport: true,
      mode: state.mode
    });
    const fullDoc = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(state.brand.name)} - 导出稿件</title>
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f5f2ea;">
${bodyHtml}
</body>
</html>`;

    const blob = new Blob([fullDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    link.download = `inkpress-${state.mode}-${stamp}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('已导出独立 HTML 文件（含内嵌图片）', 'success');
  } catch (err) {
    showToast(`导出失败：${err.message}`, 'error');
  } finally {
    dom.exportHtmlBtn.disabled = false;
    dom.exportHtmlBtn.textContent = prevLabel;
  }
}
