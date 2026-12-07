// 组件分类：图文配图（media）· 6 个
// A3（2026-11-25）：从 lib/ai-components.js 原文逐字搬出，未改任何字段；组件总顺序由 ai-components.js 的 COMPONENT_ORDER 决定。

export const components = [
  {
    id: 'image-text-card',
    name: '画框图文卡',
    categoryId: 'media',
    layer: 'content',
    description: '博物馆画框衬纸质感配图块，图下附编号图注与短评',
    params: [
      { key: 'image', label: '配图素材', type: 'image', default: '' },
      { key: 'caption', label: '图注标题', type: 'text', default: '图 01 / 午后窗台上的鼠尾草与旧书' },
      { key: 'note', label: '补充短评', type: 'textarea', default: '光线从侧窗斜照进来时，纸面会呈现出温和的颗粒感。' },
      { key: 'radius', label: '图片圆角 (px)', type: 'number', default: 4 },
      { key: 'credit', label: '出处署名（可留空）', type: 'text', default: '', optional: true },
    ],
    template: `
<section style="margin: 24px 0; padding: 12px; background-color: #fbfaf6; border: 1px solid #e2ddd0; border-radius: 8px; box-sizing: border-box;">
  {{#if image}}
  <img src="{{image}}" alt="{{caption}}" style="display: block; width: 100%; height: auto; border-radius: {{radius}}px;" />
  {{/if}}
  <section style="padding: 13px 6px 4px;">
    {{#if caption}}
    <p style="margin: 0 0 5px; font-size: 12px; font-weight: 600; color: #5e8e3e; letter-spacing: 0.1em; line-height: 1.5;">{{caption}}</p>
    {{/if}}
    {{#if note}}
    <p style="margin: 0; font-size: 13px; color: #5c6057; line-height: 1.75; letter-spacing: 0.04em;">{{note}}</p>
    {{/if}}
    {{#if credit}}<p style="margin: 6px 0 0; font-size: 11px; color: #7A6E60; letter-spacing: 0.06em; line-height: 1.6; text-align: left;">{{credit}}</p>{{/if}}
  </section>
</section>`.trim()
  },
  {
    id: 'pure-image',
    name: '留白纯图块',
    categoryId: 'media',
    layer: 'content',
    description: '纯净单图展示，可调宽度占比、圆角及图下轻量说明',
    params: [
      { key: 'image', label: '图片 / GIF', type: 'image', default: '' },
      { key: 'widthPercent', label: '宽度占比 (%)', type: 'number', default: 100 },
      { key: 'radius', label: '圆角 (px)', type: 'number', default: 8 },
      { key: 'caption', label: '图注（可留空）', type: 'text', default: '记录于秋日午后' },
      { key: 'credit', label: '出处署名（可留空）', type: 'text', default: '', optional: true },
    ],
    template: `
<section style="margin: 22px 0; text-align: center; box-sizing: border-box;">
  <section style="display: inline-block; width: {{widthPercent}}%; max-width: 100%;">
    {{#if image}}
    <img src="{{image}}" alt="{{caption}}" style="display: block; width: 100%; height: auto; border-radius: {{radius}}px;" />
    {{/if}}
    {{#if caption}}
    <p style="margin: 9px 0 0; font-size: 12px; color: #8a8e84; letter-spacing: 0.1em; line-height: 1.5; text-align: center;">{{caption}}</p>
    {{/if}}
    {{#if credit}}<p style="margin: 6px 0 0; font-size: 11px; color: #7A6E60; letter-spacing: 0.06em; line-height: 1.6; text-align: center;">{{credit}}</p>{{/if}}
  </section>
</section>`.trim()
  },
  {
    id: 'image-hero-card',
    name: '背景图文字卡',
    categoryId: 'media',
    layer: 'content',
    description: '图片作底、文字上浮：渐变遮罩保证可读，适合科技/财经/旅游封面',
    params: [
      { key: 'image', label: '背景图', type: 'image', default: '' },
      { key: 'kicker', label: '眉题', type: 'text', default: 'FEATURE · 专题' },
      { key: 'title', label: '主标题', type: 'text', default: '在画面的深处，读到文字' },
      { key: 'subtitle', label: '副标题', type: 'textarea', default: '背景是图，文字浮于其上，遮罩让两者都清晰。' },
      { key: 'height', label: '图高 (px)', type: 'number', default: 240 },
      { key: 'align', label: '对齐', type: 'select', default: 'left', options: ['left', 'center'] },
      { key: 'radius', label: '圆角 (px)', type: 'number', default: 8 }
    ],
    template: `
<section style="margin: 22px 0; border-radius: {{radius}}px; overflow: hidden; box-sizing: border-box;">
  {{#if image}}
  <img src="{{image}}" alt="{{title}}" style="display: block; width: 100%; height: {{height}}px; object-fit: cover;">
  <section style="margin-top: -{{height}}px; height: {{height}}px; display: flex; flex-direction: column; justify-content: flex-end; padding: 20px; background: linear-gradient(to top, rgba(10,12,16,0.68), rgba(10,12,16,0.18) 55%, rgba(10,12,16,0)); box-sizing: border-box; text-align: {{align}};">
    {{#if kicker}}
    <p style="margin: 0 0 6px; font-size: 11px; letter-spacing: 0.22em; color: rgba(255,255,255,0.85); font-weight: 600;">{{kicker}}</p>
    {{/if}}
    {{#if title}}
    <h2 style="margin: 0 0 6px; font-size: 22px; line-height: 1.4; font-weight: 700; color: #ffffff; letter-spacing: 0.04em; text-shadow: 0 1px 8px rgba(0,0,0,0.4);">{{title}}</h2>
    {{/if}}
    {{#if subtitle}}
    <p style="margin: 0; font-size: 13px; line-height: 1.7; color: rgba(255,255,255,0.88);">{{subtitle}}</p>
    {{/if}}
  </section>
  {{/if}}
</section>`.trim()
  },
  {
    id: 'polaroid-frame',
    name: '拍立得图注画框',
    categoryId: 'media',
    layer: 'content',
    description: '米白画框 + 手写感图注，单图高级感，小红书内页亦适用',
    params: [
      { key: 'image', label: '配图', type: 'image', default: '', optional: true },
      { key: 'caption', label: '图注', type: 'text', default: '▲ 午后三点，阳光刚好斜照在胡桃木餐桌上' },
      { key: 'bgColor', label: '画框底色', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#EADFD2' },
      { key: 'mutedColor', label: '图注字色', type: 'color', default: '#8A7E72' },
      { key: 'credit', label: '出处署名（可留空）', type: 'text', default: '', optional: true },
    ],
    template: `
<section style="background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 8px; padding: 12px 12px 14px; margin: 26px 0; text-align: center; box-sizing: border-box;">
  {{#if image}}
  <img src="{{image}}" alt="{{caption}}" style="display: block; width: 100%; border-radius: 4px;">
  {{/if}}
  {{#unless image}}
  <section style="background-color: {{borderColor}}; height: 200px; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: {{mutedColor}}; font-size: 13px; letter-spacing: 1px;">[ 配图待填入 · 可拖入素材 ]</section>
  {{/unless}}
  <p style="margin: 10px 0 0 0; font-size: 12px; color: {{mutedColor}}; letter-spacing: 1px;">{{caption}}</p>
  {{#if credit}}<p style="margin: 6px 0 0; font-size: 11px; color: #7A6E60; letter-spacing: 0.06em; line-height: 1.6; text-align: center;">{{credit}}</p>{{/if}}
</section>`.trim()
  },
  {
    id: 'dual-image-grid',
    name: '双图并排画册',
    categoryId: 'media',
    layer: 'content',
    description: '1:1 双图对照网格带图注，细节特写与小红书拼图适用',
    params: [
      { key: 'imageLeft', label: '左图', type: 'image', default: '', optional: true },
      { key: 'imageRight', label: '右图', type: 'image', default: '', optional: true },
      { key: 'captionLeft', label: '左图注', type: 'text', default: '晨间窗台一角' },
      { key: 'captionRight', label: '右图注', type: 'text', default: '新入手的粗陶杯' },
      { key: 'bgColor', label: '画框底色', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#EADFD2' },
      { key: 'mutedColor', label: '图注字色', type: 'color', default: '#8A7E72' },
      { key: 'credit', label: '出处署名（可留空）', type: 'text', default: '', optional: true },
    ],
    template: `
<section style="margin: 26px 0; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; box-sizing: border-box;">
  <section style="width: 48.5%; background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 8px; padding: 8px; text-align: center; box-sizing: border-box;">
    {{#if imageLeft}}
    <img src="{{imageLeft}}" alt="{{captionLeft}}" style="display: block; width: 100%; height: 140px; object-fit: cover; border-radius: 4px;">
    {{/if}}
    {{#unless imageLeft}}
    <section style="background-color: {{borderColor}}; height: 140px; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: {{mutedColor}}; font-size: 12px;">[ 左图 ]</section>
    {{/unless}}
    <p style="margin: 6px 0 0; font-size: 11.5px; color: {{mutedColor}};">{{captionLeft}}</p>
  </section>
  <section style="width: 48.5%; background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 8px; padding: 8px; text-align: center; box-sizing: border-box;">
    {{#if imageRight}}
    <img src="{{imageRight}}" alt="{{captionRight}}" style="display: block; width: 100%; height: 140px; object-fit: cover; border-radius: 4px;">
    {{/if}}
    {{#unless imageRight}}
    <section style="background-color: {{borderColor}}; height: 140px; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: {{mutedColor}}; font-size: 12px;">[ 右图 ]</section>
    {{/unless}}
    <p style="margin: 6px 0 0; font-size: 11.5px; color: {{mutedColor}};">{{captionRight}}</p>
  </section>
  {{#if credit}}<p style="width: 100%; margin: 6px 0 0; font-size: 11px; color: #7A6E60; letter-spacing: 0.06em; line-height: 1.6; text-align: center;">{{credit}}</p>{{/if}}
</section>`.trim()
  },
  {
    "id": "credit-line",
    "name": "出处署名条",
    "categoryId": "media",
    layer: 'content',
    "description": "图注 / 引用出处 / 版权收束三用署名条：索引号 + 署名 + 域名（只读文本，不做外链）",
    "params": [
      {
        "key": "text",
        "label": "署名文字",
        "type": "text",
        "default": "图 / 排版工作台 · 示例图库"
      },
      {
        "key": "index",
        "label": "文末索引号",
        "type": "text",
        "default": ""
      },
      {
        "key": "source",
        "label": "来源域名（只读）",
        "type": "text",
        "default": ""
      },
      {
        "key": "align",
        "label": "对齐",
        "type": "select",
        "default": "left",
        "options": [
          "left",
          "center",
          "right"
        ]
      },
      {
        "key": "marginTop",
        "label": "上间距 (px)",
        "type": "number",
        "default": 6
      },
      {
        "key": "sageInk",
        "label": "索引号色",
        "type": "color",
        "default": "#4A5A46"
      },
      {
        "key": "mutedColor",
        "label": "字色",
        "type": "color",
        "default": "#6B6259"
      }
    ],
    template: `
<p style="margin: {{marginTop}}px 0 0; text-align: {{align}}; font-size: 11px; color: {{mutedColor}}; letter-spacing: 0.06em; line-height: 1.6;">{{#if index}}<span style="color: {{sageInk}}; font-weight: 700; margin-right: 4px;">{{index}}</span>{{/if}}{{text}}{{#if source}}<span style="margin-left: 6px;">· {{source}}</span>{{/if}}</p>`.trim()
  }
];
