# 任务书 · 镜匣器材库接入「拍板」拍摄通告 API

## 背景

镜匣器材库是一家虚构的器材租赁工作室的内部系统，技术栈是 Next.js 15 App Router + TypeScript + SQLite。
现有 `workspace/jingxia_gear/` 可以启动：`/gear` 器材总览和 `/orders` 直属单页都还在用，
数据来自 `db/` 迁移与种子（18 件序列号器材、7 张直属单、2 条维修封锁、4 个演示账号）。
但「拍板」的拍摄通告目前只能靠库管手抄，档期核对慢，还常和直属单撞车。

你的任务是在这份初始工程上完成「拍板」通告接口联调：把通告落库、和直属单/维修封锁并列显示，
逐档期算清「套机能不能齐套」，并让预占草稿到确认的整条链在并发和修订迟到的场景下也不出错。

## 运行环境与命令

- Node 22 LTS（自带 `node:sqlite`，无需安装数据库服务）。
- 在 `workspace/jingxia_gear/`：`npm ci` → `npm run db:reset` → `npm test` → `npm run build` → `npm run start`。
- 模拟器在 `mock_partner/`：`node mock_partner/server.mjs`（端口用环境变量 `MOCK_PARTNER_PORT` 指定）。
- 详细契约：`contracts/openapi.yaml`、`contracts/error-codes.md`、`contracts/dates-and-kits.md`。

## 三轮反馈

见 `task/R1.md`、`task/R2.md`、`task/R3.md`。三轮全部落实才算完成。

## 交付物

1. 完整的 Next.js 15 全栈实现（在初始工程上修改）：页面 `/gear`、`/orders` 保持可用，新增 `/shoots` 与 `/shoots/[sheetId]`。
2. 接口：`/api/v1/shoots/sync`、`/api/v1/call-sheets`、`/api/v1/call-sheets/[sheetId]`、
   `/api/v1/reservations`、`/api/v1/reservations/[id]`、`/api/v1/reservations/[id]/confirm`、`/api/v1/reservations/[id]/cancel`。
3. 旧页、旧筛选、旧测试继续通过（回归）。
4. 所有写接口按角色做服务端鉴权（未登录 401、越权 403，不能只藏按钮）。

## 验收标准

1. 一道完整的「Next.js 全栈·接口联调」题：任务说明、初始 workspace、参考解、verifier 齐全。
2. 环境能独立启动并稳定复现。
3. verifier 由工程师独立设计复核，覆盖功能与回归，含正确性检查，适用时含性能/交互。
4. 不完整实现与规避测试不通过；不同正确实现均通过。
5. 附来源与授权说明。

## 演示账号

四个演示账号在 `db/seed/core.json` 的 `users` 中，`login_code` 即登录码：
`assistant-1`、`assistant-2` 是助理（可同步、可建草稿），`keeper-1` 是库管（可确认、可取消），
`viewer-1` 是只读（仅查看）。登录入口 `POST /api/session`，字段 `username`、`loginCode`。
