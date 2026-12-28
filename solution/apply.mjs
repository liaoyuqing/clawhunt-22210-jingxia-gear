#!/usr/bin/env node
// 把参考解补丁（solution/files 下的完整文件）覆盖到一个 workspace 副本上。
// 用法: node solution/apply.mjs <目标目录> [--from <workspace目录>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..');
const args = process.argv.slice(2);
const dest = args.find((a) => !a.startsWith('--'));
const fromIdx = args.indexOf('--from');
const src = fromIdx >= 0 ? args[fromIdx + 1] : path.join(repoRoot, 'workspace', 'jingxia_gear');

if (!dest) {
  console.error('用法: node solution/apply.mjs <目标目录> [--from <workspace目录>]');
  process.exit(2);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true, filter: (p) => !p.includes('node_modules') && !p.includes(path.sep + '.next') && !p.endsWith(path.sep + 'data') });
const filesRoot = path.join(here, 'files');
let count = 0;
function walk(rel) {
  for (const e of fs.readdirSync(path.join(filesRoot, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) walk(r);
    else {
      const out = path.join(dest, ...r.split('/'));
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.copyFileSync(path.join(filesRoot, ...r.split('/')), out);
      count += 1;
    }
  }
}
walk('');
console.log('applied ' + count + ' solution files to ' + dest);
