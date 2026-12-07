// 组件分类：贴纸表情（sticker）· 2 个
// A3（2026-11-25）：从 lib/ai-components.js 原文逐字搬出，未改任何字段；组件总顺序由 ai-components.js 的 COMPONENT_ORDER 决定。

export const components = [
  {
    id: 'sticker-block',
    name: '轻巧贴纸块',
    categoryId: 'sticker',
    layer: 'brand',
    description: '透明底插画贴纸或表情动图，默认内置几何徽标贴纸，可换任意素材；调节尺寸与左中右对齐',
    params: [
      { key: 'image', label: '贴纸素材', type: 'image', default: 'at1jstn' },
      { key: 'size', label: '显示尺寸 (px)', type: 'number', default: 96 },
      { key: 'padTop', label: '上留白 (px)', type: 'number', default: 18 },
      { key: 'padBottom', label: '下留白 (px)', type: 'number', default: 18 },
      { key: 'align', label: '对齐位置', type: 'select', default: 'center', options: ['center', 'left', 'right'] },
      { key: 'caption', label: '气泡附言（可留空）', type: 'text', default: '' }
    ],
    template: `
<section style="margin: {{padTop}}px 0 {{padBottom}}px; text-align: {{align}}; box-sizing: border-box;">
  <section style="display: inline-block; text-align: center;">
    {{#if image}}
    <img src="{{image}}" alt="贴纸" style="display: block; width: {{size}}px; max-width: 100%; height: auto; margin: 0 auto;" />
    {{/if}}
    {{#if caption}}
    <p style="margin: 6px 0 0; font-size: 11px; color: #8a8e84; letter-spacing: 0.08em;">{{caption}}</p>
    {{/if}}
  </section>
</section>`.trim()
  },
  {
    id: 'stamp-life',
    name: '生活小印章',
    categoryId: 'sticker',
    layer: 'brand',
    description: '轻松生活小巧思：圆角天气/日期印章',
    params: [
      { key: 'glyph', label: '符号', type: 'text', default: '☀' },
      { key: 'text', label: '印章文字', type: 'text', default: '今日 · 晴 · 宜慢' },
      { key: 'accentColor', label: '印色', type: 'color', default: '#5e8e3e' }
    ],
    template: `
<section style="margin: 16px 0; text-align: center; box-sizing: border-box;">
  <span style="display: inline-block; padding: 6px 14px; border: 1px dashed {{accentColor}}; border-radius: 99px; font-size: 12px; color: {{accentColor}}; letter-spacing: 0.1em;">{{glyph}} {{text}}</span>
</section>`.trim()
  }
];
