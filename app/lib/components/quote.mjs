// 组件分类：引用金句（quote）· 4 个
// A3（2026-11-25）：从 lib/ai-components.js 原文逐字搬出，未改任何字段；组件总顺序由 ai-components.js 的 COMPONENT_ORDER 决定。
import { FONT_SERIF_INLINE } from '../../shared/themes.mjs';

export const components = [
  {
    id: 'quote-highlight',
    name: '双线金句卡',
    categoryId: 'quote',
    layer: 'content',
    description: '书页式提炼金句，支持五大杂志情绪变体、对齐与字距调整',
    params: [
      { key: 'quote', label: '金句内容', type: 'textarea', default: '生活不是用来赶路的清单，\n而是允许自己停下来看清微光的瞬间。' },
      { key: 'source', label: '出处 / 落款', type: 'text', default: '—— 《日常手帖》' },
      { key: 'accentColor', label: '点缀色', type: 'color', default: '#5e8e3e' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#fbfaf6' },
      { key: 'borderColor', label: '上下细线色', type: 'color', default: '#e2ddd0' },
      { key: 'quoteColor', label: '金句文字色', type: 'color', default: '#30332e' },
      { key: 'sourceColor', label: '出处文字色', type: 'color', default: '#8a8e84' },
      { key: 'align', label: '对齐方式', type: 'select', default: 'center', options: ['center', 'left'] },
      { key: 'bgImage', label: '叠底图（可选）', type: 'image', default: '', optional: true },
      { key: 'bgHeight', label: '底图高度 (px)', type: 'number', default: 220 },
      { key: 'bgScrim', label: '遮罩浓度 (0-1)', type: 'number', default: 0.6 }
    ],
    variants: [
      {
        id: 'minimal-editorial',
        name: '留白编辑',
        params: {
          accentColor: '#262626',
          bgColor: '#ffffff',
          borderColor: '#e5e5e3',
          quoteColor: '#1d1d1f',
          sourceColor: '#8c8c88',
          align: 'center'
        }
      },
      {
        id: 'quiet-ink',
        name: '夜读叙事',
        params: {
          accentColor: '#c8b89a',
          bgColor: '#222524',
          borderColor: '#3a3e3c',
          quoteColor: '#f3efe6',
          sourceColor: '#9c988e',
          align: 'center'
        }
      },
      {
        id: 'urban-documentary',
        name: '城市纪实',
        params: {
          accentColor: '#a6563c',
          bgColor: '#f8f2ec',
          borderColor: '#e0d1c5',
          quoteColor: '#362923',
          sourceColor: '#8d7263',
          align: 'left'
        }
      },
      {
        id: 'geo-humanities',
        name: '地理人文',
        params: {
          accentColor: '#3a6b88',
          bgColor: '#f3f7f9',
          borderColor: '#cfe0e9',
          quoteColor: '#20333f',
          sourceColor: '#6d8796',
          align: 'center'
        }
      },
      {
        id: 'centered-sage',
        name: '轻松生活',
        params: {
          accentColor: '#5e8e3e',
          bgColor: '#fbfaf6',
          borderColor: '#e2ddd0',
          quoteColor: '#30332e',
          sourceColor: '#8a8e84',
          align: 'center'
        }
      }
    ],
    template: `
{{#if bgImage}}
<section style="margin: 28px 0; border-radius: 8px; overflow: hidden; box-sizing: border-box;">
  <img src="{{bgImage}}" alt="" style="display: block; width: 100%; height: {{bgHeight}}px; object-fit: cover;">
  <section style="margin-top: -{{bgHeight}}px; height: {{bgHeight}}px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; background-color: rgba(10,12,16,{{bgScrim}}); text-align: center; box-sizing: border-box;">
    <p style="margin: 0 0 10px; font-size: 26px; line-height: 1; color: rgba(255,255,255,0.8); font-family: Georgia, serif;">“</p>
    <p style="margin: 0 0 12px; font-family: Georgia, 'Songti SC', serif; font-size: 17px; line-height: 1.9; font-weight: 600; color: #ffffff; letter-spacing: 0.08em; text-shadow: 0 1px 8px rgba(0,0,0,0.4);">{{quote}}</p>
    <p style="margin: 0; font-size: 12px; color: rgba(255,255,255,0.75); letter-spacing: 0.12em;">{{source}}</p>
  </section>
</section>
{{/if}}
{{#unless bgImage}}
<section style="margin: 28px 0; padding: 26px 22px; text-align: {{align}}; border-top: 1px solid {{borderColor}}; border-bottom: 1px solid {{borderColor}}; background-color: {{bgColor}}; box-sizing: border-box;">
  <p style="margin: 0 0 10px; font-size: 26px; line-height: 1; color: {{accentColor}}; font-family: Georgia, serif;">“</p>
  <p style="margin: 0 0 14px; font-family: ${FONT_SERIF_INLINE}; font-size: 16.5px; line-height: 1.9; font-weight: 600; color: {{quoteColor}}; letter-spacing: 0.08em;">{{quote}}</p>
  {{#if source}}
  <p style="margin: 0; font-size: 12px; color: {{sourceColor}}; letter-spacing: 0.12em;">{{source}}</p>
  {{/if}}
</section>
{{/unless}}`.trim()
  },
  {
    id: 'citation-block',
    name: '方框引用卡',
    categoryId: 'quote',
    layer: 'content',
    description: '四周细线围合的书摘卡，摒弃粗左竖线，呈现温润的印刷边距',
    params: [
      { key: 'label', label: '引文标记', type: 'text', default: '摘录' },
      { key: 'content', label: '引用正文', type: 'textarea', default: '好的版式像一扇干净的窗，读者透过它直接看见文字里的风景，而不会先被窗户本身的雕花抢走视线。' },
      { key: 'author', label: '来源说明', type: 'text', default: '来自 排版手记' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#fbfaf6' }
    ],
    template: `
<blockquote style="margin: 22px 0; padding: 18px 20px; background-color: {{bgColor}}; border: 1px solid #e2ddd0; border-radius: 8px; box-sizing: border-box;">
  {{#if label}}
  <p style="margin: 0 0 10px; font-size: 11px; color: #5e8e3e; font-weight: 600; letter-spacing: 0.16em;">「 {{label}} 」</p>
  {{/if}}
  <p style="margin: 0 0 12px; font-size: 14px; line-height: 1.88; color: #4c5048; letter-spacing: 0.05em;">{{content}}</p>
  {{#if author}}
  <p style="margin: 0; font-size: 12px; color: #8a8e84; text-align: right; letter-spacing: 0.08em;">— {{author}}</p>
  {{/if}}
</blockquote>`.trim()
  },
  {
    id: 'lead-quote',
    name: '左竖线导语框',
    categoryId: 'quote',
    layer: 'content',
    description: '主力导语：左竖辅色线 + 浅底右圆角，柔和不抢戏',
    params: [
      { key: 'content', label: '导语内容', type: 'textarea', default: '把日子过慢一点，去留意清晨杯沿升起的热气、傍晚风吹过窗纱的弧度，以及那些微小却笃定的日常瞬间。' },
      { key: 'accentColor', label: '左竖线色', type: 'color', default: '#D9A773' },
      { key: 'bgColor', label: '浅底色', type: 'color', default: '#FAF6F0' },
      { key: 'textColor', label: '导语字色', type: 'color', default: '#5C4F42' }
    ],
    template: `
<section style="background-color: {{bgColor}}; border-left: 3px solid {{accentColor}}; border-radius: 0 8px 8px 0; padding: 16px 18px; margin: 20px 0 28px; color: {{textColor}}; font-size: 14px; line-height: 1.85; letter-spacing: 1.2px; box-sizing: border-box;">
  <p style="margin: 0; text-align: justify;">{{content}}</p>
</section>`.trim()
  },
  {
    id: 'muji-note',
    name: '竖排旁注',
    categoryId: 'quote',
    layer: 'content',
    description: '竖排右置旁注（writing-mode: vertical-rl）+ 细虚线界栏：日系纸本签名细节，批注、俳句、辑者按适用',
    params: [
      { key: 'text', label: '旁注文字', type: 'text', default: '物之美，在于用之久' },
      { key: 'height', label: '竖栏高度 (px)', type: 'number', default: 180 },
      { key: 'mutedColor', label: '旁注字色', type: 'color', default: '#8C867E' },
      { key: 'borderColor', label: '虚线界栏', type: 'color', default: '#E5E2DC' }
    ],
    template: `<section style="margin: 0 0 14px 0; text-align: right;"><span style="display: inline-block; writing-mode: vertical-rl; letter-spacing: 2px; font-size: 12.5px; color: {{mutedColor}}; border-left: 1px dashed {{borderColor}}; padding-left: 10px; height: {{height}}px;">{{text}}</span></section>`.trim()
  }
];
