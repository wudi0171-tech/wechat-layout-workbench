import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import http from 'node:http';

const root = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.join(root, 'app');
const PORT = Number(process.env.PORT || 5230);
const url = `http://127.0.0.1:${PORT}`;
const noOpen = process.argv.includes('--no-open');

function ping() {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port: PORT, path: '/api/bootstrap', timeout: 1500 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

function openBrowser(targetUrl) {
  if (noOpen) return;
  try {
    let cmd, args;
    if (process.platform === 'win32') {
      cmd = 'cmd';
      args = ['/c', 'start', '', targetUrl];
    } else if (process.platform === 'darwin') {
      cmd = 'open';
      args = [targetUrl];
    } else {
      cmd = 'xdg-open';
      args = [targetUrl];
    }
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true });
    child.unref();
    console.log(`Opened ${targetUrl}`);
  } catch {
    console.log(`Please open ${targetUrl} in your browser.`);
  }
}

if (await ping()) {
  console.log(`Workbench server is already running at ${url}`);
  openBrowser(url);
  process.exit(0);
}

console.log('Starting InkPress Layout Workbench...');
const child = spawn(process.execPath, [path.join(appDir, 'server.mjs')], {
  cwd: appDir,
  stdio: 'inherit',
  env: { ...process.env, PORT: String(PORT) },
});

let ready = false;
for (let i = 0; i < 100; i += 1) {
  if (await ping()) { ready = true; break; }
  await new Promise((r) => setTimeout(r, 250));
}

if (ready) {
  console.log(`Workbench ready at ${url}`);
  openBrowser(url);
} else {
  console.log('Server startup timed out. Check logs above.');
}

child.on('exit', (code) => process.exit(code ?? 0));
process.on('SIGINT', () => child.kill('SIGINT'));
process.on('SIGTERM', () => child.kill('SIGTERM'));
