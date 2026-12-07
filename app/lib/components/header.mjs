// 组件分类：标题开头（header）· 8 个
// A3（2026-11-25）：从 lib/ai-components.js 原文逐字搬出，未改任何字段；组件总顺序由 ai-components.js 的 COMPONENT_ORDER 决定。
import { FONT_SERIF_INLINE, FONT_SANS_INLINE } from '../../shared/themes.mjs';

export const components = [
  {
    id: 'title-card',
    name: '刊头标题卡',
    categoryId: 'header',
    layer: 'skeleton',
    description: '期刊卷首语式封面题头，支持五大杂志版式变体、衬线/无衬线字体与眉题控制',
    params: [
      { key: 'kicker', label: '卷期 / 栏目', type: 'text', default: 'VOL. 14 · 生活散记' },
      { key: 'title', label: '主标题', type: 'text', default: '在日常的缝隙里，把文字排成喜欢的样子' },
      { key: 'subtitle', label: '导语摘要', type: 'textarea', default: '缓慢观察、认真记录，给每一个普通黄昏留一页纸的厚度。' },
      { key: 'author', label: '作者署名', type: 'text', default: '文 / 排版工作台' },
      { key: 'accentColor', label: '点缀主色', type: 'color', default: '#5e8e3e' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#fbfaf6' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#e2ddd0' },
      { key: 'titleColor', label: '标题颜色', type: 'color', default: '#30332e' },
      { key: 'textColor', label: '导语与署名色', type: 'color', default: '#5c6057' },
      {
        key: 'titleFont',
        label: '标题字体气质',
        type: 'select',
        default: FONT_SERIF_INLINE,
        options: [
          { value: FONT_SERIF_INLINE, label: '刊物衬线体（文艺 / 叙事）' },
          { value: FONT_SANS_INLINE, label: '编辑无衬线（纪实 / 现代）' }
        ]
      },
      { key: 'radius', label: '圆角 (px)', type: 'number', default: 8 },
      { key: 'bgImage', label: '叠底图（可选）', type: 'image', default: '', optional: true },
      { key: 'bgHeight', label: '底图高度 (px)', type: 'number', default: 260 },
      { key: 'bgScrim', label: '遮罩浓度 (0-1)', type: 'number', default: 0.62 }
    ],
    variants: [
      {
        id: 'minimal-editorial',
        name: '留白编辑',
        params: {
          kicker: 'ISSUE 01 · 留白特辑',
          accentColor: '#262626',
          bgColor: '#ffffff',
          borderColor: '#e5e5e3',
          titleColor: '#1d1d1f',
          textColor: '#6e6e73',
          titleFont: FONT_SERIF_INLINE,
          radius: 2
        }
      },
      {
        id: 'ink-monograph',
        name: '夜读叙事',
        params: {
          kicker: 'NIGHT READING · 夜刊',
          accentColor: '#c8b89a',
          bgColor: '#222524',
          borderColor: '#363a38',
          titleColor: '#f3efe6',
          textColor: '#b7b3a8',
          titleFont: FONT_SERIF_INLINE,
          radius: 8
        }
      },
      {
        id: 'clay-journal',
        name: '城市纪实',
        params: {
          kicker: 'CITY LOG · 现场手账',
          accentColor: '#a6563c',
          bgColor: '#f8f2ec',
          borderColor: '#e0d1c5',
          titleColor: '#362923',
          textColor: '#6f584c',
          titleFont: FONT_SANS_INLINE,
          radius: 4
        }
      },
      {
        id: 'geo-humanities',
        name: '地理人文',
        params: {
          kicker: 'ATLAS NO.04 · 风土观察',
          accentColor: '#3a6b88',
          bgColor: '#f3f7f9',
          borderColor: '#cfe0e9',
          titleColor: '#20333f',
          textColor: '#566f7e',
          titleFont: FONT_SERIF_INLINE,
          radius: 4
        }
      },
      {
        id: 'sage-paper',
        name: '轻松生活',
        params: {
          kicker: 'VOL. 14 · 生活散记',
          accentColor: '#5e8e3e',
          bgColor: '#fbfaf6',
          borderColor: '#e2ddd0',
          titleColor: '#30332e',
          textColor: '#5c6057',
          titleFont: FONT_SERIF_INLINE,
          radius: 10
        }
      }
    ],
    template: `
{{#if bgImage}}
<section style="margin: 14px 0 26px; border-radius: {{radius}}px; overflow: hidden; box-sizing: border-box;">
  <img src="{{bgImage}}" alt="{{title}}" style="display: block; width: 100%; height: {{bgHeight}}px; object-fit: cover;">
  <section style="margin-top: -{{bgHeight}}px; height: {{bgHeight}}px; display: flex; flex-direction: column; justify-content: flex-end; padding: 24px; background: linear-gradient(to top, rgba(10,12,16,{{bgScrim}}), rgba(10,12,16,0.12) 60%, rgba(10,12,16,0)); box-sizing: border-box;">
    <p style="margin: 0 0 10px; font-size: 11px; letter-spacing: 0.2em; color: rgba(255,255,255,0.85); font-weight: 600;">{{kicker}}</p>
    <h1 style="margin: 0 0 10px; font-family: {{titleFont}}; font-size: 24px; line-height: 1.45; font-weight: 700; color: #ffffff; letter-spacing: 0.04em; text-shadow: 0 1px 8px rgba(0,0,0,0.45);">{{title}}</h1>
    <p style="margin: 0 0 12px; font-size: 13px; line-height: 1.75; color: rgba(255,255,255,0.88);">{{subtitle}}</p>
    <p style="margin: 0; font-size: 12px; color: rgba(255,255,255,0.72); letter-spacing: 0.1em;">{{author}}</p>
  </section>
</section>
{{/if}}
{{#unless bgImage}}
<section style="margin: 14px -18px 26px; padding: 28px 18px 22px; background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: {{radius}}px; box-sizing: border-box;">
  <section style="display: flex; align-items: center; margin-bottom: 16px;">
    <section style="width: 28px; height: 2px; background-color: {{accentColor}}; flex-shrink: 0;"></section>
    <section style="flex: 1; height: 1px; background-color: {{borderColor}}; margin-left: 8px;"></section>
  </section>
  {{#if kicker}}
  <p style="margin: 0 0 12px; font-size: 11px; letter-spacing: 0.2em; color: {{accentColor}}; font-weight: 600; line-height: 1.4;">{{kicker}}</p>
  {{/if}}
  <h1 style="margin: 0 0 14px; font-family: {{titleFont}}; font-size: 22px; line-height: 1.48; font-weight: 700; color: {{titleColor}}; letter-spacing: 0.04em;">{{title}}</h1>
  {{#if subtitle}}
  <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.85; color: {{textColor}}; letter-spacing: 0.04em;">{{subtitle}}</p>
  {{/if}}
  {{#if author}}
  <section style="padding-top: 13px; border-top: 1px solid {{borderColor}}; display: flex; align-items: center; justify-content: space-between;">
    <p style="margin: 0; font-size: 12px; color: {{textColor}}; letter-spacing: 0.1em;">{{author}}</p>
    <span style="display: inline-block; width: 6px; height: 6px; border-radius: 99px; background-color: {{accentColor}};"></span>
  </section>
  {{/if}}
</section>
{{/unless}}`.trim()
  },
  {
    id: 'section-heading',
    name: '双线小标题',
    categoryId: 'header',
    layer: 'skeleton',
    description: '带索引编号与双段细线底座的章节小标题，可一键切换五大栏目气质',
    params: [
      { key: 'index', label: '序号标记', type: 'text', default: '01' },
      { key: 'sublabel', label: '英文副标', type: 'text', default: 'PART ONE' },
      { key: 'title', label: '小标题正文', type: 'text', default: '把注意力还给手边的事' },
      { key: 'accentColor', label: '点缀色', type: 'color', default: '#5e8e3e' },
      { key: 'bgColor', label: '底衬颜色', type: 'color', default: '#ffffff' },
      { key: 'titleColor', label: '标题颜色', type: 'color', default: '#30332e' },
      { key: 'lineColor', label: '细线颜色', type: 'color', default: '#e2ddd0' },
      { key: 'mutedColor', label: '副标颜色', type: 'color', default: '#8a8e84' },
      {
        key: 'titleFont',
        label: '标题字体',
        type: 'select',
        default: FONT_SERIF_INLINE,
        options: [
          { value: FONT_SERIF_INLINE, label: '刊物衬线体' },
          { value: FONT_SANS_INLINE, label: '编辑无衬线' }
        ]
      },
      { key: 'padY', label: '上下内边距 (px)', type: 'number', default: 2 },
      { key: 'padX', label: '左右内边距 (px)', type: 'number', default: 0 }
    ],
    variants: [
      {
        id: 'minimal-editorial',
        name: '留白编辑',
        params: {
          index: '01',
          sublabel: 'SECTION',
          accentColor: '#262626',
          bgColor: '#ffffff',
          titleColor: '#1d1d1f',
          lineColor: '#e5e5e3',
          mutedColor: '#8c8c88',
          titleFont: FONT_SERIF_INLINE,
          padY: 4,
          padX: 0
        }
      },
      {
        id: 'night-reading',
        name: '夜读叙事',
        params: {
          index: 'NIGHT · 01',
          sublabel: 'QUIET HOUR',
          accentColor: '#c8b89a',
          bgColor: '#222524',
          titleColor: '#f3efe6',
          lineColor: '#3a3e3c',
          mutedColor: '#9c988e',
          titleFont: FONT_SERIF_INLINE,
          padY: 16,
          padX: 18
        }
      },
      {
        id: 'urban-documentary',
        name: '城市纪实',
        params: {
          index: 'LOC.01',
          sublabel: 'FIELD NOTE',
          accentColor: '#a6563c',
          bgColor: '#f8f2ec',
          titleColor: '#362923',
          lineColor: '#dfd0c3',
          mutedColor: '#8d7263',
          titleFont: FONT_SANS_INLINE,
          padY: 14,
          padX: 16
        }
      },
      {
        id: 'geo-humanities',
        name: '地理人文',
        params: {
          index: 'NO.01',
          sublabel: 'GEOGRAPHY',
          accentColor: '#3a6b88',
          bgColor: '#ffffff',
          titleColor: '#20333f',
          lineColor: '#cddce5',
          mutedColor: '#6d8796',
          titleFont: FONT_SERIF_INLINE,
          padY: 4,
          padX: 0
        }
      },
      {
        id: 'easy-living',
        name: '轻松生活',
        params: {
          index: '01',
          sublabel: 'PART ONE',
          accentColor: '#5e8e3e',
          bgColor: '#ffffff',
          titleColor: '#30332e',
          lineColor: '#e2ddd0',
          mutedColor: '#8a8e84',
          titleFont: FONT_SANS_INLINE,
          padY: 2,
          padX: 0
        }
      }
    ],
    template: `
<section style="margin: 30px 0 18px; padding: {{padY}}px {{padX}}px; background-color: {{bgColor}}; border-radius: 8px; box-sizing: border-box;">
  <section style="margin-bottom: 8px; line-height: 1.2;">
    {{#if index}}
    <span style="display: inline-block; font-size: 11px; font-weight: 700; color: {{accentColor}}; letter-spacing: 0.16em; margin-right: 10px;">{{index}}</span>
    {{/if}}
    {{#if sublabel}}
    <span style="display: inline-block; font-size: 10px; color: {{mutedColor}}; letter-spacing: 0.18em;">{{sublabel}}</span>
    {{/if}}
  </section>
  <h2 style="margin: 0 0 12px; font-family: {{titleFont}}; font-size: 18px; font-weight: 700; line-height: 1.48; color: {{titleColor}}; letter-spacing: 0.05em;">{{title}}</h2>
  <section style="display: flex; align-items: center;">
    <section style="width: 34px; height: 2px; background-color: {{accentColor}}; flex-shrink: 0;"></section>
    <section style="flex: 1; height: 1px; background-color: {{lineColor}};"></section>
  </section>
</section>`.trim()
  },
  {
    id: 'capsule-badge',
    name: '胶囊手账眉标',
    categoryId: 'header',
    layer: 'skeleton',
    description: '开篇第一行的胶囊边框眉标，建立栏目仪式感',
    params: [
      { key: 'text', label: '眉标文字', type: 'text', default: 'DAILY NOTES · 生活手记' },
      { key: 'accentColor', label: '文字主色', type: 'color', default: '#8C6239' },
      { key: 'bgColor', label: '胶囊底色', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#EADFD2' }
    ],
    template: `
<section style="text-align: center; margin: 10px 0 24px;">
  <span style="display: inline-block; padding: 4px 14px; background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 20px; color: {{accentColor}}; font-size: 12px; letter-spacing: 2px;">{{text}}</span>
</section>`.trim()
  },
  {
    id: 'date-weather',
    name: '日历天气记录签',
    categoryId: 'header',
    layer: 'skeleton',
    description: '日期 / 天气 / 宜忌三段式开篇签，日记周记随笔适用',
    params: [
      { key: 'date', label: '日期栏目', type: 'text', default: '📅 NOV · 初冬随笔' },
      { key: 'weather', label: '天气气温', type: 'text', default: '☀️ 晴 · 16°C' },
      { key: 'mood', label: '今日宜忌', type: 'text', default: '☕ 宜慢煮热茶' },
      { key: 'accentColor', label: '宜忌主色', type: 'color', default: '#8C6239' },
      { key: 'secondaryColor', label: '分隔符色', type: 'color', default: '#D9A773' },
      { key: 'bgColor', label: '签条底色', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#EADFD2' },
      { key: 'mutedColor', label: '次要字色', type: 'color', default: '#8A7E72' }
    ],
    template: `
<section style="background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 10px; padding: 10px 12px; margin: 10px 0 26px; display: flex; flex-wrap: wrap; justify-content: flex-start; align-items: center; gap: 4px 12px; font-size: 11.5px; color: {{mutedColor}}; letter-spacing: 0.5px; box-sizing: border-box;">
  <span style="white-space: nowrap;">{{date}}</span>
  <span style="white-space: nowrap;"><span style="color: {{secondaryColor}};">|</span>&nbsp; {{weather}}</span>
  <span style="white-space: nowrap; color: {{accentColor}}; font-weight: 600;"><span style="color: {{secondaryColor}};">|</span>&nbsp; {{mood}}</span>
</section>`.trim()
  },
  {
    id: 'archive-masthead',
    name: '双线期号刊头',
    categoryId: 'header',
    layer: 'skeleton',
    description: '复古双线报刊刊头，左栏目右卷号，连载与月度盘点适用',
    params: [
      { key: 'masthead', label: '刊头栏目', type: 'text', default: 'WARM LIVING ARCHIVE · 温暖生活志' },
      { key: 'volume', label: '卷号', type: 'text', default: 'VOL. 12' },
      { key: 'accentColor', label: '刊头主色', type: 'color', default: '#8C6239' },
      { key: 'borderColor', label: '下线细色', type: 'color', default: '#EADFD2' },
      { key: 'mutedColor', label: '卷号字色', type: 'color', default: '#8A7E72' }
    ],
    template: `
<section style="border-top: 1.5px solid {{accentColor}}; border-bottom: 1px solid {{borderColor}}; padding: 8px 2px; margin: 10px 0 26px; display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; letter-spacing: 1.5px; box-sizing: border-box;">
  <span style="color: {{accentColor}}; font-weight: 600;">{{masthead}}</span>
  <span style="color: {{mutedColor}};">{{volume}}</span>
</section>`.trim()
  },
  {
    id: 'seal-badge',
    name: '印章式徽记',
    categoryId: 'header',
    layer: 'skeleton',
    description: '描边印章徽记：字与边框绑主色、底绑浅底槽，方/圆可切换；节气、栏目、特辑题头适用',
    params: [
      { key: 'text', label: '徽记文字', type: 'text', default: '二十四节气 · 霜降' },
      { key: 'accentColor', label: '印色（字与边框）', type: 'color', default: '#8E2927' },
      { key: 'bgColor', label: '印底', type: 'color', default: '#F9F5EE' },
      { key: 'radius', label: '圆角 (px，999=圆章)', type: 'number', default: 3 }
    ],
    template: `<section style="text-align: center; margin: 0 0 22px 0;"><span style="display: inline-block; border: 1px solid {{accentColor}}; color: {{accentColor}}; background-color: {{bgColor}}; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: {{radius}}px; letter-spacing: 2px;">{{text}}</span></section>`.trim()
  },
  {
    id: 'digest-masthead',
    name: '周刊双线刊头',
    categoryId: 'header',
    layer: 'skeleton',
    description: '左刊名右卷号刊头（inline-block 非 flex，避微信 flex 塌陷）；周刊、盘点、连载适用',
    params: [
      { key: 'masthead', label: '刊名', type: 'text', default: 'WEEKLY DIGEST · 灵感周刊' },
      { key: 'volume', label: '卷号', type: 'text', default: 'VOL. 88' },
      { key: 'accentColor', label: '刊名与底线色', type: 'color', default: '#3730A3' },
      { key: 'borderColor', label: '辅助线色', type: 'color', default: '#E5E7EB' },
      { key: 'mutedColor', label: '卷号字色', type: 'color', default: '#6B7280' }
    ],
    template: `<section style="border-bottom: 2px solid {{accentColor}}; padding-bottom: 12px; margin: 0 0 24px 0;"><span style="display: inline-block; width: 70%; font-size: 18px; font-weight: 800; color: {{accentColor}}; vertical-align: bottom;">{{masthead}}</span><span style="display: inline-block; width: 28%; text-align: right; font-size: 12px; color: {{mutedColor}}; font-weight: 600; vertical-align: bottom;">{{volume}}</span></section>`.trim()
  },
  {
    "id": "digest-badge",
    "name": "精选深度徽章",
    "categoryId": "header",
    layer: 'brand',
    "description": "极细描边胶囊徽章，精选 / 深度两档；零铺底暗黑安全；PRO 档待真有付费内容再启用，避免虚假稀缺",
    "params": [
      {
        "key": "text",
        "label": "徽章文字",
        "type": "text",
        "default": "精选"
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
        "key": "accentColor",
        "label": "描边色",
        "type": "color",
        "default": "#8A9A86"
      },
      {
        "key": "sageInk",
        "label": "字色",
        "type": "color",
        "default": "#4A5A46"
      },
      {
        "key": "bgColor",
        "label": "底色（默认透明）",
        "type": "color",
        "default": "rgba(0,0,0,0)"
      }
    ],
    template: `
<section style="margin: 0 0 10px; text-align: {{align}}; box-sizing: border-box;">
  <span style="display: inline-block; padding: 3px 12px; border: 1px solid {{accentColor}}; border-radius: 99px; background-color: {{bgColor}}; font-size: 10px; font-weight: 700; color: {{sageInk}}; letter-spacing: 0.18em;">{{text}}</span>
</section>`.trim()
  }
];
