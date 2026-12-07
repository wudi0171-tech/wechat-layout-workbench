import { promises as fs } from 'node:fs';
import path from 'node:path';
import { probeImage, extType } from './images.mjs';

const SCAN_DIRS = ['assets', '03_动图素材库', '04_配图与图库', '02_排版模板与组件/公众号模板五套/GIF套件'];
const SKIP_SEG = ['制作源文件', 'svg', 'static', '压缩包归档', 'node_modules'];

export function hashId(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'a' + (h >>> 0).toString(36);
}

// Map a relative asset path to a clean folder label + base tags.
function classify(rel) {
  const p = rel.replace(/\\/g, '/');
  const name = path.basename(p, path.extname(p));
  const has = (s) => p.includes(s);
  const tags = new Set();
  let folder = '其他';

  if (name.startsWith('mascot-')) {
    tags.add('吉祥物'); tags.add('IP');
    const species = { cat: '白猫', bag: '纸袋', pencil: '铅笔', stamp: '印章', leaf: '叶片', geo: '几何' };
    const sp = Object.keys(species).find((k) => name.includes(k));
    if (sp) { tags.add(species[sp]); if (sp === 'cat') tags.add('猫'); }
    if (name.includes('idle')) tags.add('呼吸动图');
    if (name.includes('badge') || name.includes('head')) tags.add('徽记');
  }

  if (has('吉祥物IP')) {
    folder = '吉祥物IP/呼吸动图';
    tags.add('GIF');
  } else if (has('章节序号套件')) {
    const styles = { '01_quiet_serif': '素字留白', '02_sage_leaf': '一叶慢行', '03_paper_note': '纸页小记', '04_water_ripple': '水色涟漪', '05_sunlit_arch': '日光拱门' };
    const key = Object.keys(styles).find(k => has(k));
    folder = '章节序号/' + (styles[key] || '其他');
    tags.add('章节序号'); tags.add('GIF');
    if (key) tags.add(styles[key]);
    const num = name.match(/number-(\d)/);
    if (num) tags.add('数字' + num[1]);
  } else if (has('完整版式GIF套组')) {
    const sets = { '02_森间来信': '森间来信', '04_湖岸微澜': '湖岸微澜', '05_星夜听雨': '星夜听雨' };
    const key = Object.keys(sets).find(k => has(k));
    folder = '完整版式/' + (sets[key] || '其他');
    tags.add('完整版式'); tags.add('GIF');
    if (key) tags.add(sets[key]);
    if (name.includes('分隔线')) tags.add('分隔线');
    else if (name.includes('文末落款')) tags.add('文末落款');
    else if (name.includes('阅读引导')) tags.add('阅读引导');
    else if (name.includes('章节')) tags.add('章节');
    else if (name.includes('总览')) tags.add('总览');
  } else if (has('主题动效库')) {
    const themes = { '十套-生活清新': '生活清新', '十套-季节自然': '季节自然', '十套-清新克制': '清新克制', '五套-丰富版': '丰富版', '五套-基础版': '基础版' };
    const key = Object.keys(themes).find(k => has(k));
    folder = '主题动效/' + (themes[key] || '其他');
    tags.add('主题动效'); tags.add('GIF');
    if (key) tags.add(themes[key]);
    if (name.includes('总览')) tags.add('总览');
  } else if (has('GIF套件')) {
    folder = '转场动效/风格套件';
    tags.add('转场'); tags.add('GIF');
  } else if (has('故事与生活插图')) {
    const series = { '配图-五十张-新一批': '生活新一批', '配图-五十张': '生活五十张', '配图-故事情绪五十张': '故事情绪', '插图-地理人文五十张': '地理人文', '静态图-首批': '静态首批' };
    const key = Object.keys(series).find(k => has(k));
    folder = '插图/' + (series[key] || '其他');
    tags.add('插图');
    if (key) tags.add(series[key]);
    if (name.includes('总览')) tags.add('总览');
    if (name.includes('竖版')) tags.add('竖版');
    if (name.includes('横幅')) tags.add('横幅');
    if (name.includes('方形')) tags.add('方形');
  } else if (has('周边海报')) {
    const key = has('矩阵多风格') ? '矩阵多风格' : '周边五十张';
    folder = '海报/' + key;
    tags.add('海报'); tags.add(key);
    if (name.includes('总览')) tags.add('总览');
  } else if (has('通用表情与贴纸')) {
    folder = '贴纸';
    tags.add('贴纸'); tags.add('透明底');
  }

  if (/总览|preview/.test(name)) tags.add('总览');

  let collection = '其他';
  if (name.startsWith('mascot-')) collection = '吉祥物 IP';
  else if (has('章节序号套件')) collection = '章节序号';
  else if (has('完整版式GIF套组')) collection = '整篇版式';
  else if (has('主题动效库')) collection = '主题动效';
  else if (has('GIF套件')) collection = '转场动效';
  else if (has('故事与生活插图')) collection = '生活插图';
  else if (has('周边海报')) collection = '海报周边';
  else if (has('通用表情与贴纸')) collection = '贴纸表情';
  return { folder, tags: [...tags], name, collection };
}

async function walk(dir, root, out) {
  let entries;
  try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.name.startsWith('.') || SKIP_SEG.includes(e.name)) continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) { await walk(abs, root, out); continue; }
    const type = extType(e.name);
    if (!type) continue;
    out.push({ abs, rel: path.relative(root, abs).replace(/\\/g, '/'), type });
  }
}

export async function scanAssets(root) {
  const found = [];
  for (const d of SCAN_DIRS) await walk(path.join(root, d), root, found);
  found.sort((a, b) => a.rel.localeCompare(b.rel, 'zh'));
  const assets = [];
  for (const f of found) {
    const { folder, tags, name, collection } = classify(f.rel);
    // 接触表/总览图不是可用素材，剔除
    if (/总览|preview|overview|contact[-_ ]?sheet/i.test(name)) continue;
    const meta = await probeImage(f.abs);
    assets.push({
      id: hashId(f.rel), name, type: f.type, rel: f.rel, folder, tags, collection,
      width: meta.width, height: meta.height, bytes: meta.bytes,
      url: '/media/' + hashId(f.rel), thumb: '/media/' + hashId(f.rel),
    });
  }
  return assets;
}

export function buildFolderTree(assets) {
  const root = { name: '全部素材', path: '', count: assets.length, children: [] };
  const map = new Map([['', root]]);
  for (const a of assets) {
    const parts = a.folder.split('/');
    let cur = '';
    let node = root;
    for (const part of parts) {
      cur = cur ? cur + '/' + part : part;
      if (!map.has(cur)) {
        const child = { name: part, path: cur, count: 0, children: [] };
        map.set(cur, child);
        node.children.push(child);
      }
      node = map.get(cur);
      node.count++;
    }
  }
  return root;
}

export function buildTags(assets) {
  const m = new Map();
  for (const a of assets) for (const t of a.tags) m.set(t, (m.get(t) || 0) + 1);
  return [...m.entries()].map(([name, count]) => ({ name, count })).sort((x, y) => y.count - x.count);
}

const P = (key, label, type, def, options) => ({ key, label, type, default: def, ...(options ? { options } : {}) });

export function buildLibrary(assets) {
  const byFolder = (prefix) => assets.filter(a => a.folder.startsWith(prefix));
  const firstIllustration = (byFolder('插图/生活五十张')[0] || byFolder('插图')[0] || {}).id || '';
  const firstDivider = (assets.find(a => a.name === '分隔线' && a.folder.startsWith('完整版式')) || byFolder('转场动效')[0] || {}).id || '';
  const sticker = (assets.find(a => a.folder === '贴纸') || {}).id || '';
  const signature = (assets.find(a => a.name === '文末落款') || {}).id || '';

  const chapterStyles = [
    { id: 'quiet_serif', name: '素字留白', folder: '章节序号/素字留白' },
    { id: 'sage_leaf', name: '一叶慢行', folder: '章节序号/一叶慢行' },
    { id: 'paper_note', name: '纸页小记', folder: '章节序号/纸页小记' },
    { id: 'water_ripple', name: '水色涟漪', folder: '章节序号/水色涟漪' },
    { id: 'sunlit_arch', name: '日光拱门', folder: '章节序号/日光拱门' },
  ];
  const chapterIndex = chapterStyles.map(s => {
    const nums = {};
    for (let n = 1; n <= 5; n++) {
      const a = assets.find(x => x.folder === s.folder && x.name === 'number-' + n);
      if (a) nums[n] = a.id;
    }
    return { ...s, numbers: nums };
  });

  const categories = [
    { id: 'title', name: '标题开头', icon: 'title' },
    { id: 'body', name: '正文卡片', icon: 'article' },
    { id: 'chapter', name: '章节序号', icon: 'counter' },
    { id: 'divider', name: '分隔转场', icon: 'divider' },
    { id: 'quote', name: '引用金句', icon: 'quote' },
    { id: 'image', name: '图文配图', icon: 'image' },
    { id: 'follow', name: '关注结尾', icon: 'heart' },
    { id: 'sticker', name: '贴纸表情', icon: 'sticker' },
  ];

  const SERIF = "Georgia,'Noto Serif SC','Songti SC','SimSun',serif";
  const components = [
    {
      id: 'title-card', name: '刊首标题', categoryId: 'title', description: '顶线纸卡 + 疏排眉题 + 衬线大题',
      params: [P('eyebrow', '眉题', 'text', 'INKPRESS / NOTE'), P('title', '标题', 'text', '给今天留一页空白'), P('bg', '底色', 'color', '#f5f2ea'), P('accent', '强调色', 'color', '#5e8e3e')],
      template: '<section style="margin:0 0 10px;padding:26px 24px 22px;background:{{bg}};border-radius:14px;border-top:3px solid {{accent}};"><p style="margin:0 0 12px;font-size:11px;letter-spacing:.32em;color:{{accent}};">{{eyebrow}}</p><h1 style="margin:0;font-family:' + SERIF + ';font-size:30px;line-height:1.35;font-weight:600;color:#30332e;">{{title}}</h1><div style="margin:18px 0 0;height:1px;background:{{accent}};opacity:.25;"></div></section>',
    },
    {
      id: 'heading', name: '章节小标', categoryId: 'title', description: '菱形标记 + 衬线标题',
      params: [P('text', '标题', 'text', '从一件小事开始'), P('accent', '强调色', 'color', '#5e8e3e'), P('align', '对齐', 'select', 'left', ['left', 'center'])],
      template: '<h2 style="margin:36px 0 22px;font-family:' + SERIF + ';font-size:22px;line-height:1.4;font-weight:600;color:#30332e;text-align:{{align}};"><span style="color:{{accent}};margin-right:9px;">◆</span>{{text}}</h2>',
    },
    {
      id: 'paragraph', name: '正文段落', categoryId: 'body', description: '可调字号/行距/颜色',
      params: [P('text', '正文', 'textarea', '我们总以为生活要等到某个大时刻才值得记录。其实，一杯水、一段路、一个没有被打扰的下午，都足够让今天留下形状。'), P('size', '字号', 'number', 16), P('color', '颜色', 'color', '#3a3d34'), P('align', '对齐', 'select', 'justify', ['left', 'center', 'justify'])],
      template: '<p style="margin:0 0 26px;font-size:{{size}}px;line-height:1.95;letter-spacing:.03em;color:{{color}};text-align:{{align}};">{{text}}</p>',
    },
    {
      id: 'steps-card', name: '三步练习', categoryId: 'body', description: '奶油卡 + 衬线序号',
      params: [P('heading', '小标题', 'text', '三步小练习'), P('s1', '步骤一', 'text', '先写看见的东西'), P('s2', '步骤二', 'text', '再写身体的感觉'), P('s3', '步骤三', 'text', '最后留一句余味'), P('accent', '强调色', 'color', '#5e8e3e')],
      template: '<section style="margin:30px 0;padding:22px 22px 16px;background:#fbfaf6;border-radius:14px;border:1px solid rgba(94,142,62,.18);"><p style="margin:0 0 16px;font-size:12px;letter-spacing:.24em;color:{{accent}};">{{heading}}</p><p style="margin:0 0 12px;font-size:15px;line-height:1.7;color:#30332e;"><strong style="color:{{accent}};font-family:' + SERIF + ';">01</strong>　{{s1}}</p><p style="margin:0 0 12px;font-size:15px;line-height:1.7;color:#30332e;"><strong style="color:{{accent}};font-family:' + SERIF + ';">02</strong>　{{s2}}</p><p style="margin:0;font-size:15px;line-height:1.7;color:#30332e;"><strong style="color:{{accent}};font-family:' + SERIF + ';">03</strong>　{{s3}}</p></section>',
    },
    {
      id: 'timeline', name: '一日时间轴', categoryId: 'body', description: '左绿线 + 衬线时间',
      params: [P('t1', '时间一', 'text', '08:10'), P('x1', '文案一', 'text', '出门，天刚亮'), P('t2', '时间二', 'text', '12:30'), P('x2', '文案二', 'text', '吃一顿热饭'), P('t3', '时间三', 'text', '21:40'), P('x3', '文案三', 'text', '给今天留一句话'), P('accent', '强调色', 'color', '#5e8e3e')],
      template: '<section style="margin:30px 0;padding:6px 0 6px 22px;border-left:2px solid {{accent}};"><p style="margin:0 0 18px;font-size:15px;line-height:1.7;"><strong style="color:{{accent}};font-family:' + SERIF + ';letter-spacing:.04em;">{{t1}}</strong><span style="color:#c9c5b8;margin:0 8px;">/</span>{{x1}}</p><p style="margin:0 0 18px;font-size:15px;line-height:1.7;"><strong style="color:{{accent}};font-family:' + SERIF + ';letter-spacing:.04em;">{{t2}}</strong><span style="color:#c9c5b8;margin:0 8px;">/</span>{{x2}}</p><p style="margin:0;font-size:15px;line-height:1.7;"><strong style="color:{{accent}};font-family:' + SERIF + ';letter-spacing:.04em;">{{t3}}</strong><span style="color:#c9c5b8;margin:0 8px;">/</span>{{x3}}</p></section>',
    },
    {
      id: 'info-card', name: '观察信息卡', categoryId: 'body', description: '左绿边 + 疏排标签',
      params: [P('label', '标签', 'text', '今日观察'), P('text', '正文', 'textarea', '把一个普通瞬间写具体，读者就会在里面找到自己的生活。'), P('accent', '强调色', 'color', '#5e8e3e'), P('bg', '底色', 'color', '#fbfaf6')],
      template: '<section style="margin:28px 0;padding:20px 22px;background:{{bg}};border-radius:0 12px 12px 0;border-left:3px solid {{accent}};"><p style="margin:0 0 8px;font-size:12px;letter-spacing:.2em;color:{{accent}};">{{label}}</p><p style="margin:0;font-size:15px;line-height:1.85;color:#30332e;">{{text}}</p></section>',
    },
    {
      id: 'quote-card', name: '金句卡', categoryId: 'quote', description: '色底 + 大引号 + 衬线金句',
      params: [P('text', '金句', 'textarea', '先把今天过好，再想明天。'), P('bg', '底色', 'color', '#5e8e3e'), P('color', '字色', 'color', '#ffffff')],
      template: '<section style="margin:32px 0;padding:28px 26px 30px;background:{{bg}};border-radius:16px;text-align:center;"><p style="margin:0 0 4px;font-family:' + SERIF + ';font-size:40px;line-height:1;color:{{color}};opacity:.5;">❝</p><p style="margin:0;font-family:' + SERIF + ';font-size:23px;line-height:1.6;color:{{color}};">{{text}}</p></section>',
    },
    {
      id: 'blockquote', name: '引文卡', categoryId: 'quote', description: '左绿边纸底衬线引文',
      params: [P('text', '引文', 'textarea', '日子会在细节里发光。'), P('accent', '强调色', 'color', '#5e8e3e'), P('bg', '底色', 'color', '#f5f2ea')],
      template: '<blockquote style="margin:28px 0;padding:20px 24px;background:{{bg}};border-left:3px solid {{accent}};border-radius:0 12px 12px 0;font-family:' + SERIF + ';font-size:19px;line-height:1.7;color:#4a4d44;">{{text}}</blockquote>',
    },
    {
      id: 'image-card', name: '图文卡', categoryId: 'image', description: '上图下文圆角卡',
      params: [P('image', '图片', 'image', firstIllustration), P('title', '标题', 'text', '把生活放在画面里'), P('caption', '说明', 'text', '一张图只保留一个重点。'), P('bg', '底色', 'color', '#f5f2ea')],
      template: '<section style="margin:30px 0;background:{{bg}};border-radius:14px;overflow:hidden;"><img src="{{image}}" style="display:block;width:100%;height:auto;"><p style="margin:16px 18px 4px;font-size:16px;font-weight:600;color:#30332e;">{{title}}</p><p style="margin:0 18px 18px;font-size:13px;line-height:1.6;color:#8a8676;">{{caption}}</p></section>',
    },
    {
      id: 'image-plain', name: '整宽配图', categoryId: 'image', description: '整宽图 + 居中说明',
      params: [P('image', '图片', 'image', firstIllustration), P('caption', '说明', 'text', ''), P('radius', '圆角', 'number', 8)],
      template: '<section style="margin:34px 0;text-align:center;"><img src="{{image}}" style="display:block;width:100%;height:auto;border-radius:{{radius}}px;"><p style="margin:10px 12% 0;font-size:12px;line-height:1.5;color:#9a968a;letter-spacing:.02em;">{{caption}}</p></section>',
    },
    {
      id: 'chapter-number', name: '章节序号 GIF', categoryId: 'chapter', description: '五套透明底数字动图',
      params: [P('style', '风格', 'select', 'sage_leaf', chapterStyles.map(s => s.id)), P('number', '序号', 'select', '1', ['1', '2', '3', '4', '5']), P('size', '尺寸', 'number', 120)],
      resolve: { kind: 'chapter', styleParam: 'style', numberParam: 'number' },
      template: '<section style="margin:38px 0 16px;text-align:center;"><img src="{{image}}" style="width:{{size}}px;height:auto;display:inline-block;"></section>',
    },
    {
      id: 'gif-block', name: '动图转场', categoryId: 'divider', description: '任意 GIF 动效',
      params: [P('image', '动图', 'image', firstDivider), P('size', '宽度', 'number', 320), P('align', '对齐', 'select', 'center', ['center', 'left', 'right'])],
      template: '<section style="margin:30px 0;text-align:{{align}};"><img src="{{image}}" style="width:{{size}}px;max-width:100%;height:auto;display:inline-block;"></section>',
    },
    {
      id: 'divider-line', name: '静态分隔', categoryId: 'divider', description: '细线 / 菱点 / 留白',
      params: [P('variant', '样式', 'select', 'dots', ['line', 'dots', 'space']), P('color', '颜色', 'color', '#5e8e3e')],
      template: '<section style="margin:36px 0;text-align:center;color:{{color}};font-size:13px;letter-spacing:.5em;">◆　◆　◆</section>',
      variants: {
        line: '<section style="margin:36px 0;"><div style="height:1px;background:{{color}};opacity:.28;margin:0 12%;"></div></section>',
        dots: '<section style="margin:36px 0;text-align:center;color:{{color}};font-size:13px;letter-spacing:.5em;">◆　◆　◆</section>',
        space: '<section style="margin:30px 0;height:16px;"></section>',
      },
    },
    {
      id: 'follow-card', name: '关注引导', categoryId: 'follow', description: '色底圆角行动号召',
      params: [P('line1', '主文案', 'text', '如果这段文字让你想起一个人'), P('line2', '副文案', 'text', '欢迎把它转给他 / 她'), P('bg', '底色', 'color', '#5e8e3e'), P('color', '字色', 'color', '#ffffff')],
      template: '<section style="margin:38px 0 0;padding:24px 22px;background:{{bg}};border-radius:16px;text-align:center;color:{{color}};"><p style="margin:0 0 8px;font-size:15px;font-weight:600;">{{line1}}</p><p style="margin:0;font-size:13px;opacity:.85;">{{line2}}</p></section>',
    },
    {
      id: 'signature', name: '文末落款', categoryId: 'follow', description: '落款动图 + 签名',
      params: [P('image', '落款动图', 'image', signature), P('text', '签名', 'text', 'InkPress · 排版工作台'), P('size', '动图宽度', 'number', 200)],
      template: '<section style="margin:42px 0 0;text-align:center;"><img src="{{image}}" style="width:{{size}}px;max-width:100%;height:auto;display:inline-block;"><p style="margin:14px 0 0;font-size:12px;letter-spacing:.06em;color:#9a968a;">{{text}}</p></section>',
    },
    {
      id: 'sticker', name: '贴纸表情', categoryId: 'sticker', description: '透明底贴纸',
      params: [P('image', '贴纸', 'image', sticker), P('size', '尺寸', 'number', 120), P('align', '对齐', 'select', 'center', ['center', 'left', 'right'])],
      template: '<section style="margin:24px 0;text-align:{{align}};"><img src="{{image}}" style="width:{{size}}px;height:auto;display:inline-block;"></section>',
    },
  ];

  const templates = [
    {
      id: 'liubai', name: '留白编辑', style: '留白 · 克制', blocks: [
        { componentId: 'title-card', params: { eyebrow: 'INKPRESS / 留一点空白', title: '给今天留一页空白' } },
        { componentId: 'paragraph', params: { text: '我们总以为生活要等到某个大时刻才值得记录。其实，一杯水、一段路、一个没有被打扰的下午，都足够让今天留下形状。' } },
        { componentId: 'blockquote', params: { text: '日子不是被安排出来的，是被一小件一小件地过出来的。' } },
        { componentId: 'chapter-number', params: { style: 'quiet_serif', number: '1', size: 110 } },
        { componentId: 'heading', params: { text: '先把今天看清楚' } },
        { componentId: 'paragraph', params: { text: '记录不是给生活加任务，而是给注意力留一个落脚点。先看见，再判断，很多原本模糊的心情就有了形状。' } },
        { componentId: 'image-card', params: { title: '把生活放在画面里', caption: '一张图只保留一个重点。' } },
        { componentId: 'steps-card', params: {} },
        { componentId: 'follow-card', params: {} },
      ],
    },
    {
      id: 'sage', name: '轻松生活', style: '鼠尾草绿 · 生活', blocks: [
        { componentId: 'title-card', params: { eyebrow: 'InkPress', title: '把早晨过得慢一点', bg: '#eef2e6' } },
        { componentId: 'gif-block', params: { size: 300 } },
        { componentId: 'paragraph', params: { text: '闹钟响过之后，别急着起身。给自己十分钟，把早晨过得慢一点。' } },
        { componentId: 'chapter-number', params: { style: 'sage_leaf', number: '1', size: 120 } },
        { componentId: 'heading', params: { text: '先喝一口温水' } },
        { componentId: 'timeline', params: {} },
        { componentId: 'quote-card', params: { text: '慢一点，日子才追得上你。' } },
        { componentId: 'sticker', params: { size: 110 } },
        { componentId: 'follow-card', params: { line1: '喜欢这样的早晨', line2: '点个「在看」，明天继续' } },
      ],
    },
    {
      id: 'night', name: '夜读叙事', style: '夜色 · 叙事', blocks: [
        { componentId: 'title-card', params: { eyebrow: '夜读', title: '读到一半的书', bg: '#2c2f3a', accent: '#c9b47c' } },
        { componentId: 'paragraph', params: { text: '床头那本书读到一半，折了角。今晚不急着读完，先让故事在心里过一夜。', color: '#3a3d4a' } },
        { componentId: 'chapter-number', params: { style: 'water_ripple', number: '1', size: 110 } },
        { componentId: 'blockquote', params: { text: '有些书，是用来陪夜的。', bg: '#efece3' } },
        { componentId: 'image-plain', params: { caption: '一盏灯，一本书，一段安静的夜。' } },
        { componentId: 'signature', params: { text: '晚安 · 排版手记' } },
      ],
    },
    {
      id: 'geo', name: '地理人文', style: '山川 · 人文', blocks: [
        { componentId: 'title-card', params: { eyebrow: '地理人文', title: '山与云都在路上', bg: '#e9eef0', accent: '#527789' } },
        { componentId: 'gif-block', params: { size: 320 } },
        { componentId: 'paragraph', params: { text: '车窗外的山一层一层退后，云很低，像伸手就能碰到。路上的风景，是地理写给人的诗。' } },
        { componentId: 'chapter-number', params: { style: 'water_ripple', number: '1', size: 120 } },
        { componentId: 'heading', params: { text: '一片湖的安静', accent: '#527789' } },
        { componentId: 'image-card', params: { title: '湖岸微澜', caption: '水把天空揉碎，又慢慢拼好。' } },
        { componentId: 'info-card', params: { label: '路上小记', text: '把看见的写下来，风景就有了名字。', accent: '#527789' } },
        { componentId: 'follow-card', params: { bg: '#527789' } },
      ],
    },
    {
      id: 'city', name: '城市纪实', style: '街巷 · 纪实', blocks: [
        { componentId: 'title-card', params: { eyebrow: '城市纪实', title: '下班回家的那一小段路', bg: '#efe9e2', accent: '#b66f50' } },
        { componentId: 'paragraph', params: { text: '地铁口的风、便利店的灯、拐角那只猫。下班回家的路，是一天里最松弛的段落。' } },
        { componentId: 'chapter-number', params: { style: 'sunlit_arch', number: '1', size: 120 } },
        { componentId: 'heading', params: { text: '街角的灯', accent: '#b66f50' } },
        { componentId: 'timeline', params: { t1: '18:40', x1: '挤出地铁', t2: '19:05', x2: '买一份热食', t3: '19:30', x3: '拐进熟悉的巷', accent: '#b66f50' } },
        { componentId: 'image-plain', params: { caption: '城市的夜，从一盏灯开始。' } },
        { componentId: 'quote-card', params: { text: '把回家的路，走成一段小小的仪式。', bg: '#b66f50' } },
        { componentId: 'follow-card', params: { bg: '#b66f50' } },
      ],
    },
  ];

  return { categories, components, templates, chapterIndex };
}

export const BRAND = { name: 'InkPress · 排版工作台', primary: '#4f7a33', paper: '#f5f5f7', cream: '#ffffff', ink: '#1d1d1f' };