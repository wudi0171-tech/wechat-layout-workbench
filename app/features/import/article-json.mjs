// 项目文章 JSON（article-json (*.json) 的 title/intro/chapters 结构）→ 块序列。
// paragraphs 里的字符串保留为正文；{ screenshot, caption } 映射为画框图文卡。
import { ImportError } from './errors.mjs';
import { inlineToEngineText, makeBlockFactory } from './text.mjs';

export function fromArticleJson(input, options = {}) {
  const raw = typeof input === 'string' ? input : '';
  let data = input;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      throw new ImportError('E_INPUT', '文章 JSON 解析失败');
    }
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ImportError('E_INPUT', '文章 JSON 结构不正确');
  if (typeof data.title !== 'string' || !data.title.trim()) throw new ImportError('E_INPUT', '文章缺少 title');
  if (!Array.isArray(data.chapters)) throw new ImportError('E_INPUT', '文章缺少 chapters 数组');

  const mode = options.mode === 'xhs' ? 'xhs' : 'wechat';
  const makeBlock = makeBlockFactory(options.uidPrefix || 'q');
  const blocks = [];
  const intro = Array.isArray(data.intro) ? data.intro.filter((s) => typeof s === 'string' && s.trim()) : [];

  blocks.push(makeBlock('title-card', {
    kicker: '',
    title: inlineToEngineText(data.title),
    subtitle: intro.length ? inlineToEngineText(intro[0]) : '',
    author: typeof data.author === 'string' ? inlineToEngineText(data.author) : '',
  }));

  for (const paragraph of intro.slice(1)) {
    blocks.push(makeBlock('body-paragraph', { content: inlineToEngineText(paragraph), align: 'left' }));
  }

  let sectionCount = 0;
  for (const chapter of data.chapters) {
    if (!chapter || typeof chapter !== 'object') continue;
    const chapterTitle = typeof chapter.title === 'string' ? chapter.title.trim() : '';
    if (!chapterTitle) continue;
    sectionCount += 1;
    const indexStr = String(sectionCount).padStart(2, '0');
    blocks.push(makeBlock('section-heading', { index: indexStr, sublabel: `PART ${indexStr}`, title: inlineToEngineText(chapterTitle) }));

    const paragraphs = Array.isArray(chapter.paragraphs) ? chapter.paragraphs : [];
    for (const paragraph of paragraphs) {
      if (typeof paragraph === 'string') {
        if (!paragraph.trim()) continue;
        blocks.push(makeBlock('body-paragraph', { content: inlineToEngineText(paragraph), align: 'left' }));
      } else if (paragraph && typeof paragraph === 'object') {
        const screenshot = typeof paragraph.screenshot === 'string' ? paragraph.screenshot.trim() : '';
        const caption = typeof paragraph.caption === 'string' ? paragraph.caption.trim() : '';
        if (screenshot || caption) blocks.push(makeBlock('image-text-card', { image: screenshot, caption }));
      }
    }
  }

  const source = typeof options.source === 'string' ? options.source : (raw || JSON.stringify(data));
  return { title: inlineToEngineText(data.title), mode, blocks, source };
}