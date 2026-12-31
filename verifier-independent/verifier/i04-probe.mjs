// I-04 focused probe: confirm idempotency same-key different-body behavior (independent reviewer)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const appDir = process.argv[2];
const mockDir = process.argv[3];
const port = Number(process.argv[4] || 3360);
const mockPort = Number(process.argv[5] || 4360);
const APP = 'http://[::1]:' + port, MOCK = 'http://[::1]:' + mockPort;
const dbPath = path.join(appDir, 'data', 'jingxia.db');
import { fileURLToPath } from 'node:url';
const out = fs.openSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'probe-services.log'), 'w');
const mock = spawn(process.execPath, ['server.mjs'], { cwd: mockDir, env: { ...process.env, MOCK_PARTNER_PORT: String(mockPort) }, stdio: ['ignore', out, out], detached: true });
await fetch(MOCK + '/_reset', { method: 'POST' }).catch(() => {});
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], { cwd: appDir, env: { ...process.env, JINGXIA_DB_PATH: dbPath, MOCK_PARTNER_URL: MOCK, NODE_ENV: 'production' }, stdio: ['ignore', out, out], detached: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitUp(u) { for (let i = 0; i < 120; i++) { try { const r = await fetch(u); if (r.status < 500) return true; } catch {} await sleep(300); } return false; }
const up1 = await waitUp(MOCK + '/_stats'); const up2 = await waitUp(APP + '/gear');
console.log('mockUp=' + up1 + ' appUp=' + up2);
async function login(u) { const r = await fetch(APP + '/api/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: u, loginCode: u === 'assistant-1' ? 'assist-1001' : u === 'keeper-1' ? 'keeper-2001' : u === 'keeper-2' ? 'keeper-2002' : 'viewer-3001' }) }); return { status: r.status, cookie: (r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie')]).join('; ').split(';')[0] }; }
const as = await login('assistant-1'); const k1 = await login('keeper-1');
console.log('login as', as.status, 'k1', k1.status);
async function call(method, p, cookie, key, body) { const h = { cookie }; if (key) h['idempotency-key'] = key; if (body !== undefined) h['content-type'] = 'application/json'; const r = await fetch(APP + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); let j = await r.text(); try { j = JSON.parse(j); } catch {} return { status: r.status, json: j }; }
const s = await call('POST', '/api/v1/shoots/sync', as.cookie); console.log('sync sync=' + s.status + ' ' + JSON.stringify(s.json));
const d = await call('POST', '/api/v1/reservations', as.cookie, 'probe-draft-1', { sheetId: 'PK-006' }); console.log('draft status=' + d.status + ' id=' + (d.json?.reservation?.id)); const rid = d.json?.reservation?.id;
const c1 = await call('POST', '/api/v1/reservations/' + rid + '/confirm', k1.cookie, 'probe-conf-1', { note: 'first' }); console.log('confirm bodyA -> ' + c1.status + ' status=' + c1.json?.reservation?.status + ' err=' + JSON.stringify(c1.json?.error));
const c2 = await call('POST', '/api/v1/reservations/' + rid + '/confirm', k1.cookie, 'probe-conf-1', { note: 'second', force: true }); console.log('confirm bodyB diff -> ' + c2.status + ' status=' + c2.json?.reservation?.status + ' err=' + JSON.stringify(c2.json?.error));
const c3 = await call('POST', '/api/v1/reservations/' + rid + '/confirm', k1.cookie, 'probe-conf-1', { note: 'first' }); console.log('confirm bodyA again -> ' + c3.status + ' status=' + c3.json?.reservation?.status + ' err=' + JSON.stringify(c3.json?.error));
// draft endpoint body-diff control
const d1 = await call('POST', '/api/v1/reservations', as.cookie, 'probe-draft-2', { sheetId: 'PK-007' }); console.log('draft2 A -> ' + d1.status + ' id=' + d1.json?.reservation?.id);
const d2 = await call('POST', '/api/v1/reservations', as.cookie, 'probe-draft-2', { sheetId: 'PK-008' }); console.log('draft2 B diff -> ' + d2.status + ' err=' + JSON.stringify(d2.json?.error));
// confirm: same key same body re-send on a fresh reservation, then diff key
const d3 = await call('POST', '/api/v1/reservations', as.cookie, 'probe-draft-3', { sheetId: 'PK-009' }); const r3 = d3.json?.reservation?.id;
const e1 = await call('POST', '/api/v1/reservations/' + r3 + '/confirm', k1.cookie, 'probe-conf-3', { a: 1 }); console.log('fresh confirm {a:1} -> ' + e1.status);
const e2 = await call('POST', '/api/v1/reservations/' + r3 + '/confirm', k1.cookie, 'probe-conf-3', { a: 2 }); console.log('same key {a:2} -> ' + e2.status + ' err=' + JSON.stringify(e2.json?.error));
const e3 = await call('POST', '/api/v1/reservations/' + r3 + '/confirm', k1.cookie, 'probe-conf-4', { a: 1 }); console.log('diff key same body -> ' + e3.status + ' err=' + JSON.stringify(e3.json?.error));
try { process.kill(app.pid); process.kill(mock.pid); } catch {}
try { const { execFileSync } = await import('node:child_process'); execFileSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' }); execFileSync('taskkill', ['/PID', String(mock.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
process.exit(0);