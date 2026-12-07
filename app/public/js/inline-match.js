// 原位编辑的定位逻辑（纯函数，无依赖；浏览器与 Node 测试共用）。M2 · C3，2026-11-25
// 规则：从双击的元素往上找，第一个「去掉空白和 == 标记后文字与某个 text/textarea 参数完全相同」的元素即目标；
// 找不到完全相同的，退而取唯一一个包含该文字的参数。SVG 内的文字、颜色/数字/图片参数、空参数都不参与。
export const norm = (s) => String(s ?? '').replace(/==/g, '').replace(/\s+/g, '');

export function textDefs(comp, params) {
  return (comp?.params || []).filter(
    (p) => (p.type === 'text' || p.type === 'textarea' || !p.type) && typeof params[p.key] === 'string' && params[p.key].trim()
  );
}

/** 找到被双击的文字对应的参数；返回 { def, el } 或 null */
export function findParamForElement(target, stopEl, comp, params) {
  const defs = textDefs(comp, params);
  if (!defs.length) return null;
  let candidate = null;
  for (let el = target; el && el !== stopEl; el = el.parentElement) {
    if (el.closest && el.closest('svg')) return null;
    const text = norm(el.textContent);
    if (!text) continue;
    const exact = defs.filter((d) => norm(params[d.key]) === text);
    if (exact.length) return { def: exact[0], el };
    if (!candidate) {
      const containing = defs.filter((d) => norm(params[d.key]).includes(text));
      if (containing.length === 1) candidate = { def: containing[0], el };
    }
  }
  return candidate;
}

