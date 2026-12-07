// 轻量 HTML 扫描：只用于体检，不构建 DOM。按标签逐个检查属性，避免把正文文案误判成标记。

const TAG_RE = /<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;

export function scanTags(html) {
  const out = [];
  const text = String(html ?? '');
  TAG_RE.lastIndex = 0;
  let m;
  while ((m = TAG_RE.exec(text))) {
    out.push({ name: m[1].toLowerCase(), attrsRaw: m[2], raw: m[0], index: m.index });
  }
  return out;
}

export function decodeEntities(str) {
  return String(str ?? '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

export function parseAttrs(attrsRaw) {
  const attrs = new Map();
  const re = /([^\s=/>]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g;
  let m;
  while ((m = re.exec(String(attrsRaw ?? '')))) {
    const name = m[1].toLowerCase();
    let value = m[2] ?? '';
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!attrs.has(name)) attrs.set(name, decodeEntities(value));
  }
  return attrs;
}

export function scanTagsWithAttrs(html) {
  return scanTags(html).map((t) => ({ ...t, attrs: parseAttrs(t.attrsRaw) }));
}

export function styleDecls(styleValue) {
  return String(styleValue ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((decl) => {
      const i = decl.indexOf(':');
      if (i < 0) return { prop: decl.toLowerCase(), value: '' };
      return { prop: decl.slice(0, i).trim().toLowerCase(), value: decl.slice(i + 1).trim() };
    });
}

export function htmlToText(html) {
  const stripped = String(html ?? '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]*>/g, ' ');
  return decodeEntities(stripped).replace(/\s+/g, '');
}