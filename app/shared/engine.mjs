// 同构渲染引擎（A1）：浏览器与 Node 共用的唯一一份。
// 来源：app/public/app.js §1 原文搬出（2026-11-25，与 app/tests/golden-legacy-engine.mjs 逐字相同），未改任何逻辑。
// 约束：纯函数，不得引用 DOM / window / fetch / localStorage / Node 内置模块（tests/engine-contract 会检查）。
// 浏览器经 /shared/engine.mjs 加载；Node 直接 import。
//
// ============================================================================
// 1. 纯函数排版引擎（预览、单块复制、全文复制、HTML 导出完全复用）
// ============================================================================

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMultiline(value) {
  return escapeHtml(value).replace(/\r?\n/g, '<br />');
}

function sanitizeColor(value, fallback = '#30332e') {
  const str = String(value ?? '').trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(str)) {
    return str;
  }
  if (/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)$/.test(str)) {
    return str;
  }
  return fallback;
}

function sanitizeNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? String(num) : String(fallback);
}

/**
 * 解析章节序号组件对应的素材 ID
 */
export function resolveChapterAssetId(component, params, chapterIndex = []) {
  if (!component?.resolve || component.resolve.kind !== 'chapter') return '';
  const styleKey = component.resolve.styleParam || 'style';
  const numberKey = component.resolve.numberParam || 'number';
  const styleValue = String(params?.[styleKey] ?? '').trim();
  const numValue = String(params?.[numberKey] ?? '').trim();
  if (!styleValue || !numValue || !Array.isArray(chapterIndex)) return '';

  const matched = chapterIndex.find(
    (item) =>
      item.id === styleValue ||
      item.name === styleValue ||
      item.folder === styleValue
  );
  if (!matched || !matched.numbers) return '';
  return matched.numbers[numValue] || matched.numbers[Number(numValue)] || '';
}

/**
 * 解析组件参数中的图片 URL（支持 assetId、章节序号映射、直接 URL、data URI 替换）
 */
export function resolveRawImage(raw, context = {}) {
  const { assetsById = new Map(), dataUriMap = null } = context;
  const v = String(raw ?? '').trim();
  let resolvedUrl = '';
  if (v) resolvedUrl = assetsById.has(v) ? (assetsById.get(v).url || '') : v;
  if (resolvedUrl && dataUriMap && dataUriMap.has(resolvedUrl)) return dataUriMap.get(resolvedUrl);
  return resolvedUrl;
}

export function resolveImageSource(component, params, context = {}) {
  const { chapterIndex = [] } = context;
  let raw = String(params?.image ?? '').trim();
  if (!raw && component?.resolve?.kind === 'chapter') {
    const chapterAssetId = resolveChapterAssetId(component, params, chapterIndex);
    if (chapterAssetId) raw = chapterAssetId;
  }
  return resolveRawImage(raw, context);
}

/**
 * 合并组件默认参数与实例参数
 */
export function mergeComponentParams(component, rawParams = {}) {
  const merged = {};
  for (const def of component?.params || []) {
    merged[def.key] = rawParams[def.key] !== undefined ? rawParams[def.key] : def.default;
  }
  for (const [k, v] of Object.entries(rawParams || {})) {
    if (!(k in merged)) merged[k] = v;
  }
  return merged;
}

/**
 * 设计规范 v1.0：三级阅读密度档位（字号 / 行高 / 字距 / 段距）
 */
export const TYPOGRAPHY_TIERS = {
  A: { label: 'A · 高密理性', bodySize: 15, lineHeight: 1.85, letterSpacing: 0.6, paraGap: 19 },
  B: { label: 'B · 均衡叙事', bodySize: 15, lineHeight: 1.9, letterSpacing: 1.1, paraGap: 21 },
  C: { label: 'C · 舒缓沉浸', bodySize: 15, lineHeight: 1.96, letterSpacing: 1.45, paraGap: 24 }
};
export const WHITESPACE_TIERS = { standard: '24px 18px', immersive: '28px 22px' };

let activeTypography = TYPOGRAPHY_TIERS.B;
let activeWhitespace = 'standard';

export function setRenderGlobals({ density, whitespace } = {}) {
  if (density && TYPOGRAPHY_TIERS[density]) activeTypography = TYPOGRAPHY_TIERS[density];
  if (whitespace && WHITESPACE_TIERS[whitespace]) activeWhitespace = whitespace;
}

function hexToRgba(hex, alpha) {
  let h = String(hex || '').replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (h.length !== 6 || Number.isNaN(n)) return `rgba(140,98,57,${alpha})`;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function formatPairs(raw, kind, v) {
  const lines = String(raw || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const accent = v.accentColor || '#8C6239';
  const border = v.borderColor || '#EADFD2';
  const muted = v.mutedColor || '#8A7E72';
  const ink = v.textColor || '#3E362E';
  return lines.map((line, i) => {
    const m = line.match(/^(.*?)[:：|｜]\s*(.*)$/);
    const label = m ? m[1] : line;
    const rest = m ? m[2] : '';
    const last = i === lines.length - 1;
    if (kind === 'timeline') {
      return `<p style="margin: 0 0 ${last ? 0 : 12}px 0; font-size: 13.5px; color: ${ink}; line-height: 1.8;"><strong style="color: ${accent};">${escapeHtml(label)}｜</strong>${escapeHtml(rest)}</p>`;
    }
    return `<p style="margin: 0 0 ${last ? 0 : 8}px 0; display: flex; justify-content: space-between; gap: 12px; ${last ? '' : `border-bottom: 1px dashed ${border}; padding-bottom: 6px; `}font-size: 13.5px;"><span style="color: ${muted}; flex-shrink: 0;">${escapeHtml(label)}</span><strong style="color: ${ink}; text-align: right;">${escapeHtml(rest)}</strong></p>`;
  }).join('\n  ');
}

function applyHighlights(html, values) {
  const style = values.highlight || 'pen';
  const hc = values.highlightColor || values.accentColor || '#8C6239';
  return html.replace(/==([^=\n]+)==/g, (_, text) => {
    if (style === 'none') return text;
    if (style === 'line') {
      return `<span style="color: ${hc}; font-weight: 600; border-bottom: 1px solid ${hc}; padding-bottom: 2px;">${text}</span>`;
    }
    if (style === 'capsule') {
      return `<span style="background-color: ${hexToRgba(hc, 0.12)}; border: 1px solid ${hexToRgba(hc, 0.35)}; color: ${hc}; font-size: 0.9em; padding: 1px 7px; border-radius: 4px; margin: 0 2px;">${text}</span>`;
    }
    return `<span style="color: ${hc}; font-weight: 600; background: linear-gradient(transparent 60%, ${hexToRgba(hc, 0.32)} 60%); padding: 0 3px;">${text}</span>`;
  });
}

/**
 * 纯函数：将单个组件实例渲染为微信安全内联样式 HTML
 */
export function renderComponentHtml(component, rawParams = {}, context = {}) {
  if (!component || !component.template) {
    return '<section style="margin: 12px 0; padding: 12px; border: 1px dashed #e2ddd0; color: #8a8e84; font-size: 12px;">未知组件</section>';
  }

  const { forExport = false, mode = 'wechat' } = context;
  const params = mergeComponentParams(component, rawParams);
  const paramDefMap = new Map((component.params || []).map((p) => [p.key, p]));
  const resolvedImage = resolveImageSource(component, params, context);

  // 构建解析后的上下文值映射
  const values = {};
  for (const [key, val] of Object.entries(params)) {
    const def = paramDefMap.get(key);
    const type = def?.type || 'text';
    if (type === 'image' || key === 'image') {
      values[key] = key === 'image' ? resolvedImage : resolveRawImage(val, context);
    } else if (type === 'textarea') {
      values[key] = String(val ?? '');
    } else if (type === 'color') {
      values[key] = sanitizeColor(val, def?.default || '#30332e');
    } else if (type === 'number') {
      let num = Number(sanitizeNumber(val, def?.default ?? 0));
      if (def?.globalFallback && num === 0) {
        const typo = context.typography || activeTypography;
        num = typo[def.globalFallback] ?? num;
      }
      values[key] = num;
    } else {
      values[key] = String(val ?? '');
    }
  }

  if (!('image' in values) && resolvedImage) {
    values.image = resolvedImage;
  }

  const typo = context.typography || activeTypography;
  values.gSize = typo.bodySize;
  values.gLH = typo.lineHeight;
  values.gLS = typo.letterSpacing;
  values.gPG = typo.paraGap;
  values.uid = String(context.uid || ('u' + Math.random().toString(36).slice(2, 8)));

  let html = String(mode === 'xhs' && component.xhsTemplate ? component.xhsTemplate : component.template);

  // 处理 {{#if key}}...{{/if}} 条件区块
  const ifRegex = /\{\{#if\s+([a-zA-Z0-9_]+)\}\}([\s\S]*?)\{\{\/if\}\}/g;
  let guard = 0;
  while (ifRegex.test(html) && guard < 10) {
    guard += 1;
    html = html.replace(ifRegex, (_, key, inner) => {
      const v = values[key];
      const hasVal = v !== undefined && v !== null && String(v).trim() !== '';
      return hasVal ? inner : '';
    });
  }

  // 处理 {{#unless key}}...{{/unless}}（无值时渲染）
  const unlessRegex = /\{\{#unless\s+([a-zA-Z0-9_]+)\}\}([\s\S]*?)\{\{\/unless\}\}/g;
  guard = 0;
  while (unlessRegex.test(html) && guard < 10) {
    guard += 1;
    html = html.replace(unlessRegex, (_, key, inner) => {
      const v = values[key];
      const hasVal = v !== undefined && v !== null && String(v).trim() !== '';
      return hasVal ? '' : inner;
    });
  }

  // 替换 {{key}} 占位符
  html = html.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key) => {
    const def = paramDefMap.get(key);
    const type = def?.type || 'text';
    const rawVal = values[key] ?? '';

    if (type === 'image' || key === 'image') {
      return escapeHtml(rawVal);
    }
    if (type === 'textarea') {
      return formatMultiline(rawVal);
    }
    if (type === 'color') {
      return sanitizeColor(rawVal, def?.default || '#30332e');
    }
    if (type === 'number') {
      return sanitizeNumber(rawVal, def?.default ?? 0);
    }
    if (type === 'pairs') {
      return formatPairs(rawVal, 'spec', values);
    }
    if (type === 'timeline') {
      return formatPairs(rawVal, 'timeline', values);
    }
    return escapeHtml(rawVal);
  });

  if (paramDefMap.has('highlight')) {
    html = applyHighlights(html, values);
  }

  // 预览模式下，若组件需要图片但当前尚无图，追加直观的占位提示框
  const needsImage =
    (component.params || []).some((p) => p.type === 'image' && !p.optional) ||
    component.resolve?.kind === 'chapter';
  if (!forExport && needsImage && !resolvedImage) {
    const hintText =
      component.resolve?.kind === 'chapter'
        ? `未在章节索引中找到「${escapeHtml(values.style || '')} · ${escapeHtml(values.number || '')}」，可从右侧拖入动图`
        : '点击右侧素材或拖拽图片至此插入';
    const placeholder = `<section style="margin: 8px 0; padding: 18px 12px; border: 1px dashed #cfc8b6; border-radius: 5px; background-color: #f5f2ea; text-align: center; font-size: 12px; color: #8a8e84; line-height: 1.5;">${hintText}</section>`;
    html = `${placeholder}${html}`;
  }

  // 小红书模式导出时包裹轻卡片容器
  if (forExport && mode === 'xhs') {
    return `<section style="margin: 0 0 18px; padding: 20px 18px; background-color: #ffffff; border: 1px solid #e2ddd0; border-radius: 12px; box-sizing: border-box;">${html}</section>`;
  }

  return html;
}

/**
 * 纯函数：将画布块列表组装为完整微信安全内联样式 HTML 文档片段
 */
export function renderArticleHtml(blocks, componentsById, context = {}) {
  const { mode = 'wechat' } = context;
  const renderedBlocks = (blocks || [])
    .map((block, idx) => {
      const comp = componentsById.get(block.componentId);
      return renderComponentHtml(comp, block.params, { ...context, uid: block.uid || `b${idx}` });
    })
    .join('\n');

  const whitespace = context.whitespace || activeWhitespace;
  const containerBg = mode === 'xhs' ? '#f5f2ea' : 'transparent';
  const containerPad = mode === 'xhs' ? '16px 14px' : (WHITESPACE_TIERS[whitespace] || WHITESPACE_TIERS.standard);
  const maxWidth = mode === 'xhs' ? '420px' : '677px';

  return `<section style="max-width: ${maxWidth}; margin: 0 auto; padding: ${containerPad}; background-color: ${containerBg}; color: #30332e; font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif; box-sizing: border-box;">\n${renderedBlocks}\n</section>`;
}


// 原先只在 app.js 内部使用的工具函数，一并导出供前端与 features 复用
export { escapeHtml, formatMultiline, sanitizeColor, sanitizeNumber, hexToRgba, formatPairs, applyHighlights };
