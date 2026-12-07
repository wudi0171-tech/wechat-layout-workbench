// 首页月度统计与趋势数据源：GET /api/features/home-metrics?months=6
// 扫描 data/docs/*.json，按自然月聚合篇数、字数、块数、平台分布与 16 槽点阵柱状数据。
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { json as defaultJson } from '../../http-util.mjs';

const ID_RE = /^[\w-]{1,64}$/;
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const validId = (name) => ID_RE.test(name) && !name.startsWith('_');

function monthKeyOf(year, monthIndex) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

function buildMonthWindow(count, now = new Date()) {
  const list = [];
  const baseYear = now.getFullYear();
  const baseMonth = now.getMonth();
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(baseYear, baseMonth - offset, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    list.push({
      key: monthKeyOf(y, m),
      year: y,
      month: m + 1,
      daysInMonth,
      label: `${m + 1}月`,
      shortLabel: SHORT_MONTHS[m],
      docCount: 0,
      wechatCount: 0,
      xhsCount: 0,
      wordCount: 0,
      blockCount: 0,
      avgReadMinutes: 0,
      activityScore: 0,
      deltaWords: 0,
      deltaScore: 0,
      dailyBuckets: new Array(16).fill(0),
      topDoc: null,
    });
  }
  return list;
}

function isSameDay(ts, now) {
  if (!ts) return false;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return false;
  return d.getFullYear() === now.getFullYear()
    && d.getMonth() === now.getMonth()
    && d.getDate() === now.getDate();
}

export async function collectHomeMetrics(dataDir, { months = 6, now = new Date(), counts = {} } = {}) {
  const monthCount = Math.min(12, Math.max(3, Math.floor(Number(months) || 6)));
  const windowMonths = buildMonthWindow(monthCount, now);
  const byKey = new Map(windowMonths.map((m) => [m.key, m]));

  const totals = {
    docs: 0,
    wechat: 0,
    xhs: 0,
    words: 0,
    blocks: 0,
    updatedToday: 0,
    avgWords: 0,
    avgBlocks: 0,
    components: Number(counts.components) || 0,
    templates: Number(counts.templates) || 0,
    assets: Number(counts.assets) || 0,
  };

  const docsDir = path.join(dataDir, 'docs');
  let names = [];
  try {
    names = (await fs.readdir(docsDir)).filter((n) => n.endsWith('.json') && validId(n.slice(0, -5)));
  } catch {
    return { generatedAt: now.getTime(), totals, months: windowMonths };
  }

  for (const name of names) {
    let doc;
    try {
      doc = JSON.parse(await fs.readFile(path.join(docsDir, name), 'utf8'));
    } catch {
      continue;
    }
    if (!doc || typeof doc !== 'object') continue;

    const id = typeof doc.id === 'string' && doc.id ? doc.id : name.slice(0, -5);
    const title = typeof doc.title === 'string' && doc.title ? doc.title : '未命名文章';
    const mode = doc.mode === 'xhs' ? 'xhs' : 'wechat';
    const wordCount = Math.max(0, Number(doc.wordCount) || 0);
    const blockCount = Array.isArray(doc.blocks) ? doc.blocks.length : Math.max(0, Number(doc.blockCount) || 0);
    const ts = Number(doc.updatedAt) || Number(doc.createdAt) || 0;

    totals.docs += 1;
    if (mode === 'xhs') totals.xhs += 1;
    else totals.wechat += 1;
    totals.words += wordCount;
    totals.blocks += blockCount;
    if (isSameDay(ts, now)) totals.updatedToday += 1;

    if (!ts) continue;
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) continue;
    const key = monthKeyOf(d.getFullYear(), d.getMonth());
    const bucket = byKey.get(key);
    if (!bucket) continue;

    bucket.docCount += 1;
    if (mode === 'xhs') bucket.xhsCount += 1;
    else bucket.wechatCount += 1;
    bucket.wordCount += wordCount;
    bucket.blockCount += blockCount;

    const slot = Math.min(15, Math.floor(((d.getDate() - 1) / Math.max(1, bucket.daysInMonth)) * 16));
    const weight = Math.max(1, Math.min(6, Math.ceil(wordCount / 700) || 1));
    bucket.dailyBuckets[slot] = Math.min(6, bucket.dailyBuckets[slot] + weight);

    if (!bucket.topDoc || ts >= bucket.topDoc.updatedAt) {
      bucket.topDoc = { id, title, mode, wordCount, blockCount, updatedAt: ts };
    }
  }

  if (totals.docs > 0) {
    totals.avgWords = Math.round(totals.words / totals.docs);
    totals.avgBlocks = Math.round(totals.blocks / totals.docs);
  }

  for (let i = 0; i < windowMonths.length; i += 1) {
    const m = windowMonths[i];
    if (m.docCount > 0) {
      const avgW = m.wordCount / m.docCount;
      m.avgReadMinutes = Math.max(1, Math.round(avgW / 350));
      m.activityScore = Math.min(100, Math.max(12, Math.round(m.docCount * 12 + Math.min(52, m.wordCount / 180))));
    } else {
      m.avgReadMinutes = 0;
      m.activityScore = 0;
    }
    const prev = i > 0 ? windowMonths[i - 1] : null;
    m.deltaWords = prev ? m.wordCount - prev.wordCount : 0;
    m.deltaScore = prev ? m.activityScore - prev.activityScore : 0;
    delete m.daysInMonth;
  }

  return { generatedAt: now.getTime(), totals, months: windowMonths };
}

export function registerHomeMetrics(router, ctx = {}) {
  const send = ctx.json || defaultJson;

  router.get('/api/features/home-metrics', async (req, res, { url }) => {
    const dataDir = ctx.dataDir;
    if (!dataDir) return send(res, 500, { error: '数据目录未配置' });
    const rawMonths = Number(url?.searchParams?.get('months'));
    const months = Number.isFinite(rawMonths) && rawMonths > 0 ? rawMonths : 6;
    const payload = await collectHomeMetrics(dataDir, {
      months,
      counts: {
        components: ctx.library?.components?.length || 0,
        templates: ctx.library?.templates?.length || 0,
        assets: ctx.store?.assets?.length || 0,
      },
    });
    return send(res, 200, payload);
  });
}
