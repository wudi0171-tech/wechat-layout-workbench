// B1 复制前体检 UI：featureApi v1 挂载，样式由 JS 注入（不改全局样式表）。
// 引擎经服务端静态路由加载；复制前有 error 时弹窗（仍然复制 / 取消），只有 warn 时提示不拦截。
import { lintBlocks } from '/api/features/static/lint/index.mjs';

const CSS = `
.qlint-overlay{position:fixed;inset:0;z-index:50;background:rgba(23,22,19,.42);display:flex;align-items:center;justify-content:center;padding:24px}
.qlint-dialog{width:min(640px,100%);max-height:82vh;display:flex;flex-direction:column;background:#fffdf8;color:#30332e;border:1px solid #e2ddd0;border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,.28);font:14px/1.6 -apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif;overflow:hidden}
.qlint-head{display:flex;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid #eee7d8}
.qlint-title{margin:0;font-size:16px;font-weight:700;flex:1}
.qlint-summary{font-size:12px;color:#8a8e84;flex-shrink:0}
.qlint-summary.is-error{color:#b23b2e}
.qlint-summary.is-warn{color:#a2701f}
.qlint-close{border:0;background:transparent;font-size:20px;line-height:1;color:#8a8e84;cursor:pointer;padding:2px 8px;border-radius:6px}
.qlint-close:hover{background:#f1ede2;color:#30332e}
.qlint-body{padding:12px 18px;overflow:auto}
.qlint-empty{margin:16px 0;color:#6e6e73;text-align:center}
.qlint-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.qlint-row{display:flex;align-items:flex-start;gap:10px;text-align:left;width:100%;border:1px solid #eee7d8;border-radius:10px;background:#fff;padding:10px 12px;font:inherit;color:inherit;cursor:default}
button.qlint-row{cursor:pointer}
button.qlint-row:hover{border-color:#cfc8b6;background:#faf7ee}
.qlint-badge{flex-shrink:0;margin-top:2px;font-size:10px;font-weight:700;letter-spacing:.08em;padding:2px 6px;border-radius:4px}
.qlint-row.is-error .qlint-badge{background:#f7e3df;color:#b23b2e}
.qlint-row.is-warn .qlint-badge{background:#f7eed8;color:#8a5a12}
.qlint-main{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.qlint-rule{font-size:11px;color:#8a8e84;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.qlint-message{word-break:break-word}
.qlint-fix{font-size:12px;color:#6e6e73}
.qlint-locate{flex-shrink:0;font-size:12px;color:#8a6b3f;white-space:nowrap}
.qlint-foot{display:flex;justify-content:flex-end;gap:10px;padding:14px 18px;border-top:1px solid #eee7d8;background:#fbf8f0}
.qlint-btn{border:1px solid #d8d2c4;background:#fff;color:#30332e;border-radius:8px;padding:7px 14px;font:inherit;cursor:pointer}
.qlint-btn:hover{background:#f5f2ea}
.qlint-primary{border-color:#5e8e3e;background:#5e8e3e;color:#fff}
.qlint-primary:hover{background:#4f7a33}
.qlint-btn:focus-visible,.qlint-close:focus-visible,button.qlint-row:focus-visible{outline:2px solid #5e8e3e;outline-offset:2px}
`;

function ensureStyle() {
  if (document.getElementById('feature-lint-style')) return;
  const style = document.createElement('style');
  style.id = 'feature-lint-style';
  style.textContent = CSS;
  document.head.appendChild(style);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function countByLevel(issues) {
  let errors = 0;
  for (const issue of issues) if (issue.level === 'error') errors += 1;
  return { errors, warns: issues.length - errors };
}

function runIssues(app, blocks, mode) {
  const rendered = app.renderBlocks(blocks, { mode, forExport: true });
  return lintBlocks(rendered, { mode, blocks }, { mode, assetsById: app.getAssetsById() });
}

function openPanel(app, { issues, mode = 'manual', canLocate = true, onResolve }) {
  ensureStyle();
  const previousFocus = document.activeElement;
  const overlay = el('div', 'qlint-overlay');
  const dialog = el('div', 'qlint-dialog');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', '发布前体检');

  const { errors, warns } = countByLevel(issues);
  const head = el('div', 'qlint-head');
  head.appendChild(el('h2', 'qlint-title', '发布前体检'));
  const summary = el('span', `qlint-summary${errors ? ' is-error' : warns ? ' is-warn' : ''}`,
    errors ? `${errors} error · ${warns} warn` : warns ? `${warns} 条提醒` : '未发现问题');
  head.appendChild(summary);
  const closeIcon = el('button', 'qlint-close', '×');
  closeIcon.type = 'button';
  closeIcon.title = '关闭';
  closeIcon.setAttribute('aria-label', '关闭体检面板');
  head.appendChild(closeIcon);
  dialog.appendChild(head);

  const body = el('div', 'qlint-body');
  if (!issues.length) {
    body.appendChild(el('p', 'qlint-empty', '没有发现兼容性问题，可以放心复制。'));
  } else {
    const list = el('ul', 'qlint-list');
    for (const issue of issues) {
      const locate = canLocate && Number.isInteger(issue.blockIndex);
      const row = el(locate ? 'button' : 'li', `qlint-row${issue.level === 'error' ? ' is-error' : ' is-warn'}`);
      if (locate) row.type = 'button';
      row.appendChild(el('span', 'qlint-badge', issue.level === 'error' ? 'ERROR' : 'WARN'));
      const main = el('span', 'qlint-main');
      main.appendChild(el('span', 'qlint-rule', issue.rule));
      main.appendChild(el('span', 'qlint-message', issue.message));
      if (issue.fix) main.appendChild(el('span', 'qlint-fix', '建议：' + issue.fix));
      row.appendChild(main);
      if (locate) {
        row.appendChild(el('span', 'qlint-locate', `定位块 ${issue.blockIndex + 1}`));
        row.addEventListener('click', () => {
          app.selectBlock(issue.blockIndex);
          close(mode === 'copy' ? 'fix' : 'close');
        });
      }
      list.appendChild(row);
    }
    body.appendChild(list);
  }
  dialog.appendChild(body);

  const foot = el('div', 'qlint-foot');
  const close = (result) => {
    if (!overlay.isConnected) return;
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
    if (onResolve) onResolve(result);
  };
  const onKey = (event) => {
    if (event.key === 'Escape') close(mode === 'copy' ? 'cancel' : 'close');
  };
  document.addEventListener('keydown', onKey);
  closeIcon.addEventListener('click', () => close(mode === 'copy' ? 'cancel' : 'close'));
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close(mode === 'copy' ? 'cancel' : 'close');
  });

  if (mode === 'copy') {
    const cancel = el('button', 'qlint-btn', '取消');
    cancel.type = 'button';
    cancel.addEventListener('click', () => close('cancel'));
    const still = el('button', 'qlint-btn qlint-primary', '仍然复制');
    still.type = 'button';
    still.addEventListener('click', () => close('copy'));
    foot.append(cancel, still);
    dialog.appendChild(foot);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    still.focus();
  } else {
    const done = el('button', 'qlint-btn qlint-primary', '关闭');
    done.type = 'button';
    done.addEventListener('click', () => close('close'));
    foot.appendChild(done);
    dialog.appendChild(foot);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    done.focus();
  }
}

function recordSummary(app, issues, blocksLength) {
  try {
    const docId = app.getDocId?.() || '';
    if (!docId) return;
    const current = app.getDoc();
    if (!current?.blocks || current.blocks.length !== blocksLength) return;
    const { errors, warns } = countByLevel(issues);
    app.setLintSummary?.({ docId, errors, warns, at: Date.now() });
  } catch {
    // 徽章缓存失败不影响体检本身
  }
}

function runManual(app) {
  try {
    const doc = app.getDoc();
    if (!doc.blocks || doc.blocks.length === 0) {
      app.toast('当前画布为空，先加入内容再体检', 'error');
      return;
    }
    const issues = runIssues(app, doc.blocks, doc.mode);
    recordSummary(app, issues, doc.blocks.length);
    openPanel(app, { issues, mode: 'manual' });
  } catch (err) {
    console.warn('[features] 体检出错：', err);
    app.toast('体检出错，请查看控制台', 'error');
  }
}

export function installLint(app) {
  app.onBeforeCopy(async ({ blocks, mode }) => {
    try {
      if (!blocks || blocks.length === 0) return true;
      const issues = runIssues(app, blocks, mode);
      recordSummary(app, issues, blocks.length);
      const errors = issues.filter((issue) => issue.level === 'error');
      if (errors.length === 0) {
        if (issues.length > 0) app.toast(`体检通过：${issues.length} 条提醒，未拦截复制`);
        return true;
      }
      const canvasLength = app.getDoc().blocks.length;
      return await new Promise((resolve) => {
        openPanel(app, {
          issues,
          mode: 'copy',
          canLocate: canvasLength === blocks.length,
          onResolve: (result) => resolve(result === 'copy'),
        });
      });
    } catch (err) {
      console.warn('[features] 体检出错，已跳过：', err);
      return true;
    }
  });

  app.addToolbarAction({
    id: 'feature-lint-btn',
    label: '体检',
    title: '发布前体检（复制前会自动运行）',
    onClick: () => runManual(app),
  });

  app.addCommand?.({
    id: 'lint',
    label: '发布前体检',
    hint: '检查公众号兼容性问题',
    keywords: ['fbqtj', 'tijian', 'lint'],
    editorOnly: true,
    run: () => runManual(app),
  });
}