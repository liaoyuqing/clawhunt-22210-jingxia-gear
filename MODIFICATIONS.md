# MODIFICATIONS · 版本与修订记录

## v2（本轮返修：2026-12-31，订单 22210，rework #1/3）

### 返修依据

平台复核意见原文（见 `task/` 之外不重复）：已确认验收程序和参考解由同一作者编写，与中标方案中由不同工程师编写、复核的约定不符。要求按验收第 3 条由工程师依据任务约定独立设计复核 verifier，核对功能与回归用例、预期结果和适用的性能或交互要求；提交对应版本、复核范围、实际结果和修订说明，保留原始自测，不补造签名或披露个人信息。

### 本轮范围（只补被点名的缺口）

1. **新增独立复核（真实、可追溯）**：由全新上下文的独立复核代理 `reviewer-22210`（会话 id `bef13e48-6655-4ddf-8bd9-f9a75b74f3fc`）独立完成。只依据 `task/`、`contracts/`、公开接口/页面说明与公开种子数据自行推导用例与预期；未阅读 `solution/` 源码；未用旧 verifier 断言作预期来源。产出 `verifier-independent/`（Vitest API 40 例 + Playwright UI 10 例、`EXPECTATIONS.md`、`REPORT.md`、`logs/`）。
2. **保留原始自测**：`verifier/`（V1，Vitest API 19 例 + Playwright UI 5 例，与参考解同一交付工程师编写）原样保留；`verification/` 旧证据未删除。
3. **修复独立复核发现的缺陷**（仅 3 个文件）：
   - `solution/files/lib/reservations.ts`：`findIdempotency(key)` 改为按 `idempotency_keys.key` 全局查找（原按 key+endpoint 查询，与主键唯一约束不一致，同 key 复用到另一预占会覆写记录）。
   - `solution/files/app/api/v1/reservations/route.ts`：对比 `endpoint` 与请求指纹，不同则 409 `IDEMPOTENCY_CONFLICT`。
   - `solution/files/app/api/v1/reservations/[id]/confirm/route.ts`：读取真实请求体参与幂等指纹（`requestHashOf({ id, body: parsedBody })`），空体视为 `null`；同 key 异体 → 409 `IDEMPOTENCY_CONFLICT`，不产生副作用；同 key 同目标同体重放原 200/201 同响应体。
4. **文档/证据**：更新 `README.md`、`solution/README.md`、`provenance/`（新增 `INDEPENDENCE.md` 如实记录作者与会话）、`verification/v2/`（本轮干净环境复跑日志：初始 workspace、参考解、原始自测 24 例、独立 50 例、反向对照、包检查、卫生扫描）。
5. **未改动**：`task/`、`contracts/`、`workspace/`、`mock_partner/`、原始 `verifier/` 与旧 `verification/` 证据、公开接口形态、既有匹配行为。

### 实际结果（本轮真实实跑）

| 项 | 结果 |
| --- | --- |
| 干净初始 workspace：npm ci / db:reset×2 / npm test(6) / typecheck / build | 全部 EXIT=0 |
| 应用参考解后：apply(20 files) / db:reset / typecheck / build | 全部 EXIT=0 |
| 原始自测 V1（API 19 + UI 5） | 24 例全部通过，退出码 0 |
| 独立复核 V2（API 40 + UI 10） | 50 例全部通过，退出码 0 |
| 反向对照（初始 workspace 跑两套验收） | 均失败（预期），说明套件能识别不完整实现 |
| 包检查 `scripts/verify-package.mjs` | PACKAGE CHECK PASS，EXIT=0 |
| 卫生扫描 | TOTAL 0，HYGIENE PASS |

### 复核发现 → 修复 → 复跑轨迹

- 独立复核在修复前参考解上：API 39 通过 / 1 失败（I-04）、UI 10 通过；修复前证据保留在 `verifier-independent/logs/pre-fix-ref-*`。
- 交付方修复上述 3 文件并重建后，独立复核复跑：API 40/40、UI 10/10；原始自测 24/24；详见 `verifier-independent/REPORT.md` 与 `verification/v2/`。

## v1（首轮交付，历史）

- commit 45d958b；原始自测 24 例全部通过；平台 precheck would_pass=true 并提交 version=1。
- 已知问题：验收器与参考解同一作者，非独立复核；v2 已补齐。