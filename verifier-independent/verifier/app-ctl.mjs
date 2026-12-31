// 被测应用进程控制（仅用于独立复核套件：启停/重置黑盒应用）
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
function arg(name, dflt) { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : dflt; }
const appDir = arg('app', '');
const port = Number(arg('port', '3330'));
const dbPath = arg('db', path.join(appDir, 'data', 'jingxia.db'));
const mockUrl = arg('mock', 'http://[::1]:4330');
const pidFile = arg('pidfile', path.join(here, '.run', 'app-' + port + '.pid'));

function killByPort(p) {
  let out = '';
  try { out = execFileSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' }); } catch { /* ignore */ }
  const pids = new Set();
  for (const line of out.split(/\r?\n/)) {
    const m = line.trim().match(/^TCP\s+\S+:(\d+)\s+\S+:(\d+)?\s+LISTENING\s+(\d+)$/i);
    if (m && Number(m[1]) === p) pids.add(Number(m[3]));
  }
  if (fs.existsSync(pidFile)) { try { const j = JSON.parse(fs.readFileSync(pidFile, 'utf8')); if (j.pid) pids.add(Number(j.pid)); } catch {} }
  for (const pid of pids) { try { execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); } catch {} }
  return [...pids];
}
async function waitUp(url, ms) { const t0 = Date.now(); for (;;) { try { const r = await fetch(url); if (r.status < 500) return true; } catch {} if (Date.now() - t0 > ms) return false; await new Promise(r => setTimeout(r, 300)); } }

async function start() {
  fs.mkdirSync(path.dirname(pidFile), { recursive: true });
  const logDir = arg('logdir', path.join(here, '.run'));
  fs.mkdirSync(logDir, { recursive: true });
  const out = fs.openSync(path.join(logDir, 'app-' + port + '.out.log'), 'a');
  const err = fs.openSync(path.join(logDir, 'app-' + port + '.err.log'), 'a');
  const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], {
    cwd: appDir, detached: true, stdio: ['ignore', out, err],
    env: { ...process.env, JINGXIA_DB_PATH: dbPath, MOCK_PARTNER_URL: mockUrl, NODE_ENV: 'production' },
  });
  child.unref();
  fs.writeFileSync(pidFile, JSON.stringify({ pid: child.pid, port, appDir }));
  const up = await waitUp('http://[::1]:' + port + '/gear', 40000);
  if (!up) { console.error('app failed to start on port ' + port); process.exit(3); }
  console.log(JSON.stringify({ started: true, pid: child.pid, port }));
}
async function stop() { const k = killByPort(port); await new Promise(r => setTimeout(r, 700)); console.log(JSON.stringify({ stopped: k, port })); }
async function resetDb() {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const out = execFileSync(process.execPath, [path.join(appDir, 'db', 'reset.mjs')], { env: { ...process.env, JINGXIA_DB_PATH: dbPath }, encoding: 'utf8' });
  console.log(out.trim());
}

const cmd = process.argv[2];
if (cmd === 'start') await start();
else if (cmd === 'stop') await stop();
else if (cmd === 'reset-db') await resetDb();
else if (cmd === 'restart') { killByPort(port); await new Promise(r => setTimeout(r, 800)); try { resetDb(); } catch (e) { console.error(String(e)); } await start(); }
else if (cmd === 'stop-reset-start') { killByPort(port); await new Promise(r => setTimeout(r, 800)); await resetDb(); await start(); }
else { console.error('usage: app-ctl.mjs start|stop|reset-db|restart|stop-reset-start'); process.exit(2); }
