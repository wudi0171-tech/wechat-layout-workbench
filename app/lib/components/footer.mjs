// 组件分类：关注结尾（footer）· 7 个
// A3（2026-11-25）：从 lib/ai-components.js 原文逐字搬出，未改任何字段；组件总顺序由 ai-components.js 的 COMPONENT_ORDER 决定。

export const components = [
  {
    id: 'follow-card',
    name: '星标关注卡',
    categoryId: 'footer',
    layer: 'brand',
    description: '文末订阅引导卡，支持五大刊物气质变体、头像槽与星标提示条',
    params: [
      { key: 'image', label: '头像 / 徽标', type: 'image', default: '' },
      { key: 'accountName', label: '公众号 / 主页名称', type: 'text', default: 'InkPress · 排版工作台' },
      { key: 'slogan', label: '一句话介绍', type: 'text', default: '每周分享排版灵感、生活切片与温柔设计' },
      { key: 'ctaText', label: '引导行动语', type: 'text', default: '点个关注 · 设为星标不错过每次更新' },
      { key: 'accentColor', label: '主题色', type: 'color', default: '#5e8e3e' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#fbfaf6' },
      { key: 'ctaBg', label: '底栏底色', type: 'color', default: '#eef4e8' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#e2ddd0' },
      { key: 'titleColor', label: '名称颜色', type: 'color', default: '#30332e' },
      { key: 'textColor', label: '简介颜色', type: 'color', default: '#5c6057' },
      { key: 'radius', label: '圆角 (px)', type: 'number', default: 8 },
      { key: 'bgImage', label: '叠底图（可选）', type: 'image', default: '', optional: true },
      { key: 'bgHeight', label: '底图高度 (px)', type: 'number', default: 200 },
      { key: 'bgScrim', label: '遮罩浓度 (0-1)', type: 'number', default: 0.6 }
    ],
    variants: [
      {
        id: 'minimal-editorial',
        name: '留白编辑',
        params: {
          accentColor: '#262626',
          bgColor: '#ffffff',
          ctaBg: '#f6f6f4',
          borderColor: '#e5e5e3',
          titleColor: '#1d1d1f',
          textColor: '#6e6e73',
          ctaText: '订阅栏目 · 获取每期纸面更新',
          radius: 3
        }
      },
      {
        id: 'deep-ink',
        name: '夜读叙事',
        params: {
          accentColor: '#c8b89a',
          bgColor: '#222524',
          ctaBg: '#191c1b',
          borderColor: '#363a38',
          titleColor: '#f3efe6',
          textColor: '#b5b1a6',
          ctaText: '星标夜刊 · 愿每晚都有安稳字句',
          radius: 8
        }
      },
      {
        id: 'urban-documentary',
        name: '城市纪实',
        params: {
          accentColor: '#a6563c',
          bgColor: '#f8f2ec',
          ctaBg: '#f1e2d6',
          borderColor: '#e0d1c5',
          titleColor: '#362923',
          textColor: '#6f584c',
          ctaText: '追踪连载 · 下一站城市现场见',
          radius: 6
        }
      },
      {
        id: 'geo-humanities',
        name: '地理人文',
        params: {
          accentColor: '#3a6b88',
          bgColor: '#f3f7f9',
          ctaBg: '#e2edf3',
          borderColor: '#cfe0e9',
          titleColor: '#20333f',
          textColor: '#566f7e',
          ctaText: '关注图志 · 一起阅读山川与人间',
          radius: 6
        }
      },
      {
        id: 'classic-card',
        name: '轻松生活',
        params: {
          accentColor: '#5e8e3e',
          bgColor: '#fbfaf6',
          ctaBg: '#eef4e8',
          borderColor: '#e2ddd0',
          titleColor: '#30332e',
          textColor: '#5c6057',
          ctaText: '点个关注 · 设为星标不错过每次更新',
          radius: 12
        }
      }
    ],
    template: `
{{#if bgImage}}
<section style="margin: 30px 0 18px; border-radius: {{radius}}px; overflow: hidden; box-sizing: border-box;">
  <img src="{{bgImage}}" alt="" style="display: block; width: 100%; height: {{bgHeight}}px; object-fit: cover;">
  <section style="margin-top: -{{bgHeight}}px; height: {{bgHeight}}px; display: flex; flex-direction: column; justify-content: flex-end; padding: 20px; background: linear-gradient(to top, rgba(10,12,16,{{bgScrim}}), rgba(10,12,16,0.15) 60%, rgba(10,12,16,0)); box-sizing: border-box;">
    <p style="margin: 0 0 4px; font-size: 16px; font-weight: 700; color: #ffffff; letter-spacing: 0.04em; text-shadow: 0 1px 8px rgba(0,0,0,0.4);">{{accountName}}</p>
    <p style="margin: 0 0 10px; font-size: 12px; color: rgba(255,255,255,0.85); line-height: 1.55;">{{slogan}}</p>
    <p style="margin: 0; font-size: 12px; font-weight: 600; color: #ffffff; letter-spacing: 0.1em;">{{ctaText}}</p>
  </section>
</section>
{{/if}}
{{#unless bgImage}}
<section style="margin: 30px 0 18px; background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: {{radius}}px; overflow: hidden; box-sizing: border-box;">
  <section style="padding: 18px 20px; display: flex; align-items: center;">
    {{#if image}}
    <img src="{{image}}" alt="{{accountName}}" style="display: block; width: 48px; height: 48px; border-radius: 99px; object-fit: cover; margin-right: 14px; border: 1px solid {{borderColor}}; flex-shrink: 0;" />
    {{/if}}
    <section style="flex: 1;">
      <p style="margin: 0 0 4px; font-size: 15px; font-weight: 700; color: {{titleColor}}; letter-spacing: 0.04em;">{{accountName}}</p>
      <p style="margin: 0; font-size: 12px; color: {{textColor}}; line-height: 1.55; letter-spacing: 0.03em;">{{slogan}}</p>
    </section>
  </section>
  <section style="padding: 10px 20px; background-color: {{ctaBg}}; border-top: 1px solid {{borderColor}}; text-align: center;">
    <p style="margin: 0; font-size: 12px; font-weight: 600; color: {{accentColor}}; letter-spacing: 0.1em;">{{ctaText}}</p>
  </section>
</section>
{{/unless}}`.trim()
  },
  {
    id: 'end-signoff',
    name: '刊尾落款章',
    categoryId: 'footer',
    layer: 'brand',
    description: '书刊版权页式文末落款，含编排署名、刊期与方形印章',
    params: [
      { key: 'credits', label: '署名信息', type: 'textarea', default: '文字 / 编辑部\n排版 / InkPress 工作台\n图源 / 示例素材库' },
      { key: 'date', label: '刊期 / 季节', type: 'text', default: '2026 · 冬' },
      { key: 'seal', label: '印章单字', type: 'text', default: '完' },
      { key: 'accentColor', label: '印章色', type: 'color', default: '#5e8e3e' },
      { key: 'borderColor', label: '顶线色', type: 'color', default: '#e2ddd0' },
      { key: 'mutedColor', label: '署名字色', type: 'color', default: '#8a8e84' }
    ],
    template: `
<section style="margin: 30px 0 14px; padding-top: 20px; border-top: 1px solid {{borderColor}}; display: flex; align-items: flex-end; justify-content: space-between; box-sizing: border-box;">
  <section>
    <p style="margin: 0; font-size: 12px; line-height: 1.95; color: {{mutedColor}}; letter-spacing: 0.07em;">{{credits}}</p>
  </section>
  <section style="text-align: right; flex-shrink: 0; margin-left: 16px;">
    {{#if seal}}
    <span style="display: inline-block; width: 28px; height: 28px; line-height: 26px; text-align: center; border: 1px solid {{accentColor}}; border-radius: 3px; font-size: 12px; font-weight: 700; color: {{accentColor}}; margin-bottom: 6px;">{{seal}}</span>
    {{/if}}
    {{#if date}}
    <p style="margin: 0; font-size: 11px; color: {{mutedColor}}; letter-spacing: 0.12em;">{{date}}</p>
    {{/if}}
  </section>
</section>`.trim()
  },
  {
    id: 'night-meter',
    name: '夜读灯',
    categoryId: 'footer',
    layer: 'brand',
    description: '夜读小巧思：月亮 + 预计阅读时长，安静收尾',
    params: [
      { key: 'minutes', label: '阅读分钟', type: 'text', default: '6' },
      { key: 'text', label: '夜语', type: 'text', default: '夜读 · 把灯调暗一点' },
      { key: 'accentColor', label: '月色', type: 'color', default: '#30332e' }
    ],
    template: `
<section style="margin: 22px 0; text-align: center; box-sizing: border-box;">
  <p style="margin: 0; font-size: 12px; color: {{accentColor}}; letter-spacing: 0.14em;">☾ {{text}} · 约 {{minutes}} 分钟</p>
</section>`.trim()
  },
  {
    id: 'comment-signoff',
    name: '留言互动署名卡',
    categoryId: 'footer',
    layer: 'brand',
    description: '文末留言引导 + 主理人署名，强化个人品牌与评论互动',
    params: [
      { key: 'prompt', label: '互动抬头', type: 'text', default: '💬 今日留言小互动' },
      { key: 'invite', label: '互动引导', type: 'textarea', default: '最近有什么让你觉得“生活真美好”的微小瞬间？\n欢迎在评论区告诉我，我们一起收集日常里的微光。' },
      { key: 'signoff', label: '署名行', type: 'text', default: '撰文 & 排版 / InkPress · 感谢你的每一次阅读与「在看」' },
      { key: 'accentColor', label: '抬头主色', type: 'color', default: '#8C6239' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#EADFD2' },
      { key: 'textColor', label: '引导字色', type: 'color', default: '#5C4F42' },
      { key: 'mutedColor', label: '署名字色', type: 'color', default: '#8A7E72' }
    ],
    template: `
<section style="background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 12px; padding: 20px; margin: 36px 0 16px; text-align: center; box-sizing: border-box;">
  <p style="margin: 0 0 6px 0; font-size: 13px; font-weight: 600; color: {{accentColor}}; letter-spacing: 1.5px;">{{prompt}}</p>
  <p style="margin: 0 0 16px 0; font-size: 13.5px; color: {{textColor}}; line-height: 1.8;">{{invite}}</p>
  <section style="border-top: 1px dashed {{borderColor}}; padding-top: 12px; font-size: 11.5px; color: {{mutedColor}}; letter-spacing: 1px;">{{signoff}}</section>
</section>`.trim()
  },
  {
    "id": "outro-question",
    "name": "结尾单句提问",
    "categoryId": "footer",
    layer: 'brand',
    "description": "结尾序列第一块：无卡加粗单句开放提问，承接正文情绪，避免文末双卡打架",
    "params": [
      {
        "key": "text",
        "label": "提问单句",
        "type": "text",
        "default": "今天哪一个小瞬间，值得被记录下来？"
      },
      {
        "key": "fontSize",
        "label": "字号 (px)",
        "type": "number",
        "default": 14
      },
      {
        "key": "inkColor",
        "label": "字色",
        "type": "color",
        "default": "#3E362E"
      }
    ],
    template: `
<p style="margin: 26px 0 4px; text-align: center; font-size: {{fontSize}}px; font-weight: 700; color: {{inkColor}}; letter-spacing: 0.06em; line-height: 1.8;">{{text}}</p>`.trim()
  },
  {
    "id": "brand-outro-card",
    "name": "明亮标本签品牌卡",
    "categoryId": "footer",
    layer: 'brand',
    "description": "文末明亮生活风品牌卡：暖纸标本签 + 虚线撕裂抬头 + 48px 徽记 + 可复制声明与描边口令行；零色块铺底，暗黑反色安全",
    "params": [
      {
        "key": "image",
        "label": "左上徽记（48px 小像）",
        "type": "image",
        "default": "",
        "optional": true
      },
      {
        "key": "badgeSize",
        "label": "徽记尺寸 (px)",
        "type": "number",
        "default": 48
      },
      {
        "key": "accountName",
        "label": "账号名称",
        "type": "text",
        "default": "InkPress · 排版工作台"
      },
      {
        "key": "volText",
        "label": "刊期 / 标本编号",
        "type": "text",
        "default": "No.001 · 刊物手记"
      },
      {
        "key": "stamp",
        "label": "微印章（1-2 字或短日期）",
        "type": "text",
        "default": "印"
      },
      {
        "key": "statement1",
        "label": "声明第一行",
        "type": "text",
        "default": "原创整理 · 引用素材均已注明出处"
      },
      {
        "key": "statement2",
        "label": "声明第二行",
        "type": "text",
        "default": "仅供学习交流 · 如有不妥请联系删除"
      },
      {
        "key": "ctaTag",
        "label": "口令标签（限 4 字）",
        "type": "text",
        "default": "互动口令"
      },
      {
        "key": "ctaPrefix",
        "label": "口令前缀",
        "type": "text",
        "default": "后台回复「"
      },
      {
        "key": "keyword",
        "label": "暗号（可复制）",
        "type": "text",
        "default": "排版"
      },
      {
        "key": "ctaSuffix",
        "label": "口令后缀",
        "type": "text",
        "default": "」领本期组件清单"
      },
      {
        "key": "accentColor",
        "label": "鼠尾草装饰色",
        "type": "color",
        "default": "#8A9A86"
      },
      {
        "key": "sageInk",
        "label": "鼠尾草文字色",
        "type": "color",
        "default": "#4A5A46"
      },
      {
        "key": "brownInk",
        "label": "关键字 / 印章色",
        "type": "color",
        "default": "#7D5632"
      },
      {
        "key": "paperColor",
        "label": "纸底颜色",
        "type": "color",
        "default": "#FBF7EF"
      },
      {
        "key": "inkColor",
        "label": "主字色",
        "type": "color",
        "default": "#3E362E"
      },
      {
        "key": "mutedColor",
        "label": "次字色",
        "type": "color",
        "default": "#6B6259"
      },
      {
        "key": "borderColor",
        "label": "外框发丝线",
        "type": "color",
        "default": "#D9CFC1"
      },
      {
        "key": "dashColor",
        "label": "抬头虚线",
        "type": "color",
        "default": "#DFD6C7"
      },
      {
        "key": "hairColor",
        "label": "底栏发丝线",
        "type": "color",
        "default": "#E8E1D5"
      },
      {
        "key": "radius",
        "label": "圆角 (px)",
        "type": "number",
        "default": 8
      }
    ],
    template: `
<section style="margin: 30px 0 12px; padding: 16px; background-color: {{paperColor}}; border: 1px solid {{borderColor}}; border-radius: {{radius}}px; overflow: hidden; box-sizing: border-box;">
  <section style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 12px; border-bottom: 1px dashed {{dashColor}};">
    <section style="display: flex; align-items: center; min-width: 0;">
      {{#if image}}
      <img src="{{image}}" alt="{{accountName}}" style="display: block; width: {{badgeSize}}px; height: {{badgeSize}}px; object-fit: contain; margin-right: 10px; flex-shrink: 0;" />
      {{/if}}
      <section style="min-width: 0;">
        <p style="margin: 0 0 3px; font-size: 15px; font-weight: 700; color: {{inkColor}}; letter-spacing: 0.04em;">{{accountName}}</p>
        <p style="margin: 0; font-size: 11px; color: {{mutedColor}}; letter-spacing: 0.1em; font-family: 'SF Mono', Consolas, monospace;">{{volText}}</p>
      </section>
    </section>
    {{#if stamp}}
    <span style="display: inline-block; height: 20px; min-width: 20px; line-height: 18px; padding: 0 4px; text-align: center; border: 1px solid {{brownInk}}; border-radius: 4px; font-size: 10px; font-weight: 700; color: {{brownInk}}; white-space: nowrap; flex-shrink: 0; margin-left: 10px; box-sizing: border-box;">{{stamp}}</span>
    {{/if}}
  </section>
  <section style="padding: 12px 0;">
    <p style="margin: 0 0 2px; font-size: 12px; color: {{inkColor}}; line-height: 1.75; letter-spacing: 0.05em;">{{statement1}}</p>
    <p style="margin: 0; font-size: 12px; color: {{mutedColor}}; line-height: 1.75; letter-spacing: 0.05em;">{{statement2}}</p>
  </section>
  <section style="padding-top: 10px; border-top: 1px solid {{hairColor}}; display: flex; align-items: center; flex-wrap: wrap;">
    {{#if ctaTag}}
    <span style="display: inline-block; padding: 1px 6px; border: 1px solid {{accentColor}}; border-radius: 4px; font-size: 11px; font-weight: 600; color: {{sageInk}}; letter-spacing: 0.08em; margin-right: 8px; flex-shrink: 0;">{{ctaTag}}</span>
    {{/if}}
    <p style="margin: 0; font-size: 12px; color: {{inkColor}}; letter-spacing: 0.04em; line-height: 1.7;">{{ctaPrefix}}<strong style="color: {{brownInk}}; font-weight: 700;">{{keyword}}</strong>{{ctaSuffix}}</p>
  </section>
</section>`.trim()
  },
  {
    "id": "signoff-inline",
    "name": "单行署名章",
    "categoryId": "footer",
    layer: 'brand',
    "description": "紧凑单行主理署名 + 18px 微印章 + 刊期，下方 4px 圆点收束；与品牌卡的账号信息互补不重复",
    "params": [
      {
        "key": "credits",
        "label": "署名行",
        "type": "text",
        "default": "主理 / 采编：编辑部"
      },
      {
        "key": "seal",
        "label": "印章单字",
        "type": "text",
        "default": "印"
      },
      {
        "key": "volume",
        "label": "刊期",
        "type": "text",
        "default": "Vol.12"
      },
      {
        "key": "accentColor",
        "label": "印章描边色",
        "type": "color",
        "default": "#8A9A86"
      },
      {
        "key": "sageInk",
        "label": "印章字色",
        "type": "color",
        "default": "#4A5A46"
      },
      {
        "key": "mutedColor",
        "label": "署名字色",
        "type": "color",
        "default": "#6B6259"
      }
    ],
    template: `
<section style="margin: 18px 0 6px; text-align: center; box-sizing: border-box;">
  <p style="margin: 0; font-size: 12px; color: {{mutedColor}}; letter-spacing: 0.08em;">
    <span>{{credits}}</span>
    {{#if seal}}
    <span style="display: inline-block; width: 18px; height: 18px; line-height: 16px; text-align: center; border: 1px solid {{accentColor}}; border-radius: 3px; font-size: 10px; font-weight: 700; color: {{sageInk}}; margin: 0 6px; vertical-align: -3px;">{{seal}}</span>
    {{/if}}
    {{#if volume}}
    <span style="font-size: 11px; letter-spacing: 0.12em;">{{volume}}</span>
    {{/if}}
  </p>
  <section style="width: 4px; height: 4px; border-radius: 99px; background-color: {{accentColor}}; margin: 10px auto 0;"></section>
</section>`.trim()
  },
  {
    id: 'lazy-cloud-outro',
    name: '暖纸刊尾卡',
    categoryId: 'footer',
    layer: 'brand',
    description: '暖纸刊尾卡 + 圆形徽记 + 刊期印章 + 虚线剪刀分隔 + 三栏编辑信息 + 胶囊互动底栏（微信暗黑模式安全）',
    params: [
      { key: 'image', label: '圆形徽记', type: 'image', default: 'am6oaib' },
      { key: 'badgeSize', label: '圆形徽记尺寸 (px)', type: 'number', default: 68 },
      { key: 'title', label: '主标题', type: 'text', default: '感谢你的阅读' },
      { key: 'subtitle1', label: '副标题第一行', type: 'text', default: '愿你在忙碌的日常里' },
      { key: 'subtitle2', label: '副标题第二行', type: 'text', default: '也能留住一件顺手的小事。' },
      { key: 'issueText', label: '右上刊期', type: 'text', default: 'ISSUE 003' },
      { key: 'stampTop', label: '印章上行（2字）', type: 'text', default: '印记' },
      { key: 'stampBottom', label: '印章下行（2字）', type: 'text', default: '刊尾' },
      { key: 'col1Title', label: '左栏标题', type: 'text', default: '本期整理' },
      { key: 'col1Body', label: '左栏内容', type: 'text', default: 'InkPress · 排版工作台' },
      { key: 'col2Title', label: '中栏标题', type: 'text', default: '评论聊聊' },
      { key: 'col2Body', label: '中栏内容', type: 'text', default: '欢迎在评论区聊聊你的想法' },
      { key: 'col3Title', label: '右栏标题', type: 'text', default: '关于这里' },
      { key: 'col3Body', label: '右栏内容', type: 'text', default: '内容排版 × 视觉手帖' },
      { key: 'ctaPrompt', label: '底栏引导语', type: 'text', default: '喜欢这篇文章吗？' },
      { key: 'ctaActions', label: '底栏操作提示', type: 'text', default: '点赞 · 分享 · 在看' },
      { key: 'paperColor', label: '暖纸底色', type: 'color', default: '#FBF8F3' },
      { key: 'borderColor', label: '外框细线色', type: 'color', default: '#D6CFC4' },
      { key: 'dashColor', label: '虚线剪刀色', type: 'color', default: '#C8BFAF' },
      { key: 'stampColor', label: '印章朱砂棕', type: 'color', default: '#8C5A44' },
      { key: 'inkColor', label: '主字色', type: 'color', default: '#2C2A27' },
      { key: 'mutedColor', label: '次字色', type: 'color', default: '#6E685F' },
      { key: 'radius', label: '圆角 (px)', type: 'number', default: 12 }
    ],
    template: `
<section style="margin: 28px 0 14px; padding: 20px 18px 18px; background-color: {{paperColor}}; border: 1px solid {{borderColor}}; border-radius: {{radius}}px; box-sizing: border-box;">
  <section style="display: flex; align-items: center; justify-content: space-between; gap: 12px;">
    <section style="display: flex; align-items: center; min-width: 0; flex: 1;">
      {{#if image}}
      <section style="width: {{badgeSize}}px; height: {{badgeSize}}px; border-radius: 999px; border: 1px solid {{borderColor}}; background-color: #FFFFFF; padding: 3px; overflow: hidden; flex-shrink: 0; margin-right: 14px; box-sizing: border-box;">
        <img src="{{image}}" alt="{{title}}" style="display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 999px;" />
      </section>
      {{/if}}
      <section style="min-width: 0; flex: 1;">
        <p style="margin: 0 0 5px; font-size: 18px; font-weight: 700; color: {{inkColor}}; letter-spacing: 0.06em; font-family: Songti SC, Noto Serif CJK SC, Source Han Serif SC, STSong, Georgia, serif; line-height: 1.35;">{{title}}</p>
        {{#if subtitle1}}
        <p style="margin: 0; font-size: 12px; color: {{mutedColor}}; line-height: 1.65; letter-spacing: 0.04em;">{{subtitle1}}</p>
        {{/if}}
        {{#if subtitle2}}
        <p style="margin: 0; font-size: 12px; color: {{mutedColor}}; line-height: 1.65; letter-spacing: 0.04em;">{{subtitle2}}</p>
        {{/if}}
      </section>
    </section>
    <section style="display: flex; align-items: center; gap: 8px; flex-shrink: 0; align-self: flex-start;">
      {{#if issueText}}
      <span style="font-size: 10.5px; color: {{mutedColor}}; letter-spacing: 0.14em; font-family: 'SF Mono', Consolas, monospace; white-space: nowrap;">{{issueText}}</span>
      {{/if}}
      {{#if stampTop}}
      <section style="border: 1.5px solid {{stampColor}}; border-radius: 4px; padding: 2px 4px; text-align: center; line-height: 1.15; color: {{stampColor}}; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; font-family: Songti SC, Noto Serif CJK SC, STSong, serif;">
        <p style="margin: 0;">{{stampTop}}</p>
        {{#if stampBottom}}<p style="margin: 0;">{{stampBottom}}</p>{{/if}}
      </section>
      {{/if}}
    </section>
  </section>
  <section style="display: flex; align-items: center; margin: 16px 0 14px;">
    <section style="flex: 1; height: 0; border-top: 1px dashed {{dashColor}};"></section>
    <span style="margin-left: 8px; font-size: 12px; color: {{mutedColor}}; line-height: 1;">✂</span>
  </section>
  <section style="display: flex; align-items: stretch; justify-content: space-between; gap: 10px; margin-bottom: 16px;">
    <section style="flex: 1; min-width: 0; border-left: 1.5px solid {{borderColor}}; padding-left: 9px; box-sizing: border-box;">
      <p style="margin: 0 0 4px; font-size: 12px; font-weight: 700; color: {{inkColor}}; letter-spacing: 0.04em;">{{col1Title}}</p>
      <p style="margin: 0; font-size: 11px; color: {{mutedColor}}; line-height: 1.55;">{{col1Body}}</p>
    </section>
    <section style="flex: 1; min-width: 0; border-left: 1.5px solid {{borderColor}}; padding-left: 9px; box-sizing: border-box;">
      <p style="margin: 0 0 4px; font-size: 12px; font-weight: 700; color: {{inkColor}}; letter-spacing: 0.04em;">{{col2Title}}</p>
      <p style="margin: 0; font-size: 11px; color: {{mutedColor}}; line-height: 1.55;">{{col2Body}}</p>
    </section>
    <section style="flex: 1; min-width: 0; border-left: 1.5px solid {{borderColor}}; padding-left: 9px; box-sizing: border-box;">
      <p style="margin: 0 0 4px; font-size: 12px; font-weight: 700; color: {{inkColor}}; letter-spacing: 0.04em;">{{col3Title}}</p>
      <p style="margin: 0; font-size: 11px; color: {{mutedColor}}; line-height: 1.55;">{{col3Body}}</p>
    </section>
  </section>
  <section style="border: 1px solid {{borderColor}}; border-radius: 999px; padding: 8px 14px; text-align: center; background-color: #FFFFFF; box-sizing: border-box;">
    <p style="margin: 0; font-size: 12px; color: {{inkColor}}; letter-spacing: 0.05em; line-height: 1.5;">
      <span>♡ {{ctaPrompt}}</span>
      <span style="color: {{dashColor}}; margin: 0 10px;">|</span>
      <span style="color: {{mutedColor}};">{{ctaActions}}</span>
    </p>
  </section>
</section>`.trim()
  }
];
