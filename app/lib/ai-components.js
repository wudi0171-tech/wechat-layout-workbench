/**
 * 原创微信安全内联样式组件库（16 套编辑杂志风组件 · 五大栏目视觉语言）
 * 五类版式气质：
 * - 留白编辑：极简、细线、大留白、衬线标题、低饱和
 * - 夜读叙事：墨色/夜刊感、衬线、深色点缀、安静
 * - 城市纪实：陶土/暖棕、纪实手账、时间轴感
 * - 地理人文：湖蓝/山川、图注编号、人文杂志
 * - 轻松生活：鼠尾草、活泼手账、贴纸与动图呼吸感
 *
 * 基础组件仅使用 section / p / span / strong / img / h1 / h2 / blockquote / div 与内联 style；
 * 「SVG 互动」分类使用原生 SMIL（animate / animateTransform / set，begin=click 零 JS），
 * 实例 id 以 {{uid}} 后缀隔离，确保同篇多实例互不串触发。不含 class 与外部 CSS/JS。
 */
//
// A3（2026-11-25）：组件定义已按分类拆到 lib/components/<分类>.mjs（原文逐字搬出）。
// 本文件只负责按 COMPONENT_ORDER 拼回原来的顺序（组件库左栏、/api/bootstrap 的顺序都依赖它）。
// 新增组件：写进对应分类文件，并把 id 加进 COMPONENT_ORDER（tests/components.test.mjs 会检查）；
// 忘了加也不会丢——未登记的组件按分类文件顺序追加在末尾。
import { components as header } from './components/header.mjs';
import { components as body } from './components/body.mjs';
import { components as chapter } from './components/chapter.mjs';
import { components as divider } from './components/divider.mjs';
import { components as quote } from './components/quote.mjs';
import { components as media } from './components/media.mjs';
import { components as footer } from './components/footer.mjs';
import { components as sticker } from './components/sticker.mjs';
import { components as svg } from './components/svg.mjs';

export const COMPONENT_ORDER = [
  'title-card', 'section-heading', 'body-paragraph', 'step-card', 'timeline-item',
  'info-card', 'quote-highlight', 'citation-block', 'image-text-card', 'pure-image',
  'chapter-gif', 'motion-divider', 'static-divider', 'follow-card', 'end-signoff',
  'sticker-block', 'chapter-serif', 'chapter-frame', 'chapter-dot', 'chapter-ink',
  'chapter-geo', 'margin-note', 'stamp-life', 'night-meter', 'geo-coord',
  'city-transit', 'image-hero-card', 'chapter-hero', 'capsule-badge', 'date-weather',
  'archive-masthead', 'lead-quote', 'chapter-kicker', 'chapter-bracket', 'recommend-card',
  'spec-card', 'polaroid-frame', 'dual-image-grid', 'qa-bubbles', 'before-after',
  'routine-timeline', 'comment-signoff', 'svg-envelope', 'svg-lamp', 'svg-album',
  'svg-fortune', 'svg-coffee', 'svg-checklist', 'seal-badge', 'axis-title',
  'trio-card', 'digest-masthead', 'digest-entry', 'muji-note', 'linen-card',
  'outro-question', 'brand-outro-card', 'signoff-inline', 'credit-line', 'digest-badge',
  'lazy-cloud-outro',
];

const all = [...header, ...body, ...chapter, ...divider, ...quote, ...media, ...footer, ...sticker, ...svg];
const byId = new Map(all.map((c) => [c.id, c]));
const ordered = COMPONENT_ORDER.map((id) => byId.get(id)).filter(Boolean);
const listed = new Set(COMPONENT_ORDER);

export const components = [...ordered, ...all.filter((c) => !listed.has(c.id))];

export default components;
