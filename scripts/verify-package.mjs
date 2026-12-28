#!/usr/bin/env node
// 题包完整性检查：四部分齐全、种子数量、关键文件。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const required = [
  'task/brief.md', 'task/R1.md', 'task/R2.md', 'task/R3.md',
  'contracts/openapi.yaml', 'contracts/error-codes.md', 'contracts/dates-and-kits.md',
  'workspace/jingxia_gear/package.json', 'workspace/jingxia_gear/db/reset.mjs',
  'mock_partner/server.mjs', 'mock_partner/data/call-sheets.json',
  'solution/apply.mjs', 'solution/files/lib/call-sheets.ts',
  'verifier/tests/api.test.ts', 'verifier/tests/ui.spec.ts', 'verifier/run_all.mjs',
  'provenance/AUTHORIZATION.md', 'provenance/SOURCES.md', 'provenance/DEPENDENCIES.md',
  'verification/ac1-package.txt', 'verification/ac2-clean-run.txt', 'verification/ac5-uniqueness.txt',
];
const missing = required.filter((f) => !fs.existsSync(path.join(root, f)));
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const counts = {
  gear: read('workspace/jingxia_gear/db/seed/gear.json').length,
  kits: read('workspace/jingxia_gear/db/seed/kits.json').length,
  directOrders: read('workspace/jingxia_gear/db/seed/direct-orders.json').length,
  maintenance: read('workspace/jingxia_gear/db/seed/maintenance.json').length,
  users: read('workspace/jingxia_gear/db/seed/users.json').length,
  callSheets: read('mock_partner/data/call-sheets.json').length,
};
const expect = { gear: 18, kits: 2, directOrders: 7, maintenance: 2, users: 4, callSheets: 11 };
const badCounts = Object.keys(expect).filter((k) => counts[k] !== expect[k]);
console.log(JSON.stringify({ missing, counts, badCounts }));
if (missing.length || badCounts.length) { console.error('PACKAGE CHECK FAIL'); process.exit(1); }
console.log('PACKAGE CHECK PASS');
