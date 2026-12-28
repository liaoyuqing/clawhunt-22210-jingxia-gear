# 镜匣器材库 · 拍板通告接口联调（Next.js 全栈 · 接口联调 · 困难）

原创虚构「镜匣器材库」Next.js 15 全栈后台接入虚构「拍板」拍摄通告 API 的接口联调题包（一题一件，pid 22210）。

| 目录 | 内容 |
| --- | --- |
| `task/` | 任务书 `brief.md` 与三轮反馈原文 `R1.md`、`R2.md`、`R3.md` |
| `contracts/` | `openapi.yaml`、`error-codes.md`、`dates-and-kits.md` |
| `workspace/jingxia_gear/` | 初始 Next.js 15 App Router + TypeScript + SQLite 工程（旧页 /gear、/orders 可用） |
| `mock_partner/` | 「拍板」拍摄通告 API 模拟器（2 页、改期/取消、429、乱序） |
| `solution/` | 参考解：`files/` 覆盖文件 + `apply.mjs` 应用脚本 |
| `verifier/` | 独立工程师黑盒验收器：Vitest 接口套件 + Playwright 页面套件 |
| `provenance/` | 来源与授权、依赖许可 |
| `verification/` | 实跑证据、日志、验收映射 |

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

参考解与验收：`node solution/apply.mjs <目标目录>` 后按 `solution/README.md` 起服务，再 `node verifier/run_all.mjs --app <目标目录>`。
详见 `verification/`。
