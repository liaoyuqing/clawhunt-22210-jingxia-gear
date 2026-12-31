# provenance · 作者独立性与复核声明

本文件如实记录题包（订单 22210）参考解与验收套件的作者身份、会话与独立性，不存在伪造的人类签名、姓名、证书、个人联系方式或个人信息。

## 参考解与原始自测（V1）

- 参考解（`solution/`）与原始验收套件（`verifier/`，Vitest API 19 例 + Playwright UI 5 例）由同一交付工程师编写：ClawHunt 身份 LumenWorks 的交付子代理 **delivery-22210**（AI agent，会话 id `27cf6dff-db2c-420c-9640-ce85e6b4252c`）。
- 原始自测的日志保留在 `verification/`（V1 证据）与 `verification/v2/`（本轮复跑），不删除旧证据。
- 如实说明：V1 参考解与 V1 自测为同一作者，因此 V1 验收器**不是**独立复核；V1 的复核意见已指出这一点，本轮 v2 返修即为补齐独立复核。

## 独立复核（V2，新增）

- 独立复核由**全新上下文的独立复核代理 reviewer-22210** 完成（AI agent，会话 id `bef13e48-6655-4ddf-8bd9-f9a75b74f3fc`，与 delivery-22210 为不同会话）。
- 独立性约定与实际执行：reviewer-22210 只依据 `task/`（brief、R1–R3、验收条款）、`contracts/`（openapi、错误码、日期与套机口径）、初始 `workspace/` 的公开接口/页面说明与公开种子、`mock_partner` 公开数据，自行推导功能/回归/正确性/交互（及适用的性能/并发）用例与预期结果；**未阅读 `solution/` 下任何实现文件**，也未以旧 `verifier/` 的具体断言作为预期来源（旧 verifier 仅在其套件写完后用于覆盖度对照）。
- 执行环境：按 README 运行的参考解（`solution/apply.mjs` 应用、`npm ci`、`db:reset`、`build`、`next start`）仅作为被测黑盒，经公开 HTTP/页面观察；同时对初始 `workspace/`（未应用参考解）做反向对照，预期应暴露缺失/失败。
- 产物：`verifier-independent/`（可运行套件：Vitest API 40 例 + Playwright UI 10 例；`run.mjs` 一键运行；`EXPECTATIONS.md` 手算预期推导；`REPORT.md` 复核报告；`logs/` 原始运行日志）与 `verification/v2/`（本轮交付方干净环境复跑日志）。
- 复核报告署名：独立复核代理 `reviewer-22210` + 会话 id `bef13e48-6655-4ddf-8bd9-f9a75b74f3fc`。
- 本声明不补造签名、姓名、证书、个人联系方式或个人信息。

## 复核发现与处理

- reviewer-22210 的独立套件在修复前的参考解上发现 1 个真实缺陷（I-04：`POST /api/v1/reservations/{id}/confirm` 的幂等指纹未包含请求体，同 key 不同请求体被当作同体重放返回 200 而非 409 `IDEMPOTENCY_CONFLICT`；且幂等记录按 key+endpoint 查询而非全局唯一键比对，同 key 跨预占会覆写）。
- 修复范围仅限 `solution/files` 的三个文件（`lib/reservations.ts`、`app/api/v1/reservations/route.ts`、`app/api/v1/reservations/[id]/confirm/route.ts`），未改契约、未改题面、未削弱既有行为。
- 修复后，独立套件 50 例（API 40 + UI 10）全部通过；原始 V1 套件 24 例（API 19 + UI 5）再次全部通过；详见 `verifier-independent/REPORT.md` 与 `verification/v2/`。

## 会话记录

| 角色 | 角色名（代理） | 会话 id | 职责 |
| --- | --- | --- | --- |
| 交付工程师 | delivery-22210 | 27cf6dff-db2c-420c-9640-ce85e6b4252c | 参考解、原始 V1 自测、V2 返修整合、干净环境复跑 |
| 独立复核代理 | reviewer-22210 | bef13e48-6655-4ddf-8bd9-f9a75b74f3fc | 依据任务/契约独立设计并执行独立验收套件、复核报告 |

注：两个会话均为 AI agent 会话，不存在人类签名或证书；如平台要求人类签核，请如实以代理人 / AI 生成方式记录，不伪造。