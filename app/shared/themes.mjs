// 主题表（A2 · 2026-11-25）：全部「风格定义」的唯一来源，浏览器与 Node 共用。
// 收敛前分散在三处：ai-library 的 TEMPLATE_SLOTS（14 套模板）、app.js 的 SKIN_PRESETS / SKIN_ROLE（4 套皮肤）、
// app.js §12 的 AUTO_FORMAT_STYLES（8 套一键排版风格）。以下常量为原文逐字搬入，数值零改动。
// 换肤机制保持「写入式」：把色槽值写进块参数（可撤销、存储即所见），不引入渲染时令牌解析。
//
export const FONT_SERIF_INLINE = 'Songti SC, Noto Serif CJK SC, Source Han Serif SC, STSong, Georgia, serif';
export const FONT_SANS_INLINE = '-apple-system, BlinkMacSystemFont, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif';

export const AUTO_FORMAT_STYLES = [
  {
    id: 'minimal-editorial',
    name: '留白编辑',
    desc: '极简白纸 · 衬线标题',
    accentColor: '#262626',
    kicker: 'ISSUE · 留白编辑',
    bgColor: '#ffffff',
    borderColor: '#e5e5e3',
    titleColor: '#1d1d1f',
    textColor: '#4a4a4c',
    mutedColor: '#8c8c88',
    titleFont: FONT_SERIF_INLINE,
    radius: 2,
    dividerSymbol: '· · ·'
  },
  {
    id: 'night-reading',
    name: '夜读叙事',
    desc: '墨色夜刊 · 暖金点缀',
    accentColor: '#c8b89a',
    kicker: 'NIGHT READING · 夜刊',
    bgColor: '#222524',
    borderColor: '#3a3e3c',
    titleColor: '#f3efe6',
    textColor: '#30332e',
    cardTextColor: '#c5c1b6',
    mutedColor: '#9c988e',
    titleFont: FONT_SERIF_INLINE,
    radius: 8,
    dividerSymbol: '✦'
  },
  {
    id: 'urban-documentary',
    name: '城市纪实',
    desc: '陶土暖棕 · 现场手账',
    accentColor: '#a6563c',
    kicker: 'CITY LOG · 城市纪实',
    bgColor: '#f8f2ec',
    borderColor: '#e0d1c5',
    titleColor: '#362923',
    textColor: '#3f322c',
    mutedColor: '#8d7263',
    titleFont: FONT_SANS_INLINE,
    radius: 4,
    dividerSymbol: '§'
  },
  {
    id: 'geo-humanities',
    name: '地理人文',
    desc: '湖蓝山川 · 图志编号',
    accentColor: '#3a6b88',
    kicker: 'ATLAS · 地理人文',
    bgColor: '#f3f7f9',
    borderColor: '#cfe0e9',
    titleColor: '#20333f',
    textColor: '#2c3d47',
    mutedColor: '#6d8796',
    titleFont: FONT_SERIF_INLINE,
    radius: 4,
    dividerSymbol: '✦'
  },
  {
    id: 'easy-living',
    name: '轻松生活',
    desc: '鼠尾草绿 · 温暖纸感',
    accentColor: '#5e8e3e',
    kicker: 'VOL. 14 · 轻松生活',
    bgColor: '#fbfaf6',
    borderColor: '#e2ddd0',
    titleColor: '#30332e',
    textColor: '#3b3e38',
    mutedColor: '#8a8e84',
    titleFont: FONT_SERIF_INLINE,
    radius: 10,
    dividerSymbol: '❀'
  },
  {
    id: 'tech-brief',
    name: '科技简报',
    desc: '冷调钴蓝 · 理性分节',
    accentColor: '#2d66b8',
    kicker: 'TECH BRIEF · 深度观察',
    bgColor: '#f4f7fc',
    borderColor: '#d4dfef',
    titleColor: '#192638',
    textColor: '#2b3544',
    mutedColor: '#687990',
    titleFont: FONT_SANS_INLINE,
    radius: 8,
    dividerSymbol: '—'
  },
  {
    id: 'finance-review',
    name: '财经深读',
    desc: '藏蓝鎏金 · 稳重刊评',
    accentColor: '#21446e',
    kicker: 'FINANCE REVIEW · 深度刊评',
    bgColor: '#f7f6f2',
    borderColor: '#d9d4c7',
    titleColor: '#1b2838',
    textColor: '#2f343b',
    mutedColor: '#767980',
    titleFont: FONT_SERIF_INLINE,
    radius: 4,
    dividerSymbol: '§'
  },
  {
    id: 'travel-journal',
    name: '风物旅记',
    desc: '青绿落日 · 游记时间感',
    accentColor: '#287a72',
    kicker: 'TRAVELOGUE · 风物旅记',
    bgColor: '#f4f8f6',
    borderColor: '#cbe0dc',
    titleColor: '#1f3634',
    textColor: '#324442',
    mutedColor: '#668480',
    titleFont: FONT_SERIF_INLINE,
    radius: 10,
    dividerSymbol: '· · ·'
  }
];

/* 六语义色槽一键换肤：四象限预设（设计规范 v1.0 速查表） */
export const SKIN_PRESETS = [
  { id: 'warm', name: '暖调人文', slots: { primary: '#8C6239', secondary: '#D9A773', bgSoft: '#FAF6F0', textMain: '#3E362E', textMuted: '#8A7E72', border: '#EADFD2' } },
  { id: 'heal', name: '自然疗愈', slots: { primary: '#2C4A3E', secondary: '#7A9A8B', bgSoft: '#F4F7F5', textMain: '#2B302E', textMuted: '#6E7A72', border: '#D5E0DA' } },
  { id: 'cold', name: '冷调理性', slots: { primary: '#0F172A', secondary: '#2563EB', bgSoft: '#F1F5F9', textMain: '#1E293B', textMuted: '#64748B', border: '#CBD5E1' } },
  { id: 'edit', name: '高反差编辑', slots: { primary: '#141414', secondary: '#B83B2A', bgSoft: '#F5F5F3', textMain: '#222222', textMuted: '#777773', border: '#E0E0DC' } }
];
export const SKIN_ROLE = {
  accentColor: 'primary',
  highlightColor: 'primary',
  secondaryColor: 'secondary',
  glowColor: 'secondary',
  bgColor: 'bgSoft',
  badgeBg: 'bgSoft',
  borderColor: 'border',
  textColor: 'textMain',
  titleColor: 'textMain',
  softColor: 'textMain',
  mutedColor: 'textMuted'
};

/* 六语义色槽（设计规范 v1.0）：primary/secondary/bgSoft/textMain/textMuted/border，一键换肤数据源 */
export const TEMPLATE_SLOTS = {
  liubai: { primary: '#262626', secondary: '#5e8e3e', bgSoft: '#FAFAF8', textMain: '#1d1d1f', textMuted: '#6e6e73', border: '#E5E5E3' },
  'sage-life': { primary: '#5e8e3e', secondary: '#8fae76', bgSoft: '#FBFAF6', textMain: '#30332e', textMuted: '#5c6057', border: '#e2ddd0' },
  'night-read': { primary: '#30332e', secondary: '#c8b89a', bgSoft: '#EFECE3', textMain: '#3a3d4a', textMuted: '#8a8e84', border: '#d8d2c4' },
  geo: { primary: '#527789', secondary: '#7fa3b5', bgSoft: '#F3F7F9', textMain: '#33404a', textMuted: '#566f7e', border: '#cfe0e9' },
  city: { primary: '#a6634b', secondary: '#D9A773', bgSoft: '#F8F2EC', textMain: '#4a3a32', textMuted: '#6f584c', border: '#e0d1c5' },
  tech: { primary: '#0F172A', secondary: '#2563EB', bgSoft: '#F1F5F9', textMain: '#1E293B', textMuted: '#64748B', border: '#CBD5E1' },
  finance: { primary: '#1B365D', secondary: '#C59B27', bgSoft: '#FDF6EC', textMain: '#1f2937', textMuted: '#64748B', border: '#E2E8F0' },
  travel: { primary: '#0d9488', secondary: '#ea580c', bgSoft: '#F0FDFA', textMain: '#134e4a', textMuted: '#64748B', border: '#CCFBF1' },
  'warm-life': { primary: '#8C6239', secondary: '#D9A773', bgSoft: '#FAF6F0', textMain: '#3E362E', textMuted: '#8A7E72', border: '#EADFD2' },
  guochao: { primary: '#8E2927', secondary: '#8A6B3F', bgSoft: '#F9F5EE', textMain: '#2E2723', textMuted: '#6A5E52', border: '#E3D6C3' },
  newsletter: { primary: '#3730A3', secondary: '#0D9488', bgSoft: '#F5F3FF', textMain: '#1F2937', textMuted: '#6B7280', border: '#E5E7EB' },
  'brand-outro': { primary: '#8A9A86', secondary: '#8C6239', bgSoft: '#FBF7EF', textMain: '#3E362E', textMuted: '#7A6E60', border: '#E4D8C6' },
  'brand-outro-compact': { primary: '#8A9A86', secondary: '#8C6239', bgSoft: '#FBF7EF', textMain: '#3E362E', textMuted: '#7A6E60', border: '#E4D8C6' },
  muji: { primary: '#4A4641', secondary: '#6F675C', bgSoft: '#F7F6F2', textMain: '#33312E', textMuted: '#6E6860', border: '#E5E2DC' },
};

/**
 * 换肤（纯函数）：按 SKIN_ROLE 把颜色参数写成目标色槽值；无变化时返回原对象（与改造前 app.js 行为一致）。
 * options.onlyUntouched：只换「没被手改过」的颜色——即当前值仍等于上一套色槽（prevSlots）对应值；
 *   没有 prevSlots 时以组件参数默认值作为「未手改」的判据。
 */
export function applySkinToParams(comp, params, slots, { onlyUntouched = false, prevSlots = null } = {}) {
  if (!slots) return params;
  let out = null;
  for (const def of comp.params || []) {
    const role = SKIN_ROLE[def.key];
    if (def.type === 'color' && role && params[def.key] !== slots[role]) {
      if (onlyUntouched) {
        const untouched = prevSlots ? prevSlots[role] : def.default;
        if (params[def.key] !== untouched) continue;
      }
      if (!out) out = { ...params };
      out[def.key] = slots[role];
    }
  }
  return out || params;
}

const SLOT_KEYS = ['primary', 'secondary', 'bgSoft', 'textMain', 'textMuted', 'border'];

/** 一键排版风格 → 六槽（派生视图，供统一主题表展示与换肤使用） */
export function slotsFromAutoFormatStyle(s) {
  return {
    primary: s.accentColor, secondary: s.accentColor, bgSoft: s.bgColor,
    textMain: s.titleColor, textMuted: s.mutedColor, border: s.borderColor,
  };
}

/**
 * 统一主题表：[{ id, kind: 'template'|'skin'|'autoformat', name, slots, ref }]
 * id 带前缀（tpl: / skin: / af:）避免三类重名；ref 为原 id（旧存档、旧接口继续用原 id）。
 */
export function buildThemeTable(templates = []) {
  const rows = [];
  for (const t of templates) if (TEMPLATE_SLOTS[t.id]) rows.push({ id: `tpl:${t.id}`, kind: 'template', name: t.name, slots: TEMPLATE_SLOTS[t.id], ref: t.id });
  for (const s of SKIN_PRESETS) rows.push({ id: `skin:${s.id}`, kind: 'skin', name: s.name, slots: s.slots, ref: s.id });
  for (const s of AUTO_FORMAT_STYLES) rows.push({ id: `af:${s.id}`, kind: 'autoformat', name: s.name, slots: slotsFromAutoFormatStyle(s), ref: s.id, af: s });
  return rows;
}

export { SLOT_KEYS };
