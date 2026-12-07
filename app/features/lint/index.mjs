// B1 发布前体检：纯逻辑，不依赖 DOM/引擎。
// 规则按 mode 分组：xhs 模式关闭微信专属规则（position/var()/foreignObject/外链/渐变/数值上限），
// 保留安全规则（script/iframe/form/on*/javascript:/style/link）、图片 src、SVG id 与结构检查。
// 3:4 分页溢出仅留接口，分页实现在 C 阶段。
import { scanTags, scanTagsWithAttrs, styleDecls, htmlToText } from './html-scan.mjs';
import { contrastRatio, invertHex, darkModeContrast, relativeLuminance } from './contrast.mjs';
import {
  WECHAT_IMAGE_MAX_BYTES,
  WECHAT_CONTENT_MAX_CHARS,
  WECHAT_CONTENT_MAX_BYTES,
  GIF_MAX_BYTES,
  TOTAL_IMAGE_MAX_BYTES,
  DARK_CONTRAST_MIN,
} from './limits.mjs';

export { contrastRatio, invertHex, darkModeContrast, relativeLuminance };

const BOTH = ['wechat', 'xhs'];
const WECHAT = ['wechat'];

export const RULES = [
  { id: 'script-tag', level: 'error', modes: BOTH, desc: '<script> 会被平台清洗，可能导致正文截断' },
  { id: 'iframe-tag', level: 'error', modes: BOTH, desc: '<iframe> 不被允许' },
  { id: 'form-tag', level: 'error', modes: BOTH, desc: '<form> 不被允许' },
  { id: 'inline-event-handler', level: 'error', modes: BOTH, desc: 'on*= 内联事件属性会被清洗' },
  { id: 'javascript-url', level: 'error', modes: BOTH, desc: 'javascript: 伪协议不安全' },
  { id: 'style-tag', level: 'error', modes: BOTH, desc: '<style> 标签不被允许，只支持内联样式' },
  { id: 'link-tag', level: 'error', modes: BOTH, desc: '<link> 外链样式/资源会被清洗' },
  { id: 'image-src', level: 'error', modes: BOTH, desc: '图片 src 为空、指向本机、相对路径或裸素材 id，粘贴后必然裂图' },
  { id: 'svg-id-duplicate', level: 'error', modes: BOTH, desc: '整篇文档内 id 重复会导致 SMIL 触发与 url(#id) 互相覆盖' },
  { id: 'class-attr', level: 'warn', modes: BOTH, desc: '引擎不输出 class，出现即说明混入了外来内容' },
  { id: 'position-fixed', level: 'warn', modes: WECHAT, desc: 'position: fixed/absolute 在微信正文里不稳定' },
  { id: 'css-var', level: 'warn', modes: WECHAT, desc: 'CSS 变量在微信编辑器中会被清洗' },
  { id: 'foreign-object', level: 'warn', modes: WECHAT, desc: '<foreignObject> 在微信 SVG 清洗中表现未查证' },
  { id: 'external-link', level: 'warn', modes: WECHAT, desc: '非 mp.weixin 域的外链可能被清洗（行为未查证）' },
  { id: 'gradient-fallback', level: 'warn', modes: WECHAT, desc: '渐变没有纯色兜底，暗黑模式会触发 darkmode-no-gradient 警示' },
  { id: 'gradient-dark-contrast', level: 'warn', modes: WECHAT, desc: '渐变兜底色反色后对比度不足' },
  { id: 'image-size', level: 'error', modes: WECHAT, desc: '单图超过官方素材库上限 10M' },
  { id: 'gif-size', level: 'warn', modes: WECHAT, desc: 'GIF 超过 10M；编辑器粘贴路径的单独上限未查证' },
  { id: 'total-size', level: 'warn', modes: WECHAT, desc: '正文图片总体积超过内部目标 3M（未查证平台上限）' },
  { id: 'content-chars', level: 'warn', modes: WECHAT, desc: '仅 draft-api 目标检查 HTML 是否超过草稿 content 上限 2 万字符 / 1M；粘贴场景关闭，计数剔除 data URI 载荷' },
  { id: 'empty-block', level: 'warn', modes: BOTH, desc: '空块（渲染后既无文字也无图片/SVG）' },
  { id: 'first-block-not-heading', level: 'warn', modes: BOTH, desc: '首块不是标题类组件' },
  { id: 'consecutive-dividers', level: 'warn', modes: BOTH, desc: '连续两个分隔块' },
  { id: 'uid-duplicate', level: 'warn', modes: BOTH, desc: '块 uid 重复' },
  { id: 'xhs-page-overflow', level: 'warn', modes: ['xhs'], desc: '小红书卡片高度超过 3:4 分页比例' },
];

const RULE_LEVEL = new Map(RULES.map((r) => [r.id, r.level]));
const RULE_MODES = new Map(RULES.map((r) => [r.id, r.modes]));

const DOC_WIDE_RULES = new Set(['svg-id-duplicate', 'total-size', 'content-chars']);
const HEADING_LIKE = new Set([
  'title-card', 'image-hero-card', 'axis-title', 'digest-masthead',
  'capsule-badge', 'seal-badge', 'linen-card', 'outro-question', 'section-heading',
]);

const TEXT_ENCODER = new TextEncoder(); // 浏览器与 Node 通用，体检弹窗可直接跑

function makeIssue(rule, message, fix) {
  const issue = { level: RULE_LEVEL.get(rule) || 'warn', rule, message };
  if (fix) issue.fix = fix;
  return issue;
}

function snippet(value, max = 60) {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max) + '…' : s;
}

function isEnabled(rule, mode) {
  return RULE_MODES.get(rule).includes(mode);
}

function isBadImageSrc(src, assetsById) {
  const v = String(src ?? '').trim();
  if (!v) return true;
  if (/^data:image\//i.test(v)) return false;
  const media = /^\/media\/([\w-]+)$/.exec(v);
  if (media) return !assetsById.has(media[1]); // 已登记的素材：浏览器内嵌/CLI 内嵌都能取到
  if (/^https?:\/\//i.test(v)) {
    try {
      const host = new URL(v).hostname.toLowerCase();
      return host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1' || host.endsWith('.localhost');
    } catch {
      return true;
    }
  }
  if (v.startsWith('//')) return false;
  return true;
}

function linkHost(href) {
  const v = String(href ?? '').trim();
  try {
    if (/^https?:\/\//i.test(v)) return new URL(v).hostname.toLowerCase();
    if (v.startsWith('//')) return new URL('https:' + v).hostname.toLowerCase();
  } catch {
    return '';
  }
  return '';
}

const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g;

function firstOpaqueColor(value) {
  const colors = String(value ?? '').match(COLOR_RE) || [];
  for (const c of colors) {
    if (/^#[0-9a-fA-F]{3}$|^#[0-9a-fA-F]{6}$/.test(c)) return c;
    if (/^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/.test(c)) return c;
  }
  return null;
}

function fallbackColorAfter(decls, fromIndex) {
  for (let i = fromIndex + 1; i < decls.length; i += 1) {
    if (decls[i].prop !== 'background-color') continue;
    const color = firstOpaqueColor(decls[i].value);
    if (color) return color;
  }
  return null;
}

function anySolidBackground(decls) {
  for (const d of decls) {
    if ((d.prop === 'background' || d.prop === 'background-color') && !/gradient\(/i.test(d.value)) {
      const color = firstOpaqueColor(d.value);
      if (color) return color;
    }
  }
  return null;
}

function gradientStops(decls) {
  const stops = [];
  for (const d of decls) {
    if (d.prop !== 'background' && d.prop !== 'background-image') continue;
    if (!/(linear|radial)-gradient\(/i.test(d.value)) continue;
    const colors = d.value.match(COLOR_RE) || [];
    for (const c of colors) {
      const opaque = firstOpaqueColor(c);
      if (opaque) stops.push(opaque);
    }
  }
  return stops;
}

function toHexColor(c) {
  if (/^#[0-9a-fA-F]{3}$/.test(c)) return '#' + c.slice(1).split('').map((x) => x + x).join('');
  if (/^#[0-9a-fA-F]{6}$/.test(c)) return c;
  const m = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(c);
  if (m) return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
  return null;
}

function stripDataUriPayloads(html) {
  return String(html ?? '').replace(/data:[^;,"')\s]+;base64,[A-Za-z0-9+/=]+/gi, 'data:;base64,');
}

function imageSizeInfo(src, assetsById) {
  if (assetsById.has(src)) {
    const asset = assetsById.get(src) || {};
    let size = Number(asset.bytes); // store/seed 的实际字段
    if (!Number.isFinite(size)) size = Number(asset.size); // 兼容历史数据
    return { known: Number.isFinite(size) && size > 0, size: Number.isFinite(size) ? size : 0, type: String(asset.type || '') };
  }
  const m = /^data:image\/([a-z0-9.+-]+);base64,([\s\S]+)$/i.exec(String(src ?? ''));
  if (m) {
    const b64 = m[2].replace(/\s+/g, '');
    const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
    return { known: true, size: Math.max(0, Math.floor((b64.length * 3) / 4) - pad), type: 'image/' + m[1].toLowerCase() };
  }
  return { known: false, size: 0, type: '' };
}

function isGifSource(src, type) {
  return /^image\/gif$/i.test(type) || /^data:image\/gif/i.test(String(src ?? '')) || /\.gif(?:[?#]|$)/i.test(String(src ?? ''));
}

// ---------------------------------------------------------------------------
// 单段 HTML 体检（整篇或单块均可）
// ---------------------------------------------------------------------------
export function lintHtml(html, options = {}) {
  const text = String(html ?? '');
  const mode = options.mode === 'xhs' ? 'xhs' : 'wechat';
  const assetsById = options.assetsById instanceof Map ? options.assetsById : new Map();
  const issues = [];

  const tags = scanTagsWithAttrs(text);
  const ids = [];
  let knownImageBytes = 0;

  for (const tag of tags) {
    const { name, attrs } = tag;

    if (name === 'script') issues.push(makeIssue('script-tag', '出现 <script>，请删除脚本', '删除脚本标签，只保留内联样式'));
    if (name === 'iframe') issues.push(makeIssue('iframe-tag', '出现 <iframe>，微信不允许内嵌页面', '改为链接或封面图'));
    if (name === 'form') issues.push(makeIssue('form-tag', '出现 <form>，微信不允许表单', '改为纯文本呈现'));
    if (name === 'style') issues.push(makeIssue('style-tag', '出现 <style> 标签，只支持内联样式', '把样式写回 style 属性'));
    if (name === 'link') issues.push(makeIssue('link-tag', '出现 <link> 标签，外链样式会被清洗', '移除 link，把样式内联'));
    if (name === 'foreignobject' && isEnabled('foreign-object', mode)) issues.push(makeIssue('foreign-object', '出现 <foreignObject>，微信 SVG 清洗行为未查证', '改用原生 SVG 元素'));

    for (const [attrName, attrValue] of attrs) {
      if (/^on[a-z]{2,}$/.test(attrName)) {
        issues.push(makeIssue('inline-event-handler', `出现内联事件属性 ${attrName}`, '删除事件属性'));
      }
      if (/^\s*javascript:/i.test(attrValue)) {
        issues.push(makeIssue('javascript-url', `属性 ${attrName} 使用 javascript: 伪协议`, '改为 https 链接或去掉跳转'));
      }
    }

    if (attrs.has('class')) issues.push(makeIssue('class-attr', `出现 class="${snippet(attrs.get('class'))}"，说明混入了外来内容`, '用内联 style 重写样式'));

    const style = attrs.get('style');
    if (style) {
      const decls = styleDecls(style);
      if (isEnabled('position-fixed', mode)) {
        for (const d of decls) {
          if (d.prop === 'position' && /^(fixed|absolute)$/i.test(d.value)) {
            issues.push(makeIssue('position-fixed', `出现 position: ${d.value}`, '改回 static/relative 布局'));
          }
        }
      }
      if (isEnabled('css-var', mode) && /var\(\s*--/.test(style)) {
        issues.push(makeIssue('css-var', '出现 CSS 变量 var(--*)', '把变量展开成具体色值'));
      }
      if (isEnabled('gradient-fallback', mode)) {
        const gradientDecls = [];
        decls.forEach((d, index) => {
          if ((d.prop === 'background' || d.prop === 'background-image') && /(linear|radial)-gradient\(/i.test(d.value)) {
            gradientDecls.push({ decl: d, index });
          }
        });
        if (gradientDecls.length) {
          let fallback = null;
          let missing = false;
          for (const { decl, index } of gradientDecls) {
            // 简写会重置底色：只有声明在简写之后的 background-color 才算兜底；
            // background-image 不会重置底色，任意位置的纯色底都有效。
            const color = decl.prop === 'background-image' ? anySolidBackground(decls) : fallbackColorAfter(decls, index);
            if (!color) missing = true;
            else if (!fallback) fallback = color;
          }
          if (missing) {
            issues.push(makeIssue('gradient-fallback', '渐变背景没有纯色兜底（简写之后的 background-color 才算），暗黑模式可能出现 darkmode-no-gradient 警示', '在渐变之后补一条 background-color 纯色兜底（图底遮罩渐变可保留）'));
          } else if (isEnabled('gradient-dark-contrast', mode) && fallback) {
            const base = toHexColor(fallback);
            const stops = gradientStops(decls).map(toHexColor).filter(Boolean);
            if (base && stops.length) {
              const worst = Math.min(...stops.map((s) => darkModeContrast(s, base) ?? 21));
              if (worst < DARK_CONTRAST_MIN) {
                issues.push(makeIssue('gradient-dark-contrast', `渐变反色后对比度约 ${worst.toFixed(1)}:1，低于 ${DARK_CONTRAST_MIN}:1`, '提高深浅差或改用纯色'));
              }
            }
          }
        }
      }
    }

    if (name === 'a') {
      const href = attrs.get('href') || '';
      if (isEnabled('external-link', mode)) {
        const host = linkHost(href);
        if (host && host !== 'mp.weixin.qq.com') {
          issues.push(makeIssue('external-link', `外链域名 ${host} 非 mp.weixin.qq.com（微信清洗行为未查证）`, '正文内优先使用公众号文章链接'));
        }
      }
    }

    if (name === 'img') {
      const src = attrs.get('src');
      if (isBadImageSrc(src, assetsById)) {
        issues.push(makeIssue('image-src', src ? `图片 src="${snippet(src, 40)}" 不是可用的远程地址，粘贴后必然裂图` : '图片缺少 src，粘贴后必然裂图', '使用素材库地址或 data URI，发布前替换占位'));
      }
      const info = imageSizeInfo(src ?? '', assetsById);
      if (info.known) {
        knownImageBytes += info.size;
        if (isEnabled('gif-size', mode) && isGifSource(src, info.type) && info.size > GIF_MAX_BYTES) {
          issues.push(makeIssue('gif-size', `GIF 体积 ${(info.size / 1024 / 1024).toFixed(1)}M，超过 10M；编辑器粘贴上限未查证`, '压缩或改用静态图'));
        }
        if (isEnabled('image-size', mode) && !isGifSource(src, info.type) && info.size > WECHAT_IMAGE_MAX_BYTES) {
          issues.push(makeIssue('image-size', `单图体积 ${(info.size / 1024 / 1024).toFixed(1)}M，超过官方素材库上限 10M`, '压缩到 10M 以下再上传'));
        }
      }
    }

    if (attrs.has('id')) ids.push(attrs.get('id'));
  }

  if (isEnabled('svg-id-duplicate', mode)) {
    const seen = new Map();
    for (const id of ids) {
      seen.set(id, (seen.get(id) || 0) + 1);
    }
    for (const [id, count] of seen) {
      if (count > 1) issues.push(makeIssue('svg-id-duplicate', `文档内 id="${id}" 重复 ${count} 次，SMIL 与 url(#id) 会互相覆盖`, '给每个实例的 id 加 uid 后缀'));
    }
  }

  if (isEnabled('total-size', mode) && knownImageBytes > TOTAL_IMAGE_MAX_BYTES) {
    issues.push(makeIssue('total-size', `正文图片总体积 ${(knownImageBytes / 1024 / 1024).toFixed(1)}M，超过内部目标 3M（平台上限未查证）`, '压缩素材或减少同篇大图'));
  }

  if (isEnabled('content-chars', mode) && options.target === 'draft-api') {
    const counted = stripDataUriPayloads(text);
    const bytes = TEXT_ENCODER.encode(counted).length;
    if (counted.length >= WECHAT_CONTENT_MAX_CHARS || bytes >= WECHAT_CONTENT_MAX_BYTES) {
      issues.push(makeIssue('content-chars', `正文 ${counted.length} 字符 / ${(bytes / 1024).toFixed(0)}KB（已剔除内联图片载荷），超过官方草稿 content 上限（2 万字符 / 1M）`, '拆分长文或精简内联标记'));
    }
  }

  return issues;
}

// ---------------------------------------------------------------------------
// 整篇文档：逐块 HTML + 结构检查
// ---------------------------------------------------------------------------
export function lintBlocks(renderedBlocks, doc, options = {}) {
  const blocks = Array.isArray(doc?.blocks) ? doc.blocks : [];
  const mode = options.mode === 'xhs' || (!options.mode && doc?.mode === 'xhs') ? 'xhs' : 'wechat';
  const assetsById = options.assetsById instanceof Map ? options.assetsById : new Map();
  const target = options.target;
  const rendered = Array.isArray(renderedBlocks) ? renderedBlocks : [];
  const issues = [];

  rendered.forEach((html, i) => {
    if (typeof html !== 'string' || !html.trim()) return;
    for (const issue of lintHtml(html, { mode, assetsById, target })) {
      if (DOC_WIDE_RULES.has(issue.rule)) continue;
      issues.push({ ...issue, blockIndex: i });
    }
  });

  const joined = rendered.map((h) => (typeof h === 'string' ? h : '')).join('\n');
  if (joined.trim()) {
    for (const issue of lintHtml(joined, { mode, assetsById, target })) {
      if (!DOC_WIDE_RULES.has(issue.rule) || issue.rule === 'svg-id-duplicate') continue;
      issues.push(issue);
    }

    if (isEnabled('svg-id-duplicate', mode)) {
      const blocksOfId = new Map();
      rendered.forEach((html, i) => {
        if (typeof html !== 'string') return;
        const counts = new Map();
        for (const tag of scanTagsWithAttrs(html)) {
          const id = tag.attrs.get('id');
          if (!id) continue;
          counts.set(id, (counts.get(id) || 0) + 1);
        }
        for (const [id, count] of counts) {
          if (count > 1) {
            const issue = makeIssue('svg-id-duplicate', `块内 id="${id}" 重复 ${count} 次，SMIL 与 url(#id) 会互相覆盖`, '给每个实例的 id 加 uid 后缀');
            issue.blockIndex = i;
            issues.push(issue);
          }
          if (!blocksOfId.has(id)) blocksOfId.set(id, new Set());
          blocksOfId.get(id).add(i);
        }
      });
      for (const [id, blockSet] of blocksOfId) {
        if (blockSet.size > 1) {
          const where = [...blockSet].sort((a, b) => a - b);
          const issue = makeIssue('svg-id-duplicate', `文档内 id="${id}" 在块 ${where.join('、')} 跨块重复，SMIL 与 url(#id) 会互相覆盖`, '给每个实例的 id 加 uid 后缀');
          issue.blockIndex = where[0];
          issues.push(issue);
        }
      }
    }
  }

  if (blocks.length > 0) {
    const first = blocks[0]?.componentId;
    const headingLike = typeof first === 'string' && (HEADING_LIKE.has(first) || first.startsWith('chapter-'));
    if (!headingLike) {
      issues.push({ ...makeIssue('first-block-not-heading', `首块是 ${first || '空组件'}，建议以标题类组件开篇`, '把标题卡/刊头放到第一块'), blockIndex: 0 });
    }

    let prevDivider = false;
    blocks.forEach((block, i) => {
      const compId = typeof block?.componentId === 'string' ? block.componentId : '';
      const isDivider = compId.includes('divider');
      if (isDivider && prevDivider) {
        issues.push({ ...makeIssue('consecutive-dividers', '连续两个分隔块，版面会出现双倍留白', '删掉一个分隔块'), blockIndex: i });
      }
      prevDivider = isDivider;
    });

    const seenUids = new Map();
    blocks.forEach((block, i) => {
      const uid = block?.uid;
      if (!uid) return;
      if (seenUids.has(uid)) {
        issues.push({ ...makeIssue('uid-duplicate', `uid "${uid}" 重复（首次出现在块 ${seenUids.get(uid)}）`, '重新生成 uid'), blockIndex: i });
      } else {
        seenUids.set(uid, i);
      }
    });

    if (isEnabled('empty-block', mode)) {
      rendered.forEach((html, i) => {
        if (typeof html !== 'string') return;
        const hasText = htmlToText(html).length > 0;
        const hasVisual = scanTags(html).some((t) => ['img', 'svg', 'video', 'audio', 'iframe'].includes(t.name));
        if (!hasText && !hasVisual) {
          issues.push({ ...makeIssue('empty-block', '该块渲染后既无文字也无图片/SVG', '补充内容或删除该块'), blockIndex: i });
        }
      });
    }
  }

  if (mode === 'xhs' && Array.isArray(doc?.pages)) {
    issues.push(...lintXhsPages(doc.pages));
  }

  return issues;
}

// 3:4 分页溢出检查（分页实现属 C 阶段，本阶段只保留接口）
export function lintXhsPages(pages) {
  if (!Array.isArray(pages)) return [];
  const issues = [];
  pages.forEach((page, i) => {
    const width = Number(page?.width);
    const height = Number(page?.height);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return;
    if (height / width > 4 / 3 + 1e-9) {
      const issue = makeIssue('xhs-page-overflow', `第 ${i + 1} 页高度 ${height}px 超过 3:4（宽 ${width}px）`, '拆分内容或压缩纵向留白');
      if (Number.isInteger(page?.blockIndex)) issue.blockIndex = page.blockIndex;
      issues.push(issue);
    }
  });
  return issues;
}

export function summarize(html) {
  const text = String(html ?? '');
  const tags = scanTags(text);
  const plain = htmlToText(text);
  return {
    htmlChars: text.length,
    bytes: TEXT_ENCODER.encode(text).length,
    textChars: plain.length,
    images: tags.filter((t) => t.name === 'img').length,
    svgs: tags.filter((t) => t.name === 'svg').length,
    smil: tags.filter((t) => ['animate', 'animatetransform', 'animatemotion', 'set'].includes(t.name)).length,
    readingMinutes: plain.length ? Math.max(1, Math.ceil(plain.length / 400)) : 0,
  };
}