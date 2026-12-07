// 改造前「一键排版」解析器的冻结副本（app.js §12 原文，2026-11-25 · m0）。
// 仅供 M0b 基线测试使用，禁止修改。为了可重复，仅做了 2 处注入（其余逐字未改）：
//   1) state.componentsById / generateUid 由 createLegacyAutoFormat 注入（uid 改为确定的 af0、af1…）
//   2) 落款年份 new Date().getFullYear() 改为注入的 year
import { mergeComponentParams } from '../golden-legacy-engine.mjs';

function sanitizeColor(value, fallback = '#30332e') {
  const str = String(value ?? '').trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(str)) {
    return str;
  }
  if (/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)$/.test(str)) {
    return str;
  }
  return fallback;
}

// ============================================================================
// 12. 一键排版模块（8 套版式 + 纯文本智能解析 + 实时预览）
// ============================================================================

const FONT_SERIF_INLINE = 'Songti SC, Noto Serif CJK SC, Source Han Serif SC, STSong, Georgia, serif';
const FONT_SANS_INLINE = '-apple-system, BlinkMacSystemFont, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif';

const AUTO_FORMAT_STYLES = [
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

const AF_SAMPLE_TEXT = `# 在日常的缝隙里，把文字排成喜欢的样子
文 / 排版工作台

很多值得记住的瞬间，往往发生在一天的边缘。煮水等待沸腾的三分钟、傍晚阳台斜进来的半格光影，或者翻旧书时掉出来的一张车票。

## 01 把注意力还给手边的事

我们常常急着把一件事做完，却很少认真看它正在发生的样子。如果每天留出十五分钟不做任何计划，只是去洗一只杯子、整理桌角，节奏就会慢慢回到自己手里。

> 「生活不是用来赶路的清单，而是允许自己停下来看清微光的瞬间。」 —— 《日常手帖》

## 02 给长文字留出呼吸的缝隙

排版也是如此，把长段落拆成三到四行一组，每隔两段留出一次视觉停顿。克制的留白和舒适的行距，能让文字自己说话。`;

export { AUTO_FORMAT_STYLES, AF_SAMPLE_TEXT };

let state = null;
let generateUid = null;
const __ctx = { year: 2026 };

function parsePlainTextToBlocks(rawText, options = {}) {
  const {
    styleId = 'minimal-editorial',
    accentColor = '#262626',
    detectTitle = true,
    detectSubheadings = true,
    detectQuotes = true,
    autoSignoff = true
  } = options;

  const preset = AUTO_FORMAT_STYLES.find((s) => s.id === styleId) || AUTO_FORMAT_STYLES[0];
  const themeAccent = sanitizeColor(accentColor, preset.accentColor);
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];

  const makeBlock = (componentId, params) => {
    const comp = state.componentsById.get(componentId);
    return {
      uid: generateUid(),
      componentId,
      params: mergeComponentParams(comp, params)
    };
  };

  let idx = 0;
  while (idx < lines.length && !lines[idx].trim()) idx += 1;

  // 1. 首行刊头识别
  if (detectTitle && idx < lines.length) {
    const firstLine = lines[idx].trim().replace(/^#+\s*/, '');
    idx += 1;
    let author = '文 / InkPress';
    let subtitle = '';

    // 紧随的署名或导语短行
    while (idx < lines.length && !lines[idx].trim()) idx += 1;
    if (idx < lines.length) {
      const nextLine = lines[idx].trim();
      if (/^(文\s*[/／:：]|作者\s*[:：])/.test(nextLine) && nextLine.length <= 30) {
        author = nextLine;
        idx += 1;
      }
    }
    while (idx < lines.length && !lines[idx].trim()) idx += 1;
    if (idx < lines.length) {
      const maybeLead = lines[idx].trim();
      if (/^(导语|摘要|编按)\s*[:：]/.test(maybeLead)) {
        subtitle = maybeLead.replace(/^(导语|摘要|编按)\s*[:：]\s*/, '');
        idx += 1;
      }
    }

    blocks.push(
      makeBlock('title-card', {
        kicker: preset.kicker,
        title: firstLine,
        subtitle,
        author,
        accentColor: themeAccent,
        bgColor: preset.bgColor,
        borderColor: preset.borderColor,
        titleColor: preset.titleColor,
        textColor: preset.cardTextColor || preset.mutedColor,
        titleFont: preset.titleFont,
        radius: preset.radius
      })
    );
  }

  let sectionCount = 0;
  let lastType = 'title';
  let bodyBuffer = [];

  const flushBody = () => {
    const text = bodyBuffer.join('\n').trim();
    bodyBuffer = [];
    if (!text) return;
    blocks.push(
      makeBlock('body-paragraph', {
        content: text,
        fontSize: 15,
        align: 'left',
        textColor: preset.textColor
      })
    );
    lastType = 'body';
  };

  const isQuoteLine = (trimmed) => {
    if (!detectQuotes) return false;
    if (/^>\s*/.test(trimmed)) return true;
    if (trimmed.length <= 120 && /^[「『“].+[」』”](?:\s*[—\-]{1,2}\s*.+)?$/.test(trimmed)) {
      return true;
    }
    return false;
  };

  const isHeadingLine = (trimmed, prevBlank, nextBlank) => {
    if (!detectSubheadings) return false;
    if (/^#{1,3}\s+\S/.test(trimmed)) return true;
    if (
      trimmed.length <= 28 &&
      /^(第[一二三四五六七八九十百\d]+[章节部分]|[一二三四五六七八九十]+、|\d{1,2}[.、\s])\s*\S+/.test(trimmed)
    ) {
      return true;
    }
    if (
      prevBlank &&
      nextBlank &&
      trimmed.length >= 2 &&
      trimmed.length <= 18 &&
      !/[。！？…；：,.!?;:]$/.test(trimmed) &&
      !/^[>「『“\-*]/.test(trimmed)
    ) {
      return true;
    }
    return false;
  };

  while (idx < lines.length) {
    const rawLine = lines[idx];
    const trimmed = rawLine.trim();
    const prevBlank = idx === 0 || !lines[idx - 1].trim();
    const nextBlank = idx === lines.length - 1 || !lines[idx + 1].trim();

    if (!trimmed) {
      flushBody();
      idx += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,}|={3,})$/.test(trimmed)) {
      flushBody();
      blocks.push(
        makeBlock('static-divider', {
          symbol: preset.dividerSymbol,
          label: '',
          accentColor: themeAccent
        })
      );
      lastType = 'divider';
      idx += 1;
      continue;
    }

    if (isHeadingLine(trimmed, prevBlank, nextBlank)) {
      flushBody();
      sectionCount += 1;
      if (autoSignoff && lastType === 'body' && sectionCount > 1) {
        blocks.push(
          makeBlock('static-divider', {
            symbol: preset.dividerSymbol,
            label: '',
            accentColor: themeAccent
          })
        );
      }

      let cleanHeading = trimmed.replace(/^#{1,3}\s+/, '');
      let indexStr = String(sectionCount).padStart(2, '0');
      const numMatch = cleanHeading.match(/^(\d{1,2})[.、\s]+(.+)$/);
      if (numMatch) {
        indexStr = numMatch[1].padStart(2, '0');
        cleanHeading = numMatch[2].trim();
      }

      const isNightOrUrban = preset.id === 'night-reading' || preset.id === 'urban-documentary';
      blocks.push(
        makeBlock('section-heading', {
          index: indexStr,
          sublabel: `PART ${indexStr}`,
          title: cleanHeading,
          accentColor: themeAccent,
          bgColor: isNightOrUrban ? preset.bgColor : '#ffffff',
          titleColor: isNightOrUrban ? preset.titleColor : '#1d1d1f',
          lineColor: preset.borderColor,
          mutedColor: preset.mutedColor,
          titleFont: preset.titleFont,
          padY: isNightOrUrban ? 14 : 4,
          padX: isNightOrUrban ? 16 : 0
        })
      );
      lastType = 'heading';
      idx += 1;
      continue;
    }

    if (isQuoteLine(trimmed)) {
      flushBody();
      const quoteLines = [];
      if (/^>\s*/.test(trimmed)) {
        while (idx < lines.length && /^>\s*/.test(lines[idx].trim())) {
          quoteLines.push(lines[idx].trim().replace(/^>\s*/, ''));
          idx += 1;
        }
      } else {
        quoteLines.push(trimmed);
        idx += 1;
      }

      let joined = quoteLines.join('\n').trim();
      let source = '';
      const srcMatch = joined.match(/^(.*?)\s*[—\-]{2}\s*(.+)$/);
      if (srcMatch) {
        joined = srcMatch[1].trim();
        source = `—— ${srcMatch[2].trim()}`;
      }
      joined = joined.replace(/^[「『“]|[」』”]$/g, '').trim();

      blocks.push(
        makeBlock('quote-highlight', {
          quote: joined,
          source,
          accentColor: themeAccent,
          bgColor: preset.bgColor,
          borderColor: preset.borderColor,
          quoteColor: preset.titleColor,
          sourceColor: preset.mutedColor,
          align: preset.id === 'urban-documentary' ? 'left' : 'center'
        })
      );
      lastType = 'quote';
      continue;
    }

    bodyBuffer.push(trimmed);
    idx += 1;
  }

  flushBody();

  if (autoSignoff && blocks.length > 0) {
    blocks.push(
      makeBlock('end-signoff', {
        credits: '整理 / InkPress 工作台\n版式 / ' + preset.name,
        date: __ctx.year + ' · 刊印',
        seal: '完',
        accentColor: themeAccent
      })
    );
  }

  return blocks;
}

export function createLegacyAutoFormat({ componentsById, year = 2026 }) {
  return (text, options = {}) => {
    let n = 0;
    state = { componentsById };
    generateUid = () => 'af' + n++;
    __ctx.year = year;
    return parsePlainTextToBlocks(text, options);
  };
}
