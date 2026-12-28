#!/usr/bin/env node
// 拍板 拍摄通告 API 模拟器（虚构）。
// 启动：node mock_partner/server.mjs（端口由 MOCK_PARTNER_PORT 指定，默认 4310）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.join(here, 'data', 'call-sheets.json');
const PORT = Number(process.env.MOCK_PARTNER_PORT || 4310);
const PAGE_SIZE = 6;

let state = load();

function load() {
  return {
    sheets: JSON.parse(fs.readFileSync(dataFile, 'utf8')),
    throttleNext: 0,
    throttleEvery: 0,
    calls: 0,
    log: [],
    replayOld: {}
  };
}

function send(res, status, body, headers = {}) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve) => {
    let buf = '';
    req.on('data', (c) => (buf += c));
    req.on('end', () => { try { resolve(JSON.parse(buf || '{}')); } catch { resolve({}); } });
  });
}

function pageOf(cursor) {
  let offset = 0;
  if (cursor) {
    try { offset = Number(Buffer.from(cursor, 'base64url').toString('utf8').split(':')[1] || 0); } catch { offset = 0; }
  }
  const out = state.sheets.slice(offset, offset + PAGE_SIZE).map((s) => {
    const r = state.replayOld[s.sheetId];
    if (r) return r;
    return s;
  });
  const next = offset + PAGE_SIZE < state.sheets.length ? Buffer.from('cursor:' + (offset + PAGE_SIZE)).toString('base64url') : null;
  return { items: out, nextCursor: next };
}

function html(title, body) {
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>' + title + '</title><style>body{font-family:system-ui;margin:24px}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:4px 8px}</style></head><body>' + body + '</body></html>';
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  if (p === '/v1/call-sheets' && req.method === 'GET') {
    state.calls += 1;
    if (state.throttleNext > 0) {
      state.throttleNext -= 1;
      state.log.push({ t: Date.now(), path: p, status: 429 });
      return send(res, 429, { error: { code: 'RATE_LIMITED', message: '稍后再试' } }, { 'Retry-After': '1' });
    }
    if (state.throttleEvery > 0 && state.calls % state.throttleEvery === 0) {
      state.log.push({ t: Date.now(), path: p, status: 429 });
      return send(res, 429, { error: { code: 'RATE_LIMITED', message: '稍后再试' } }, { 'Retry-After': '1' });
    }
    const out = pageOf(url.searchParams.get('cursor') || '');
    state.log.push({ t: Date.now(), path: p, status: 200, cursor: url.searchParams.get('cursor') || null, n: out.items.length });
    return send(res, 200, out);
  }

  if (p === '/' && req.method === 'GET') {
    const rows = state.sheets.map((s) => '<tr><td>' + s.sheetId + '</td><td>' + s.title + '</td><td>' + s.shootOn + '</td><td>' + s.revision + '</td><td>' + s.status + '</td></tr>').join('');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(html('拍板模拟器', '<h1>拍板 · 拍摄通告模拟器</h1><p>共 ' + state.sheets.length + ' 条，每页 ' + PAGE_SIZE + ' 条。</p><table><tr><th>sheetId</th><th>标题</th><th>shootOn</th><th>revision</th><th>status</th></tr>' + rows + '</table><p><a href="/control">进入控制台</a></p>'));
  }

  if (p === '/control' && req.method === 'GET') {
    return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }), res.end(html('拍板模拟器控制台', '<h1>拍板模拟器 · 控制台</h1><p>用 POST JSON 调控制接口：/_control/reschedule、/_control/cancel、/_control/throttle、/_control/replay-old、/_reset、/_stats。</p><p>控制台页面用于触发改期（同一 sheetId 高 revision）、取消（status=cancelled）、限流（429 + Retry-After）与乱序（回放旧 revision）。</p>'));
  }

  if (p === '/_stats' && req.method === 'GET') return send(res, 200, { calls: state.calls, log: state.log, throttleNext: state.throttleNext, throttleEvery: state.throttleEvery });

  if (p === '/_reset' && req.method === 'POST') { state = load(); return send(res, 200, { ok: true }); }

  if (p === '/_control/throttle' && req.method === 'POST') {
    const b = await readBody(req);
    if (typeof b.next === 'number') state.throttleNext = b.next;
    if (typeof b.every === 'number') state.throttleEvery = b.every;
    return send(res, 200, { ok: true, throttleNext: state.throttleNext, throttleEvery: state.throttleEvery });
  }

  if (p === '/_control/reschedule' && req.method === 'POST') {
    const b = await readBody(req);
    const s = state.sheets.find((x) => x.sheetId === b.sheetId);
    if (!s) return send(res, 404, { error: { code: 'NOT_FOUND' } });
    s.revision = b.revision ?? s.revision + 1;
    for (const k of ['title', 'shootOn', 'loadInAt', 'returnAt', 'needs', 'status']) if (b[k] !== undefined) s[k] = b[k];
    return send(res, 200, { ok: true, sheet: s });
  }

  if (p === '/_control/cancel' && req.method === 'POST') {
    const b = await readBody(req);
    const s = state.sheets.find((x) => x.sheetId === b.sheetId);
    if (!s) return send(res, 404, { error: { code: 'NOT_FOUND' } });
    s.status = 'cancelled';
    s.revision = (b.revision ?? s.revision) + 1;
    return send(res, 200, { ok: true, sheet: s });
  }

  if (p === '/_control/replay-old' && req.method === 'POST') {
    const b = await readBody(req);
    const s = state.sheets.find((x) => x.sheetId === b.sheetId);
    if (!s) return send(res, 404, { error: { code: 'NOT_FOUND' } });
    state.replayOld[s.sheetId] = { ...s, revision: Math.max(1, s.revision - 1) };
    return send(res, 200, { ok: true });
  }

  if (p === '/_control/replay-clear' && req.method === 'POST') { state.replayOld = {}; return send(res, 200, { ok: true }); }

  send(res, 404, { error: { code: 'NOT_FOUND', message: p } });
});

server.listen(PORT, () => { console.log('mock_partner listening on port ' + PORT); });
