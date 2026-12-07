// M0b 补基线：用例生成（纯函数，不依赖 DOM / 网络 / 时间）。
// 被 m0b.test.mjs 引用；同一份代码也用于生成 m0b-golden.json，保证「生成」与「比对」同源。
//
// 四类用例：
//   export/   —— forExport:true + 伪素材表 + dataUriMap（embed）/ 无 dataUriMap（noembed，走 /media 兜底）
//   af/       —— 一键排版：固定文本 × 8 风格（×2 模式渲染 + 块序列 JSON），另加一组关闭识别开关
//   fixtures/ —— 真实数据：每篇存档、当前画布 state.json 全部渲染一遍
// 契约检查（禁 class/script/style/on*、SVG id 带 uid）在 m0b.test.mjs 里做，不进快照。

export const AF_EXTRA_TEXT = `

1. 数字序号小标题

“引号包起来的一句话，也应该被识别为金句。” —— 测试

第一章 中文章节式标题

最后一段收尾，用来检查落款与正文的衔接。`;

const fakeUrl = (id) => '/media/' + id;
const fakeDataUri = (id) => 'data:image/gif;base64,FX' + String(id).replace(/[^A-Za-z0-9]/g, '');

function chapterIndexFor(components) {
  const styles = new Set();
  for (const c of components) {
    if (c.resolve?.kind !== 'chapter') continue;
    const key = c.resolve.styleParam || 'style';
    const def = (c.params || []).find((p) => p.key === key);
    if (def?.default) styles.add(String(def.default));
    for (const o of def?.options || []) styles.add(String(o.value ?? o));
  }
  return [...styles].sort().map((s) => {
    const numbers = {};
    for (let n = 1; n <= 5; n += 1) numbers[n] = `fx-ch-${s}-${n}`;
    return { id: s, name: s, folder: s, numbers };
  });
}

function imageRefs(blocks, byId) {
  const refs = new Set();
  for (const b of blocks || []) {
    const comp = byId.get(b.componentId);
    if (!comp) continue;
    for (const def of comp.params || []) {
      if (def.type !== 'image' && def.key !== 'image') continue;
      const v = String((b.params || {})[def.key] ?? def.default ?? '').trim();
      if (v && !/^(https?:|data:|\/)/.test(v)) refs.add(v);
    }
  }
  return refs;
}

function makeAssetContext(ids, chapterIndex, embed) {
  const all = new Set(ids);
  for (const ch of chapterIndex) for (const v of Object.values(ch.numbers)) all.add(v);
  const assetsById = new Map([...all].sort().map((id) => [id, { id, url: fakeUrl(id) }]));
  const dataUriMap = embed ? new Map([...all].sort().map((id) => [fakeUrl(id), fakeDataUri(id)])) : null;
  return { assetsById, chapterIndex, dataUriMap, forExport: true };
}

export function buildM0bCases({ renderArticleHtml, parseAutoFormat, AUTO_FORMAT_STYLES, AF_SAMPLE_TEXT, components, templates, fixtures }) {
  const byId = new Map(components.map((c) => [c.id, c]));
  const chapterIndex = chapterIndexFor(components);
  const out = {};
  const toBlocks = (list, prefix) => (list || []).map((b, i) => ({ uid: b.uid || prefix + i, componentId: b.componentId, params: b.params || {} }));

  // ---- export：模板 ----
  for (const t of templates) {
    const blocks = toBlocks(t.blocks, 'g');
    const refs = imageRefs(blocks, byId);
    for (const embed of [true, false]) {
      for (const mode of ['wechat', 'xhs']) {
        const ctx = makeAssetContext(refs, chapterIndex, embed);
        out[`export/templates/${t.id}.${mode}.${embed ? 'embed' : 'noembed'}.html`] = renderArticleHtml(blocks, byId, { ...ctx, mode });
      }
    }
  }

  // ---- export：带图组件（所有 image 参数填满） ----
  for (const c of components) {
    const imageDefs = (c.params || []).filter((p) => p.type === 'image' || p.key === 'image');
    if (!imageDefs.length && c.resolve?.kind !== 'chapter') continue;
    const params = {};
    for (const d of imageDefs) params[d.key] = `fx-${c.id}-${d.key}`;
    const blocks = [{ uid: 'g0', componentId: c.id, params }];
    const refs = imageRefs(blocks, byId);
    for (const embed of [true, false]) {
      const ctx = makeAssetContext(refs, chapterIndex, embed);
      out[`export/components/${c.id}.wechat.${embed ? 'embed' : 'noembed'}.html`] = renderArticleHtml(blocks, byId, { ...ctx, mode: 'wechat' });
    }
    if (c.resolve?.kind === 'chapter') {
      // 不填 image：走 chapterIndex 按「风格 + 序号」解析出素材（章节 GIF 的真实路径）
      const ctx = makeAssetContext(new Set(), chapterIndex, true);
      out[`export/components/${c.id}.wechat.chapter-resolve.html`] = renderArticleHtml([{ uid: 'g0', componentId: c.id, params: {} }], byId, { ...ctx, mode: 'wechat' });
    }
  }

  // ---- af：一键排版 ----
  const afText = AF_SAMPLE_TEXT + AF_EXTRA_TEXT;
  const plainCtx = { assetsById: new Map(), chapterIndex: [], dataUriMap: new Map(), forExport: true };
  for (const style of AUTO_FORMAT_STYLES) {
    const blocks = parseAutoFormat(afText, { styleId: style.id, accentColor: style.accentColor });
    out[`af/${style.id}.blocks.json`] = JSON.stringify(blocks, null, 1);
    for (const mode of ['wechat', 'xhs']) out[`af/${style.id}.${mode}.html`] = renderArticleHtml(blocks, byId, { ...plainCtx, mode });
  }
  const off = parseAutoFormat(afText, {
    styleId: AUTO_FORMAT_STYLES[0].id, accentColor: AUTO_FORMAT_STYLES[0].accentColor,
    detectTitle: false, detectSubheadings: false, detectQuotes: false, autoSignoff: false,
  });
  out['af/_options-off.blocks.json'] = JSON.stringify(off, null, 1);

  // ---- fixtures：真实数据 ----
  if (fixtures) {
    for (const ar of fixtures.archives || []) {
      out[`fixtures/archive-${ar.id}.html`] = renderArticleHtml(toBlocks(ar.blocks, 'b'), byId, { ...plainCtx, mode: ar.mode === 'xhs' ? 'xhs' : 'wechat' });
    }
    if (fixtures.state) {
      out['fixtures/state.html'] = renderArticleHtml(toBlocks(fixtures.state.blocks, 'b'), byId, { ...plainCtx, mode: fixtures.state.mode === 'xhs' ? 'xhs' : 'wechat' });
    }
  }
  return out;
}
