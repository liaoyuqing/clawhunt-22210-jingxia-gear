#!/usr/bin/env node
// verifier runner: 起 mock_partner 与 Next 应用（已应用参考解的目录），跑 Vitest 与 Playwright。
// 用法: node verifier/run_all.mjs --app <已应用参考解并构建好的目录>
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const appIdx = args.indexOf('--app');
const appDir = appIdx >= 0 ? path.resolve(args[appIdx + 1]) : path.resolve(here, '..', '.scratch', 'soltest');
const APP_PORT = Number(process.env.VERIFY_APP_PORT || 3310);
const PARTNER_PORT = Number(process.env.VERIFY_PARTNER_PORT || 4310);

function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }
async function waitFor(url, tries = 90) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.status < 500) return true; } catch {}
    await wait(500);
  }
  return false;
}

const dbReset = spawnSync(process.execPath, [path.join(appDir, 'db', 'reset.mjs')], { cwd: appDir, env: { ...process.env, JINGXIA_DB_PATH: path.join(appDir, 'data', 'jingxia.db') }, stdio: 'inherit' });
if (dbReset.status !== 0) { console.error('db reset failed ' + dbReset.status); process.exit(1); }

const partner = spawn(process.execPath, [path.join(here, '..', 'mock_partner', 'server.mjs')], { env: { ...process.env, MOCK_PARTNER_PORT: String(PARTNER_PORT) }, stdio: 'pipe' });
const nextBin = path.join(appDir, 'node_modules', 'next', 'dist', 'bin', 'next');
const next = spawn(process.execPath, [nextBin, 'start', '-p', String(APP_PORT)], { cwd: appDir, env: { ...process.env, JINGXIA_DB_PATH: path.join(appDir, 'data', 'jingxia.db'), MOCK_PARTNER_URL: 'http://[::1]:' + PARTNER_PORT }, stdio: 'pipe' });

try {
  const ok1 = await waitFor('http://[::1]:' + PARTNER_PORT + '/_stats');
  const ok2 = await waitFor('http://[::1]:' + APP_PORT + '/gear');
  if (!ok1 || !ok2) throw new Error('servers not ready ' + JSON.stringify({ ok1, ok2 }));
  const env = { ...process.env, VERIFY_BASE_URL: 'http://[::1]:' + APP_PORT, MOCK_PARTNER_URL: 'http://[::1]:' + PARTNER_PORT };
  // UI 套件先跑（只读、依赖干净种子状态），再跑会改状态的 API 套件
  const pw = spawnSync(process.execPath, [path.join(here, 'node_modules', '@playwright', 'test', 'cli.js'), 'test', '--config', path.join(here, 'playwright.config.ts')], { cwd: here, env, stdio: 'inherit' });
  const vit = spawnSync(process.execPath, [path.join(here, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--config', path.join(here, 'vitest.config.ts')], { cwd: here, env, stdio: 'inherit' });
  console.log('VERIFIER ui exit=' + pw.status + ' api exit=' + vit.status);
  process.exitCode = (vit.status === 0 && pw.status === 0) ? 0 : 1;
} finally {
  partner.kill(); next.kill();
}
