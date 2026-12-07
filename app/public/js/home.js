// 首页 · Grove 非对称 Bento 看板（刻度时间轴 + 5×7 点阵动态数字 + 375px 实时校样 + 趋势视图）
// 接入 /api/features/home-summary?limit=7 与 /api/features/home-metrics?months=6，全量保留拖放导入、模板、体检与真机预览能力。
import { apiFetch, dom, formatRelativeTime, state, showToast } from './core.js';
import { escapeHtml } from '../shared/engine.mjs';
import { createThumbnail, clearThumbnailCache, disposeThumbnails } from './thumbnail.js';
import { createDocSpecimen, copyDocumentById, DOCS_CHANGED_EVENT } from './doc-card.js';
import { openDocument, newDocument } from './documents.js';
import { applyTemplate } from './persistence.js';
import { getTemplateDisplayName, switchView } from './views.js';
import { openImportDrawer, runAutoFormat } from './autoformat-view.js';
import { getCurrentUiTheme, toggleLightDarkUiTheme } from './ui-themes.js';
import { renderDotMatrix, renderDotHistogram } from './dot-matrix.js';

let renderToken = 0;
let uiBound = false;
let shelfDocs = [];
let selectedIdx = 0;
let shelfTab = 'docs'; // 'docs' | 'templates'
let metricsData = null;
let selectedMonthIdx = 5;
let historyMetric = 'activityScore';
let appliedTemplates = new Set();
let switchTimer = null;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function greetingEyebrow(hour) {
  if (hour >= 5 && hour < 11) return '早上好，挑一篇文稿继续写';
  if (hour >= 11 && hour < 13) return '中午好，午间灵感随时落版';
  if (hour >= 13 && hour < 18) return '下午好，保持稳定的排版节奏';
  if (hour >= 18 && hour < 24) return '晚上好，安静收尾今天的文稿';
  return '夜深了，慢慢打磨这篇稿子';
}

function updateDateRail() {
  const now = new Date();
  if (dom.homeDateMonth) dom.homeDateMonth.textContent = MONTHS[now.getMonth()];
  if (dom.homeDateDay) dom.homeDateDay.textContent = String(now.getDate()).padStart(2, '0');
  if (dom.homeDateWeek) dom.homeDateWeek.textContent = WEEKDAYS[now.getDay()];
  if (dom.homeDateYear) dom.homeDateYear.textContent = String(now.getFullYear());
}

function formatWords(count, compact = false) {
  const n = Number(count) || 0;
  const formatted = n.toLocaleString('en-US');
  return compact ? `${formatted}字` : `${formatted} 字`;
}

function formatDotCompact(num) {
  const n = Math.max(0, Math.round(Number(num) || 0));
  if (n >= 10000) return `${(n / 1000).toFixed(0)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function estimateReadMinutes(wordCount) {
  const n = Math.max(0, Number(wordCount) || 0);
  if (!n) return 0;
  return Math.max(1, Math.min(99, Math.round(n / 350)));
}

function isUpdatedToday(ts) {
  if (!ts) return false;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return d.getFullYear() === now.getFullYear()
    && d.getMonth() === now.getMonth()
    && d.getDate() === now.getDate();
}

function renderGreeting(total) {
  updateDateRail();
  const eyebrow = document.getElementById('home-eyebrow');
  if (eyebrow) eyebrow.textContent = greetingEyebrow(new Date().getHours());
  if (dom.homeHello) {
    const brand = (state.brand?.name || 'InkPress').split('·')[0].trim() || 'InkPress';
    dom.homeHello.textContent = `${brand} · 排版工作台`;
  }
  if (dom.homeDate) {
    const n = Number(total) || 0;
    dom.homeDate.textContent = n > 0 ? `${n} 篇收录 · ⌘K 检索` : '暂无文稿 · 拖入 .md 开始';
  }
}

function syncModeQuickButton() {
  const btn = document.getElementById('home-mode-quick-toggle');
  const label = document.getElementById('home-mode-quick-label');
  if (!btn || !label) return;
  const isDark = getCurrentUiTheme().id === 'grove-dark';
  label.textContent = isDark ? '切换晨光' : '切换暗黑';
  btn.setAttribute('aria-pressed', String(isDark));
}

function buildFallbackMetrics(data) {
  const now = new Date();
  const docs = Array.isArray(data?.docs) ? data.docs : [];
  const months = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    const key = `${y}-${String(m + 1).padStart(2, '0')}`;
    const inMonth = docs.filter((doc) => {
      const ts = Number(doc.updatedAt) || Number(doc.createdAt) || 0;
      if (!ts) return false;
      const dt = new Date(ts);
      return dt.getFullYear() === y && dt.getMonth() === m;
    });
    const wordCount = inMonth.reduce((sum, item) => sum + (Number(item.wordCount) || 0), 0);
    const blockCount = inMonth.reduce((sum, item) => sum + (Number(item.blockCount) || 0), 0);
    const activityScore = inMonth.length
      ? Math.min(100, Math.max(12, Math.round(inMonth.length * 12 + Math.min(52, wordCount / 180))))
      : 0;
    months.push({
      key,
      year: y,
      month: m + 1,
      label: `${m + 1}月`,
      shortLabel: MONTHS[m].slice(0, 1) + MONTHS[m].slice(1).toLowerCase(),
      docCount: inMonth.length,
      wechatCount: inMonth.filter((item) => item.mode !== 'xhs').length,
      xhsCount: inMonth.filter((item) => item.mode === 'xhs').length,
      wordCount,
      blockCount,
      avgReadMinutes: inMonth.length ? estimateReadMinutes(wordCount / inMonth.length) : 0,
      activityScore,
      deltaWords: 0,
      deltaScore: 0,
      dailyBuckets: Array.from({ length: 16 }, (_, idx) => (inMonth.length && idx % 3 === 1 ? Math.min(6, inMonth.length + 1) : 0)),
      topDoc: inMonth[0] || null
    });
  }
  for (let i = 1; i < months.length; i += 1) {
    months[i].deltaWords = months[i].wordCount - months[i - 1].wordCount;
    months[i].deltaScore = months[i].activityScore - months[i - 1].activityScore;
  }
  const totalWords = docs.reduce((s, d) => s + (Number(d.wordCount) || 0), 0);
  const totalBlocks = docs.reduce((s, d) => s + (Number(d.blockCount) || 0), 0);
  return {
    generatedAt: Date.now(),
    totals: {
      docs: Number(data?.total) || docs.length,
      wechat: docs.filter((d) => d.mode !== 'xhs').length,
      xhs: docs.filter((d) => d.mode === 'xhs').length,
      words: totalWords,
      blocks: totalBlocks,
      updatedToday: docs.filter((d) => isUpdatedToday(d.updatedAt || d.createdAt)).length,
      avgWords: docs.length ? Math.round(totalWords / docs.length) : 0,
      avgBlocks: docs.length ? Math.round(totalBlocks / docs.length) : 0,
      components: (state.components || []).length,
      templates: (state.templates || []).length,
      assets: state.allAssetsById.size || 0
    },
    months
  };
}

async function loadHomeData(force = false) {
  const stale = force || !state.homeData || !state.homeFetchedAt || Date.now() - state.homeFetchedAt > 15000;
  if (!stale && state.homeData && metricsData) return { summary: state.homeData, metrics: metricsData };

  let summary = state.homeData;
  let metrics = metricsData;

  const [sumRes, metRes] = await Promise.allSettled([
    apiFetch('/api/features/home-summary?limit=7'),
    apiFetch('/api/features/home-metrics?months=6')
  ]);

  if (sumRes.status === 'fulfilled' && sumRes.value) {
    summary = {
      total: Number(sumRes.value.total) || 0,
      docs: Array.isArray(sumRes.value.docs) ? sumRes.value.docs : []
    };
    state.homeData = summary;
    state.homeFetchedAt = Date.now();
  } else if (!summary) {
    summary = {
      total: state.archives.length,
      docs: state.archives.slice(0, 7).map((a) => ({
        ...a,
        themeId: a.themeId || a.templateId || '',
        blockCount: Number(a.blockCount ?? (a.blocks || []).length) || 0,
        previewBlocks: Array.isArray(a.previewBlocks)
          ? a.previewBlocks
          : (Array.isArray(a.blocks) ? a.blocks.slice(0, 6) : [])
      }))
    };
    state.homeData = summary;
  }

  if (metRes.status === 'fulfilled' && metRes.value && Array.isArray(metRes.value.months)) {
    metrics = metRes.value;
  } else {
    metrics = buildFallbackMetrics(summary);
  }
  metricsData = metrics;
  if (selectedMonthIdx >= metrics.months.length) {
    selectedMonthIdx = Math.max(0, metrics.months.length - 1);
  }
  return { summary, metrics };
}

async function resolveContinueDoc(data) {
  const docs = data?.docs || [];
  if (state.currentDocId) {
    const hit = docs.find((d) => d.id === state.currentDocId);
    if (hit) return hit;
    const known = (state.archives || []).some((a) => a.id === state.currentDocId);
    if (!known) return docs[0] || null;
    try {
      const r = await apiFetch(`/api/docs/${encodeURIComponent(state.currentDocId)}`);
      const doc = r?.doc;
      if (doc) {
        return {
          id: doc.id,
          title: doc.title,
          mode: doc.mode,
          themeId: doc.themeId || '',
          wordCount: doc.wordCount || 0,
          blockCount: (doc.blocks || []).length,
          createdAt: doc.createdAt,
          updatedAt: doc.updatedAt,
          previewBlocks: (doc.blocks || []).slice(0, 6)
        };
      }
    } catch {
      // 文稿可能已被删除，退回最近一篇
    }
  }
  return docs[0] || null;
}

function buildShelfList(data, continueDoc) {
  const docs = Array.isArray(data?.docs) ? data.docs.slice() : [];
  if (continueDoc && !docs.some((d) => d.id === continueDoc.id)) {
    docs.unshift(continueDoc);
  }
  return docs.slice(0, 5);
}

function lintBadgeFor(doc, summary) {
  if (!doc || !summary || summary.docId !== doc.id) return null;
  const errors = Number(summary.errors) || 0;
  const warns = Number(summary.warns) || 0;
  if (!errors && !warns) return { text: '✓ 可发布', cls: 'is-ok' };
  return {
    text: `${errors ? `${errors} 项阻断` : ''}${errors && warns ? ' · ' : ''}${warns ? `${warns} 项提醒` : ''}`,
    cls: errors ? 'is-error' : 'is-warn'
  };
}

async function runLintForDoc(doc) {
  try {
    if (state.currentDocId !== doc.id) {
      const ok = await openDocument(doc.id);
      if (!ok) return;
    }
    const { featureApi } = await import('./features-api.js');
    const command = featureApi.getCommands().find((c) => c.id === 'lint');
    if (command) await command.run();
    else showToast('体检模块尚未加载', 'error');
  } catch (err) {
    showToast(`体检失败：${err.message}`, 'error');
  }
}

// ============================================================================
// 顶部内联 KPI + 横向点阵刻度时间轴
// ============================================================================

function renderInlineKpis(metrics) {
  const t = metrics?.totals || {};
  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val ?? 0);
  };
  setText('home-kpi-total', t.docs ?? 0);
  setText('home-kpi-wechat', t.wechat ?? 0);
  setText('home-kpi-xhs', t.xhs ?? 0);
  setText('home-kpi-today', t.updatedToday ?? 0);
}

function updateTimelinePopover() {
  const months = metricsData?.months || [];
  const active = months[selectedMonthIdx];
  const popover = document.getElementById('home-timeline-popover');
  const trendEl = document.getElementById('home-popover-trend');
  const subEl = document.getElementById('home-popover-sub');
  const hintEl = document.getElementById('home-viewing-hint');
  if (!active || !popover) return;

  const pct = months.length > 1 ? (selectedMonthIdx / (months.length - 1)) * 100 : 50;
  if (selectedMonthIdx <= 0) {
    popover.style.left = '0px';
    popover.style.right = 'auto';
    popover.style.transform = 'none';
  } else if (selectedMonthIdx >= months.length - 1) {
    popover.style.left = 'auto';
    popover.style.right = '0px';
    popover.style.transform = 'none';
  } else {
    popover.style.left = `${Math.max(16, Math.min(84, pct))}%`;
    popover.style.right = 'auto';
    popover.style.transform = 'translateX(-50%)';
  }

  const delta = Number(active.deltaWords) || 0;
  let trendTitle = `${active.year}年${active.label}`;
  if (active.docCount === 0) trendTitle = `· ${active.label} 暂无发文`;
  else if (delta > 0) trendTitle = `↗ 产出提升 · +${delta.toLocaleString('en-US')} 字`;
  else if (delta < 0) trendTitle = `↘ 较上月 ${delta.toLocaleString('en-US')} 字`;
  else trendTitle = `• ${active.label} 稳定产出`;

  if (trendEl) trendEl.textContent = trendTitle;
  if (subEl) subEl.textContent = `${active.docCount} 篇文稿 · ${formatWords(active.wordCount)} · ${active.blockCount} 块`;
  if (hintEl) hintEl.textContent = `当前查看 · ${active.year} 年 ${active.label}`;
}

function renderTimeline() {
  const track = document.getElementById('home-timeline');
  const months = metricsData?.months || [];
  if (!track || !months.length) return;
  track.innerHTML = '';

  const totalTicks = 48;
  const ticks = document.createElement('div');
  ticks.className = 'timeline-ticks';
  ticks.setAttribute('aria-hidden', 'true');
  for (let i = 0; i <= totalTicks; i += 1) {
    const tick = document.createElement('span');
    tick.className = `timeline-tick${i % 8 === 0 ? ' is-major' : ''}`;
    ticks.appendChild(tick);
  }
  track.appendChild(ticks);

  const nodesWrap = document.createElement('div');
  nodesWrap.className = 'timeline-nodes';

  months.forEach((m, idx) => {
    const isActive = idx === selectedMonthIdx;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `timeline-node${isActive ? ' is-active' : ''}${m.docCount > 0 ? ' has-data' : ''}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(isActive));
    btn.dataset.monthIdx = String(idx);

    const dotTier = m.activityScore >= 65 ? 'is-high' : m.activityScore >= 25 ? 'is-mid' : 'is-low';
    btn.innerHTML = `
      <span class="timeline-dot ${dotTier}" aria-hidden="true"></span>
      <span class="timeline-stem" aria-hidden="true"></span>
      <span class="timeline-label">${escapeHtml(m.label)}</span>
    `;
    btn.addEventListener('click', () => selectTimelineMonth(idx));
    nodesWrap.appendChild(btn);
  });
  track.appendChild(nodesWrap);
  updateTimelinePopover();
}

function selectTimelineMonth(idx) {
  const months = metricsData?.months || [];
  if (idx < 0 || idx >= months.length) return;
  selectedMonthIdx = idx;

  document.querySelectorAll('#home-timeline .timeline-node').forEach((node) => {
    const active = Number(node.dataset.monthIdx) === selectedMonthIdx;
    node.classList.toggle('is-active', active);
    node.setAttribute('aria-selected', String(active));
  });

  updateTimelinePopover();
  renderFocalActivity();
  renderConditionCards();

  // 若该月存在重点文稿且处于当前看板展示中，联动聚焦文稿，否则平滑更新月度阅读均值
  const activeMonth = months[selectedMonthIdx];
  if (activeMonth?.topDoc?.id) {
    const shelfIdx = shelfDocs.findIndex((d) => d.id === activeMonth.topDoc.id);
    if (shelfIdx >= 0 && shelfIdx !== selectedIdx) {
      selectedIdx = shelfIdx;
      syncShelfSelection({ animate: true });
      return;
    }
  }
  renderFocalReading(shelfDocs[selectedIdx] || null);
}

// ============================================================================
// 焦点大卡 1（绿渐变点阵活跃分）& 焦点大卡 2（暖橙渐变点阵阅读时长）
// ============================================================================

function renderFocalActivity() {
  const months = metricsData?.months || [];
  const active = months[selectedMonthIdx] || {
    label: '本月',
    docCount: 0,
    wordCount: 0,
    blockCount: 0,
    activityScore: 0,
    dailyBuckets: new Array(16).fill(0)
  };

  const monthBadge = document.getElementById('home-focal-activity-month');
  const subEl = document.getElementById('home-focal-activity-sub');
  const matrixHost = document.getElementById('home-dot-score');
  const histHost = document.getElementById('home-dot-hist');

  if (monthBadge) monthBadge.textContent = active.label;
  if (subEl) {
    subEl.textContent = active.docCount > 0
      ? `${active.docCount} 篇文稿 · 累计 ${formatWords(active.wordCount)}`
      : '本月暂无记录 · 拖入或新建开始创作';
  }
  if (matrixHost) {
    renderDotMatrix(matrixHost, String(active.activityScore), {
      cols: 17,
      ariaLabel: `${active.label}创作指数 ${active.activityScore}`
    });
  }
  if (histHost) {
    renderDotHistogram(histHost, active.dailyBuckets || [], { cols: 16, rows: 6 });
  }
}

function renderFocalReading(doc) {
  const modeEl = document.getElementById('home-focal-read-mode');
  const subEl = document.getElementById('home-focal-read-sub');
  const matrixHost = document.getElementById('home-dot-read');
  const needleEl = document.getElementById('home-focal-needle');
  const captionEl = document.getElementById('home-focal-ruler-caption');

  const activeMonth = metricsData?.months?.[selectedMonthIdx];
  const minutes = doc
    ? estimateReadMinutes(doc.wordCount)
    : (activeMonth?.avgReadMinutes || 0);

  if (modeEl) modeEl.textContent = doc ? (doc.mode === 'xhs' ? '小红书' : '公众号') : '平均';
  if (subEl) {
    if (doc) {
      const blocks = Number(doc.blockCount ?? (doc.previewBlocks || []).length) || 0;
      const shortTitle = (doc.title || '未命名文章').length > 16
        ? `${doc.title.slice(0, 16)}…`
        : (doc.title || '未命名文章');
      subEl.textContent = `${shortTitle} · ${formatWords(doc.wordCount)} · ${blocks} 块`;
    } else {
      subEl.textContent = '导入或新建文稿后实时估算阅读节奏';
    }
  }
  if (matrixHost) {
    renderDotMatrix(matrixHost, `${minutes}m`, {
      cols: 17,
      ariaLabel: `预计阅读 ${minutes} 分钟`
    });
  }
  const pct = Math.max(6, Math.min(94, (minutes / 15) * 100));
  if (needleEl) needleEl.style.left = `${pct.toFixed(1)}%`;
  if (captionEl) {
    if (!minutes) captionEl.textContent = '等待文稿数据 · 理想阅读 5–10 分钟';
    else if (minutes < 4) captionEl.textContent = '轻快短读 · 适合碎片阅读或小红书';
    else if (minutes <= 10) captionEl.textContent = '黄金篇幅 · 契合公众号深度阅读区间';
    else captionEl.textContent = '深度长文 · 建议用章节卡切分节奏';
  }
}

// ============================================================================
// 右侧：粉红雷达状态 + 375px 实时校样继续写作卡
// ============================================================================

function updateRadarStatus(doc, summaryLint) {
  const statusEl = document.getElementById('home-radar-status');
  if (!statusEl) return;
  if (!doc) {
    statusEl.textContent = '等待首篇文稿';
    return;
  }
  const badge = lintBadgeFor(doc, summaryLint);
  if (badge) {
    statusEl.textContent = badge.text;
  } else {
    statusEl.textContent = '375px 校样待检';
  }
}

function renderProof(doc) {
  const proof = dom.homeProof;
  const cap = dom.homePhoto?.querySelector('.home-photo-cap');
  if (!proof) return;
  disposeThumbnails(proof);
  proof.innerHTML = '';
  if (!doc) {
    proof.hidden = true;
    proof.onclick = null;
    if (cap) cap.innerHTML = '<span>375px 校样</span><span>InkPress</span>';
    return;
  }
  proof.hidden = false;
  const thumb = document.createElement('div');
  thumb.className = 'home-proof-thumb';
  thumb.appendChild(createThumbnail({
    blocks: doc.previewBlocks || [],
    mode: doc.mode,
    cacheKey: `doc:${doc.id}:${doc.updatedAt || 0}`,
    eager: true
  }));
  proof.append(thumb);
  proof.title = `继续编辑「${doc.title || '未命名文章'}」`;
  proof.onclick = () => openDocument(doc.id);
  if (cap) {
    cap.innerHTML = '';
    const left = document.createElement('span');
    left.textContent = '375px 校样';
    const right = document.createElement('span');
    right.className = 'proof-cta';
    right.textContent = '编辑 →';
    cap.append(left, right);
  }
}

function renderEmptyHero() {
  const card = dom.homeContinueCard;
  const head = document.getElementById('home-continue-head');
  const actions = document.getElementById('home-continue-actions');
  if (!card || !head) return;
  dom.homeView?.classList.add('is-empty');
  dom.homeHero?.classList.add('is-empty');
  card.classList.add('home-continue-empty');
  card.setAttribute('aria-label', '导入第一篇文章');
  card.onclick = null;
  if (actions) actions.innerHTML = '';
  head.innerHTML = '';

  const drop = document.createElement('div');
  drop.className = 'home-empty-drop';
  drop.innerHTML = `
    <h2 class="home-empty-title">拖入或粘贴你的第一篇文章</h2>
    <p class="home-empty-desc">支持 .md / .txt 文件一键排版，375px 校样与点阵统计即刻生成。</p>
    <div class="home-empty-actions">
      <button type="button" class="primary-btn compact-btn" data-empty-action="import">导入文本</button>
      <button type="button" class="secondary-btn compact-btn" data-empty-action="sample">看看示例</button>
    </div>
  `;
  drop.querySelector('[data-empty-action="import"]')?.addEventListener('click', () => {
    switchView('autoformat');
  });
  drop.querySelector('[data-empty-action="sample"]')?.addEventListener('click', async () => {
    await switchView('editor', { fromRoute: true });
    openImportDrawer();
    dom.afFillSampleBtn?.click();
    showToast('已填入示例文稿，可直接生成或继续修改', 'success');
  });
  head.appendChild(drop);
}

function renderContinue(doc, idx, summaryLint, { animate = false } = {}) {
  const card = dom.homeContinueCard;
  const head = document.getElementById('home-continue-head');
  const actions = document.getElementById('home-continue-actions');
  if (!card || !head || !actions) return;

  updateRadarStatus(doc, summaryLint);
  renderFocalReading(doc);

  if (!doc) {
    renderProof(null);
    renderEmptyHero();
    return;
  }

  dom.homeView?.classList.remove('is-empty');
  dom.homeHero?.classList.remove('is-empty');
  card.classList.remove('home-continue-empty');
  card.setAttribute('aria-label', '继续写作');

  const tplName = getTemplateDisplayName(doc.themeId || doc.templateId);
  const modeLabel = doc.mode === 'xhs' ? '小红书' : '公众号';
  const stageText = isUpdatedToday(doc.updatedAt || doc.createdAt) ? '今日在写' : `NO. ${String(idx + 1).padStart(2, '0')}`;
  const blocksCount = Number(doc.blockCount ?? (doc.previewBlocks || []).length) || 0;

  head.innerHTML = '';

  const eyebrow = document.createElement('div');
  eyebrow.className = 'story-eyebrow';
  const pill = document.createElement('span');
  pill.className = 'sample-pill';
  pill.textContent = `${stageText} · ${tplName}`;
  const saved = document.createElement('span');
  saved.className = 'story-saved';
  saved.textContent = `${formatRelativeTime(doc.updatedAt || doc.createdAt)}保存`;
  eyebrow.append(pill, saved);

  const title = document.createElement('h2');
  title.className = 'continue-title';
  title.id = 'home-continue-title';
  title.textContent = doc.title || '未命名文章';

  const meta = document.createElement('p');
  meta.className = 'story-meta tabular-nums';
  meta.textContent = `${modeLabel} · ${formatWords(doc.wordCount)} · ${blocksCount} 块`;

  const badgeInfo = lintBadgeFor(doc, summaryLint);
  if (badgeInfo) {
    const badge = document.createElement('span');
    badge.className = `status-badge ${badgeInfo.cls}`;
    badge.textContent = badgeInfo.text;
    meta.append(' ', badge);
  }

  head.append(eyebrow, title, meta);

  actions.innerHTML = '';
  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'bento-lime-btn is-grow';
  editBtn.textContent = '继续编辑 →';
  editBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openDocument(doc.id);
  });

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'bento-ghost-btn';
  copyBtn.textContent = '复制';
  copyBtn.title = '一键复制全文富文本';
  copyBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    copyDocumentById(doc.id, doc.title);
  });

  const lintBtn = document.createElement('button');
  lintBtn.type = 'button';
  lintBtn.className = 'bento-ghost-btn';
  lintBtn.textContent = '体检';
  lintBtn.title = '运行发布前体检';
  lintBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    runLintForDoc(doc);
  });

  actions.append(editBtn, copyBtn, lintBtn);

  card.onclick = (e) => {
    if (e.target.closest('button')) return;
    openDocument(doc.id);
  };

  renderProof(doc);

  if (animate) {
    card.classList.remove('is-switching');
    void card.offsetWidth;
    card.classList.add('is-switching');
    clearTimeout(switchTimer);
    switchTimer = setTimeout(() => card.classList.remove('is-switching'), 260);
  }
}

// ============================================================================
// 左下：4 格工作台状态指标卡
// ============================================================================

function renderConditionCards() {
  const t = metricsData?.totals || {};
  const active = metricsData?.months?.[selectedMonthIdx] || { wordCount: 0, docCount: 0, blockCount: 0, wechatCount: 0, xhsCount: 0 };

  const wordsVal = document.getElementById('cond-words-val');
  const wordsMeta = document.getElementById('cond-words-meta');
  const wordsBadge = document.getElementById('cond-words-badge');
  const wordsBar = document.getElementById('cond-words-bar');
  const wordsThumb = document.getElementById('cond-words-thumb');
  const monthWords = Number(active.wordCount) || 0;
  if (wordsVal) wordsVal.textContent = monthWords.toLocaleString('en-US');
  if (wordsMeta) wordsMeta.textContent = `全库均长 ${(t.avgWords || 0).toLocaleString('en-US')} 字`;
  if (wordsBadge) wordsBadge.textContent = monthWords >= 3000 ? '高产' : monthWords > 0 ? '活跃' : '待更';
  const ratio = Math.max(8, Math.min(96, Math.round((monthWords / 8000) * 100)));
  if (wordsBar) wordsBar.style.width = `${ratio}%`;
  if (wordsThumb) wordsThumb.style.left = `${ratio}%`;

  const blocksVal = document.getElementById('cond-blocks-val');
  const docsMeta = document.getElementById('cond-docs-meta');
  const docsBadge = document.getElementById('cond-docs-badge');
  const barsEl = document.getElementById('cond-docs-bars');
  const avgBlocks = active.docCount > 0 ? Math.round(active.blockCount / active.docCount) : (t.avgBlocks || 0);
  if (blocksVal) blocksVal.textContent = String(avgBlocks);
  if (docsMeta) docsMeta.textContent = `公众号 ${t.wechat || 0} · 小红书 ${t.xhs || 0}`;
  if (docsBadge) docsBadge.textContent = (t.xhs || 0) > (t.wechat || 0) ? '小红书' : '公众号';
  if (barsEl) {
    const months = metricsData?.months || [];
    const maxDocs = Math.max(1, ...months.map((m) => m.docCount || 0));
    barsEl.innerHTML = months.map((m, idx) => {
      const h = m.docCount ? Math.max(22, Math.round((m.docCount / maxDocs) * 100)) : 14;
      return `<span class="cond-vbar${idx === selectedMonthIdx ? ' is-active' : ''}" style="height:${h}%;"></span>`;
    }).join('');
  }

  const compVal = document.getElementById('cond-comp-val');
  if (compVal) compVal.textContent = String((state.components || []).length || t.components || 60);

  const assetsVal = document.getElementById('cond-assets-val');
  const assetCount = state.allAssetsById.size || t.assets || 0;
  if (assetsVal) assetsVal.textContent = String(assetCount);
  const dotsEl = document.getElementById('cond-assets-dots');
  if (dotsEl) {
    const filled = Math.max(2, Math.min(12, Math.round(assetCount / 40)));
    dotsEl.innerHTML = Array.from({ length: 12 }, (_, idx) =>
      `<span class="cond-dot${idx < filled ? ' is-on' : ''}"></span>`
    ).join('');
  }
}

// ============================================================================
// 右下：3 列文稿 / 模板卡片架（复刻 Grove Plant Library）
// ============================================================================

function syncShelfSelection({ animate = true } = {}) {
  const doc = shelfDocs[selectedIdx];
  if (!doc) return;
  renderContinue(doc, selectedIdx, state.lastLintSummary, { animate });
  if (shelfTab !== 'docs') return;
  const grid = dom.homeRecentGrid;
  if (grid) {
    grid.querySelectorAll('.bento-shelf-card').forEach((card) => {
      const idx = Number(card.dataset.idx);
      const isActive = idx === selectedIdx;
      card.classList.toggle('is-active', isActive);
      card.setAttribute('aria-pressed', String(isActive));
      const badge = card.querySelector('.shelf-badge');
      if (badge) {
        badge.classList.toggle('is-lime', isActive);
        badge.textContent = isActive ? '当前校样' : (card.dataset.defaultBadge || '公众号');
      }
    });
  }
}

function selectShelfIndex(idx) {
  if (idx < 0 || idx >= shelfDocs.length || idx === selectedIdx) return;
  selectedIdx = idx;
  syncShelfSelection({ animate: true });
}

function renderTemplateShelf(grid) {
  const templates = (state.templates || []).slice(0, 3);
  if (!templates.length) {
    grid.innerHTML = '<div class="state-box">模板库加载中…</div>';
    return;
  }
  templates.forEach((tpl, idx) => {
    const isApplied = appliedTemplates.has(tpl.id);
    const card = document.createElement('article');
    card.className = `bento-card bento-shelf-card is-template${isApplied ? ' is-applied' : ''}`;

    const badge = document.createElement('span');
    badge.className = `shelf-badge${idx === 0 || isApplied ? ' is-lime' : ''}`;
    badge.textContent = isApplied ? '已套用' : (tpl.style || '精选版式');

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'shelf-thumb-well';
    thumbWrap.appendChild(createThumbnail({
      blocks: (tpl.blocks || []).slice(0, 4),
      mode: tpl.mode || 'wechat',
      cacheKey: `tpl:${tpl.id}`,
      eager: true
    }));

    const foot = document.createElement('div');
    foot.className = 'shelf-foot';
    const info = document.createElement('div');
    info.className = 'shelf-info';
    const title = document.createElement('div');
    title.className = 'shelf-title';
    title.textContent = tpl.name || '未命名模板';
    const meta = document.createElement('div');
    meta.className = 'shelf-meta tabular-nums';
    meta.textContent = `${(tpl.blocks || []).length} 个组件 · ${tpl.mode === 'xhs' ? '小红书' : '公众号'}`;
    info.append(title, meta);

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = `bento-circle-btn shelf-action-btn${isApplied ? ' is-done' : ''}`;
    addBtn.textContent = isApplied ? '✓' : '+';
    addBtn.title = `套用模板「${tpl.name}」`;
    addBtn.setAttribute('aria-label', `套用模板 ${tpl.name}`);
    addBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      appliedTemplates.add(tpl.id);
      addBtn.classList.add('is-done');
      addBtn.textContent = '✓';
      badge.classList.add('is-lime');
      badge.textContent = '已套用';
      await switchView('editor', { fromRoute: true });
      applyTemplate(tpl.id);
    });

    foot.append(info, addBtn);
    card.append(badge, thumbWrap, foot);
    card.addEventListener('click', () => addBtn.click());
    grid.appendChild(card);
  });
}

function renderRecent(data) {
  const grid = dom.homeRecentGrid;
  if (!grid) return;
  const total = Number(data?.total) || 0;
  disposeThumbnails(grid);
  grid.innerHTML = '';

  const sub = document.getElementById('home-recent-sub');
  if (shelfTab === 'templates') {
    if (sub) sub.textContent = '点击 + 一键套用精选整篇模板进入编辑器';
    renderTemplateShelf(grid);
    return;
  }

  if (sub) sub.textContent = '点击预览 375px 校样，双击进入编辑';

  if (!shelfDocs.length) {
    const empty = document.createElement('div');
    empty.className = 'state-box';
    empty.textContent = total === 0 ? '还没有文稿；拖入 .md / .txt 或点「模板」快速开始。' : '最近没有更多文稿。';
    grid.appendChild(empty);
    return;
  }

  const visibleDocs = shelfDocs.slice(0, 3);
  visibleDocs.forEach((doc, idx) => {
    const modeLabel = doc.mode === 'xhs' ? '小红书' : '公众号';
    const defaultBadge = isUpdatedToday(doc.updatedAt || doc.createdAt) ? '今日更新' : modeLabel;
    const isActive = idx === selectedIdx;

    const card = document.createElement('article');
    card.className = `bento-card bento-shelf-card${isActive ? ' is-active' : ''}`;
    card.tabIndex = 0;
    card.dataset.idx = String(idx);
    card.dataset.docId = doc.id;
    card.dataset.defaultBadge = defaultBadge;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-pressed', String(isActive));

    const badge = document.createElement('span');
    badge.className = `shelf-badge${isActive ? ' is-lime' : ''}`;
    badge.textContent = isActive ? '当前校样' : defaultBadge;

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'shelf-thumb-well';
    thumbWrap.appendChild(createThumbnail({
      blocks: doc.previewBlocks || [],
      mode: doc.mode,
      cacheKey: `doc:${doc.id}:${doc.updatedAt || 0}`,
      eager: true
    }));

    const foot = document.createElement('div');
    foot.className = 'shelf-foot';
    const info = document.createElement('div');
    info.className = 'shelf-info';
    const title = document.createElement('div');
    title.className = 'shelf-title';
    title.textContent = doc.title || '未命名文章';
    const meta = document.createElement('div');
    meta.className = 'shelf-meta tabular-nums';
    meta.textContent = `${formatWords(doc.wordCount)} · ${formatRelativeTime(doc.updatedAt || doc.createdAt)}`;
    info.append(title, meta);

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'bento-circle-btn shelf-action-btn';
    openBtn.textContent = '→';
    openBtn.title = `在编辑器打开「${doc.title || '未命名文章'}」`;
    openBtn.setAttribute('aria-label', `编辑 ${doc.title || '未命名文章'}`);
    openBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openDocument(doc.id);
    });

    foot.append(info, openBtn);
    card.append(badge, thumbWrap, foot);

    card.addEventListener('click', () => selectShelfIndex(idx));
    card.addEventListener('dblclick', () => openDocument(doc.id));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectShelfIndex(idx);
      }
    });
    grid.appendChild(card);
  });

  if (visibleDocs.length < 3) {
    const wx = (state.archives || []).filter((a) => a.mode !== 'xhs').length;
    const xhs = (state.archives || []).filter((a) => a.mode === 'xhs').length;
    const breakdown = xhs > 0 ? `公众号 ${wx} / 小红书 ${xhs}` : `公众号 ${wx}`;
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'bento-card home-specimen-more';
    more.innerHTML = `
      <span class="shelf-badge">文稿库</span>
      <span class="more-title">全部文稿与回收站</span>
      <span class="more-meta">${breakdown}<br/>筛选与管理 →</span>
    `;
    more.addEventListener('click', () => switchView('docs'));
    grid.appendChild(more);
  }
}

// 兼容兜底引用（保留 createDocSpecimen 导入契约）
export { createDocSpecimen };

// ============================================================================
// 6 个月趋势弹窗（Grove History 视图）与雷达体检弹窗
// ============================================================================

function renderHistoryModal() {
  const months = metricsData?.months || [];
  if (!months.length) return;
  const active = months[selectedMonthIdx] || months[months.length - 1];

  const metricMeta = {
    activityScore: { label: '创作指数', unit: '分', fmt: (v) => String(Math.round(v)) },
    wordCount: { label: '月度字数', unit: '字', fmt: (v) => formatDotCompact(v) },
    docCount: { label: '发文篇数', unit: '篇', fmt: (v) => String(Math.round(v)) },
    blockCount: { label: '组件块数', unit: '块', fmt: (v) => formatDotCompact(v) }
  }[historyMetric] || { label: '创作指数', unit: '分', fmt: (v) => String(Math.round(v)) };

  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  set('hist-selected-month', `${active.year} 年 ${active.label}`);
  set('hist-month-docs', `${active.docCount} 篇`);

  const prev = selectedMonthIdx > 0 ? months[selectedMonthIdx - 1] : null;
  const curVal = Number(active[historyMetric]) || 0;
  const diff = prev ? curVal - (Number(prev[historyMetric]) || 0) : 0;
  set('hist-month-delta', prev ? `${diff >= 0 ? '+' : ''}${diff.toLocaleString('en-US')} ${metricMeta.unit}` : '起始月');

  set('hist-snap-eyebrow', `${active.year} 年 ${active.label} 快照`);
  set('hist-snap-title', metricMeta.label);
  set('hist-snap-sub', `${formatWords(active.wordCount)} · ${active.blockCount} 块 · 公众号 ${active.wechatCount} / 小红书 ${active.xhsCount}`);

  const dotHost = document.getElementById('home-history-dot');
  if (dotHost) {
    renderDotMatrix(dotHost, metricMeta.fmt(curVal), {
      cols: 17,
      ariaLabel: `${active.label}${metricMeta.label} ${curVal}`
    });
  }

  // 渲染 6 个月平滑折线 SVG
  const chartWrap = document.getElementById('home-history-chart');
  if (chartWrap) {
    const values = months.map((m) => Number(m[historyMetric]) || 0);
    const maxV = Math.max(10, ...values);
    const w = 520;
    const h = 168;
    const padX = 32;
    const padY = 30;
    const stepX = months.length > 1 ? (w - padX * 2) / (months.length - 1) : 0;
    const pts = values.map((v, i) => ({
      x: padX + i * stepX,
      y: h - padY - ((v / maxV) * (h - padY * 2)),
      v
    }));

    let pathD = '';
    pts.forEach((p, i) => {
      if (i === 0) {
        pathD += `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      } else {
        const prevPt = pts[i - 1];
        const midX = ((prevPt.x + p.x) / 2).toFixed(1);
        pathD += ` C ${midX} ${prevPt.y.toFixed(1)}, ${midX} ${p.y.toFixed(1)}, ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      }
    });

    const gridLines = [0.25, 0.5, 0.75, 1].map((r) => {
      const y = (h - padY - r * (h - padY * 2)).toFixed(1);
      return `<line x1="${padX}" y1="${y}" x2="${w - padX}" y2="${y}" class="hist-grid-line" />`;
    }).join('');

    const nodesSvg = pts.map((p, i) => {
      const isAct = i === selectedMonthIdx;
      return `
        <g class="hist-point${isAct ? ' is-active' : ''}" data-hist-idx="${i}">
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isAct ? 7 : 5}" class="hist-node-circle" />
          <text x="${p.x.toFixed(1)}" y="${Math.max(18, p.y - 14).toFixed(1)}" text-anchor="middle" class="hist-node-val">${metricMeta.fmt(p.v)}</text>
        </g>
      `;
    }).join('');

    chartWrap.innerHTML = `
      <svg class="hist-line-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="近六个月${metricMeta.label}趋势折线图">
        ${gridLines}
        <path d="${pathD}" fill="none" class="hist-curve" />
        ${nodesSvg}
      </svg>
    `;

    chartWrap.querySelectorAll('[data-hist-idx]').forEach((g) => {
      g.addEventListener('click', () => {
        selectTimelineMonth(Number(g.dataset.histIdx));
        renderHistoryModal();
      });
    });
  }

  const monthsRow = document.getElementById('home-history-months');
  if (monthsRow) {
    monthsRow.innerHTML = '';
    months.forEach((m, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hist-month-pill${i === selectedMonthIdx ? ' is-active' : ''}`;
      btn.textContent = m.label;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(i === selectedMonthIdx));
      btn.addEventListener('click', () => {
        selectTimelineMonth(i);
        renderHistoryModal();
      });
      monthsRow.appendChild(btn);
    });
  }
}

export function openHistoryModal(metric = 'activityScore') {
  const modal = document.getElementById('home-history-modal');
  if (!modal) return;
  const mapMetric = {
    words: 'wordCount',
    docs: 'docCount',
    components: 'blockCount',
    assets: 'activityScore'
  };
  historyMetric = mapMetric[metric] || metric || 'activityScore';
  const select = document.getElementById('home-history-metric-select');
  if (select) select.value = historyMetric;
  modal.hidden = false;
  renderHistoryModal();
}

export function closeHistoryModal() {
  const modal = document.getElementById('home-history-modal');
  if (modal) modal.hidden = true;
}

export function openMonitorModal() {
  const modal = document.getElementById('home-monitor-modal');
  if (!modal) return;
  const target = shelfDocs[selectedIdx] || (state.homeData?.docs || [])[0];
  const sub = document.getElementById('home-monitor-doc-name');
  if (sub) {
    sub.textContent = target
      ? `当前对象：「${target.title || '未命名文章'}」（${formatWords(target.wordCount)}）`
      : '当前还没有文稿，请先导入或新建一篇';
  }
  modal.hidden = false;
}

export function closeMonitorModal() {
  const modal = document.getElementById('home-monitor-modal');
  if (modal) modal.hidden = true;
}

// ============================================================================
// 计数、渲染总入口与拖放导入
// ============================================================================

async function updateMyTemplatesCount() {
  const el = dom.homeMyTemplatesCount;
  if (!el) return;
  try {
    const data = await apiFetch('/api/features/templates');
    const count = Array.isArray(data?.templates) ? data.templates.length : 0;
    el.textContent = count > 0 ? `${count}` : '';
  } catch {
    el.textContent = '';
  }
}

function updateCounts(data) {
  const total = Number(data?.total) || 0;
  if (dom.homeAllDocsCount) dom.homeAllDocsCount.textContent = `(${total})`;
  if (dom.homeGalleryCount) dom.homeGalleryCount.textContent = `${(state.templates || []).length} 套`;
  if (dom.homeToolAssetsCount) dom.homeToolAssetsCount.textContent = String(state.allAssetsById.size || 0);
  if (dom.homeToolComponentsCount) dom.homeToolComponentsCount.textContent = String((state.components || []).length);
  if (dom.homeToolLint) {
    dom.homeToolLint.disabled = total === 0;
    dom.homeToolLint.title = total === 0 ? '还没有文稿，先导入一篇' : '对当前文稿运行发布前体检';
  }
  if (dom.homeToolPreview) {
    dom.homeToolPreview.disabled = total === 0;
    dom.homeToolPreview.title = total === 0 ? '还没有文稿，先导入一篇' : '查看局域网手机预览命令与地址';
  }
}

export async function renderHome({ refresh = false } = {}) {
  if (!dom.homeContinueCard) return;
  const token = ++renderToken;
  syncModeQuickButton();
  renderGreeting(state.homeData?.total ?? state.archives.length);

  const { summary: data, metrics } = await loadHomeData(refresh);
  if (token !== renderToken) return;
  const continueDoc = await resolveContinueDoc(data);
  if (token !== renderToken) return;

  const prevSelectedId = shelfDocs[selectedIdx]?.id || '';
  shelfDocs = buildShelfList(data, continueDoc);
  const keepIdx = prevSelectedId ? shelfDocs.findIndex((d) => d.id === prevSelectedId) : -1;
  if (keepIdx >= 0) {
    selectedIdx = keepIdx;
  } else {
    const curIdx = continueDoc ? shelfDocs.findIndex((d) => d.id === continueDoc.id) : 0;
    selectedIdx = curIdx >= 0 ? curIdx : 0;
  }

  renderGreeting(Number(data?.total) || 0);
  renderInlineKpis(metrics);
  renderTimeline();
  renderFocalActivity();
  renderConditionCards();

  const activeDoc = shelfDocs[selectedIdx] || null;
  renderContinue(activeDoc, selectedIdx, state.lastLintSummary, { animate: false });
  renderRecent(data);
  updateCounts(data);
  updateMyTemplatesCount();
}

export function refreshHome() {
  if (state.activeView !== 'home') return;
  renderHome({ refresh: true });
}

export function getLintSummary(docId) {
  const summary = state.lastLintSummary;
  return summary && (!docId || summary.docId === docId) ? summary : null;
}

function readFileText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsText(file);
  });
}

async function importDroppedFile(file) {
  if (!file) return;
  const ext = String(file.name || '').split('.').pop().toLowerCase();
  if (!['md', 'markdown', 'txt'].includes(ext)) {
    showToast('只支持 .md / .txt 文件', 'error');
    return;
  }
  try {
    const text = await readFileText(file);
    if (!text.trim()) {
      showToast('文件内容为空', 'error');
      return;
    }
    await switchView('editor', { fromRoute: true });
    openImportDrawer();
    dom.afInput.value = text;
    runAutoFormat({ silent: true });
    showToast(`已读入「${file.name}」，确认版式后生成为新文稿`, 'success');
  } catch (err) {
    showToast(`读取文件失败：${err.message}`, 'error');
  }
}

function setDropActive(active) {
  dom.homeView?.classList.toggle('is-drag-over', active);
  dom.homeImportTile?.classList.toggle('is-drop-active', active);
  dom.homeContinueCard?.querySelector('.home-empty-drop')?.classList.toggle('is-drop-active', active);
}

function bindHomeDrop() {
  const view = dom.homeView;
  if (!view) return;
  let depth = 0;
  view.addEventListener('dragenter', (e) => {
    if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    e.preventDefault();
    depth += 1;
    setDropActive(true);
  });
  view.addEventListener('dragover', (e) => {
    if (Array.from(e.dataTransfer?.types || []).includes('Files')) e.preventDefault();
  });
  view.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) setDropActive(false);
  });
  view.addEventListener('drop', (e) => {
    depth = 0;
    setDropActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    e.preventDefault();
    importDroppedFile(file);
  });
}

function isAnyOverlayOpen() {
  const ids = [
    'command-palette', 'template-gallery', 'import-drawer', 'preview-modal',
    'confirm-modal', 'archive-title-modal', 'upload-modal', 'asset-modal',
    'ui-theme-menu', 'home-monitor-modal', 'home-history-modal'
  ];
  return ids.some((id) => {
    const el = document.getElementById(id);
    return el && !el.hidden;
  });
}

function bindHomeKeyboard() {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const hist = document.getElementById('home-history-modal');
      if (hist && !hist.hidden) {
        e.preventDefault();
        closeHistoryModal();
        return;
      }
      const mon = document.getElementById('home-monitor-modal');
      if (mon && !mon.hidden) {
        e.preventDefault();
        closeMonitorModal();
        return;
      }
    }
    if (state.activeView !== 'home') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const activeEl = document.activeElement;
    const tag = activeEl?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || activeEl?.isContentEditable) return;
    if (isAnyOverlayOpen()) return;
    const visibleCount = Math.min(3, shelfDocs.length);
    if (visibleCount < 2 || shelfTab !== 'docs') return;
    e.preventDefault();
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const next = (selectedIdx + delta + visibleCount) % visibleCount;
    selectShelfIndex(next);
  });
}

async function openMyTemplatesPanel() {
  try {
    const [{ openMyTemplates }, { featureApi }] = await Promise.all([
      import('./features/templates/index.mjs'),
      import('./features-api.js')
    ]);
    openMyTemplates(featureApi);
  } catch (err) {
    showToast(`我的模板加载失败：${err.message}`, 'error');
  }
}

async function openPreviewGuide() {
  if (!dom.previewModal) return;
  const activeDocId = shelfDocs[selectedIdx]?.id || state.currentDocId || '';
  const cmd = 'node app/preview-server.mjs --lan';
  if (dom.previewModalCommand) dom.previewModalCommand.textContent = cmd;
  if (dom.previewModalUrl) {
    dom.previewModalUrl.textContent = activeDocId
      ? `http://<电脑局域网 IP>:5241/preview/${activeDocId}?t=<启动时生成的 token>`
      : '还没有文稿；先在编辑器里保存一篇，再回到这里。';
  }
  dom.previewModal.hidden = false;
  dom.previewCopyCmd?.focus();
}

function bindHomeUI() {
  if (uiBound) return;
  uiBound = true;

  dom.homeImportTile?.addEventListener('click', () => switchView('autoformat'));
  dom.homeGalleryTile?.addEventListener('click', async () => {
    const { openTemplateGallery } = await import('./gallery.js');
    openTemplateGallery({ source: 'home' });
  });
  dom.homeMyTemplatesTile?.addEventListener('click', openMyTemplatesPanel);
  dom.homeBlankBtn?.addEventListener('click', () => newDocument());

  document.getElementById('home-mode-quick-toggle')?.addEventListener('click', () => {
    toggleLightDarkUiTheme({ persist: true, silent: false });
  });
  window.addEventListener('studio:ui-theme-change', syncModeQuickButton);

  // 焦点卡 1 -> 打开趋势弹窗；焦点卡 2 -> 打开聚焦文稿
  const focalActivity = document.getElementById('home-focal-activity');
  focalActivity?.addEventListener('click', () => openHistoryModal('activityScore'));
  focalActivity?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openHistoryModal('activityScore');
    }
  });

  const focalRead = document.getElementById('home-focal-read');
  const openFocusedDoc = () => {
    const target = shelfDocs[selectedIdx];
    if (target) openDocument(target.id);
    else switchView('autoformat');
  };
  focalRead?.addEventListener('click', openFocusedDoc);
  focalRead?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openFocusedDoc();
    }
  });

  // 粉红雷达卡 -> 发布体检与真机预览弹窗
  const radarCard = document.getElementById('home-radar-card');
  radarCard?.addEventListener('click', openMonitorModal);
  radarCard?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openMonitorModal();
    }
  });
  document.getElementById('home-radar-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openMonitorModal();
  });

  document.getElementById('home-monitor-close')?.addEventListener('click', closeMonitorModal);
  document.getElementById('home-monitor-modal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeMonitorModal();
  });
  document.getElementById('home-monitor-run-lint')?.addEventListener('click', async () => {
    closeMonitorModal();
    const target = shelfDocs[selectedIdx] || (state.homeData?.docs || [])[0];
    if (!target) {
      showToast('还没有文稿，先导入一篇', 'error');
      return;
    }
    await runLintForDoc(target);
  });
  document.getElementById('home-monitor-open-preview')?.addEventListener('click', () => {
    closeMonitorModal();
    openPreviewGuide();
  });
  document.getElementById('home-monitor-copy-doc')?.addEventListener('click', async () => {
    closeMonitorModal();
    const target = shelfDocs[selectedIdx] || (state.homeData?.docs || [])[0];
    if (!target) {
      showToast('还没有可复制的文稿', 'error');
      return;
    }
    await copyDocumentById(target.id, target.title);
  });

  // 4 格指标卡 & 趋势弹窗
  document.getElementById('home-history-btn')?.addEventListener('click', () => openHistoryModal('activityScore'));
  document.querySelectorAll('#home-conditions-grid .cond-card').forEach((card) => {
    card.addEventListener('click', () => openHistoryModal(card.dataset.metric || 'activityScore'));
  });
  document.getElementById('home-history-close')?.addEventListener('click', closeHistoryModal);
  document.getElementById('home-history-modal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeHistoryModal();
  });
  document.getElementById('home-history-metric-select')?.addEventListener('change', (e) => {
    historyMetric = e.target.value || 'activityScore';
    renderHistoryModal();
  });

  // 右下卡片架：文稿 / 模板切换
  document.querySelectorAll('[data-shelf-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.shelfTab === 'templates' ? 'templates' : 'docs';
      if (shelfTab === next) return;
      shelfTab = next;
      document.querySelectorAll('[data-shelf-tab]').forEach((b) => {
        const active = b.dataset.shelfTab === shelfTab;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderRecent(state.homeData || { total: shelfDocs.length, docs: shelfDocs });
    });
  });

  // 底部工具入口
  dom.homeToolAssets?.addEventListener('click', async () => {
    await switchView('editor');
    dom.workspace?.classList.remove('is-right-collapsed');
    dom.toggleRightBtn?.setAttribute('aria-pressed', 'true');
    if (window.innerWidth > 980 && window.innerWidth <= 1640 && state.inspectorVisible) {
      state.inspectorVisible = false;
      dom.inspectorPane?.classList.add('is-hidden');
      dom.toggleInspectorBtn?.setAttribute('aria-pressed', 'false');
    }
    showToast('已展开素材库');
  });
  dom.homeToolComponents?.addEventListener('click', async () => {
    await switchView('editor');
    dom.workspace?.classList.remove('is-left-collapsed');
    dom.toggleLeftBtn?.setAttribute('aria-pressed', 'true');
    showToast('已展开组件库');
  });
  dom.homeToolLint?.addEventListener('click', async () => {
    const target = shelfDocs[selectedIdx] || (state.homeData?.docs || [])[0];
    if (!target) {
      showToast('还没有文稿，先导入一篇', 'error');
      return;
    }
    await runLintForDoc(target);
  });
  dom.homeToolPreview?.addEventListener('click', openPreviewGuide);

  dom.homePhotoReal?.addEventListener('error', () => {
    dom.homePhoto?.classList.add('is-fallback');
    dom.homePhoto?.querySelector('.home-photo-img')?.classList.add('is-fallback');
  });

  dom.previewModalClose?.addEventListener('click', () => { dom.previewModal.hidden = true; });
  dom.previewModalCloseBtn?.addEventListener('click', () => { dom.previewModal.hidden = true; });
  dom.previewModal?.addEventListener('click', (e) => {
    if (e.target === dom.previewModal) dom.previewModal.hidden = true;
  });
  dom.previewCopyCmd?.addEventListener('click', async () => {
    const cmd = 'node app/preview-server.mjs --lan';
    try {
      await navigator.clipboard.writeText(cmd);
      showToast('启动命令已复制', 'success');
    } catch {
      showToast('剪贴板受限，请手动复制命令', 'error');
    }
  });

  bindHomeDrop();
  bindHomeKeyboard();

  window.addEventListener(DOCS_CHANGED_EVENT, () => {
    clearThumbnailCache('doc:');
    metricsData = null;
    if (state.activeView === 'home') renderHome({ refresh: true });
  });
}

export { bindHomeUI };
