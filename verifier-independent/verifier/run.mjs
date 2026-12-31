#!/usr/bin/env node
// 独立验收套件运行器（reviewer-22210 自写）
// 用法：node run.mjs [--app <dir>] [--port 3330] [--mock-port 4330] [--mock-dir <dir>] [--label ref|initial|<name>] [--logdir <dir>]
// 流程：重置 DB → 起 mock_partner → 起 Next 应用（黑盒）→ vitest API 套件 → playwright UI 套件 → 收尾杀子进程
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const params = process.argv.slice(2);
function arg(name, dflt) { const i = params.indexOf('--' + name); return i >= 0 ? params[i + 1] : dflt; }
const label = arg('label', 'run');
const appDir = path.resolve(arg('app', path.join(here, '..', 'prep', 'solution-app')));
const mockDir = path.resolve(arg('mock-dir', path.join(here, '..', 'prep', 'mock_partner')));
const port = Number(arg('port', '3330'));
const mockPort = Number(arg('mock-port', '4330'));
const logDir = path.resolve(arg('logdir', path.join(here, '..', 'logs')));
fs.mkdirSync(logDir, { recursive: true });
const tmpDir = path.join(here, '.run'); fs.mkdirSync(tmpDir, { recursive: true });
const DB_PATH = path.join(appDir, 'data', 'jingxia.db');
const APP_URL = 'http://[::1]:' + port;
const MOCK_URL = 'http://[::1]:' + mockPort;
const stamp = new Date().toISOString();
const actions = [];

function clean(s) { return String(s).replace(/\\/g, '/'); }
function record(name, cmd, output, exitCode) {
  const header = '### CMD: ' + cmd + '\n### START: ' + new Date().toISOString() + '\n### EXIT CODE: ' + exitCode + '\n';
  fs.writeFileSync(path.join(logDir, name), sanitize(header + output));
  actions.push({ name, cmd, exit: exitCode, file: name });
}
function stripAnsi(s) { return s.replace(/\x1b\[[0-9;]*m/g, ''); }
const REVIEW_ROOT = path.resolve(here, '..');
const PARENT_ROOT = path.resolve(here, '..', '..');
function sanitize(s) {
  let out = String(s);
  const pairs = [[appDir, '<app>'], [mockDir, '<mock>'], [here, '<verifier>'], [REVIEW_ROOT, '<review>'], [PARENT_ROOT, '<workspace>'], [process.execPath, 'node']];
  for (const [from, to] of pairs) {
    for (const variant of [from, from.replace(/\\/g, '/'), from.replace(/\\/g, '\\\\')]) {
      if (!variant) continue;
      out = out.split(variant).join(to);
    }
  }
  out = out.replace(/[A-Za-z]:[\\\\/][^\s'\"\n]*?Clawhunt-4[^\s'\"\n]*/g, '<workspace>');
  return out;
}

const children = [];
function startMock() {
  const out = fs.openSync(path.join(tmpDir, 'mock-' + mockPort + '.out.log'), 'w');
  const err = fs.openSync(path.join(tmpDir, 'mock-' + mockPort + '.err.log'), 'w');
  const c = spawn(process.execPath, ['server.mjs'], { cwd: mockDir, detached: true, stdio: ['ignore', out, err], env: { ...process.env, MOCK_PARTNER_PORT: String(mockPort) } });
  c.unref(); children.push({ name: 'mock', pid: c.pid });
  return c;
}
function startApp() {
  const out = fs.openSync(path.join(tmpDir, 'app-' + port + '.out.log'), 'w');
  const err = fs.openSync(path.join(tmpDir, 'app-' + port + '.err.log'), 'w');
  const c = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], {
    cwd: appDir, detached: true, stdio: ['ignore', out, err],
    env: { ...process.env, JINGXIA_DB_PATH: DB_PATH, MOCK_PARTNER_URL: MOCK_URL, NODE_ENV: 'production' },
  });
  c.unref(); children.push({ name: 'app', pid: c.pid });
  return c;
}
function killAll() {
  for (const ch of children.reverse()) {
    try { execFileSync('taskkill', ['/PID', String(ch.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
  }
  // 清理占端口的残留（仅占本 runner 指定端口的进程）
  for (const p of [port, mockPort]) {
    try {
      const out = execFileSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' });
      for (const line of out.split(/\r?\n/)) {
        const m = line.trim().match(/^TCP\s+\S+:(\d+)\s+\S+:(\d+)?\s+LISTENING\s+(\d+)$/i);
        if (m && Number(m[1]) === p) { try { execFileSync('taskkill', ['/PID', m[3], '/T', '/F'], { stdio: 'ignore' }); } catch {} }
      }
    } catch {}
  }
}
async function waitHttp(url, ms) {
  const t0 = Date.now();
  for (;;) {
    try { const r = await fetch(url); if (r.status < 500) return true; } catch {}
    if (Date.now() - t0 > ms) return false;
    await new Promise(r => setTimeout(r, 300));
  }
}

function runStep(name, cmd, args, env, timeoutMs) {
  console.log('\n>>> ' + name + ': ' + clean(cmd) + ' ' + args.join(' '));
  const t0 = Date.now();
  let out = '', code = -1;
  try {
    const r = spawnSync(cmd, args, { cwd: here, env: { ...process.env, ...env }, timeout: timeoutMs, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: false });
    out = (r.stdout || '') + (r.stderr ? '\n' + r.stderr : '');
    code = r.status == null ? -1 : r.status;
  } catch (e) { out = String(e); code = -1; }
  out = sanitize(stripAnsi(out));
  const dur = ((Date.now() - t0) / 1000).toFixed(1);
  console.log('<<< ' + name + ' exit=' + code + ' (' + dur + 's)');
  record(name + '.log', sanitize(clean(cmd) + ' ' + args.join(' ')), '### ORIGINAL STDOUT+STDERR\n' + out, code);
  return { code, out };
}
function spawnSyncCapture(cmd, args, opts) {
  const r = spawnSync(cmd, args, { cwd: here, ...opts, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: false });
  return { output: stripAnsi((r.stdout || '') + (r.stderr ? '\n' + r.stderr : '')), code: r.status == null ? -1 : r.status };
}

// ---------- 主流程 ----------
let refApiCode = -1, refUiCode = -1;
try {
  // 0) 端口清理
  killAll();
  // 1) 重置 DB
  const r0 = spawnSyncCapture(process.execPath, [path.join(appDir, 'db', 'reset.mjs')], { cwd: here, env: { ...process.env, JINGXIA_DB_PATH: DB_PATH }, timeoutMs: 60000 });
  console.log('db reset exit=' + r0.code + ' out=' + r0.output.trim());
  record(label + '-db-reset.log', 'node <app>/db/reset.mjs', r0.output, r0.code);
  // 2) 起 mock
  startMock();
  const mockUp = await waitHttp(MOCK_URL + '/_stats', 15000);
  console.log('mock up=' + mockUp);
  // 3) 重置 mock
  await fetch(MOCK_URL + '/_reset', { method: 'POST' });
  // 4) 起 app
  startApp();
  const appUp = await waitHttp(APP_URL + '/gear', 40000);
  console.log('app up=' + appUp);
  if (!appUp || !mockUp) throw new Error('service not up');
  // 5) API 套件
  const apiRes = runStep(label + '-api', process.execPath, [path.join(here, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--reporter=verbose'], {
    APP_URL, MOCK_URL, APP_DIR: appDir, JINGXIA_DB_PATH: DB_PATH, MOCK_DATA_DIR: mockDir, APP_PORT: String(port), APP_CTL: path.join(here, 'app-ctl.mjs'),
  }, 480000);
  refApiCode = apiRes.code;
  // 6) UI 套件
  const uiRes = runStep(label + '-ui', process.execPath, [path.join(here, 'node_modules', '@playwright', 'test', 'cli.js'), 'test', '--reporter=list'], {
    APP_URL, MOCK_URL, APP_DIR: appDir, JINGXIA_DB_PATH: DB_PATH, MOCK_DATA_DIR: mockDir, APP_PORT: String(port), APP_CTL: path.join(here, 'app-ctl.mjs'),
  }, 480000);
  refUiCode = uiRes.code;
} catch (e) {
  console.error('runner error: ' + (e && e.stack || e));
} finally {
  killAll();
}
// 7) 结果汇总：从 vitest / playright 日志里解析 passed/failed 数
function parseCounts(text, kind) {
  const t = stripAnsi(text);
  let passed = 0, failed = 0;
  if (kind === 'api') {
    const m = t.match(/Tests\s+(?:([\d]+) failed \| )?(?:([\d]+) passed)?(?: \(([\d]+)\))?/);
    // 见到 "Tests  3 failed | 40 passed (43)" 这类汇总行
    for (const line of t.split(/\n/)) {
      const mm = line.match(/^\s*Tests\s+(.+)$/);
      if (mm) {
        const f = mm[1].match(/(\d+)\s+failed/); const p = mm[1].match(/(\d+)\s+passed/);
        if (f || p) { failed = f ? Number(f[1]) : 0; passed = p ? Number(p[1]) : 0; break; }
      }
    }
  } else {
    for (const line of t.split(/\n/)) {
      const mm = line.match(/^\s*(\d+)\s+passed(?:\s*\(|\s*$)/); const ff = line.match(/^\s*(\d+)\s+failed(?:\s*\(|\s*$)/);
      if (mm) passed = Number(mm[1]);
      if (ff) failed = Number(ff[1]);
    }
  }
  return { passed, failed };
}
const apiLog = fs.existsSync(path.join(logDir, label + '-api.log')) ? fs.readFileSync(path.join(logDir, label + '-api.log'), 'utf8') : '';
const uiLog = fs.existsSync(path.join(logDir, label + '-ui.log')) ? fs.readFileSync(path.join(logDir, label + '-ui.log'), 'utf8') : '';
const apiCounts = parseCounts(apiLog, 'api');
const uiCounts = parseCounts(uiLog, 'ui');
const summary = {
  label, run_at: stamp, app: clean(appDir).replace(/^.*\/prep\//, '<prep>/'), ports: { app: port, mock: mockPort },
  api: { exit: refApiCode, ...apiCounts }, ui: { exit: refUiCode, ...uiCounts },
  passed: apiCounts.passed + uiCounts.passed, failed: apiCounts.failed + uiCounts.failed, actions,
};
fs.writeFileSync(path.join(logDir, label + '-summary.json'), JSON.stringify(summary, null, 2));
console.log('\n=== SUMMARY ' + label + ' ===');
console.log(JSON.stringify(summary, null, 2));
process.exit((refApiCode === 0 && refUiCode === 0) ? 0 : 1);