// 导入共用的文本处理：行内 HTML/加粗 → 引擎可识别的 ==高亮==，其余标签剥离。

export function normalizeSource(raw) {
  return String(raw ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n');
}

function decodeEntities(str) {
  return String(str ?? '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

export function inlineToEngineText(str) {
  let s = String(str ?? '');
  s = s.replace(/<\s*(strong|b)\b[^>]*>([\s\S]*?)<\s*\/\s*\1\s*>/gi, '==$2==');
  s = s.replace(/<[^>]+>/g, '');
  s = decodeEntities(s);
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '==$1==');
  return s.trim();
}

export function makeBlockFactory(prefix = 'q') {
  let n = 0;
  return (componentId, params) => ({ uid: `${prefix}${n++}`, componentId, params });
}