import { components as aiComponents } from './ai-components.js';
import { TEMPLATE_SLOTS } from '../shared/themes.mjs';

export const categories = [
  { id: 'header', name: '标题开头' },
  { id: 'body', name: '正文卡片' },
  { id: 'chapter', name: '章节序号' },
  { id: 'divider', name: '分隔转场' },
  { id: 'quote', name: '引用金句' },
  { id: 'media', name: '图文配图' },
  { id: 'footer', name: '关注结尾' },
  { id: 'sticker', name: '贴纸表情' },
  { id: 'svg', name: 'SVG 互动' },
];

const B = (componentId, params = {}) => ({ componentId, params });

/* 五套版式：独立主色 + 非GIF章节标记 + 各自签名小巧思，避免同质化。 */
export const templates = [
  {
    id: 'liubai', name: '留白编辑', style: '留白 · 克制 · 鼠尾草', blocks: [
      B('title-card', { kicker: 'INKPRESS / 留一点空白', title: '给今天留一页空白', subtitle: '缓慢观察、认真记录，给每一个普通黄昏留一页纸的厚度。', author: '文 / 排版工作台', accentColor: '#5e8e3e' }),
      B('body-paragraph', { align: 'justify', fontSize: 15, textColor: '#3a3d34' }),
      B('chapter-serif', { number: '01', subtitle: 'CHAPTER', title: '先把今天看清楚', accentColor: '#5e8e3e' }),
      B('body-paragraph', { align: 'justify', fontSize: 15, textColor: '#3a3d34', content: '记录不是给生活加任务，而是给注意力留一个落脚点。先看见，再判断，很多原本模糊的心情就有了形状。' }),
      B('margin-note', { text: '留白不是空，是给读者留的座位。', accentColor: '#5e8e3e' }),
      B('citation-block', { label: '摘录', bgColor: '#fbfaf6' }),
      B('pure-image', { widthPercent: 92, radius: 4, caption: '一张留出呼吸空间的配图' }),
      B('static-divider', { symbol: '· · ·', accentColor: '#5e8e3e' }),
      B('end-signoff', { seal: '完', accentColor: '#5e8e3e', date: '2026 · 冬' }),
    ],
  },
  {
    id: 'sage-life', name: '轻松生活', style: '鼠尾草 · 活泼 · 手账', blocks: [
      B('title-card', { kicker: 'INKPRESS · DAILY', title: '把早晨过得慢一点', subtitle: '闹钟响过之后，别急着起身。给自己十分钟，把早晨过得慢一点。', accentColor: '#5e8e3e' }),
      B('stamp-life', { glyph: '☀', text: '今日 · 晴 · 宜慢', accentColor: '#5e8e3e' }),
      B('body-paragraph', { align: 'left', fontSize: 15, textColor: '#3a3d34' }),
      B('chapter-dot', { number: '1', title: '先喝一口温水', accentColor: '#5e8e3e' }),
      B('timeline-item', { time: '08:10 · 清晨', heading: '出门，天刚亮', accentColor: '#5e8e3e' }),
      B('step-card', { stepNo: 'STEP 01', title: '给小事留一格', accentColor: '#5e8e3e' }),
      B('quote-highlight', { accentColor: '#5e8e3e', quote: '慢一点，日子才追得上你。', source: '—— 排版手记' }),
      B('sticker-block', { image: 'at1jstn', size: 96, align: 'center', caption: '今天也要好好吃饭' }),
      B('follow-card', { accentColor: '#5e8e3e', ctaText: '点个关注 · 设为星标不错过每次更新' }),
    ],
  },
  {
    id: 'night-read', name: '夜读叙事', style: '松烟墨 · 夜 · 叙事', blocks: [
      B('title-card', { kicker: 'MONOGRAPH · 夜读', title: '读到一半的书', subtitle: '床头那本书读到一半，折了角。今晚不急着读完，先让故事在心里过一夜。', author: '文 / 编辑部', accentColor: '#30332e' }),
      B('body-paragraph', { align: 'justify', fontSize: 15, textColor: '#3a3d4a', content: '夜色把白天的噪音调低，只剩翻页声。有些段落要等到安静下来，才读得懂。' }),
      B('chapter-ink', { number: '壹', title: '有些书，是用来陪夜的', accentColor: '#30332e' }),
      B('quote-highlight', { accentColor: '#30332e', quote: '有些书，是用来陪夜的。', source: '—— 夜读手记' }),
      B('citation-block', { label: '书摘', bgColor: '#efece3', content: '我们读书，是为了在别人的句子里，认出自己的沉默。', author: '夜读' }),
      B('night-meter', { minutes: '6', text: '夜读 · 把灯调暗一点', accentColor: '#30332e' }),
      B('pure-image', { widthPercent: 88, radius: 4, caption: '一盏灯，一本书，一段安静的夜' }),
      B('end-signoff', { seal: '夜', accentColor: '#30332e', date: '2026 · 冬 · 夜' }),
    ],
  },
  {
    id: 'geo', name: '地理人文', style: '湖蓝 · 山川 · 人文', blocks: [
      B('title-card', { kicker: 'JOURNAL · 山川人文', title: '山与云都在路上', subtitle: '车窗外的山一层一层退后，云很低，像伸手就能碰到。路上的风景，是地理写给人的诗。', accentColor: '#527789' }),
      B('geo-coord', { coord: 'N30°15′ E120°09′', alt: '海拔 12m · 湖岸', accentColor: '#527789' }),
      B('body-paragraph', { align: 'justify', fontSize: 15, textColor: '#33404a' }),
      B('chapter-geo', { number: '01', coord: 'N30°15′ · E120°09′', title: '一片湖的安静', accentColor: '#527789' }),
      B('image-text-card', { caption: '图 01 / 湖岸微澜', note: '水把天空揉碎，又慢慢拼好。', radius: 4 }),
      B('info-card', { tag: '路上小记 · NOTE', title: '把看见的写下来', accentColor: '#527789', bgColor: '#eef2f4', items: '地点：湖岸东侧\n时间：日落前一小时\n建议：带一支笔，风景就有了名字' }),
      B('quote-highlight', { accentColor: '#527789', quote: '山不解释自己的高度，云不说明自己的去向。', source: '—— 地理手帖' }),
      B('follow-card', { accentColor: '#527789', ctaText: '关注我，一起把路走成诗' }),
    ],
  },
  {
    id: 'city', name: '城市纪实', style: '陶土 · 街巷 · 纪实', blocks: [
      B('title-card', { kicker: 'DIARY · 城市纪实', title: '下班回家的那一小段路', subtitle: '地铁口的风、便利店的灯、拐角那只猫。下班回家的路，是一天里最松弛的段落。', accentColor: '#a6634b' }),
      B('city-transit', { time: '18:40', line: '地铁 2 号线', weather: '晴', accentColor: '#a6634b' }),
      B('body-paragraph', { align: 'left', fontSize: 15, textColor: '#4a3a32' }),
      B('chapter-frame', { number: '01', sublabel: 'STREET', title: '街角的灯', accentColor: '#a6634b' }),
      B('timeline-item', { time: '18:40 · 傍晚', heading: '挤出地铁', detail: '人流把一天的疲惫推上地面，风一吹就散了一半。', accentColor: '#a6634b' }),
      B('timeline-item', { time: '19:05 · 入夜', heading: '买一份热食', detail: '便利店的光是城市给夜归人留的灯。', accentColor: '#a6634b' }),
      B('step-card', { stepNo: 'STEP 02', title: '拐进熟悉的巷', accentColor: '#a6634b' }),
      B('quote-highlight', { accentColor: '#a6634b', quote: '把回家的路，走成一段小小的仪式。', source: '—— 城市手帖' }),
      B('static-divider', { symbol: '§', accentColor: '#a6634b' }),
      B('follow-card', { accentColor: '#a6634b', ctaText: '点个关注 · 记录每条回家的路' }),
    ],
  },
  {
    id: 'tech', name: '科技前沿', style: '电光蓝 · 科技 · 未来', blocks: [
      B('image-hero-card', { image: 'ah2roi4', kicker: 'TECH · 前沿', title: '当算法开始理解日常', subtitle: '从推荐到生成，技术正在重写我们与信息相处的方式。', height: 240, align: 'left', radius: 10 }),
      B('body-paragraph', { align: 'justify', fontSize: 15, textColor: '#1f2937', content: '技术的进步很少以轰鸣的方式到来，它更像潮水，悄悄漫过生活的堤岸。等你察觉时，习惯已经被改写。' }),
      B('chapter-serif', { number: '01', subtitle: 'CHAPTER', title: '理解，从数据开始', accentColor: '#2563eb' }),
      B('body-paragraph', { align: 'justify', fontSize: 15, textColor: '#1f2937', content: '模型并不「懂」世界，它只是见过足够多的世界。规模带来涌现，涌现带来惊喜，也带来需要被审视的边界。' }),
      B('info-card', { tag: 'TECH NOTE', title: '三个观察', accentColor: '#2563eb', bgColor: '#eef2ff', items: '算力：成本曲线持续下探\n交互：从点击走向对话\n信任：可解释性成为新基建' }),
      B('quote-highlight', { accentColor: '#2563eb', quote: '好的技术，是让人更像一个人在生活。', source: '—— 科技手帖' }),
      B('static-divider', { symbol: '—', accentColor: '#2563eb' }),
      B('follow-card', { accentColor: '#2563eb', ctaText: '关注 · 看懂下一次浪潮' }),
    ],
  },
  {
    id: 'finance', name: '财经观察', style: '藏蓝 · 金 · 财经', blocks: [
      B('image-hero-card', { image: 'a3u0gu8', kicker: 'FINANCE · 观察', title: '慢变量里的快机会', subtitle: '市场喧嚣，真正决定回报的往往是那些缓慢而确定的变量。', height: 240, align: 'left', radius: 10 }),
      B('body-paragraph', { align: 'justify', fontSize: 15, textColor: '#1f2937', content: '价格每天波动，价值却以年为单位生长。把注意力从分时图移开，才能看见复利的形状。' }),
      B('chapter-frame', { number: '01', sublabel: 'MARKET', title: '先看懂，再下手', accentColor: '#1e3a8a' }),
      B('info-card', { tag: 'DATA · 备忘', title: '本周观察', accentColor: '#b45309', bgColor: '#fdf6ec', items: '利率：预期差在收敛\n估值：回到合理区间\n情绪：贪婪指数回落' }),
      B('quote-highlight', { accentColor: '#1e3a8a', quote: '投资最重要的事，是避免做错误的事。', source: '—— 财经手帖' }),
      B('static-divider', { symbol: '§', accentColor: '#b45309' }),
      B('follow-card', { accentColor: '#1e3a8a', ctaText: '关注 · 做时间的朋友' }),
    ],
  },
  {
    id: 'travel', name: '旅行笔记', style: '青绿 · 落日 · 旅行', blocks: [
      B('image-hero-card', { image: 'a1wjppas', kicker: 'TRAVEL · 笔记', title: '把山海装进口袋', subtitle: '风景不在远方，在你愿意停下来的那一刻。', height: 250, align: 'left', radius: 10 }),
      B('geo-coord', { coord: 'N30°15′ E120°09′', alt: '海拔 12m · 湖岸', accentColor: '#0d9488' }),
      B('body-paragraph', { align: 'justify', fontSize: 15, textColor: '#134e4a', content: '旅行的意义不是打卡，而是把感官重新打开：风的味道、水的温度、陌生人的一句指路。' }),
      B('chapter-hero', { image: 'ax9w2dn', number: '01', title: '出发，向山海', height: 180 }),
      B('timeline-item', { time: '07:20 · 清晨', heading: '赶第一班渡船', detail: '江面有雾，船行得慢，正好把早餐吃完。', accentColor: '#0d9488' }),
      B('quote-highlight', { accentColor: '#ea580c', quote: '山不解释自己的高度，云不说明自己的去向。', source: '—— 旅行手帖' }),
      B('follow-card', { accentColor: '#0d9488', ctaText: '关注 · 一起把路走成诗' }),
    ],
  },
  {
    id: 'warm-life', name: '暖调人文', style: '暖咖 · 奶油杏 · 生活手记', blocks: [
      B('capsule-badge', { text: 'WARM LIVING · 温暖生活志' }),
      B('title-card', { kicker: 'VOL. 12 · 初冬', title: '把日子过慢一点', subtitle: '去留意清晨杯沿升起的热气，和傍晚风吹过窗纱的弧度。', author: '文 / InkPress', accentColor: '#8C6239', bgColor: '#FAF6F0', borderColor: '#EADFD2', titleColor: '#3E362E', textColor: '#5C4F42' }),
      B('date-weather', { date: '📅 NOV · 初冬随笔', weather: '☀️ 晴 · 16°C', mood: '☕ 宜慢煮热茶' }),
      B('lead-quote', { content: '把日子过慢一点，去留意清晨杯沿升起的热气、傍晚风吹过窗纱的弧度，以及那些微小却笃定的日常瞬间。' }),
      B('body-paragraph', { align: 'justify', textColor: '#3E362E', highlight: 'line', highlightColor: '#8C6239', content: '当你主动为一天定下==温和而从容的基调==，后续的忙碌便不再轻易让人焦虑。真正治愈人心的，往往是==具体而微的日常秩序感==。' }),
      B('chapter-kicker', { kicker: 'PART ONE · MORNING ROUTINE', title: '让阳光比手机屏幕更早唤醒你' }),
      B('routine-timeline', {}),
      B('chapter-bracket', { label: '贰 · 器物里的温度' }),
      B('recommend-card', {}),
      B('spec-card', {}),
      B('svg-coffee', {}),
      B('polaroid-frame', { image: 'a1wjppas', caption: '▲ 午后三点，阳光刚好斜照在胡桃木餐桌上' }),
      B('dual-image-grid', { imageLeft: 'a1wjppas', imageRight: 'ax9w2dn' }),
      B('qa-bubbles', {}),
      B('before-after', {}),
      B('svg-album', { image1: 'a1wjppas', image2: 'ax9w2dn', image3: 'ah2roi4' }),
      B('svg-fortune', {}),
      B('svg-checklist', {}),
      B('svg-envelope', {}),
      B('comment-signoff', { signoff: '撰文 & 排版 / InkPress · 感谢你的每一次阅读与「在看」' }),
      B('svg-lamp', {}),
    ],
  },
  {
    id: 'guochao', name: '新中式美学', style: '宫墙红 · 泥金 · 宣纸', blocks: [
      B('seal-badge', { text: '二十四节气 · 霜降', accentColor: '#8E2927', bgColor: '#F9F5EE', radius: 3 }),
      B('axis-title', { title: '秋深露重，宜烹老白茶', sublabel: '霜降 · 节气手帖', borderColor: '#E3D6C3', titleColor: '#2E2723', mutedColor: '#6A5E52' }),
      B('body-paragraph', { align: 'justify', fontSize: 0, textColor: '#2E2723', highlight: 'line', highlightColor: '#8E2927', content: '霜降是秋季的最后一个节气，==昼夜温差骤增==，草木开始凝结白露。此时最宜取一壶陈年寿眉，以陶壶慢煮，看茶汤由浅杏转为琥珀，枣香与药香随热气氤氲开来。' }),
      B('trio-card', { label: '— 霜降三候 —', node1: '一候豺乃祭兽', node2: '二候草木黄落', node3: '三候蛰虫咸俯', accentColor: '#8A6B3F', bgColor: '#F9F5EE', borderColor: '#E3D6C3', textColor: '#2E2723' }),
      B('axis-title', { title: '顺应四时，调整饮食与作息', sublabel: '智慧 · 起居', borderColor: '#E3D6C3', titleColor: '#2E2723', mutedColor: '#6A5E52' }),
      B('body-paragraph', { align: 'justify', fontSize: 0, textColor: '#2E2723', content: '顺应四时流转调整饮食与作息，是中国人延续千年的生活智慧。' }),
      B('static-divider', { symbol: '— ❖ —', accentColor: '#8A6B3F', borderColor: '#E3D6C3' }),
      B('end-signoff', { seal: '雅', accentColor: '#8E2927', borderColor: 'rgba(0,0,0,0)', mutedColor: '#6A5E52', date: '霜降 · 2026', credits: '文 / InkPress · 节气手帖' }),
    ],
  },
  {
    id: 'newsletter', name: '信息精选', style: '靛蓝 · 青绿 · 周刊', blocks: [
      B('digest-masthead', { masthead: 'WEEKLY DIGEST · 灵感周刊', volume: 'VOL. 88', accentColor: '#3730A3', borderColor: '#E5E7EB', mutedColor: '#6B7280' }),
      B('body-paragraph', { align: 'left', fontSize: 0, textColor: '#4B5563', content: '本周为你筛选了 3 篇值得深读的长文与效率工具，过滤噪音，只留高密度启发。' }),
      B('digest-entry', { tag: '深度长文', title: '《如何建立个人的数字花园与长期知识复利》', reason: '推荐理由：摒弃传统的文件夹层级分类，用双向链接与主题地图让零散笔记在三年后依然能产生连接。', accentColor: '#3730A3', secondaryColor: '#3730A3', bgColor: '#FAFAFA', borderColor: '#E5E7EB', textColor: '#111827', mutedColor: '#4B5563' }),
      B('digest-entry', { tag: '效率工具', title: '极简 SVG 矢量图标与微交互生成器', reason: '推荐理由：支持一键导出纯内联代码，零外部依赖，可直接嵌入公众号推文或个人作品集网页。', accentColor: '#3730A3', secondaryColor: '#0D9488', bgColor: '#FAFAFA', borderColor: '#E5E7EB', textColor: '#111827', mutedColor: '#4B5563' }),
      B('digest-entry', { title: '开源项目 · 中文排印体检脚本', reason: '推荐理由：自动检查内联样式完整性与暗黑禁项，可作为发布前的预检环节。', accentColor: '#3730A3', secondaryColor: '#0D9488', bgColor: '#FAFAFA', borderColor: '#E5E7EB', textColor: '#111827', mutedColor: '#4B5563' }),
      B('follow-card', { accentColor: '#3730A3', bgColor: '#F5F3FF', ctaBg: '#E5E7EB', borderColor: '#E5E7EB', titleColor: '#1F2937', textColor: '#6B7280', ctaText: '喜欢本期周刊？欢迎点击「在看」或转发给同频的朋友' }),
    ],
  },
  {
    id: 'muji', name: '日系无印', style: '大地中性 · 亚麻 · 纸本温润', blocks: [
      B('title-card', { kicker: 'MUJI NOTES · 无印手帖', title: '少一点物，多一点空', subtitle: '收纳不是把东西藏起来，是给每件物留一个固定的家。', author: '文 / InkPress', accentColor: '#4A4641', bgColor: '#F7F6F2', borderColor: '#E5E2DC', titleColor: '#33312E', textColor: '#6E6860', titleFont: '-apple-system, BlinkMacSystemFont, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif', radius: 2 }),
      B('linen-card', { title: '辑者按', content: '这一辑谈三件事：物的位置、光的次序、纸的溫度。不谈风格，只谈日常。', bgColor: '#F7F6F2', borderColor: '#E5E2DC', textColor: '#33312E', mutedColor: '#6E6860' }),
      B('body-paragraph', { align: 'justify', fontSize: 0, textColor: '#33312E', highlight: 'line', highlightColor: '#6B5D4F', content: '桌面只留正在用的那一件。==用完归位==，比任何收纳盒都管用。' }),
      B('muji-note', { text: '物之美，在于用之久', height: 140, mutedColor: '#6E6860', borderColor: '#E5E2DC' }),
      B('section-heading', { index: '01', sublabel: 'POSITION', title: '物的位置', accentColor: '#4A4641', bgColor: '#ffffff', titleColor: '#33312E', lineColor: '#E5E2DC', mutedColor: '#6E6860', titleFont: '-apple-system, BlinkMacSystemFont, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif', padY: 4, padX: 0 }),
      B('body-paragraph', { align: 'justify', fontSize: 0, textColor: '#33312E', content: '每件物有一个固定的家，找东西的时间就省下来了，心也省下来了。' }),
      B('trio-card', { label: '— 三原则 —', node1: '用完归位', node2: '一进一出', node3: '留白三成', accentColor: '#6F675C', bgColor: '#F7F6F2', borderColor: '#E5E2DC', textColor: '#33312E' }),
      B('static-divider', { symbol: '┄┄', accentColor: '#6F675C', borderColor: '#E5E2DC' }),
      B('end-signoff', { seal: '空', accentColor: '#4A4641', borderColor: 'rgba(0,0,0,0)', mutedColor: '#6E6860', date: '2026 · 无印手帖', credits: '文 / InkPress' }),
    ],
  },
  {
    id: 'brand-outro', name: '结尾品牌串', style: '明亮生活 · 标本签 · 视觉锤', blocks: [
      B('outro-question', { text: '今天哪一个小瞬间，值得被记录下来？' }),
      B('sticker-block', { image: 'at1jstn', size: 96, align: 'center', padTop: 20, padBottom: 14 }),
      B('signoff-inline', { credits: '主理 / 采编：编辑部', seal: '印', volume: 'Vol.12' }),
      B('brand-outro-card', { image: 'am6oaib' }),
      B('credit-line', { text: '© 2026 InkPress Workbench · MIT License', align: 'center', marginTop: 12 }),
    ],
  },
  {
    id: 'brand-outro-compact', name: '结尾品牌串·紧凑', style: '短图文 · 大头徽记 · 无居中大图', blocks: [
      B('outro-question', { text: '今天哪一个小瞬间，值得被记录下来？' }),
      B('signoff-inline', { credits: '主理 / 采编：编辑部', seal: '印', volume: 'Vol.12' }),
      B('brand-outro-card', { image: 'am6oaib' }),
      B('credit-line', { text: '© 2026 InkPress Workbench · MIT License', align: 'center', marginTop: 12 }),
    ],
  },
];

/* 六语义色槽：定义已移到 shared/themes.mjs 的 TEMPLATE_SLOTS（A2，统一主题表），这里只负责挂到模板上 */
for (const t of templates) t.slots = TEMPLATE_SLOTS[t.id] || null;

export { aiComponents };