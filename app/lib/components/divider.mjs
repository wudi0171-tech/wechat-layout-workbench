// 组件分类：分隔转场（divider）· 2 个
// A3（2026-11-25）：从 lib/ai-components.js 原文逐字搬出，未改任何字段；组件总顺序由 ai-components.js 的 COMPONENT_ORDER 决定。

export const components = [
  {
    id: 'motion-divider',
    name: '动图转场分隔',
    categoryId: 'divider',
    layer: 'skeleton',
    description: '居中放置分隔线或阅读引导 GIF，营造流畅的段落切换呼吸感',
    params: [
      { key: 'image', label: '转场动图', type: 'image', default: '' },
      { key: 'width', label: '展示宽度 (px)', type: 'number', default: 220 },
      { key: 'hint', label: '引导轻语（可留空）', type: 'text', default: '' }
    ],
    template: `
<section style="margin: 26px 0; text-align: center; box-sizing: border-box;">
  {{#if image}}
  <img src="{{image}}" alt="转场分隔" style="display: inline-block; width: {{width}}px; max-width: 100%; height: auto;" />
  {{/if}}
  {{#if hint}}
  <p style="margin: 7px 0 0; font-size: 11px; color: #8a8e84; letter-spacing: 0.16em;">{{hint}}</p>
  {{/if}}
</section>`.trim()
  },
  {
    id: 'static-divider',
    name: '刊印细线分隔',
    categoryId: 'divider',
    layer: 'skeleton',
    description: '纯内联排版符号分隔线，零图片即可实现杂志级段落留白',
    params: [
      { key: 'symbol', label: '中心记号', type: 'select', default: '· · ·', options: ['· · ·', '✦', '§', '❀', '—'] },
      { key: 'label', label: '附加短字（可留空）', type: 'text', default: '' },
      { key: 'accentColor', label: '记号颜色', type: 'color', default: '#5e8e3e' },
      { key: 'borderColor', label: '细线色', type: 'color', default: '#e2ddd0' }
    ],
    template: `
<section style="margin: 28px 0; display: flex; align-items: center; justify-content: center; box-sizing: border-box;">
  <section style="flex: 1; height: 1px; background-color: {{borderColor}};"></section>
  <span style="padding: 0 16px; font-size: 12px; color: {{accentColor}}; letter-spacing: 0.18em; white-space: nowrap;">{{symbol}}{{#if label}} {{label}}{{/if}}</span>
  <section style="flex: 1; height: 1px; background-color: {{borderColor}};"></section>
</section>`.trim()
  }
];
