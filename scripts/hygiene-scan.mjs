import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skipDirs = new Set(['.git','node_modules','.next','data','.scratch','clean','artifacts','test-results','playwright-report']);
const exts = new Set(['.md','.ts','.tsx','.js','.mjs','.json','.yml','.yaml','.csv','.txt','.sql','.css']);
const patterns = [
  ['secret_key', /\bcph_[A-Za-z0-9]{8,}/],
  ['gh_token', /\bgh[pousr]_[A-Za-z0-9]{20,}/],
  ['auth_header', /Authorization:\s*Bearer\s+[A-Za-z0-9._-]+/i],
  ['loopback', /localhost|127\.0\.0\.1/],
  ['bare_ip', /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/],
  ['sha40', /\b[0-9a-f]{40}\b/],
  ['banned_word', /\b(?:TODO|FIXME|PLACEHOLDER)\b|待补充|待填写/],
  ['win_abs_path', /[A-Za-z]:\\\\/],
];
let count = 0; const hits = {}; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === 'hygiene-scan.txt' || e.name === 'hygiene-scan.mjs') continue; const p = path.join(d, e.name); if (e.isDirectory()) { if (!skipDirs.has(e.name)) walk(p); } else if (exts.has(path.extname(e.name).toLowerCase())) { count++; const t = fs.readFileSync(p, 'utf8'); for (const [name, re] of patterns) { const m = t.match(re); if (m) { (hits[name] ||= []).push(path.relative(root, p)); } } } } };
walk(root);
const lines = ['# hygiene scan of repo tree (' + count + ' files; excludes this report itself)', ''];
for (const [name] of patterns) lines.push(name + ': ' + ((hits[name] || []).length));
lines.push('', 'TOTAL ' + Object.values(hits).reduce((a, b) => a + b.length, 0));
if (Object.keys(hits).length) { for (const [k, v] of Object.entries(hits)) lines.push(k + ' -> ' + v.join(', ')); lines.push('HYGIENE FAIL'); } else lines.push('HYGIENE PASS');
const out = lines.join('\n') + '\n';
const outPath = path.join(root, 'verification', 'v2', 'hygiene-scan.txt');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, out);
console.log(out);
process.exit(Object.keys(hits).length ? 1 : 0);