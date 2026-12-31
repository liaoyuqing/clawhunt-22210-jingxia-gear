# verifier-independent · 独立复核（V2，reviewer-22210）

本目录是全新上下文的独立复核代理 `reviewer-22210`（会话 id `bef13e48-6655-4ddf-8bd9-f9a75b74f3fc`）的独立复核产物，原样收录自交付工作区的 `independent-review/`。它只依据 `task/`、`contracts/`、公开初始工程与公开 `mock_partner` 数据自行推导预期，未阅读 `solution/` 源码，也未以原始 `verifier/` 断言作为预期来源（原自测仅在其套件写完后用于覆盖度评估）。原始自测保留在仓库根 `verifier/`。

| 路径 | 内容 |
| --- | --- |
| `REPORT.md` | 复核报告：范围、读过的依据、未读 solution 声明、用例×预期×实际结果、命令与日志、缺陷/观察/限制、结论 |
| `session-id.txt` | reviewer-22210 的会话 id |
| `verifier/README.md`、`verifier/EXPECTATIONS.md` | 套件说明与手算预期推导（11 条通告占用区间/可用量/齐套） |
| `verifier/tests/api.test.ts` | Vitest API 黑盒用例 40 条（R/A/S/K/I/C/X 组） |
| `verifier/tests/ui.spec.ts` | Playwright UI 用例 10 条（U-01..U-10） |
| `verifier/run.mjs` | 一键运行器：重置 DB/mock、起服务、跑 API+UI、记录退出码与日志、收尾 |
| `verifier/i04-probe.mjs` | I-04 聚焦探测（confirm 同键异体） |
| `logs/` | 独立复核原始日志：`pre-fix-ref-*`（修复前 39/1，I-04 失败）、`ref-*`（修复后 50/50）、`initial-*`（初始工程反向 9/41）、`i04-probe.log`、`result.json` |

## 在仓库中运行

```bash
# 先准备被测应用（参考解 apply + npm ci + db:reset + build），例如 <app-dir>
cd verifier-independent/verifier
npm ci
node run.mjs --app <app-dir> --mock-dir ../../mock_partner --port 3340 --mock-port 4340 --label ref --logdir ../logs
```

- `--app` 指向初始 `workspace/jingxia_gear`（npm ci + db:reset + build 后）即做反向对照，预期 runner 退出码非 0。
- 日志写入 `--logdir`，路径折叠为 `<app>`/`<mock>`/`<verifier>`/`<review>`/`<workspace>`，URL 使用 `http://[::1]:<port>`。
- Playwright 首次需 `npx playwright install chromium`（或复用本机已装 Chromium 缓存）。

## 结果摘要（reviewer 实际运行，详见 REPORT.md）

| 轮次 | API | UI | 退出码 |
| --- | --- | --- | --- |
| 修复前参考解（pre-fix，保留证据） | 39 通过 / 1 失败（I-04） | 10 / 0 | runner=1 |
| 修复后参考解（交付方修复 3 文件并重建后） | 40 / 0 | 10 / 0 | runner=0 |
| 初始 workspace 反向对照 | 6 / 34 | 3 / 7 | runner=1 |

缺陷：修复前 `/confirm` 同 Idempotency-Key 异请求体返回 200 而非 409 `IDEMPOTENCY_CONFLICT`（I-04）；交付方修复 `solution/files` 三个文件后复跑 50/50。交付方在干净目录的独立复跑见 `../verification/v2/`。