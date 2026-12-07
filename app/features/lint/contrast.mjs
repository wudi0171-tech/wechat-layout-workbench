// 暗黑对比度工具：微信暗黑模式近似「反色」，用 WCAG 对比度做代理判断。
// devlog 2026-11-20 的既有做法；本阶段只提供纯函数和测试，不接入规则。

export function parseHex(hex) {
  let h = String(hex ?? '').trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function channelLuminance(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  return 0.2126 * channelLuminance(rgb.r) + 0.7152 * channelLuminance(rgb.g) + 0.0722 * channelLuminance(rgb.b);
}

export function contrastRatio(hexA, hexB) {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  if (la === null || lb === null) return null;
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export function invertHex(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  const to = (v) => (255 - v).toString(16).padStart(2, '0');
  return `#${to(rgb.r)}${to(rgb.g)}${to(rgb.b)}`;
}

export function darkModeContrast(fgHex, bgHex) {
  const fg = invertHex(fgHex);
  const bg = invertHex(bgHex);
  if (!fg || !bg) return null;
  return contrastRatio(fg, bg);
}