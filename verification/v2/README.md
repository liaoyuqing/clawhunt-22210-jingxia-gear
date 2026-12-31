# verification/v2 · 本轮返修（V2）干净环境复跑证据

环境：Windows、Node v22.22.2、npm 11.12.1、Playwright Chromium headless、Asia/Shanghai。复跑目录为从仓库 `repo/` 干净复制出的 `v2-clean-final`（排除 node_modules/.next/data/.git），非交付工作区缓存；日志中本机路径折叠为 `<workspace>`/`<app>`/`<node>`，不改数字、耗时、退出码。

| 文件 | 命令（在干净目录） | 结果 |
| --- | --- | --- |
| `clean-rerun.log` | 初始 workspace：`npm ci` / `npm run db:reset`×2 / `npm test` / `npm run typecheck` / `npm run build`；`node solution/apply.mjs soltest`；soltest：`npm ci` / `npm run db:reset` / `typecheck` / `build`；`verifier`：`npm ci` | 全部 EXIT=0；初始旧测试 6 passed；初始 `{"gear":18,"kits":2,"directOrders":7,"maintenance":2,"users":4}`；参考解 db:reset 含 `callSheets:11` |
| `old-verifier-ref.log` | `cd verifier && node run_all.mjs --app ../soltest`（**原始自测 V1**：Vitest API 19 + Playwright UI 5） | UI 5 passed、API 19 passed，`VERIFIER ui exit=0 api exit=0`，EXIT=0 |
| `old-verifier-initial-reverse.log` | `cd verifier && node run_all.mjs --app ../workspace/jingxia_gear`（初始工程反向对照） | UI 2 passed / 3 failed，API suite failed（`expected 404 to be 200`），`VERIFIER ui exit=1 api exit=1`，EXIT=1（预期） |
| `independent-npm-ci.log` | `cd verifier-independent/verifier && npm ci` | EXIT=0 |
| `independent-ref-console.log` | `cd verifier-independent/verifier && node run.mjs --app ../../soltest --mock-dir ../../mock_partner --port 3370 --mock-port 4370 --label ref --logdir ../clean-logs` | runner EXIT=0；API 40 passed / 0 failed；UI 10 passed / 0 failed |
| `independent-ref-api.log`、`independent-ref-ui.log`、`independent-ref-summary.json`、`independent-ref-db-reset.log` | 同上 runner 产出的原始日志与汇总 | 50/50 通过 |
| `independent-initial-console.log` | `cd verifier-independent/verifier && node run.mjs --app ../../workspace/jingxia_gear --mock-dir ../../mock_partner --port 3380 --mock-port 4380 --label initial --logdir ../clean-logs` | runner EXIT=1；API 6 passed / 34 failed；UI 3 passed / 7 failed |
| `independent-initial-api.log`、`independent-initial-ui.log`、`independent-initial-summary.json`、`independent-initial-db-reset.log` | 同上 runner 产出 | 9/41（预期失败） |
| `package-check.txt` | `node scripts/verify-package.mjs` | missing=[]，counts 全部相符，`PACKAGE CHECK PASS`，EXIT=0 |
| `hygiene-scan.txt` | `node scripts/hygiene-scan.mjs` | 116 files，TOTAL 0，HYGIENE PASS，EXIT=0 |

## 说明

- `clean-rerun.log` 中第一遍 `verifier-ref-run`（`servers not ready {"ok1":false,"ok2":true}`，EXIT=1）是干净复制时 `mock_partner/data` 未被复制到的环境打包失误；补回公开数据后同命令重跑结果见 `old-verifier-ref.log`（EXIT=0），随后 `old-verifier-initial-reverse.log` 为反向对照（EXIT=1 预期）。初始工程与参考解的主构建链路均为 EXIT=0。
- 独立复核套件在干净目录的复跑与 `verifier-independent/logs/ref-*`（reviewer 在其 prep 黑盒上运行）结果一致：修复后 50/50、反向 9/41。`verifier-independent/logs/pre-fix-ref-*` 保留了修复前参考解的唯一失败（I-04：confirm 同 Idempotency-Key 异请求体返回 200 而非 409 IDEMPOTENCY_CONFLICT），修复记录见 `../MODIFICATIONS.md`。
- 旧 `verification/` 下的 V1 证据原样保留，未删除。