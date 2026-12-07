// InkPress · 排版工作台 — 当前文稿模型（M2 · C2，UI v2 扩展）
//
// 「当前文稿」模型：编辑器永远在编辑某一篇 data/docs/<id>.json。
// - 自动保存（2s 节流，沿用 saveStateToServer）同时写 /api/state（兼容）和当前文稿（/api/docs/:id）。
// - 还没有文稿 id 时，画布第一次出现内容就自动新建一篇（不需要再手动「存入存档」）。
// - 切换文稿前先把上一篇存掉；切换后清空撤销栈，避免把别的文稿的内容撤销回来。
// - 标题：文稿标题仍等于「从内容提取的标题」时，跟随内容自动更新；用户手动重命名后不再自动改。
import { mergeComponentParams } from '../shared/engine.mjs';
import { cloneBlocks, confirmAsync, dom, generateUid, showToast, state } from './core.js';
import { computeBlocksWordCount, extractArticleTitle, renderCanvas, renderInspector } from './canvas.js';
import { flushSave, saveStateToServer, setMode, setTemplateSelectValue, updateToolbarButtons } from './persistence.js';
import { closeInlineEditor, isInlineEditorOpen } from './inline-edit.js';
import { openArchiveTitleModal } from './archive.js';
import { syncEditorHash, switchView } from './views.js';

const UNTITLED = '未命名文章';
const DOC_ID_RE = /^[\w-]{1,64}$/;

let syncChain = Promise.resolve();

function docUrl(id) {
  return `/api/docs/${encodeURIComponent(id)}`;
}

async function requestJson(url, options = {}) {
  const res = await fetch(url, options);
  let body = null;
  try { body = await res.json(); } catch { body = null; }
  return { status: res.status, ok: res.ok, body };
}

const jsonInit = (method, payload) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload)
});

function docToListItem(doc) {
  return {
    id: doc.id, title: doc.title, mode: doc.mode, templateId: doc.themeId,
    blocks: doc.blocks, wordCount: doc.wordCount, createdAt: doc.createdAt, updatedAt: doc.updatedAt
  };
}

/** 把服务端返回的文稿同步进「文稿」列表（state.archives，沿用旧存档形状） */
function upsertListItem(doc) {
  const item = docToListItem(doc);
  const idx = state.archives.findIndex((a) => a.id === doc.id);
  if (idx >= 0) state.archives[idx] = item;
  else state.archives = [item, ...state.archives];
  state.homeFetchedAt = 0; // 首页摘要下次进入时重取
  if (state.activeView === 'docs') {
    import('./archive.js').then(({ renderArchiveGrid }) => renderArchiveGrid());
  }
}

function setCurrent(doc) {
  state.currentDocId = doc ? doc.id : null;
  state.currentDocTitle = doc ? doc.title : '';
  state.currentDocSource = doc ? doc.source || '' : '';
  state.currentDocAutoTitle = !doc || doc.title === UNTITLED || doc.title === extractArticleTitle(doc.blocks || [], UNTITLED);
  state.lastSavedAt = doc?.updatedAt ? Number(doc.updatedAt) : state.lastSavedAt;
  if (doc) state.saveStatus = { state: 'saved', at: state.lastSavedAt };
  // 打开文稿时画布上的整篇模板：之后只有用户真的换了模板，才把 themeId 写回文稿（避免旧画布的模板覆盖文稿版式）
  state.currentDocBaseTemplate = state.lastTemplate || '';
  renderDocIndicator();
  syncEditorHash();
}

export function renderDocIndicator() {
  const el = dom.currentDocTitleText || dom.currentDocLabel;
  if (!el) return;
  if (state.currentDocId) {
    el.textContent = state.currentDocTitle || UNTITLED;
    if (dom.currentDocLabel) {
      dom.currentDocLabel.classList.remove('is-draft');
      dom.currentDocLabel.title = `当前文稿：${state.currentDocTitle || UNTITLED}（点击展开文稿操作）`;
    }
  } else {
    el.textContent = state.blocks.length ? '新文稿 · 待保存' : '空白文稿';
    if (dom.currentDocLabel) {
      dom.currentDocLabel.classList.add('is-draft');
      dom.currentDocLabel.title = '画布出现内容后会自动保存为一篇新文稿';
    }
  }
}

/** 启动时：按 state.json 记录的 currentDocId 取回文稿元信息（标题 / 原文）。文稿已被删除则断开关联。 */
const stableJson = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, key) => ((o[key] = x[key]), o), {}) : x));
const blocksKey = (blocks) => stableJson((blocks || []).map((b) => ({
  componentId: b.componentId,
  params: mergeComponentParams(state.componentsById.get(b.componentId), b.params || {})
})));

/**
 * 升级后第一次启动：state.json 还没有 currentDocId。如果画布内容和某篇已有文稿完全相同（忽略 uid），
 * 直接认领那一篇，避免一编辑就另建一篇重复的文稿。
 * 兼容首屏 /api/docs?preview=6（只含 blockCount + 前 6 块 previewBlocks）：先按块数与预览块粗筛，
 * 命中候选后再拉取完整 /api/docs/:id 做全量 blocks 核对。
 */
async function adoptMatchingDoc() {
  if (!state.blocks.length || !Array.isArray(state.archives)) return null;
  const fullKey = blocksKey(state.blocks);
  const previewCount = Math.min(state.blocks.length, 6);
  const previewKey = blocksKey(state.blocks.slice(0, previewCount));
  for (const a of state.archives) {
    if (!a?.id) continue;
    if (Array.isArray(a.blocks)) {
      if (a.blocks.length === state.blocks.length && blocksKey(a.blocks) === fullKey) {
        try {
          const r = await requestJson(docUrl(a.id));
          if (r.ok && r.body?.doc) return r.body.doc;
        } catch (err) {
          console.warn('认领文稿失败，按新文稿处理：', err);
        }
        return a;
      }
      continue;
    }
    if (Number(a.blockCount) !== state.blocks.length) continue;
    if (!Array.isArray(a.previewBlocks) || a.previewBlocks.length < previewCount) continue;
    if (blocksKey(a.previewBlocks.slice(0, previewCount)) !== previewKey) continue;
    try {
      const r = await requestJson(docUrl(a.id));
      const doc = r.ok ? r.body?.doc : null;
      if (doc && Array.isArray(doc.blocks) && doc.blocks.length === state.blocks.length && blocksKey(doc.blocks) === fullKey) {
        return doc;
      }
    } catch (err) {
      console.warn('认领文稿核对失败，继续检查下一篇：', err);
    }
  }
  return null;
}

export async function initCurrentDoc(currentDocId) {
  if (!currentDocId || !DOC_ID_RE.test(currentDocId)) {
    const match = await adoptMatchingDoc();
    if (match) {
      setCurrent(match);
      return;
    }
    setCurrent(null);
    return;
  }
  // 文稿列表已经在 bootstrap 里加载：currentDocId 已不在列表时直接断开关联，
  // 不再发一个必然 404 的请求（删除当前文稿后刷新页面的场景）。
  if (Array.isArray(state.archives) && !state.archives.some((a) => a.id === currentDocId)) {
    setCurrent(null);
    return;
  }
  try {
    const r = await requestJson(docUrl(currentDocId));
    if (r.ok && r.body?.doc) {
      setCurrent(r.body.doc);
      return;
    }
  } catch (err) {
    console.warn('读取当前文稿失败，按新文稿处理：', err);
  }
  setCurrent(null);
}

/** 把画布写进当前文稿（没有就新建）。串行执行，避免并发保存时重复新建。 */
export function syncCurrentDoc() {
  const run = syncChain.then(doSync, doSync);
  syncChain = run.catch(() => {});
  return run;
}

async function doSync() {
  if (!state.bootstrapped) return null;
  const blocks = cloneBlocks(state.blocks);
  if (!state.currentDocId && blocks.length === 0) return null;
  const autoTitle = extractArticleTitle(blocks, state.currentDocTitle || UNTITLED);
  const payload = {
    blocks,
    mode: state.mode,
    layout: state.layout,
    source: state.currentDocSource || '',
    wordCount: computeBlocksWordCount(blocks, state.mode)
  };
  if (!state.currentDocId || state.currentDocAutoTitle) payload.title = autoTitle;
  if (!state.currentDocId || (state.lastTemplate || '') !== state.currentDocBaseTemplate) {
    payload.themeId = state.lastTemplate || '';
    state.currentDocBaseTemplate = payload.themeId;
  }

  if (state.currentDocId) {
    const r = await requestJson(docUrl(state.currentDocId), jsonInit('PATCH', payload));
    if (r.ok && r.body?.doc) {
      state.currentDocTitle = r.body.doc.title;
      upsertListItem(r.body.doc);
      renderDocIndicator();
      return r.body.doc;
    }
    if (r.status !== 404) throw new Error(r.body?.error || `保存文稿失败 (${r.status})`);
    // 文稿在别处被删了：断开关联，下面按新文稿重建，内容不丢
    state.currentDocId = null;
    payload.title = autoTitle;
    payload.themeId = state.lastTemplate || '';
  }
  const r = await requestJson('/api/docs', jsonInit('POST', payload));
  if (!r.ok || !r.body?.doc) throw new Error(r.body?.error || `新建文稿失败 (${r.status})`);
  setCurrent(r.body.doc);
  upsertListItem(r.body.doc);
  // 把新 id 写进 state.json，刷新后仍能接着写这一篇
  saveStateToServer({ silent: true, skipDoc: true });
  return r.body.doc;
}

function loadIntoCanvas(doc) {
  state.blocks = (doc.blocks || []).map((b) => ({
    uid: b.uid || generateUid(),
    componentId: b.componentId,
    params: mergeComponentParams(state.componentsById.get(b.componentId), b.params || {})
  }));
  state.undoStack = [];
  state.redoStack = [];
  state.lastSkin = null;
  state.lastTemplate = doc.themeId || '';
  setTemplateSelectValue(state.lastTemplate);
  state.selectedUid = state.blocks[0]?.uid || null;
  setCurrent(doc);
  if (doc.mode && state.modes.includes(doc.mode)) setMode(doc.mode, { dirty: false });
  else renderCanvas();
  renderInspector();
  state.dirty = false;
  updateToolbarButtons();
}

/** 先提交原位编辑、存掉当前文稿，再做 fn（切换 / 新建 / 导入前调用）。保存失败时用户可取消。 */
async function flushThen(fn) {
  if (isInlineEditorOpen()) closeInlineEditor({ commit: true });
  const ok = await flushSave();
  if (!ok) {
    const leave = await confirmAsync({
      title: '保存失败',
      message: '刚刚的改动还没有写入文稿。继续操作可能丢失这部分修改，仍要继续吗？',
      confirmText: '继续',
      cancelText: '取消'
    });
    if (!leave) return false;
  }
  return fn();
}

export function openDocument(id, { skipSwitch = false, skipHash = false } = {}) {
  return flushThen(async () => {
    const r = await requestJson(docUrl(id));
    if (!r.ok || !r.body?.doc) {
      showToast(r.status === 404 ? '这篇文稿已不存在' : `打开文稿失败：${r.body?.error || r.status}`, 'error');
      return false;
    }
    loadIntoCanvas(r.body.doc);
    if (!skipSwitch) await switchView('editor', { skipHash });
    await saveStateToServer({ silent: true, skipDoc: true });
    showToast(`已打开「${r.body.doc.title}」`, 'success');
    return true;
  });
}

export function newDocument() {
  return flushThen(async () => {
    state.blocks = [];
    state.undoStack = [];
    state.redoStack = [];
    state.selectedUid = null;
    state.lastSkin = null;
    state.currentDocSource = '';
    setCurrent(null);
    await switchView('editor');
    renderCanvas();
    renderInspector();
    state.dirty = false;
    updateToolbarButtons();
    await saveStateToServer({ silent: true, skipDoc: true });
    showToast('已新建空白文稿：加入组件后自动保存', 'success');
    return true;
  });
}

/** 一键排版结果另起一篇新文稿（原文一并存进 source，之后可换风格重排） */
export function importAsNewDocument({ blocks, mode, themeId, source }) {
  return flushThen(async () => {
    const payload = {
      blocks: cloneBlocks(blocks),
      mode,
      themeId: themeId || '',
      layout: state.layout,
      source: source || '',
      title: extractArticleTitle(blocks, UNTITLED),
      wordCount: computeBlocksWordCount(blocks, mode)
    };
    const r = await requestJson('/api/docs', jsonInit('POST', payload));
    if (!r.ok || !r.body?.doc) {
      showToast(`新建文稿失败：${r.body?.error || r.status}`, 'error');
      return false;
    }
    upsertListItem(r.body.doc);
    loadIntoCanvas(r.body.doc);
    await switchView('editor');
    await saveStateToServer({ silent: true, skipDoc: true });
    showToast(`已生成新文稿「${r.body.doc.title}」，可继续精修`, 'success');
    return true;
  });
}

/** 从模板一键新建（首页模板画廊）：POST /api/docs，themeId 设为模板 id */
export function createDocumentFromTemplate(template) {
  return flushThen(async () => {
    if (!template?.blocks?.length) {
      showToast('模板内容为空', 'error');
      return false;
    }
    const payload = {
      blocks: cloneBlocks(template.blocks).map((b) => ({ ...b, uid: generateUid() })),
      mode: template.mode === 'xhs' ? 'xhs' : 'wechat',
      themeId: template.id || '',
      layout: state.layout,
      title: extractArticleTitle(template.blocks, template.name || UNTITLED),
      wordCount: computeBlocksWordCount(template.blocks, template.mode || 'wechat')
    };
    const r = await requestJson('/api/docs', jsonInit('POST', payload));
    if (!r.ok || !r.body?.doc) {
      showToast(`新建文稿失败：${r.body?.error || r.status}`, 'error');
      return false;
    }
    upsertListItem(r.body.doc);
    loadIntoCanvas(r.body.doc);
    await switchView('editor');
    await saveStateToServer({ silent: true, skipDoc: true });
    showToast(`已用模板「${template.name}」新建文稿`, 'success');
    return true;
  });
}

/** 文稿被删除（文稿列表里删的）：如果正是当前文稿，断开关联，画布内容保留 */
export function onDocumentDeleted(id) {
  state.homeFetchedAt = 0;
  if (id && id === state.currentDocId) {
    setCurrent(null);
    showToast('当前文稿已删除；画布内容还在，再次编辑会另存为新文稿');
  }
}

/** 文稿从回收站恢复：把当前文稿关联接回原 id，画布内容不重建 */
export function onDocumentRestored(doc, { autoTitle = false } = {}) {
  if (!doc?.id) return;
  setCurrent({ ...doc, themeId: doc.themeId || doc.templateId || '', source: doc.source || '' });
  state.currentDocAutoTitle = Boolean(autoTitle);
  renderDocIndicator();
  saveStateToServer({ silent: true, skipDoc: true });
}

/** 文稿被重命名：如果正是当前文稿，以后不再自动改标题 */
export function onDocumentRenamed(id, title) {
  if (id && id === state.currentDocId) {
    state.currentDocTitle = title;
    state.currentDocAutoTitle = false;
    renderDocIndicator();
  }
}

/** 另存为：新文稿成为当前文稿 */
export function onDocumentSavedAs(doc) {
  if (!doc?.id) return;
  setCurrent({ ...doc, themeId: doc.templateId ?? doc.themeId, source: state.currentDocSource });
  state.currentDocAutoTitle = false;
  renderDocIndicator();
  saveStateToServer({ silent: true, skipDoc: true });
}

/** 标题胶囊菜单：重命名当前文稿（直接 PATCH /api/docs/:id） */
export function promptRenameCurrentDoc() {
  if (!state.currentDocId) {
    showToast('当前还没有已保存的文稿，先写点内容', 'error');
    return;
  }
  openArchiveTitleModal({
    heading: '重命名文稿',
    defaultValue: state.currentDocTitle || UNTITLED,
    submitText: '保存名称',
    onSubmit: async (nextTitle) => {
      try {
        const r = await requestJson(docUrl(state.currentDocId), jsonInit('PATCH', { title: nextTitle }));
        if (!r.ok || !r.body?.doc) throw new Error(r.body?.error || `重命名失败 (${r.status})`);
        state.currentDocTitle = r.body.doc.title;
        state.currentDocAutoTitle = false;
        upsertListItem(r.body.doc);
        renderDocIndicator();
        showToast('文稿已重命名', 'success');
      } catch (err) {
        showToast(`重命名失败：${err.message}`, 'error');
      }
    }
  });
}

/** 标题胶囊菜单：另存为副本并切换过去 */
export function duplicateCurrentDoc() {
  return flushThen(async () => {
    if (!state.blocks.length) {
      showToast('画布为空，暂无可另存的内容', 'error');
      return false;
    }
    const payload = {
      blocks: cloneBlocks(state.blocks),
      mode: state.mode,
      themeId: state.lastTemplate || '',
      layout: state.layout,
      source: state.currentDocSource || '',
      title: `${state.currentDocTitle || UNTITLED} · 副本`,
      wordCount: computeBlocksWordCount(state.blocks, state.mode)
    };
    const r = await requestJson('/api/docs', jsonInit('POST', payload));
    if (!r.ok || !r.body?.doc) {
      showToast(`另存失败：${r.body?.error || r.status}`, 'error');
      return false;
    }
    upsertListItem(r.body.doc);
    loadIntoCanvas(r.body.doc);
    state.currentDocAutoTitle = false;
    await saveStateToServer({ silent: true, skipDoc: true });
    showToast(`已另存为「${r.body.doc.title}」，接下来编辑的是副本`, 'success');
    return true;
  });
}