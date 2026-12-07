// 组件分类：章节序号（chapter）· 10 个
// A3（2026-11-25）：从 lib/ai-components.js 原文逐字搬出，未改任何字段；组件总顺序由 ai-components.js 的 COMPONENT_ORDER 决定。
import { FONT_SERIF_INLINE } from '../../shared/themes.mjs';

export const components = [
  {
    id: 'chapter-gif',
    name: '章节序号 GIF',
    categoryId: 'chapter',
    layer: 'skeleton',
    description: '支持 5 套原创动态序号（1~5），自动映射素材库透明底动图',
    params: [
      { key: 'style', label: '序号风格', type: 'select', default: '一叶慢行', options: ['素字留白', '一叶慢行', '纸页小记', '水色涟漪', '日光拱门'] },
      { key: 'number', label: '章节数字', type: 'select', default: '1', options: ['1', '2', '3', '4', '5'] },
      { key: 'subtitle', label: '英文眉题', type: 'text', default: 'CHAPTER' },
      { key: 'title', label: '章节标题', type: 'text', default: '清晨的一杯热茶' },
      { key: 'size', label: '动图尺寸 (px)', type: 'number', default: 76 },
      { key: 'image', label: '自定义动图（可选覆盖）', type: 'image', default: '' }
    ],
    resolve: { kind: 'chapter', styleParam: 'style', numberParam: 'number' },
    template: `
<section style="margin: 30px 0 20px; text-align: center; box-sizing: border-box;">
  <section style="display: flex; align-items: center; justify-content: center; margin-bottom: 12px;">
    <section style="width: 38px; height: 1px; background-color: #e2ddd0;"></section>
    {{#if image}}
    <img src="{{image}}" alt="{{style}} {{number}}" style="display: block; width: {{size}}px; height: {{size}}px; margin: 0 16px; object-fit: contain;" />
    {{/if}}
    <section style="width: 38px; height: 1px; background-color: #e2ddd0;"></section>
  </section>
  {{#if subtitle}}
  <p style="margin: 0 0 5px; font-size: 10px; color: #8a8e84; letter-spacing: 0.22em;">{{subtitle}}</p>
  {{/if}}
  {{#if title}}
  <h2 style="margin: 0; font-family: ${FONT_SERIF_INLINE}; font-size: 17.5px; font-weight: 700; color: #30332e; letter-spacing: 0.08em; line-height: 1.5;">{{title}}</h2>
  {{/if}}
</section>`.trim()
  },
  {
    id: 'chapter-serif',
    name: '衬线章节号',
    categoryId: 'chapter',
    layer: 'skeleton',
    description: '非 GIF 的衬线大字章节标记，细线托底，文艺留白',
    params: [
      { key: 'number', label: '章节数字', type: 'text', default: '01' },
      { key: 'total', label: '总章数（可留空）', type: 'text', default: '', optional: true },
      { key: 'title', label: '章节标题', type: 'text', default: '先把今天看清楚' },
      { key: 'subtitle', label: '英文眉题', type: 'text', default: 'CHAPTER' },
      { key: 'accentColor', label: '点缀色', type: 'color', default: '#5e8e3e' }
    ],
    template: `
<section style="margin: 34px 0 20px; text-align: center; box-sizing: border-box;">
  {{#if subtitle}}
  <p style="margin: 0 0 6px; font-size: 10px; color: #8a8e84; letter-spacing: 0.3em;">{{subtitle}}</p>
  {{/if}}
  <p style="margin: 0; font-size: 44px; line-height: 1; font-family: Georgia, 'Songti SC', serif; font-weight: 700; color: {{accentColor}};">{{number}}{{#if total}}<span style="font-size: 15px; color: #8a8e84; letter-spacing: 0.08em;"> / {{total}}</span>{{/if}}</p>
  <section style="width: 40px; height: 1px; background-color: {{accentColor}}; margin: 12px auto;"></section>
  {{#if title}}
  <h2 style="margin: 0; font-size: 17px; font-weight: 700; color: #30332e; letter-spacing: 0.08em;">{{title}}</h2>
  {{/if}}
</section>`.trim()
  },
  {
    id: 'chapter-frame',
    name: '方框章节号',
    categoryId: 'chapter',
    layer: 'skeleton',
    description: '非 GIF 的方框编号 + 左对齐标题，纪实手账感',
    params: [
      { key: 'number', label: '章节数字', type: 'text', default: '01' },
      { key: 'total', label: '总章数（可留空）', type: 'text', default: '', optional: true },
      { key: 'title', label: '章节标题', type: 'text', default: '街角的灯' },
      { key: 'sublabel', label: '副标', type: 'text', default: 'STREET' },
      { key: 'accentColor', label: '框色', type: 'color', default: '#a6634b' }
    ],
    template: `
<section style="margin: 30px 0 18px; display: flex; align-items: center; box-sizing: border-box;">
  <span style="display: inline-block; width: 40px; height: 40px; line-height: 38px; text-align: center; border: 1.5px solid {{accentColor}}; border-radius: 4px; font-size: 17px; font-weight: 700; color: {{accentColor}}; font-family: Georgia, serif; margin-right: 14px; flex-shrink: 0;">{{number}}</span>
  {{#if total}}<span style="font-size: 11px; color: #8a8e84; margin-right: 10px; flex-shrink: 0; letter-spacing: 0.08em;">/ {{total}}</span>{{/if}}
  <section style="flex: 1;">
    {{#if sublabel}}
    <p style="margin: 0 0 3px; font-size: 10px; color: #8a8e84; letter-spacing: 0.22em;">{{sublabel}}</p>
    {{/if}}
    {{#if title}}
    <h2 style="margin: 0; font-size: 17px; font-weight: 700; color: #30332e; letter-spacing: 0.05em;">{{title}}</h2>
    {{/if}}
  </section>
</section>`.trim()
  },
  {
    id: 'chapter-dot',
    name: '圆点章节号',
    categoryId: 'chapter',
    layer: 'skeleton',
    description: '非 GIF 的圆形编号 + 标题，轻松生活感',
    params: [
      { key: 'number', label: '章节数字', type: 'text', default: '1' },
      { key: 'total', label: '总章数（可留空）', type: 'text', default: '', optional: true },
      { key: 'title', label: '章节标题', type: 'text', default: '先喝一口温水' },
      { key: 'accentColor', label: '圆色', type: 'color', default: '#5e8e3e' }
    ],
    template: `
<section style="margin: 28px 0 16px; display: flex; align-items: center; justify-content: center; box-sizing: border-box;">
  <span style="display: inline-block; width: 30px; height: 30px; line-height: 30px; text-align: center; border-radius: 99px; background-color: {{accentColor}}; color: #fff; font-size: 14px; font-weight: 700; margin-right: 10px; flex-shrink: 0;">{{number}}</span>
  {{#if total}}<span style="font-size: 11px; color: #8a8e84; margin-right: 8px; flex-shrink: 0;">/ {{total}}</span>{{/if}}
  {{#if title}}
  <h2 style="margin: 0; font-size: 16px; font-weight: 700; color: #30332e; letter-spacing: 0.05em;">{{title}}</h2>
  {{/if}}
</section>`.trim()
  },
  {
    id: 'chapter-ink',
    name: '墨色章节号',
    categoryId: 'chapter',
    layer: 'skeleton',
    description: '非 GIF 的墨色星符 + 衬线编号，夜读安静感',
    params: [
      { key: 'number', label: '章节数字', type: 'text', default: '壹' },
      { key: 'total', label: '总章数（可留空）', type: 'text', default: '', optional: true },
      { key: 'title', label: '章节标题', type: 'text', default: '有些书是用来陪夜的' },
      { key: 'accentColor', label: '墨色', type: 'color', default: '#30332e' }
    ],
    template: `
<section style="margin: 32px 0 18px; text-align: center; box-sizing: border-box;">
  <p style="margin: 0 0 8px; font-size: 12px; color: {{accentColor}}; letter-spacing: 0.2em;">✦</p>
  <p style="margin: 0 0 8px; font-size: 22px; font-family: Georgia, 'Songti SC', serif; font-weight: 700; color: {{accentColor}}; letter-spacing: 0.1em;">{{number}}{{#if total}}<span style="font-size: 12px; color: #8a8e84;"> / {{total}}</span>{{/if}}</p>
  {{#if title}}
  <h2 style="margin: 0; font-size: 16px; font-weight: 600; color: #3a3d4a; letter-spacing: 0.1em;">{{title}}</h2>
  {{/if}}
</section>`.trim()
  },
  {
    id: 'chapter-geo',
    name: '坐标章节号',
    categoryId: 'chapter',
    layer: 'skeleton',
    description: '非 GIF 的编号 + 坐标眉题，地理人文感',
    params: [
      { key: 'number', label: '章节数字', type: 'text', default: '01' },
      { key: 'total', label: '总章数（可留空）', type: 'text', default: '', optional: true },
      { key: 'title', label: '章节标题', type: 'text', default: '一片湖的安静' },
      { key: 'coord', label: '坐标眉题', type: 'text', default: 'N30°15′ · E120°09′' },
      { key: 'accentColor', label: '湖蓝', type: 'color', default: '#527789' }
    ],
    template: `
<section style="margin: 30px 0 18px; box-sizing: border-box;">
  <section style="display: flex; align-items: baseline; margin-bottom: 6px;">
    <span style="font-size: 26px; font-family: Georgia, serif; font-weight: 700; color: {{accentColor}}; margin-right: 10px;">{{number}}</span>
    {{#if total}}<span style="font-size: 12px; color: #8a8e84; margin-right: 10px; font-family: Georgia, serif;">/ {{total}}</span>{{/if}}
    {{#if coord}}
    <span style="font-size: 10px; color: #8a8e84; letter-spacing: 0.14em; font-family: 'SF Mono', Consolas, monospace;">{{coord}}</span>
    {{/if}}
  </section>
  <section style="height: 2px; background-color: {{accentColor}}; width: 32px; margin-bottom: 8px;"></section>
  {{#if title}}
  <h2 style="margin: 0; font-size: 17px; font-weight: 700; color: #33404a; letter-spacing: 0.06em;">{{title}}</h2>
  {{/if}}
</section>`.trim()
  },
  {
    id: 'chapter-hero',
    name: '衬线章节·图底',
    categoryId: 'chapter',
    layer: 'skeleton',
    description: '衬线章节号浮于背景图上，居中遮罩，杂志大片感',
    params: [
      { key: 'image', label: '背景图', type: 'image', default: '' },
      { key: 'number', label: '章节数字', type: 'text', default: '01' },
      { key: 'total', label: '总章数（可留空）', type: 'text', default: '', optional: true },
      { key: 'title', label: '章节标题', type: 'text', default: '出发，向山海' },
      { key: 'height', label: '图高 (px)', type: 'number', default: 180 }
    ],
    template: `
<section style="margin: 26px 0; border-radius: 8px; overflow: hidden; box-sizing: border-box;">
  {{#if image}}
  <img src="{{image}}" alt="{{title}}" style="display: block; width: 100%; height: {{height}}px; object-fit: cover;">
  <section style="margin-top: -{{height}}px; height: {{height}}px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(12,14,18,0.45); text-align: center; box-sizing: border-box;">
    <p style="margin: 0; font-size: 40px; line-height: 1; font-family: Georgia, 'Songti SC', serif; font-weight: 700; color: #ffffff; text-shadow: 0 1px 10px rgba(0,0,0,0.5);">{{number}}{{#if total}}<span style="font-size: 15px; color: rgba(255,255,255,0.75);"> / {{total}}</span>{{/if}}</p>
    <section style="width: 36px; height: 1px; background: rgba(255,255,255,0.7); margin: 10px 0;"></section>
    {{#if title}}
    <h2 style="margin: 0; font-size: 16px; color: #ffffff; letter-spacing: 0.1em; font-weight: 600;">{{title}}</h2>
    {{/if}}
  </section>
  {{/if}}
</section>`.trim()
  },
  {
    id: 'chapter-kicker',
    name: '英文叠层章节头',
    categoryId: 'chapter',
    layer: 'skeleton',
    description: '英文眉标叠中文主标 + 底部细线，深度长文章节适用',
    params: [
      { key: 'kicker', label: '英文眉标', type: 'text', default: 'PART ONE · MORNING ROUTINE' },
      { key: 'title', label: '章节标题', type: 'text', default: '让阳光比手机屏幕更早唤醒你' },
      { key: 'accentColor', label: '标题主色', type: 'color', default: '#8C6239' },
      { key: 'secondaryColor', label: '眉标辅色', type: 'color', default: '#D9A773' },
      { key: 'borderColor', label: '底部细线', type: 'color', default: '#EADFD2' }
    ],
    template: `
<section style="margin: 36px 0 18px; border-bottom: 1px solid {{borderColor}}; padding-bottom: 10px; box-sizing: border-box;">
  <p style="margin: 0 0 4px 0; font-size: 11px; color: {{secondaryColor}}; letter-spacing: 2.5px; font-weight: 600;">{{kicker}}</p>
  <p style="margin: 0; font-size: 17px; font-weight: 600; color: {{accentColor}}; letter-spacing: 1.5px;">{{title}}</p>
</section>`.trim()
  },
  {
    id: 'chapter-bracket',
    name: '温润括号章节',
    categoryId: 'chapter',
    layer: 'skeleton',
    description: '居中〔 壹 · … 〕括号二级标题，散文与读书笔记适用',
    params: [
      { key: 'label', label: '章节文字', type: 'text', default: '壹 · 器物里的温度' },
      { key: 'accentColor', label: '标题主色', type: 'color', default: '#8C6239' },
      { key: 'bgColor', label: '括号底色', type: 'color', default: '#FAF6F0' }
    ],
    template: `
<section style="text-align: center; margin: 32px 0 18px;">
  <span style="display: inline-block; font-size: 16px; font-weight: 600; color: {{accentColor}}; letter-spacing: 2px; background-color: {{bgColor}}; padding: 4px 16px; border-radius: 6px;">〔 {{label}} 〕</span>
</section>`.trim()
  },
  {
    id: 'axis-title',
    name: '中轴双线标题',
    categoryId: 'chapter',
    layer: 'skeleton',
    description: '中轴对称上下细线标题：线绑边框槽、字绑正文槽，暗黑下线条不发黑；东方雅集与刊评章节适用',
    params: [
      { key: 'title', label: '标题', type: 'text', default: '秋深露重，宜烹老白茶' },
      { key: 'sublabel', label: '眉题（可选）', type: 'text', default: '' },
      { key: 'borderColor', label: '双线色', type: 'color', default: '#E3D6C3' },
      { key: 'titleColor', label: '标题字色', type: 'color', default: '#2E2723' },
      { key: 'mutedColor', label: '眉题字色', type: 'color', default: '#7D7065' }
    ],
    template: `<section style="text-align: center; margin: 30px 0 18px 0; border-top: 1px solid {{borderColor}}; border-bottom: 1px solid {{borderColor}}; padding: 10px 0;">{{#if sublabel}}<p style="margin: 0 0 4px 0; font-size: 12px; color: {{mutedColor}}; letter-spacing: 2px;">{{sublabel}}</p>{{/if}}<p style="margin: 0; font-size: 17px; font-weight: 600; color: {{titleColor}}; letter-spacing: 2px;">{{title}}</p></section>`.trim()
  }
];
