// Markdown / 纯文本 → 块序列。
// Markdown 只认显式语法（# 标题、> 引用、![图](url)、--- 分隔线）；
// 无标记的纯文本沿用一键排版的启发式（首行标题、署名、导语、数字/中文序号小标题、短行标题、引号引用）。
import { ImportError } from './errors.mjs';
import { normalizeSource, inlineToEngineText, makeBlockFactory } from './text.mjs';

const HR_RE = /^(?:-{3,}|\*{3,}|_{3,})\s*$/;
const MD_HEADING_RE = /^(#{1,6})\s+(.+)$/;
const IMAGE_RE = /^!\[([^\]]*)\]\(\s*([^\s)]+)(?:\s+"[^"]*")?\s*\)$/;
const AUTHOR_RE = /^(文\s*[/／:：]|作者\s*[:：])/;
const LEAD_RE = /^(导语|摘要|编按)\s*[:：]\s*/;
const CN_HEADING_RE = /^(第[一二三四五六七八九十百\d]+[章节部分]|[一二三四五六七八九十]+、)\s*\S+/;
const NUM_HEADING_RE = /^(\d{1,2})[.、\s]+(.+)$/;
const BRACKET_QUOTE_RE = /^[「『“].+[」』”](?:\s*[—\-]{1,2}\s*.+)?$/;

export function looksLikeMarkdown(text) {
  return /^#{1,6}\s+/m.test(text) || /^>\s?/m.test(text) || /^!\[[^\]]*\]\(/m.test(text) || /^(?:-{3,}|\*{3,}|_{3,})\s*$/m.test(text);
}

function splitQuote(raw) {
  let joined = String(raw ?? '').trim();
  let source = '';
  const m = joined.match(/^(.*?)\s*[—\-]{2}\s*(.+)$/);
  if (m) {
    joined = m[1].trim();
    source = `—— ${m[2].trim()}`;
  }
  joined = joined.replace(/^[「『“]|[」』”]$/g, '').trim();
  return { quote: joined, source };
}

function plainHeadingInfo(line, prevBlank, nextBlank) {
  if (line.length > 28) return null;
  const num = NUM_HEADING_RE.exec(line);
  if (num && num[2].trim()) return { title: num[2].trim(), index: num[1].padStart(2, '0') };
  if (CN_HEADING_RE.test(line)) return { title: line, index: '' };
  if (
    prevBlank && nextBlank &&
    line.length >= 2 && line.length <= 18 &&
    !/[。！？…；：,.!?;:]$/.test(line) &&
    !/^[>「『“\-*]/.test(line)
  ) {
    return { title: line, index: '' };
  }
  return null;
}

export function fromMarkdown(source, options = {}) {
  const original = String(source ?? '');
  const text = normalizeSource(original);
  if (!text.trim()) throw new ImportError('E_INPUT', '空稿：没有可导入的内容');

  const mode = options.mode === 'xhs' ? 'xhs' : 'wechat';
  const makeBlock = makeBlockFactory(options.uidPrefix || 'q');
  const isMarkdown = looksLikeMarkdown(text);
  const lines = text.split('\n');
  const blocks = [];
  let idx = 0;
  while (idx < lines.length && !lines[idx].trim()) idx += 1;

  let title = '';
  let author = '';
  let subtitle = '';

  if (idx < lines.length) {
    const first = lines[idx].trim();
    const h = MD_HEADING_RE.exec(first);
    if (h && h[1].length === 1) {
      title = h[2].trim();
      idx += 1;
    } else if (!h && !HR_RE.test(first) && !/^>\s?/.test(first) && !IMAGE_RE.test(first)) {
      title = first;
      idx += 1;
    }
  }

  if (title) {
    while (idx < lines.length && !lines[idx].trim()) idx += 1;
    if (idx < lines.length && AUTHOR_RE.test(lines[idx].trim()) && lines[idx].trim().length <= 30) {
      author = lines[idx].trim();
      idx += 1;
    }
    while (idx < lines.length && !lines[idx].trim()) idx += 1;
    if (idx < lines.length && LEAD_RE.test(lines[idx].trim())) {
      subtitle = lines[idx].trim().replace(LEAD_RE, '').trim();
      idx += 1;
    }
    blocks.push(makeBlock('title-card', { kicker: '', title: inlineToEngineText(title), subtitle: inlineToEngineText(subtitle), author: inlineToEngineText(author) }));
  }

  let bodyBuffer = [];
  let sectionCount = 0;

  const flushBody = () => {
    const content = bodyBuffer.map(inlineToEngineText).filter(Boolean).join('\n').trim();
    bodyBuffer = [];
    if (!content) return;
    blocks.push(makeBlock('body-paragraph', { content, align: 'left' }));
  };

  while (idx < lines.length) {
    const line = lines[idx].trim();
    const prevBlank = idx === 0 || !lines[idx - 1].trim();
    const nextBlank = idx === lines.length - 1 || !lines[idx + 1].trim();

    if (!line) {
      flushBody();
      idx += 1;
      continue;
    }

    if (HR_RE.test(line)) {
      flushBody();
      blocks.push(makeBlock('static-divider', { symbol: '· · ·' }));
      idx += 1;
      continue;
    }

    let heading = null;
    const h = MD_HEADING_RE.exec(line);
    if (h && h[1].length >= 2) heading = { title: h[2].trim(), index: '' };
    else if (!isMarkdown) heading = plainHeadingInfo(line, prevBlank, nextBlank);

    if (heading) {
      flushBody();
      sectionCount += 1;
      const indexStr = heading.index || String(sectionCount).padStart(2, '0');
      blocks.push(makeBlock('section-heading', { index: indexStr, sublabel: `PART ${indexStr}`, title: inlineToEngineText(heading.title) }));
      idx += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      flushBody();
      const quoteLines = [];
      while (idx < lines.length && /^>\s?/.test(lines[idx].trim())) {
        quoteLines.push(lines[idx].trim().replace(/^>\s?/, ''));
        idx += 1;
      }
      const q = splitQuote(quoteLines.join('\n'));
      if (q.quote) blocks.push(makeBlock('quote-highlight', { quote: inlineToEngineText(q.quote), source: q.source }));
      continue;
    }

    if (!isMarkdown && BRACKET_QUOTE_RE.test(line)) {
      flushBody();
      const q = splitQuote(line);
      if (q.quote) blocks.push(makeBlock('quote-highlight', { quote: inlineToEngineText(q.quote), source: q.source }));
      idx += 1;
      continue;
    }

    const img = IMAGE_RE.exec(line);
    if (img) {
      flushBody();
      blocks.push(makeBlock('pure-image', { image: img[2], caption: img[1] }));
      idx += 1;
      continue;
    }

    bodyBuffer.push(line);
    idx += 1;
  }

  flushBody();

  if (blocks.length === 0) throw new ImportError('E_INPUT', '空稿：没有可导入的内容');
  const fallbackTitle = blocks[0]?.componentId === 'title-card' ? blocks[0].params.title : '';
  return { title: title ? inlineToEngineText(title) : fallbackTitle, mode, blocks, source: original };
}