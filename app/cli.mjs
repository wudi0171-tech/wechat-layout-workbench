#!/usr/bin/env node
// D3 CLI：参数解析 + 按扩展名分发导入器 + 同构引擎渲染 + lint / components / themes。
// 素材经 Store(root, 临时 DATA_DIR) 解析，本地文件读成 data URI 内嵌；不碰真实 app/data。
// 退出码：0 成功 / 1 输入错误 / 2 IO 失败 / 4 内部错误。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aiComponents, templates } from './lib/ai-library.mjs';
import { Store } from './lib/store.mjs';
import { buildLibrary } from './lib/seed.mjs';
import { lintHtml, lintBlocks, summarize } from './features/lint/index.mjs';
import { fromMarkdown, fromArticleJson, ImportError } from './features/import/index.mjs';
import { collectAssetIds, buildDataUriMap, renderImportedDoc } from './features/render/pipeline.mjs';

const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(APP_DIR, '..');
const COMPONENTS_BY_ID = new Map(aiComponents.map((c) => [c.id, c]));
const THEME_IDS = new Set(templates.map((t) => t.id));

export const EXIT = { OK: 0, INPUT: 1, IO: 2, INTERNAL: 4 };
const MODES = new Set(['wechat', 'xhs']);

const USAGE = `用法：
  node app/cli.mjs render <file.md|.json|.txt> [--theme <id>] [--mode wechat|xhs] [--out out.html] [--json]
  node app/cli.mjs lint <file.md|.json|.txt|.html> [--mode wechat|xhs] [--json]
  node app/cli.mjs components [--json]
  node app/cli.mjs themes [--json]

退出码：0 成功 / 1 输入错误 / 2 IO 失败 / 4 内部错误`;

class CliError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function parseArgs(argv) {
  const args = { _: [], json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      args._.push(token);
      continue;
    }
    const eq = token.indexOf('=');
    const key = eq >= 0 ? token.slice(2, eq) : token.slice(2);
    if (key === 'json' && eq < 0) {
      args.json = true;
      continue;
    }
    if (!['mode', 'theme', 'out'].includes(key)) throw new CliError(EXIT.INPUT, `未知参数 --${key}`);
    const value = eq >= 0 ? token.slice(eq + 1) : argv[++i];
    if (value === undefined || value === '' || value.startsWith('--')) throw new CliError(EXIT.INPUT, `--${key} 缺少值`);
    args[key] = value;
  }
  return args;
}

function resolveMode(args) {
  const mode = args.mode || 'wechat';
  if (!MODES.has(mode)) throw new CliError(EXIT.INPUT, `--mode 只支持 wechat 或 xhs，收到：${mode}`);
  return mode;
}

function readInput(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (e) {
    throw new CliError(EXIT.IO, `读取失败：${file}（${e.code || e.message}）`);
  }
}

function importByExtension(file, text, mode) {
  const ext = path.extname(file).toLowerCase();
  if (['.md', '.markdown', '.txt'].includes(ext)) return fromMarkdown(text, { mode });
  if (ext === '.json') return fromArticleJson(text, { mode });
  throw new CliError(EXIT.INPUT, `不支持的扩展名 ${ext || '(无)'}；支持 .md/.markdown/.txt/.json`);
}

async function withAssetContext(fn) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx-cli-'));
  try {
    const store = await new Store(ROOT, dataDir).init();
    const library = buildLibrary(store.assets);
    const assetsById = new Map(store.assets.map((a) => [a.id, a]));
    return await fn({ store, assetsById, chapterIndex: library.chapterIndex || [] });
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

function printIssues(issues) {
  const errors = issues.filter((i) => i.level === 'error').length;
  const warns = issues.length - errors;
  process.stdout.write(`\n${issues.length} 个问题（${errors} error / ${warns} warn）\n`);
  for (const issue of issues) {
    const at = issue.blockIndex === undefined ? '' : ` block ${issue.blockIndex}`;
    process.stdout.write(`  ${issue.level.toUpperCase()} [${issue.rule}]${at}: ${issue.message}\n`);
  }
}

function printSummary(summary) {
  const parts = [
    summary.blocks !== undefined ? `块 ${summary.blocks}` : null,
    `字 ${summary.textChars}`,
    `图 ${summary.images}`,
    `SVG ${summary.svgs}`,
    `SMIL ${summary.smil}`,
    summary.readingMinutes ? `约 ${summary.readingMinutes} 分钟` : null,
  ].filter(Boolean);
  process.stdout.write(`摘要：${parts.join(' · ')}\n`);
}

function outputLint(args, file, mode, issues, summary) {
  if (args.json) {
    process.stdout.write(JSON.stringify({ file, mode, issues, summary }, null, 2) + '\n');
  } else {
    printIssues(issues);
    printSummary(summary);
  }
  process.exitCode = EXIT.OK;
}

async function cmdLint(args) {
  const file = args._[0];
  if (!file) throw new CliError(EXIT.INPUT, 'lint 需要文件参数\n' + USAGE);
  const mode = resolveMode(args);
  const text = readInput(file);
  const ext = path.extname(file).toLowerCase();

  if (['.html', '.htm'].includes(ext)) {
    if (!text.trim()) throw new CliError(EXIT.INPUT, '空稿：没有可体检的 HTML');
    outputLint(args, file, mode, lintHtml(text, { mode }), summarize(text));
    return;
  }

  const imported = importByExtension(file, text, mode);
  await withAssetContext(async ({ assetsById, chapterIndex }) => {
    const { html, blocks: rendered } = renderImportedDoc(imported.blocks, {
      componentsById: COMPONENTS_BY_ID, assetsById, chapterIndex, mode, dataUriMap: null,
    });
    const issues = lintBlocks(rendered, { mode, blocks: imported.blocks }, { mode, assetsById });
    outputLint(args, file, mode, issues, { blocks: imported.blocks.length, ...summarize(html) });
  });
}

async function cmdRender(args) {
  const file = args._[0];
  if (!file) throw new CliError(EXIT.INPUT, 'render 需要文件参数\n' + USAGE);
  const mode = resolveMode(args);
  const theme = args.theme || '';
  // 主题应用依赖 A2 主题表（m1b）；阶段 2 只校验 id 并写进摘要。
  if (theme && !THEME_IDS.has(theme)) throw new CliError(EXIT.INPUT, `未知主题：${theme}（用 themes 查看）`);
  if (args.json && !args.out) throw new CliError(EXIT.INPUT, '--json 需要配合 --out 输出 HTML');

  const text = readInput(file);
  const imported = importByExtension(file, text, mode);

  await withAssetContext(async ({ store, assetsById, chapterIndex }) => {
    const ids = collectAssetIds(imported.blocks, { componentsById: COMPONENTS_BY_ID, assetsById, chapterIndex });
    const { dataUriMap, warnings } = buildDataUriMap(ids, {
      resolveMedia: (id) => store.resolveMedia(id),
      readFile: (abs) => fs.readFileSync(abs),
    });
    for (const warning of warnings) process.stderr.write(`警告：${warning}\n`);

    const { html } = renderImportedDoc(imported.blocks, {
      componentsById: COMPONENTS_BY_ID, assetsById, chapterIndex, mode, dataUriMap,
    });

    if (args.out) {
      try {
        fs.writeFileSync(args.out, html);
      } catch (e) {
        throw new CliError(EXIT.IO, `写入失败：${args.out}（${e.code || e.message}）`);
      }
      if (!args.json) {
        process.stdout.write(`已写入 ${args.out}（${imported.blocks.length} 块 · ${html.length} 字符 · ${warnings.length} 警告）\n`);
      }
    } else {
      process.stdout.write(html + '\n');
    }

    if (args.json) {
      const summary = {
        file, theme, mode, blocks: imported.blocks.length,
        htmlChars: html.length, bytes: Buffer.byteLength(html, 'utf8'),
        out: args.out || null, warnings,
      };
      process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
    }
    process.exitCode = EXIT.OK;
  });
}

function cmdComponents(args) {
  const list = aiComponents.map((c) => ({
    id: c.id,
    name: c.name,
    categoryId: c.categoryId || '',
    params: (c.params || []).map((p) => p.key),
    variants: (c.variants || []).length,
    xhs: Boolean(c.xhsTemplate),
  }));
  if (args.json) {
    process.stdout.write(JSON.stringify(list, null, 2) + '\n');
  } else {
    for (const c of list) process.stdout.write(`${c.id}\t${c.name}\t${c.categoryId}\tparams:${c.params.length}\n`);
  }
  process.exitCode = EXIT.OK;
}

function cmdThemes(args) {
  const list = templates.map((t) => ({ id: t.id, name: t.name, style: t.style || '', blocks: (t.blocks || []).length }));
  if (args.json) {
    process.stdout.write(JSON.stringify(list, null, 2) + '\n');
  } else {
    for (const t of list) process.stdout.write(`${t.id}\t${t.name}\t${t.style}\t${t.blocks} 块\n`);
  }
  process.exitCode = EXIT.OK;
}

export async function main(argv) {
  const [command, ...rest] = argv;
  if (!command) throw new CliError(EXIT.INPUT, USAGE);
  const args = parseArgs(rest);
  switch (command) {
    case 'render':
      return cmdRender(args);
    case 'lint':
      return cmdLint(args);
    case 'components':
      return cmdComponents(args);
    case 'themes':
      return cmdThemes(args);
    default:
      throw new CliError(EXIT.INPUT, `未知命令：${command}\n${USAGE}`);
  }
}

export function handleError(error) {
  if (error instanceof CliError) {
    process.stderr.write(error.message + '\n');
    process.exitCode = error.code;
  } else if (error instanceof ImportError) {
    process.stderr.write(error.message + '\n');
    process.exitCode = EXIT.INPUT;
  } else {
    process.stderr.write(`内部错误：${error?.stack || error}\n`);
    process.exitCode = EXIT.INTERNAL;
  }
}

const isDirectRun = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main(process.argv.slice(2)).catch(handleError);
}