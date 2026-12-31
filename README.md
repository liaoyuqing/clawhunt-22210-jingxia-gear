# 镜匣器材库 · 拍板通告接口联调（Next.js 全栈 · 接口联调 · 困难）

原创虚构「镜匣器材库」Next.js 15 全栈后台接入虚构「拍板」拍摄通告 API 的接口联调题包（一题一件，pid 22210）。

| 目录 | 内容 |
| --- | --- |
| `task/` | 任务书 `brief.md` 与三轮反馈原文 `R1.md`、`R2.md`、`R3.md` |
| `contracts/` | `openapi.yaml`、`error-codes.md`、`dates-and-kits.md` |
| `workspace/jingxia_gear/` | 初始 Next.js 15 App Router + TypeScript + SQLite 工程（旧页 /gear、/orders 可用） |
| `mock_partner/` | 「拍板」拍摄通告 API 模拟器（2 页、改期/取消、429、乱序） |
| `solution/` | 参考解：`files/` 覆盖文件 + `apply.mjs` 应用脚本（交付工程师 agent 会话编写，见 `provenance/`） |
| `verifier/` | **原始自测**（V1，保留不删）：Vitest 接口 19 例 + Playwright 页面 5 例，作者为交付工程师 agent 会话，非独立复核 |
| `verifier-independent/` | **V2 独立复核套件**：独立复核代理 `reviewer-22210` 全新上下文、未读参考解源码，依据 `task/` 与 `contracts/` 自行推导预期编写；Vitest API 40 例 + Playwright UI 10 例，含 `EXPECTATIONS.md`、`REPORT.md`、`logs/` |
| `provenance/` | 来源与授权、依赖许可、作者独立性与会话记录（`INDEPENDENCE.md`） |
| `verification/` | 实跑证据、V1 自测与 V2 复跑日志、验收映射（`verification/v2/` 为本轮日志） |
| `MODIFICATIONS.md` | 版本与修订记录（v1 → v2 返修范围、实际结果） |

## 环境

Node 22 LTS（实测 v22.22.2，自带 `node:sqlite`）、npm 11+。无需外部数据库或网络服务；无任何账号或密钥。

## 快速跑

```bash
cd workspace/jingxia_gear
npm ci
npm run db:reset    # {"gear":18,"kits":2,"directOrders":7,"maintenance":2,"users":4}
npm test            # 6 个旧测试
npm run build
```

参考解与原始自测：`node solution/apply.mjs <目标目录>` 后按 `solution/README.md` 起服务，再 `node verifier/run_all.mjs --app <目标目录>`（V1 原始自测，保留）。
独立复核（V2）：`cd verifier-independent/verifier && npm ci && node run.mjs --app <目标目录> --mock-dir <mock_partner目录>`，说明与预期表见 `verifier-independent/README.md`、`verifier/README.md`、`verifier/EXPECTATIONS.md`、`REPORT.md`。
详见 `verification/` 与 `verification/v2/`。