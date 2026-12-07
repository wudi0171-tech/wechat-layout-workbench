// 组件分类：SVG 互动（svg）· 6 个
// A3（2026-11-25）：从 lib/ai-components.js 原文逐字搬出，未改任何字段；组件总顺序由 ai-components.js 的 COMPONENT_ORDER 决定。

export const components = [
  {
    id: 'svg-envelope',
    name: '火漆拆信信封',
    categoryId: 'svg',
    layer: 'content',
    description: '点击火漆印章：信封翻盖淡出、信纸抽出，零 JS 原生 SMIL 触发',
    params: [
      { key: 'heading', label: '信纸抬头', type: 'text', default: '✦ 今日生活寄语 ✦' },
      { key: 'line1', label: '寄语第一行', type: 'text', default: '“允许一切发生，' },
      { key: 'line2', label: '寄语第二行', type: 'text', default: '像午后的树影接纳每一阵微风。”' },
      { key: 'foot', label: '信纸落款', type: 'text', default: '— 感谢你读到这里 · 祝今天愉快 —' },
      { key: 'accentColor', label: '印章主色', type: 'color', default: '#8C6239' },
      { key: 'secondaryColor', label: '描边辅色', type: 'color', default: '#D9A773' },
      { key: 'bgColor', label: '信封浅底', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '折页细线', type: 'color', default: '#EADFD2' },
      { key: 'textColor', label: '寄语字色', type: 'color', default: '#3E362E' },
      { key: 'mutedColor', label: '落款字色', type: 'color', default: '#8A7E72' }
    ],
    xhsTemplate: `
<section style="margin: 18px auto; text-align: center;">
  <svg viewBox="0 0 360 260" width="100%" style="max-width: 380px; display: inline-block; overflow: visible;">
    <rect x="20" y="70" width="320" height="170" rx="8" fill="{{borderColor}}" />
    <rect x="16" y="66" width="320" height="170" rx="8" fill="#EFE5D8" stroke="{{secondaryColor}}" stroke-width="1" />
    <path d="M16,66 L176,155 L16,236 Z" fill="#F5EDE1" />
    <path d="M336,66 L176,155 L336,236 Z" fill="#F5EDE1" />
    <path d="M16,236 L176,146 L336,236 Z" fill="{{bgColor}}" stroke="{{borderColor}}" stroke-width="1" />
    <g transform="translate(0,-52)">
      <rect x="34" y="74" width="284" height="150" rx="6" fill="#FFFDF9" stroke="{{borderColor}}" stroke-width="1" />
      <text x="176" y="105" text-anchor="middle" fill="{{accentColor}}" font-size="13" font-weight="600" letter-spacing="2">{{heading}}</text>
      <line x1="64" y1="118" x2="288" y2="118" stroke="{{borderColor}}" stroke-width="1" stroke-dasharray="3,3" />
      <text x="176" y="142" text-anchor="middle" fill="{{textColor}}" font-size="12.5" letter-spacing="1">{{line1}}</text>
      <text x="176" y="164" text-anchor="middle" fill="{{textColor}}" font-size="12.5" letter-spacing="1">{{line2}}</text>
      <text x="176" y="192" text-anchor="middle" fill="{{mutedColor}}" font-size="10.5" letter-spacing="1.5">{{foot}}</text>
    </g>
  </svg>
</section>`.trim(),
    template: `
<section style="margin: 24px auto; text-align: center;">
  <svg viewBox="0 0 360 260" width="100%" style="max-width: 380px; display: inline-block; overflow: visible; user-select: none; -webkit-tap-highlight-color: transparent;">
    <rect x="20" y="70" width="320" height="170" rx="8" fill="{{borderColor}}" />
    <rect x="16" y="66" width="320" height="170" rx="8" fill="#EFE5D8" stroke="{{secondaryColor}}" stroke-width="1" />
    <path d="M16,66 L176,155 L16,236 Z" fill="#F5EDE1" />
    <path d="M336,66 L176,155 L336,236 Z" fill="#F5EDE1" />
    <path d="M16,236 L176,146 L336,236 Z" fill="{{bgColor}}" stroke="{{borderColor}}" stroke-width="1" />
    <g id="envLetter_{{uid}}">
      <rect x="34" y="74" width="284" height="150" rx="6" fill="#FFFDF9" stroke="{{borderColor}}" stroke-width="1" />
      <text x="176" y="105" text-anchor="middle" fill="{{accentColor}}" font-size="13" font-weight="600" letter-spacing="2">{{heading}}</text>
      <line x1="64" y1="118" x2="288" y2="118" stroke="{{borderColor}}" stroke-width="1" stroke-dasharray="3,3" />
      <text x="176" y="142" text-anchor="middle" fill="{{textColor}}" font-size="12.5" letter-spacing="1">{{line1}}</text>
      <text x="176" y="164" text-anchor="middle" fill="{{textColor}}" font-size="12.5" letter-spacing="1">{{line2}}</text>
      <text x="176" y="192" text-anchor="middle" fill="{{mutedColor}}" font-size="10.5" letter-spacing="1.5">{{foot}}</text>
      <animateTransform attributeName="transform" type="translate" from="0 0" to="0 -52" begin="envSeal_{{uid}}.click" dur="0.7s" calcMode="spline" keySplines="0.22 1 0.36 1" fill="freeze" />
    </g>
    <g id="envFlap_{{uid}}">
      <path d="M16,66 L176,162 L336,66 Z" fill="{{bgColor}}" stroke="{{secondaryColor}}" stroke-width="1" />
      <animate attributeName="opacity" from="1" to="0" begin="envSeal_{{uid}}.click" dur="0.35s" fill="freeze" />
    </g>
    <g id="envSeal_{{uid}}" style="cursor: pointer;">
      <circle cx="176" cy="152" r="24" fill="{{accentColor}}" />
      <circle cx="176" cy="152" r="20" fill="none" stroke="{{secondaryColor}}" stroke-width="1" stroke-dasharray="2,2" />
      <text x="176" y="150" text-anchor="middle" fill="#FFFDF9" font-size="10" font-weight="600" letter-spacing="1">OPEN</text>
      <text x="176" y="162" text-anchor="middle" fill="#F3E5D0" font-size="8">点击拆信</text>
      <animateTransform attributeName="transform" type="scale" values="1;1.04;1" additive="sum" dur="2s" repeatCount="indefinite" />
      <animate attributeName="opacity" from="1" to="0" begin="envSeal_{{uid}}.click" dur="0.25s" fill="freeze" />
      <set attributeName="visibility" to="hidden" begin="envSeal_{{uid}}.click+0.25s" />
    </g>
  </svg>
</section>`.trim()
  },
  {
    id: 'svg-lamp',
    name: '晚安暖灯点亮',
    categoryId: 'svg',
    layer: 'content',
    description: '点击拉绳：夜色转暖、光锥亮起、晚安寄语浮现，多图层同步 SMIL',
    params: [
      { key: 'hint1', label: '点亮前提示一', type: 'text', default: '夜深了，' },
      { key: 'hint2', label: '点亮前提示二', type: 'text', default: '点击拉绳，留一盏暖灯' },
      { key: 'nightTitle', label: '点亮后抬头', type: 'text', default: '🌙 2700K 晚安电台' },
      { key: 'night1', label: '寄语第一行', type: 'text', default: '把今天的疲惫留在门外，' },
      { key: 'night2', label: '寄语第二行', type: 'text', default: '愿你今夜有个温暖的好梦。' },
      { key: 'accentColor', label: '灯架主色', type: 'color', default: '#8C6239' },
      { key: 'secondaryColor', label: '拉绳辅色', type: 'color', default: '#D9A773' },
      { key: 'glowColor', label: '暖光色', type: 'color', default: '#F7D794' },
      { key: 'bgColor', label: '灯罩浅底', type: 'color', default: '#FAF6F0' },
      { key: 'mutedColor', label: '提示字色', type: 'color', default: '#8A7E72' }
    ],
    xhsTemplate: `
<section style="margin: 18px auto; text-align: center;">
  <svg viewBox="0 0 360 220" width="100%" style="max-width: 380px; display: inline-block; border-radius: 12px; overflow: hidden;">
    <rect x="0" y="0" width="360" height="220" rx="12" fill="#3A2E25" />
    <defs>
      <linearGradient id="glowXhs_{{uid}}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="{{glowColor}}" stop-opacity="0.75" />
        <stop offset="100%" stop-color="{{bgColor}}" stop-opacity="0.05" />
      </linearGradient>
    </defs>
    <polygon points="105,82 35,220 215,220 145,82" fill="url(#glowXhs_{{uid}})" opacity="0.85" />
    <line x1="20" y1="185" x2="340" y2="185" stroke="#5C4F42" stroke-width="1.5" />
    <rect x="110" y="177" width="30" height="8" rx="3" fill="{{secondaryColor}}" />
    <line x1="125" y1="82" x2="125" y2="177" stroke="{{secondaryColor}}" stroke-width="3" />
    <path d="M98,82 L152,82 L140,48 L110,48 Z" fill="#FFEAA7" stroke="{{accentColor}}" stroke-width="1.5" />
    <line x1="138" y1="82" x2="138" y2="112" stroke="{{secondaryColor}}" stroke-width="1.5" />
    <circle cx="138" cy="115" r="5" fill="{{secondaryColor}}" />
    <text x="245" y="98" text-anchor="middle" fill="{{glowColor}}" font-size="13" font-weight="600" letter-spacing="1.5">{{nightTitle}}</text>
    <text x="245" y="124" text-anchor="middle" fill="{{bgColor}}" font-size="12" letter-spacing="1">{{night1}}</text>
    <text x="245" y="144" text-anchor="middle" fill="{{bgColor}}" font-size="12" letter-spacing="1">{{night2}}</text>
  </svg>
</section>`.trim(),
    template: `
<section style="margin: 24px auto; text-align: center;">
  <svg viewBox="0 0 360 220" width="100%" style="max-width: 380px; display: inline-block; border-radius: 12px; overflow: hidden; user-select: none;">
    <rect x="0" y="0" width="360" height="220" rx="12" fill="#23201D">
      <animate attributeName="fill" from="#23201D" to="#3A2E25" begin="lampSw_{{uid}}.click" dur="0.6s" fill="freeze" />
    </rect>
    <defs>
      <linearGradient id="glowGrad_{{uid}}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="{{glowColor}}" stop-opacity="0.75" />
        <stop offset="100%" stop-color="{{bgColor}}" stop-opacity="0.05" />
      </linearGradient>
    </defs>
    <polygon points="105,82 35,220 215,220 145,82" fill="url(#glowGrad_{{uid}})" opacity="0">
      <animate attributeName="opacity" from="0" to="0.85" begin="lampSw_{{uid}}.click" dur="0.6s" fill="freeze" />
    </polygon>
    <line x1="20" y1="185" x2="340" y2="185" stroke="#5C4F42" stroke-width="1.5" />
    <rect x="110" y="177" width="30" height="8" rx="3" fill="{{secondaryColor}}" />
    <line x1="125" y1="82" x2="125" y2="177" stroke="{{secondaryColor}}" stroke-width="3" />
    <path d="M98,82 L152,82 L140,48 L110,48 Z" fill="{{bgColor}}" stroke="{{accentColor}}" stroke-width="1.5">
      <animate attributeName="fill" from="{{bgColor}}" to="#FFEAA7" begin="lampSw_{{uid}}.click" dur="0.5s" fill="freeze" />
    </path>
    <g>
      <text x="245" y="110" text-anchor="middle" fill="{{mutedColor}}" font-size="12" letter-spacing="1.5">{{hint1}}</text>
      <text x="245" y="132" text-anchor="middle" fill="{{secondaryColor}}" font-size="12.5" font-weight="600" letter-spacing="1.5">{{hint2}}</text>
      <animate attributeName="opacity" from="1" to="0" begin="lampSw_{{uid}}.click" dur="0.3s" fill="freeze" />
    </g>
    <g opacity="0">
      <text x="245" y="98" text-anchor="middle" fill="{{glowColor}}" font-size="13" font-weight="600" letter-spacing="1.5">{{nightTitle}}</text>
      <text x="245" y="124" text-anchor="middle" fill="{{bgColor}}" font-size="12" letter-spacing="1">{{night1}}</text>
      <text x="245" y="144" text-anchor="middle" fill="{{bgColor}}" font-size="12" letter-spacing="1">{{night2}}</text>
      <animate attributeName="opacity" from="0" to="1" begin="lampSw_{{uid}}.click+0.25s" dur="0.6s" fill="freeze" />
    </g>
    <g id="lampSw_{{uid}}" style="cursor: pointer;">
      <line x1="138" y1="82" x2="138" y2="112" stroke="{{secondaryColor}}" stroke-width="1.5" />
      <circle cx="138" cy="115" r="5" fill="{{secondaryColor}}" />
      <rect x="85" y="40" width="90" height="100" fill="transparent" />
    </g>
  </svg>
</section>`.trim()
  },
  {
    id: 'svg-album',
    name: '横滑胶片画册',
    categoryId: 'svg',
    layer: 'content',
    description: '微信原生兼容的 overflow-x 横向画轴，三张拍立得卡片滑动翻阅',
    params: [
      { key: 'hint', label: '滑动提示', type: 'text', default: '⇄ 左右滑动翻阅 · 本周胶片生活碎片' },
      { key: 'image1', label: '卡片一图', type: 'image', default: '', optional: true },
      { key: 'image2', label: '卡片二图', type: 'image', default: '', optional: true },
      { key: 'image3', label: '卡片三图', type: 'image', default: '', optional: true },
      { key: 'title1', label: '卡片一标题', type: 'text', default: '01 · 街角胡桃木咖啡馆' },
      { key: 'title2', label: '卡片二标题', type: 'text', default: '02 · 早市五元一束的洋甘菊' },
      { key: 'title3', label: '卡片三标题', type: 'text', default: '03 · 周末午后的枕边书' },
      { key: 'desc1', label: '卡片一描述', type: 'text', default: '靠窗的位置刚好能看见梧桐叶落下的轨迹，热拿铁的拉花很扎实。' },
      { key: 'desc2', label: '卡片二描述', type: 'text', default: '插在空的果酱玻璃瓶里，整个书房都弥漫着淡淡的青草苹果香。' },
      { key: 'desc3', label: '卡片三描述', type: 'text', default: '重读旧书就像与老友重逢，空白处的铅笔批注记录着三年前的心境。' },
      { key: 'accentColor', label: '标题主色', type: 'color', default: '#8C6239' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#EADFD2' },
      { key: 'textColor', label: '描述字色', type: 'color', default: '#5C4F42' },
      { key: 'mutedColor', label: '提示字色', type: 'color', default: '#8A7E72' }
    ],
    xhsTemplate: `
<section style="margin: 18px auto; box-sizing: border-box;">
  <p style="margin: 0 0 10px 4px; font-size: 12px; color: {{mutedColor}}; letter-spacing: 1.5px;">{{hint}}</p>
  <section style="display: flex; flex-direction: column; gap: 14px;">
    <section style="background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 10px; padding: 12px 12px 16px; box-sizing: border-box;">
      {{#if image1}}<img src="{{image1}}" alt="{{title1}}" style="display: block; width: 100%; height: 180px; object-fit: cover; border-radius: 6px;">{{/if}}
      {{#unless image1}}<section style="background-color: {{borderColor}}; height: 180px; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: {{accentColor}}; font-size: 12px;">[ 图片 01 ]</section>{{/unless}}
      <p style="margin: 12px 0 4px; font-size: 13.5px; font-weight: 600; color: {{accentColor}};">{{title1}}</p>
      <p style="margin: 0; font-size: 12px; color: {{textColor}}; line-height: 1.6;">{{desc1}}</p>
    </section>
    <section style="background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 10px; padding: 12px 12px 16px; box-sizing: border-box;">
      {{#if image2}}<img src="{{image2}}" alt="{{title2}}" style="display: block; width: 100%; height: 180px; object-fit: cover; border-radius: 6px;">{{/if}}
      {{#unless image2}}<section style="background-color: {{borderColor}}; height: 180px; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: {{accentColor}}; font-size: 12px;">[ 图片 02 ]</section>{{/unless}}
      <p style="margin: 12px 0 4px; font-size: 13.5px; font-weight: 600; color: {{accentColor}};">{{title2}}</p>
      <p style="margin: 0; font-size: 12px; color: {{textColor}}; line-height: 1.6;">{{desc2}}</p>
    </section>
    <section style="background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 10px; padding: 12px 12px 16px; box-sizing: border-box;">
      {{#if image3}}<img src="{{image3}}" alt="{{title3}}" style="display: block; width: 100%; height: 180px; object-fit: cover; border-radius: 6px;">{{/if}}
      {{#unless image3}}<section style="background-color: {{borderColor}}; height: 180px; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: {{accentColor}}; font-size: 12px;">[ 图片 03 ]</section>{{/unless}}
      <p style="margin: 12px 0 4px; font-size: 13.5px; font-weight: 600; color: {{accentColor}};">{{title3}}</p>
      <p style="margin: 0; font-size: 12px; color: {{textColor}}; line-height: 1.6;">{{desc3}}</p>
    </section>
  </section>
</section>`.trim(),
    template: `
<section style="margin: 26px auto; box-sizing: border-box;">
  <p style="margin: 0 0 10px 4px; font-size: 12px; color: {{mutedColor}}; letter-spacing: 1.5px;">{{hint}}</p>
  <section style="display: flex; overflow-x: auto; gap: 14px; padding: 6px 4px 14px 4px; -webkit-overflow-scrolling: touch;">
    <section style="flex: 0 0 230px; background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 10px; padding: 12px 12px 16px; box-shadow: 0 4px 12px rgba(140,98,57,0.06); box-sizing: border-box;">
      {{#if image1}}<img src="{{image1}}" alt="{{title1}}" style="display: block; width: 100%; height: 160px; object-fit: cover; border-radius: 6px;">{{/if}}
      {{#unless image1}}<section style="background-color: {{borderColor}}; height: 160px; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: {{accentColor}}; font-size: 12px;">[ 图片 01 ]</section>{{/unless}}
      <p style="margin: 12px 0 4px; font-size: 13.5px; font-weight: 600; color: {{accentColor}};">{{title1}}</p>
      <p style="margin: 0; font-size: 12px; color: {{textColor}}; line-height: 1.6;">{{desc1}}</p>
    </section>
    <section style="flex: 0 0 230px; background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 10px; padding: 12px 12px 16px; box-shadow: 0 4px 12px rgba(140,98,57,0.06); box-sizing: border-box;">
      {{#if image2}}<img src="{{image2}}" alt="{{title2}}" style="display: block; width: 100%; height: 160px; object-fit: cover; border-radius: 6px;">{{/if}}
      {{#unless image2}}<section style="background-color: {{borderColor}}; height: 160px; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: {{accentColor}}; font-size: 12px;">[ 图片 02 ]</section>{{/unless}}
      <p style="margin: 12px 0 4px; font-size: 13.5px; font-weight: 600; color: {{accentColor}};">{{title2}}</p>
      <p style="margin: 0; font-size: 12px; color: {{textColor}}; line-height: 1.6;">{{desc2}}</p>
    </section>
    <section style="flex: 0 0 230px; background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 10px; padding: 12px 12px 16px; box-shadow: 0 4px 12px rgba(140,98,57,0.06); box-sizing: border-box;">
      {{#if image3}}<img src="{{image3}}" alt="{{title3}}" style="display: block; width: 100%; height: 160px; object-fit: cover; border-radius: 6px;">{{/if}}
      {{#unless image3}}<section style="background-color: {{borderColor}}; height: 160px; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: {{accentColor}}; font-size: 12px;">[ 图片 03 ]</section>{{/unless}}
      <p style="margin: 12px 0 4px; font-size: 13.5px; font-weight: 600; color: {{accentColor}};">{{title3}}</p>
      <p style="margin: 0; font-size: 12px; color: {{textColor}}; line-height: 1.6;">{{desc3}}</p>
    </section>
  </section>
</section>`.trim()
  },
  {
    id: 'svg-fortune',
    name: '点击揭晓生活签',
    categoryId: 'svg',
    layer: 'content',
    description: '覆盖涂层点击消散揭晓寄语 / 运势签，SMIL 透明度过渡',
    params: [
      { key: 'title', label: '签面抬头', type: 'text', default: '✨ 今日生活灵感签 · 宜独处充电 ✨' },
      { key: 'line', label: '签面寄语', type: 'text', default: '“去散步吧，不戴耳机，听听风吹过树叶的声音。”' },
      { key: 'foot', label: '幸运小物', type: 'text', default: '幸运小物：木质调护手霜 / 热焙乌龙茶' },
      { key: 'coverText', label: '涂层主文案', type: 'text', default: '🎁 点击抽取你的今日生活签' },
      { key: 'coverSub', label: '涂层副文案', type: 'text', default: "TAP TO REVEAL TODAY'S INSPIRATION" },
      { key: 'accentColor', label: '主色', type: 'color', default: '#8C6239' },
      { key: 'secondaryColor', label: '描边辅色', type: 'color', default: '#D9A773' },
      { key: 'bgColor', label: '签底浅色', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '涂层底色', type: 'color', default: '#EADFD2' },
      { key: 'textColor', label: '寄语字色', type: 'color', default: '#3E362E' },
      { key: 'mutedColor', label: '次要字色', type: 'color', default: '#8A7E72' }
    ],
    xhsTemplate: `
<section style="margin: 18px auto; text-align: center;">
  <svg viewBox="0 0 360 130" width="100%" style="max-width: 380px; display: inline-block;">
    <rect x="6" y="6" width="348" height="118" rx="10" fill="{{bgColor}}" stroke="{{secondaryColor}}" stroke-width="1.5" stroke-dasharray="5,4" />
    <text x="180" y="46" text-anchor="middle" fill="{{accentColor}}" font-size="13" font-weight="600" letter-spacing="1.5">{{title}}</text>
    <text x="180" y="74" text-anchor="middle" fill="{{textColor}}" font-size="12.5" letter-spacing="1">{{line}}</text>
    <text x="180" y="98" text-anchor="middle" fill="{{mutedColor}}" font-size="11" letter-spacing="1">{{foot}}</text>
  </svg>
</section>`.trim(),
    template: `
<section style="margin: 24px auto; text-align: center;">
  <svg viewBox="0 0 360 130" width="100%" style="max-width: 380px; display: inline-block; user-select: none;">
    <rect x="6" y="6" width="348" height="118" rx="10" fill="{{bgColor}}" stroke="{{secondaryColor}}" stroke-width="1.5" stroke-dasharray="5,4" />
    <text x="180" y="46" text-anchor="middle" fill="{{accentColor}}" font-size="13" font-weight="600" letter-spacing="1.5">{{title}}</text>
    <text x="180" y="74" text-anchor="middle" fill="{{textColor}}" font-size="12.5" letter-spacing="1">{{line}}</text>
    <text x="180" y="98" text-anchor="middle" fill="{{mutedColor}}" font-size="11" letter-spacing="1">{{foot}}</text>
    <g id="fortuneCover_{{uid}}" style="cursor: pointer;">
      <rect x="6" y="6" width="348" height="118" rx="10" fill="{{borderColor}}" stroke="{{secondaryColor}}" stroke-width="1" />
      <rect x="18" y="18" width="324" height="94" rx="6" fill="{{bgColor}}" opacity="0.6" />
      <text x="180" y="62" text-anchor="middle" fill="{{accentColor}}" font-size="14" font-weight="600" letter-spacing="2">{{coverText}}</text>
      <text x="180" y="84" text-anchor="middle" fill="{{mutedColor}}" font-size="11.5" letter-spacing="1">{{coverSub}}</text>
      <animate attributeName="opacity" from="1" to="0" begin="fortuneCover_{{uid}}.click" dur="0.45s" fill="freeze" />
      <set attributeName="visibility" to="hidden" begin="fortuneCover_{{uid}}.click+0.45s" />
    </g>
  </svg>
</section>`.trim()
  },
  {
    id: 'svg-coffee',
    name: '呼吸热气咖啡杯',
    categoryId: 'svg',
    layer: 'content',
    description: '袅袅热气无限循环 SMIL 微动效，段落呼吸转场适用',
    params: [
      { key: 'caption', label: '杯底铭文', type: 'text', default: 'TAKE A SLOW BREAK' },
      { key: 'accentColor', label: '杯体主色', type: 'color', default: '#8C6239' },
      { key: 'secondaryColor', label: '热气辅色', type: 'color', default: '#D9A773' },
      { key: 'bgColor', label: '杯体浅底', type: 'color', default: '#FAF6F0' },
      { key: 'mutedColor', label: '铭文字色', type: 'color', default: '#8A7E72' }
    ],
    xhsTemplate: `
<section style="margin: 16px auto; text-align: center;">
  <svg viewBox="0 0 240 130" width="180" style="display: inline-block; overflow: visible;">
    <path d="M105,52 Q98,38 106,26 T104,6" fill="none" stroke="{{secondaryColor}}" stroke-width="2" stroke-linecap="round" opacity="0.6" />
    <path d="M120,48 Q127,34 119,22 T122,2" fill="none" stroke="{{accentColor}}" stroke-width="2" stroke-linecap="round" opacity="0.5" />
    <path d="M135,52 Q128,38 136,26 T134,8" fill="none" stroke="{{secondaryColor}}" stroke-width="2" stroke-linecap="round" opacity="0.55" />
    <path d="M150,66 C168,66 168,90 150,90" fill="none" stroke="{{accentColor}}" stroke-width="4" stroke-linecap="round" />
    <path d="M86,58 L154,58 L146,98 C144,104 138,108 130,108 L110,108 C102,108 96,104 94,98 Z" fill="{{bgColor}}" stroke="{{accentColor}}" stroke-width="2.5" />
    <rect x="74" y="108" width="92" height="6" rx="3" fill="{{secondaryColor}}" />
    <text x="120" y="126" text-anchor="middle" fill="{{mutedColor}}" font-size="10.5" letter-spacing="2">{{caption}}</text>
  </svg>
</section>`.trim(),
    template: `
<section style="margin: 20px auto; text-align: center;">
  <svg viewBox="0 0 240 130" width="180" style="display: inline-block; overflow: visible;">
    <path d="M105,52 Q98,38 106,26 T104,6" fill="none" stroke="{{secondaryColor}}" stroke-width="2" stroke-linecap="round">
      <animate attributeName="opacity" values="0;0.75;0" dur="3.2s" repeatCount="indefinite" />
      <animateTransform attributeName="transform" type="translate" values="0 6; 0 -8" dur="3.2s" repeatCount="indefinite" />
    </path>
    <path d="M120,48 Q127,34 119,22 T122,2" fill="none" stroke="{{accentColor}}" stroke-width="2" stroke-linecap="round">
      <animate attributeName="opacity" values="0;0.65;0" dur="3.2s" begin="1.1s" repeatCount="indefinite" />
      <animateTransform attributeName="transform" type="translate" values="0 6; 0 -8" dur="3.2s" begin="1.1s" repeatCount="indefinite" />
    </path>
    <path d="M135,52 Q128,38 136,26 T134,8" fill="none" stroke="{{secondaryColor}}" stroke-width="2" stroke-linecap="round">
      <animate attributeName="opacity" values="0;0.7;0" dur="3.2s" begin="2.1s" repeatCount="indefinite" />
      <animateTransform attributeName="transform" type="translate" values="0 6; 0 -8" dur="3.2s" begin="2.1s" repeatCount="indefinite" />
    </path>
    <path d="M150,66 C168,66 168,90 150,90" fill="none" stroke="{{accentColor}}" stroke-width="4" stroke-linecap="round" />
    <path d="M86,58 L154,58 L146,98 C144,104 138,108 130,108 L110,108 C102,108 96,104 94,98 Z" fill="{{bgColor}}" stroke="{{accentColor}}" stroke-width="2.5" />
    <rect x="74" y="108" width="92" height="6" rx="3" fill="{{secondaryColor}}" />
    <text x="120" y="126" text-anchor="middle" fill="{{mutedColor}}" font-size="10.5" letter-spacing="2">{{caption}}</text>
  </svg>
</section>`.trim()
  },
  {
    id: 'svg-checklist',
    name: '微习惯打卡清单',
    categoryId: 'svg',
    layer: 'content',
    description: '三个独立热区点击勾选：圆点亮起 + 对勾浮现 + 暖底切换',
    params: [
      { key: 'title', label: '清单抬头', type: 'text', default: '✦ 今日松弛感微习惯（点击圆圈打卡）' },
      { key: 'item1', label: '习惯一', type: 'text', default: '起床后先喝一杯温水，不急着看消息' },
      { key: 'item2', label: '习惯二', type: 'text', default: '傍晚散步 20 分钟，抬头看看晚霞' },
      { key: 'item3', label: '习惯三', type: 'text', default: '23:00 前放下手机，读几页喜欢的闲书' },
      { key: 'accentColor', label: '勾选主色', type: 'color', default: '#8C6239' },
      { key: 'secondaryColor', label: '圆圈辅色', type: 'color', default: '#D9A773' },
      { key: 'bgColor', label: '清单底色', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#EADFD2' },
      { key: 'textColor', label: '条目字色', type: 'color', default: '#3E362E' }
    ],
    xhsTemplate: `
<section style="margin: 18px auto; text-align: center;">
  <svg viewBox="0 0 360 195" width="100%" style="max-width: 380px; display: inline-block;">
    <rect x="2" y="2" width="356" height="191" rx="12" fill="{{bgColor}}" stroke="{{borderColor}}" stroke-width="1.5" />
    <text x="24" y="34" fill="{{accentColor}}" font-size="14" font-weight="600" letter-spacing="1.2">{{title}}</text>
    <rect x="18" y="48" width="324" height="38" rx="8" fill="#F3E5D0" stroke="{{secondaryColor}}" stroke-width="1" />
    <circle cx="38" cy="67" r="9" fill="{{accentColor}}" stroke="{{secondaryColor}}" stroke-width="1.5" />
    <path d="M34,67 L37,70 L43,64" fill="none" stroke="#FFFDF9" stroke-width="1.8" stroke-linecap="round" />
    <text x="56" y="71" fill="{{textColor}}" font-size="13" letter-spacing="0.8">{{item1}}</text>
    <rect x="18" y="96" width="324" height="38" rx="8" fill="#F3E5D0" stroke="{{secondaryColor}}" stroke-width="1" />
    <circle cx="38" cy="115" r="9" fill="{{accentColor}}" stroke="{{secondaryColor}}" stroke-width="1.5" />
    <path d="M34,115 L37,118 L43,112" fill="none" stroke="#FFFDF9" stroke-width="1.8" stroke-linecap="round" />
    <text x="56" y="119" fill="{{textColor}}" font-size="13" letter-spacing="0.8">{{item2}}</text>
    <rect x="18" y="144" width="324" height="38" rx="8" fill="#F3E5D0" stroke="{{secondaryColor}}" stroke-width="1" />
    <circle cx="38" cy="163" r="9" fill="{{accentColor}}" stroke="{{secondaryColor}}" stroke-width="1.5" />
    <path d="M34,163 L37,166 L43,160" fill="none" stroke="#FFFDF9" stroke-width="1.8" stroke-linecap="round" />
    <text x="56" y="167" fill="{{textColor}}" font-size="13" letter-spacing="0.8">{{item3}}</text>
  </svg>
</section>`.trim(),
    template: `
<section style="margin: 24px auto; text-align: center;">
  <svg viewBox="0 0 360 195" width="100%" style="max-width: 380px; display: inline-block; user-select: none;">
    <rect x="2" y="2" width="356" height="191" rx="12" fill="{{bgColor}}" stroke="{{borderColor}}" stroke-width="1.5" />
    <text x="24" y="34" fill="{{accentColor}}" font-size="14" font-weight="600" letter-spacing="1.2">{{title}}</text>
    <g id="chkA_{{uid}}" style="cursor: pointer;">
      <rect x="18" y="48" width="324" height="38" rx="8" fill="#FFFDF9" stroke="{{borderColor}}" stroke-width="1">
        <animate attributeName="fill" to="#F3E5D0" begin="chkA_{{uid}}.click" dur="0.2s" fill="freeze" />
        <animate attributeName="stroke" to="{{secondaryColor}}" begin="chkA_{{uid}}.click" dur="0.2s" fill="freeze" />
      </rect>
      <circle cx="38" cy="67" r="9" fill="none" stroke="{{secondaryColor}}" stroke-width="1.5">
        <animate attributeName="fill" to="{{accentColor}}" begin="chkA_{{uid}}.click" dur="0.2s" fill="freeze" />
      </circle>
      <path d="M34,67 L37,70 L43,64" fill="none" stroke="#FFFDF9" stroke-width="1.8" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" to="1" begin="chkA_{{uid}}.click" dur="0.2s" fill="freeze" />
      </path>
      <text x="56" y="71" fill="{{textColor}}" font-size="13" letter-spacing="0.8">{{item1}}</text>
    </g>
    <g id="chkB_{{uid}}" style="cursor: pointer;">
      <rect x="18" y="96" width="324" height="38" rx="8" fill="#FFFDF9" stroke="{{borderColor}}" stroke-width="1">
        <animate attributeName="fill" to="#F3E5D0" begin="chkB_{{uid}}.click" dur="0.2s" fill="freeze" />
        <animate attributeName="stroke" to="{{secondaryColor}}" begin="chkB_{{uid}}.click" dur="0.2s" fill="freeze" />
      </rect>
      <circle cx="38" cy="115" r="9" fill="none" stroke="{{secondaryColor}}" stroke-width="1.5">
        <animate attributeName="fill" to="{{accentColor}}" begin="chkB_{{uid}}.click" dur="0.2s" fill="freeze" />
      </circle>
      <path d="M34,115 L37,118 L43,112" fill="none" stroke="#FFFDF9" stroke-width="1.8" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" to="1" begin="chkB_{{uid}}.click" dur="0.2s" fill="freeze" />
      </path>
      <text x="56" y="119" fill="{{textColor}}" font-size="13" letter-spacing="0.8">{{item2}}</text>
    </g>
    <g id="chkC_{{uid}}" style="cursor: pointer;">
      <rect x="18" y="144" width="324" height="38" rx="8" fill="#FFFDF9" stroke="{{borderColor}}" stroke-width="1">
        <animate attributeName="fill" to="#F3E5D0" begin="chkC_{{uid}}.click" dur="0.2s" fill="freeze" />
        <animate attributeName="stroke" to="{{secondaryColor}}" begin="chkC_{{uid}}.click" dur="0.2s" fill="freeze" />
      </rect>
      <circle cx="38" cy="163" r="9" fill="none" stroke="{{secondaryColor}}" stroke-width="1.5">
        <animate attributeName="fill" to="{{accentColor}}" begin="chkC_{{uid}}.click" dur="0.2s" fill="freeze" />
      </circle>
      <path d="M34,163 L37,166 L43,160" fill="none" stroke="#FFFDF9" stroke-width="1.8" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" to="1" begin="chkC_{{uid}}.click" dur="0.2s" fill="freeze" />
      </path>
      <text x="56" y="167" fill="{{textColor}}" font-size="13" letter-spacing="0.8">{{item3}}</text>
    </g>
  </svg>
</section>`.trim()
  }
];
