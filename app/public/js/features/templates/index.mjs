// B3 我的模板 UI：保存当前文稿、重命名、删除；「以此新建」生成一份存档副本。
// 直接用 featureApi（getDoc / addCommand / toast / confirm），样式由 JS 注入。
const API = '/api/features/templates';

const CSS = `
.qtpl-overlay{position:fixed;inset:0;z-index:50;background:rgba(23,22,19,.42);display:flex;align-items:center;justify-content:center;padding:24px}
.qtpl-dialog{width:min(620px,100%);max-height:82vh;display:flex;flex-direction:column;background:#fffdf8;color:#30332e;border:1px solid #e2ddd0;border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,.28);font:14px/1.6 -apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif;overflow:hidden}
.qtpl-head{display:flex;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid #eee7d8}
.qtpl-title{margin:0;font-size:16px;font-weight:700;flex:1}
.qtpl-close{border:0;background:transparent;font-size:20px;line-height:1;color:#8a8e84;cursor:pointer;padding:2px 8px;border-radius:6px}
.qtpl-close:hover{background:#f1ede2;color:#30332e}
.qtpl-body{padding:14px 18px;overflow:auto;display:flex;flex-direction:column;gap:14px}
.qtpl-save{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:12px;border:1px dashed #ded7c7;border-radius:10px;background:#fbf8f0}
.qtpl-save label{font-size:13px;color:#6e6e73}
.qtpl-save input{flex:1;min-width:160px;border:1px solid #d8d2c4;border-radius:8px;padding:7px 10px;font:inherit;background:#fff;color:inherit}
.qtpl-list{display:flex;flex-direction:column;gap:8px}
.qtpl-empty{margin:8px 0;color:#6e6e73;text-align:center}
.qtpl-row{border:1px solid #eee7d8;border-radius:10px;background:#fff;padding:10px 12px;display:flex;flex-direction:column;gap:8px}
.qtpl-row-head{display:flex;align-items:baseline;gap:10px;min-width:0}
.qtpl-name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.qtpl-meta{font-size:12px;color:#8a8e84;white-space:nowrap}
.qtpl-actions{display:flex;gap:8px;flex-wrap:wrap}
.qtpl-btn{border:1px solid #d8d2c4;background:#fff;color:#30332e;border-radius:8px;padding:5px 10px;font:inherit;cursor:pointer}
.qtpl-btn:hover{background:#f5f2ea}
.qtpl-primary{border-color:#5e8e3e;background:#5e8e3e;color:#fff}
.qtpl-primary:hover{background:#4f7a33}
.qtpl-danger{color:#b23b2e}
.qtpl-danger:hover{background:#fbeeeb}
.qtpl-rename{border:1px solid #5e8e3e;border-radius:8px;padding:5px 8px;font:inherit;background:#fff;color:inherit;flex:1;min-width:120px}
.qtpl-btn:focus-visible,.qtpl-close:focus-visible,.qtpl-save input:focus-visible,.qtpl-rename:focus-visible{outline:2px solid #5e8e3e;outline-offset:2px}
`;

function ensureStyle() {
  if (document.getElementById('feature-templates-style')) return;
  const style = document.createElement('style');
  style.id = 'feature-templates-style';
  style.textContent = CSS;
  document.head.appendChild(style);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function apiRequest(path, options = {}) {
  const res = await fetch(path, {
    headers: options.body ? { 'content-type': 'application/json' } : undefined,
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function countChars(blocks) {
  const keys = new Set(['content', 'quote', 'title', 'subtitle', 'author', 'credits', 'caption', 'text']);
  let count = 0;
  for (const block of blocks || []) {
    for (const [key, value] of Object.entries(block?.params || {})) {
      if (typeof value === 'string' && keys.has(key)) count += value.replace(/\s+/g, '').length;
    }
  }
  return count;
}

function openPanel(app) {
  ensureStyle();
  const previousFocus = document.activeElement;
  const overlay = el('div', 'qtpl-overlay');
  const dialog = el('div', 'qtpl-dialog');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', '我的模板');

  const onKey = (event) => { if (event.key === 'Escape') close(); };
  const close = () => {
    if (!overlay.isConnected) return;
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  };
  document.addEventListener('keydown', onKey);

  const head = el('div', 'qtpl-head');
  head.appendChild(el('h2', 'qtpl-title', '我的模板'));
  const closeIcon = el('button', 'qtpl-close', '×');
  closeIcon.type = 'button';
  closeIcon.setAttribute('aria-label', '关闭模板面板');
  head.appendChild(closeIcon);
  dialog.appendChild(head);

  const body = el('div', 'qtpl-body');
  const saveBox = el('div', 'qtpl-save');
  const saveLabel = el('label', null, '保存当前文稿为模板');
  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.maxLength = 40;
  nameInput.placeholder = '模板名称';
  const doc = app.getDoc();
  nameInput.value = doc.title || '';
  const saveBtn = el('button', 'qtpl-btn qtpl-primary', '保存');
  saveBtn.type = 'button';
  saveBox.append(saveLabel, nameInput, saveBtn);
  body.appendChild(saveBox);

  const list = el('div', 'qtpl-list');
  body.appendChild(list);
  dialog.appendChild(body);
  overlay.appendChild(dialog);
  document.body.appendChild(overlay);

  const refresh = async () => {
    try {
      const data = await apiRequest(API);
      renderList(data.templates || []);
    } catch (err) {
      app.toast('模板列表加载失败：' + err.message, 'error');
    }
  };

  function renderRow(tpl) {
    const row = el('div', 'qtpl-row');
    const headRow = el('div', 'qtpl-row-head');
    headRow.appendChild(el('span', 'qtpl-name', tpl.name));
    headRow.appendChild(el('span', 'qtpl-meta', `${tpl.blockCount} 块 · ${tpl.mode === 'xhs' ? '小红书' : '公众号'}`));
    const actions = el('div', 'qtpl-actions');

    const apply = el('button', 'qtpl-btn qtpl-primary', '以此新建');
    apply.type = 'button';
    apply.title = '按此模板生成一份新文稿';
    apply.addEventListener('click', async () => {
      try {
        const { template } = await apiRequest(API + '/' + encodeURIComponent(tpl.id));
        await apiRequest('/api/docs', {
          method: 'POST',
          body: JSON.stringify({
            title: `${template.name} · 副本`,
            mode: template.mode,
            themeId: template.themeId || '',
            blocks: template.blocks,
            wordCount: countChars(template.blocks),
          }),
        });
        window.dispatchEvent(new CustomEvent('studio:docs-changed', { detail: { reason: 'from-template' } }));
        app.toast(`已生成文稿「${template.name} · 副本」，请到「文稿」页打开`, 'success');
        close();
      } catch (err) {
        app.toast('新建失败：' + err.message, 'error');
      }
    });

    const rename = el('button', 'qtpl-btn', '重命名');
    rename.type = 'button';
    rename.addEventListener('click', () => {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'qtpl-rename';
      input.maxLength = 40;
      input.value = tpl.name;
      const ok = el('button', 'qtpl-btn qtpl-primary', '保存');
      ok.type = 'button';
      const cancel = el('button', 'qtpl-btn', '取消');
      cancel.type = 'button';
      headRow.replaceChildren(input, ok, cancel);
      cancel.addEventListener('click', () => refresh());
      const commit = async () => {
        const name = input.value.trim();
        if (!name) { app.toast('模板名称不能为空', 'error'); return; }
        try {
          await apiRequest(API + '/' + encodeURIComponent(tpl.id), { method: 'PATCH', body: JSON.stringify({ name }) });
          app.toast('已重命名模板', 'success');
          refresh();
        } catch (err) {
          app.toast('重命名失败：' + err.message, 'error');
        }
      };
      ok.addEventListener('click', commit);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') commit();
        if (event.key === 'Escape') { event.stopPropagation(); refresh(); }
      });
      input.focus();
    });

    const del = el('button', 'qtpl-btn qtpl-danger', '删除');
    del.type = 'button';
    del.addEventListener('click', () => {
      app.confirm({
        title: '删除模板',
        message: `确定删除「${tpl.name}」？`,
        confirmText: '删除',
        onConfirm: async () => {
          try {
            await apiRequest(API + '/' + encodeURIComponent(tpl.id), { method: 'DELETE' });
            app.toast('已删除模板', 'success');
            refresh();
          } catch (err) {
            app.toast('删除失败：' + err.message, 'error');
          }
        },
      });
    });

    actions.append(apply, rename, del);
    row.append(headRow, actions);
    return row;
  }

  function renderList(templates) {
    list.replaceChildren();
    if (!templates.length) {
      list.appendChild(el('p', 'qtpl-empty', '还没有自定义模板。先保存一篇当前文稿。'));
      return;
    }
    for (const tpl of templates) list.appendChild(renderRow(tpl));
  }

  saveBtn.addEventListener('click', async () => {
    const name = nameInput.value.trim();
    if (!name) { app.toast('先填写模板名称', 'error'); nameInput.focus(); return; }
    const current = app.getDoc();
    if (!current.blocks || current.blocks.length === 0) {
      app.toast('当前画布为空，先加入内容再保存', 'error');
      return;
    }
    try {
      await apiRequest(API, {
        method: 'POST',
        body: JSON.stringify({ name, mode: current.mode, themeId: '', blocks: current.blocks }),
      });
      app.toast(`已保存模板「${name}」`, 'success');
      nameInput.value = '';
      refresh();
    } catch (err) {
      app.toast('保存失败：' + err.message, 'error');
    }
  });

  closeIcon.addEventListener('click', close);
  overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
  nameInput.focus();
  refresh();
}

/** 首页「我的模板」磁贴与 ⌘K 共用入口（UI v2：不再占用顶栏） */
export function openMyTemplates(app) {
  openPanel(app);
}

export function installTemplates(app) {
  app.addCommand?.({
    id: 'my-templates',
    label: '我的模板',
    hint: '保存和管理常用版式',
    keywords: ['wdbd', 'moban', 'templates'],
    editorOnly: false,
    run: () => openPanel(app),
  });
}