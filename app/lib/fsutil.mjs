// JSON 原子写 + 按文件串行写队列（A6）。
// 写法：先写同目录临时文件，再 rename 覆盖目标；写到一半崩溃时目标文件保持旧内容，不会出现半截 JSON。
// Windows 上 rename 覆盖已有文件在目标被占用（杀毒/索引）时可能报 EPERM/EBUSY/EACCES，退避重试；
// 重试仍失败才回退为直接写（不原子，但不丢本次保存），并在控制台告警。
import { promises as fs } from 'node:fs';
import path from 'node:path';

const queues = new Map(); // 绝对路径 -> 上一次写入的 Promise
const RETRY_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function writeOnce(file, data) {
  const dir = path.dirname(file);
  await fs.mkdir(dir, { recursive: true });
  const tmp = path.join(dir, `.${path.basename(file)}.${process.pid}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.tmp`);
  await fs.writeFile(tmp, data);
  let lastErr;
  for (let i = 0; i < 5; i += 1) {
    try {
      await fs.rename(tmp, file);
      return;
    } catch (err) {
      lastErr = err;
      if (!RETRY_CODES.has(err.code)) break;
      await sleep(20 * 2 ** i);
    }
  }
  try {
    await fs.writeFile(file, data);
    console.warn(`[fsutil] rename 失败（${lastErr?.code}），已回退为直接写：${file}`);
  } finally {
    await fs.rm(tmp, { force: true });
  }
}

/** 串行写入：同一文件的写入按调用顺序依次完成；不同文件互不阻塞。 */
export function writeFileAtomic(file, data) {
  const key = path.resolve(file);
  const prev = queues.get(key) || Promise.resolve();
  const next = prev.catch(() => {}).then(() => writeOnce(key, data));
  queues.set(key, next);
  next.finally(() => { if (queues.get(key) === next) queues.delete(key); }).catch(() => {});
  return next;
}

export function writeJsonAtomic(file, obj, space = 2) {
  return writeFileAtomic(file, JSON.stringify(obj, null, space));
}
