// 一键排版解析器（A2 · 2026-11-25）：从 app.js §12 原文搬出，浏览器与 Node 共用。
// 只做了 3 处注入（其余逐字未改）：state.componentsById → env.componentsById、generateUid() → env.generateUid()、
// new Date().getFullYear() → env.year。行为由 app/tests/m0b.test.mjs 的一键排版快照锁定。
import { sanitizeColor, mergeComponentParams } from './engine.mjs';
import { AUTO_FORMAT_STYLES } from './themes.mjs';

export { AUTO_FORMAT_STYLES };

export const AF_SAMPLE_TEXT = `# 在日常的缝隙里，把文字排成喜欢的样子
文 / 排版工作台

很多值得记住的瞬间，往往发生在一天的边缘。煮水等待沸腾的三分钟、傍晚阳台斜进来的半格光影，或者翻旧书时掉出来的一张车票。

## 01 把注意力还给手边的事

我们常常急着把一件事做完，却很少认真看它正在发生的样子。如果每天留出十五分钟不做任何计划，只是去洗一只杯子、整理桌角，节奏就会慢慢回到自己手里。

> 「生活不是用来赶路的清单，而是允许自己停下来看清微光的瞬间。」 —— 《日常手帖》

## 02 给长文字留出呼吸的缝隙

排版也是如此，把长段落拆成三到四行一组，每隔两段留出一次视觉停顿。克制的留白和舒适的行距，能让文字自己说话。`;

function parsePlainTextToBlocks(rawText, options = {}, env) {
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
    const comp = env.componentsById.get(componentId);
    return {
      uid: env.generateUid(),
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
        date: env.year + ' · 刊印',
        seal: '完',
        accentColor: themeAccent
      })
    );
  }

  return blocks;
}

/**
 * 创建解析函数：parse(rawText, options) → blocks
 * componentsById：Map 或任何带 get(id) 的对象；uid：生成块 uid 的函数（默认每次解析从 af0 起计，保证可复现）；
 * year：数字或返回数字的函数（默认取解析当时的年份）。
 */
export function createAutoFormat({ componentsById, uid, year } = {}) {
  return (rawText, options = {}) => {
    let n = 0;
    const env = {
      componentsById,
      generateUid: typeof uid === 'function' ? uid : () => 'af' + n++,
      year: typeof year === 'function' ? year() : (year ?? new Date().getFullYear()),
    };
    return parsePlainTextToBlocks(rawText, options, env);
  };
}
