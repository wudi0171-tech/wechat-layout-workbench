// 5×7 点阵数字与点阵柱图组件（支持固定栅格占位与逐点状态 Diff 错峰过渡）
// 规格：每字符 5 列 × 7 行，节距 1 单位，圆点半径 0.36，多位字符间保留 1 列空隙。

const SVG_NS = 'http://www.w3.org/2000/svg';

export const DOT_GLYPHS = Object.freeze({
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '°': ['01100', '10010', '01100', '00000', '00000', '00000', '00000'],
  '%': ['11001', '11010', '00100', '00100', '01011', '10011', '00000'],
  'k': ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
  'm': ['00000', '00000', '11010', '10101', '10101', '10101', '10001'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
});

/**
 * 将字符串映射为二维布尔位图（7 行 × N 列）。
 * 窄符号（`.` 与 `°`）收紧至 2–3 列，数字保持标准 5 列，字符间 1 列空隙。
 */
export function decodeDotMatrix(text, { minCols = 0 } = {}) {
  const raw = String(text ?? '0').trim() || '0';
  const chars = [...raw];
  const rows = Array.from({ length: 7 }, () => []);

  chars.forEach((ch, idx) => {
    const key = DOT_GLYPHS[ch] ? ch : DOT_GLYPHS[ch.toLowerCase()] ? ch.toLowerCase() : ' ';
    const glyph = DOT_GLYPHS[key] || DOT_GLYPHS[' '];
    const colStart = key === '.' ? 1 : 0;
    const colEnd = key === '.' ? 3 : key === '°' ? 4 : 5;
    for (let r = 0; r < 7; r += 1) {
      for (let c = colStart; c < colEnd; c += 1) {
        rows[r].push(glyph[r][c] === '1' ? 1 : 0);
      }
      if (idx < chars.length - 1) rows[r].push(0);
    }
  });

  const width = rows[0].length;
  if (minCols > width) {
    const padLeft = Math.floor((minCols - width) / 2);
    const padRight = minCols - width - padLeft;
    for (let r = 0; r < 7; r += 1) {
      rows[r] = [
        ...new Array(padLeft).fill(0),
        ...rows[r],
        ...new Array(padRight).fill(0)
      ];
    }
  }
  return { rows, cols: rows[0].length, rowCount: 7 };
}

/**
 * 在容器内渲染或逐点 Diff 更新 5×7 SVG 点阵数字。
 * 同一容器再次调用时，仅切换状态发生变化的圆点（KEEP 保留 / FADE IN 亮起 / FADE OUT 淡出）。
 */
export function renderDotMatrix(container, value, {
  cols: fixedCols = 17,
  radius = 0.36,
  pitch = 1.0,
  ariaLabel = ''
} = {}) {
  if (!container) return null;
  const text = String(value ?? '0');
  const decoded = decodeDotMatrix(text, { minCols: fixedCols });
  const totalCols = Math.max(fixedCols, decoded.cols);
  const totalRows = 7;

  let svg = container.querySelector('svg.dot-matrix-svg');
  const prevCols = Number(svg?.dataset.cols || 0);

  if (!svg || prevCols !== totalCols) {
    container.innerHTML = '';
    svg = document.createElementNS(SVG_NS, 'svg');
    svg.classList.add('dot-matrix-svg');
    svg.dataset.cols = String(totalCols);
    svg.setAttribute('viewBox', `0 0 ${totalCols * pitch} ${totalRows * pitch}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', ariaLabel || text);

    const frag = document.createDocumentFragment();
    for (let r = 0; r < totalRows; r += 1) {
      for (let c = 0; c < totalCols; c += 1) {
        const circle = document.createElementNS(SVG_NS, 'circle');
        circle.setAttribute('cx', (c * pitch + pitch / 2).toFixed(2));
        circle.setAttribute('cy', (r * pitch + pitch / 2).toFixed(2));
        circle.setAttribute('r', String(radius));
        circle.classList.add('dot-cell');
        circle.dataset.r = String(r);
        circle.dataset.c = String(c);
        const on = Boolean(decoded.rows[r]?.[c]);
        if (on) circle.classList.add('is-on');
        frag.appendChild(circle);
      }
    }
    svg.appendChild(frag);
    container.appendChild(svg);
    return svg;
  }

  svg.setAttribute('aria-label', ariaLabel || text);
  const circles = svg.querySelectorAll('circle.dot-cell');
  let i = 0;
  for (let r = 0; r < totalRows; r += 1) {
    for (let c = 0; c < totalCols; c += 1) {
      const circle = circles[i++];
      if (!circle) continue;
      const nextOn = Boolean(decoded.rows[r]?.[c]);
      const prevOn = circle.classList.contains('is-on');
      if (nextOn === prevOn) {
        circle.style.transitionDelay = '0ms';
        continue;
      }
      // 逐点 Diff 错峰延迟，保持原位不动
      const stagger = ((c * 14 + r * 18) % 210);
      circle.style.transitionDelay = `${stagger}ms`;
      circle.classList.toggle('is-on', nextOn);
    }
  }
  return svg;
}

/**
 * 渲染底部点阵柱图（16 列 × 6 行），同样支持逐点 Diff 过渡。
 */
export function renderDotHistogram(container, buckets = [], { cols = 16, rows = 6, radius = 0.28 } = {}) {
  if (!container) return null;
  const values = Array.from({ length: cols }, (_, idx) => {
    const v = Number(buckets[idx]) || 0;
    return Math.max(0, Math.min(rows, Math.round(v)));
  });

  let svg = container.querySelector('svg.dot-hist-svg');
  if (!svg || Number(svg.dataset.cols) !== cols || Number(svg.dataset.rows) !== rows) {
    container.innerHTML = '';
    svg = document.createElementNS(SVG_NS, 'svg');
    svg.classList.add('dot-hist-svg');
    svg.dataset.cols = String(cols);
    svg.dataset.rows = String(rows);
    svg.setAttribute('viewBox', `0 0 ${cols} ${rows}`);
    svg.setAttribute('aria-hidden', 'true');

    const frag = document.createDocumentFragment();
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const circle = document.createElementNS(SVG_NS, 'circle');
        circle.setAttribute('cx', (c + 0.5).toFixed(2));
        circle.setAttribute('cy', (r + 0.5).toFixed(2));
        circle.setAttribute('r', String(radius));
        circle.classList.add('dot-hist-cell');
        const levelFromBottom = rows - r;
        if (values[c] >= levelFromBottom) circle.classList.add('is-on');
        frag.appendChild(circle);
      }
    }
    svg.appendChild(frag);
    container.appendChild(svg);
    return svg;
  }

  const circles = svg.querySelectorAll('circle.dot-hist-cell');
  let i = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const circle = circles[i++];
      if (!circle) continue;
      const levelFromBottom = rows - r;
      const nextOn = values[c] >= levelFromBottom;
      const prevOn = circle.classList.contains('is-on');
      if (nextOn === prevOn) {
        circle.style.transitionDelay = '0ms';
        continue;
      }
      circle.style.transitionDelay = `${((c * 12 + (rows - r) * 16) % 180)}ms`;
      circle.classList.toggle('is-on', nextOn);
    }
  }
  return svg;
}
