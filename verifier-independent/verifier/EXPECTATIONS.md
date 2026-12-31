# 独立验收套件 · 预期表（EXPECTATIONS）

> 作者：独立复核代理 reviewer-22210（会话 bef13e48-6655-4ddf-8bd9-f9a75b74f3fc）。本文件在**未阅读** `repo/solution/` 任何文件、**未阅读** `repo/verifier/` 任何断言之前，仅依据 `task/`（brief、R1–R3、README）、`contracts/`（openapi.yaml、error-codes.md、dates-and-kits.md）与公开数据（`workspace/jingxia_gear/db/seed/*.json`、`mock_partner/data/call-sheets.json`、`mock_partner/server.mjs`、`mock_partner/README.md`）自行推导。

## 1. 公开数据事实（种子 + 拍板初始通告）

器材（18 件，status 全为 active）：机身 6（G-01..G-06）、镜头 4（G-07..G-10）、电池 4（G-11..G-14）、监视器 2（G-15..G-16）、三脚架 2（G-17..G-18）。

直属单 7 张，全部 status=confirmed：
| 单 | 器材 | 起 | 止 |
| --- | --- | --- | --- |
| DO-001 | G-01 机身 | 2027-01-10 | 2027-01-12 |
| DO-002 | G-07 镜头 | 2027-01-10 | 2027-01-12 |
| DO-003 | G-11 电池 | 2027-01-15 | 2027-01-17 |
| DO-004 | G-02 机身 | 2027-01-20 | 2027-01-22 |
| DO-005 | G-08 镜头 | 2027-02-01 | 2027-02-03 |
| DO-006 | G-15 监视器 | 2027-02-05 | 2027-02-08 |
| DO-007 | G-03 机身 | 2027-02-10 | 2027-02-12 |

维修封锁 2 条：MB-001 G-04 机身 2027-01-05..2027-01-20；MB-002 G-12 电池 2027-02-01..2027-02-10。

套机（`kits.json`）：A = 机身1 + 镜头1 + 电池2；B = 机身2 + 镜头2 + 监视器2 + 三脚架2。

拍板初始通告 11 条（全部 revision=1、status=active，`loadInAt`/`returnAt` 带 +00:00）。拍板分页 PAGE_SIZE=6：第 1 页 6 条 + nextCursor（base64url "cursor:6" = `Y3Vyc29yOjY`）；第 2 页 5 条 + nextCursor=null；合计 11 条。

## 2. 推导规则

- 业务日期：把 `loadInAt`/`returnAt` 的 UTC 时刻 +8 小时后取 `YYYY-MM-DD`。
- 占用区间：装车日（loadInAt 的 Asia/Shanghai 日）前 1 天 至 还回日（returnAt 的 Asia/Shanghai 日）后 1 天，首尾都含。
- 某天某类别可用量 = 该类别 active 器材数 − 当日被 confirmed 直属单 / maintenance / 已确认预占占用日 占用的器材数（按器材去重；草稿不算占用）。
- 某类别的「整段可用量」= 占用区间内**每一天**可用量的最小值。
- 缺件数 = Σ 各类别 max(0, 需求 qty − 整段可用量)；齐套 = 缺件数 == 0。

## 3. 逐条手算结果（初始 11 条，未确认任何预占时）

| sheetId | 装车日→还回日（Asia/Shanghai） | 占用区间（天数） | 需求 | 整段最小可用量 | 缺件数 | 齐套 |
| --- | --- | --- | --- | --- | --- | --- |
| PK-001 | 01-08 → 01-09 | 2027-01-07..2027-01-10（4） | 机身1 镜头1 电池2 | 机身4 镜头3 电池4 | 0 | true |
| PK-002 | 01-11 → 01-13 | 2027-01-10..2027-01-14（5） | 机身1 镜头1 电池1 | 机身4 镜头3 电池4 | 0 | true |
| PK-003 | 01-15 → 01-17 | 2027-01-14..2027-01-18（5） | 机身2 镜头2 监视器2 三脚架2 | 机身5 镜头4 监视器2 三脚架2 | 0 | true |
| PK-004 | 02-02 → 02-05 | 2027-02-01..2027-02-06（6） | 机身1 镜头1 电池2 | 机身6 镜头3 电池3 | 0 | true |
| PK-005 | 02-07 → 02-09 | 2027-02-06..2027-02-10（5） | 机身2 镜头2 监视器2 三脚架2 | 机身5 镜头4 **监视器1** 三脚架2 | **1** | **false** |
| PK-006 | 02-17 → 02-19 | 2027-02-16..2027-02-20（5） | 机身1 镜头2 电池2 | 机身6 镜头4 电池4 | 0 | true |
| PK-007 | 02-24 → 02-27 | 2027-02-23..2027-02-28（6） | 机身2 镜头2 电池4 | 机身6 镜头4 电池4 | 0 | true |
| PK-008 | 03-01 → 03-03 | 2027-02-28..2027-03-04（5） | 机身1 镜头1 电池2 监视器1 | 机身6 镜头4 电池4 监视器2 | 0 | true |
| PK-009 | 03-07 → 03-10 | 2027-03-06..2027-03-11（6） | 机身1 镜头1 电池1 三脚架1 | 机身6 镜头4 电池4 三脚架2 | 0 | true |
| PK-010 | 03-14 → 03-16 | 2027-03-13..2027-03-17（5） | 机身2 镜头1 电池2 | 机身6 镜头4 电池4 | 0 | true |
| PK-011 | 03-21 → 03-24 | 2027-03-20..2027-03-25（6） | 机身1 镜头1 电池2 监视器1 三脚架1 | 机身6 镜头4 电池4 监视器2 三脚架2 | 0 | true |

关键手算依据：
- PK-001 占用 01-07..01-10：01-10 起 G-01/G-07 被直属单占用，机身 6−1=5→4（G-04 维修 01-05..01-20 一直占用，01-07..01-09 机身也为 5）；镜头 4−1=3。装车日 UTC 01-07T16:30 = Asia/Shanghai 01-08，故占用从 01-07 起，跨日校验。
- PK-002 占用覆盖 01-10..01-12（DO-001/DO-002），机身 4、镜头 3。
- PK-004 占用 02-01..02-06：镜头 02-01..02-03 被 DO-005 占（4−1=3）；电池 02-01..02-06 被 MB-002 占（4−1=3）；监视器 02-05..02-06 被 DO-006 占（2−1=1），但 02-04 需求不含监视器所以无影响。
- PK-005 占用 02-06..02-10：监视器 02-05..02-08 被 DO-006 占（G-15），02-06..02-10 内仅 02-09/02-10 可用 2，02-06..02-08 只有 1 件 → 整段最小 1 < 需求 2 → 缺 1 件，不齐套。
- PK-007 占用 02-23..02-28，首尾都在 02-01..02-10（MB-002）与 02-05..02-08（DO-006）范围之外，故电池 4、监视器 2 全部可用 → 齐套。

## 4. 契约与接口期望（AUTH / 错误体 / 状态码）

错误体统一形状：`{ error: { code, message, details? } }`（contracts/error-codes.md）。

| 场景 | 期望 |
| --- | --- |
| 未登录访问 GET /api/v1/call-sheets、GET /api/v1/call-sheets/[id]、GET /api/v1/reservations/[id] | 401 AUTH_REQUIRED |
| 未登录 POST /api/v1/shoots/sync、POST /api/v1/reservations、POST/GET confirm、POST cancel | 401 AUTH_REQUIRED |
| viewer 做任何写（sync / 建草稿 / confirm / cancel） | 403 FORBIDDEN |
|keeper 做 sync 或建草稿 | 403 FORBIDDEN |
| assistant 做 confirm 或 cancel | 403 FORBIDDEN |
| 缺 Idempotency-Key：POST /api/v1/reservations 或 POST /confirm（有权限角色） | 400 VALIDATION_ERROR |
| 缺 sheetId：POST /api/v1/reservations（有 key） | 400 VALIDATION_ERROR |
| 缺 Idempotency-Key 且未登录或越权 | 401/403 优先于 400（先鉴权） |
| 不存在的 sheetId GET | 404 NOT_FOUND |
| 不存在的 reservation id GET / confirm / cancel | 404 NOT_FOUND |

## 5. 同步与分页、幂等、并发、修订期望

| # | 场景 | 期望 |
| --- | --- | --- |
| S-01 | assistant 首次 sync | 200，`{synced:11, pages:2, applied:11, skipped:0}` |
| S-02 | 模拟器 /_stats | 恰 2 次 200 的 /v1/call-sheets 请求；第 1 次 cursor=null n=6；第 2 次 cursor=`Y3Vyc29yOjY` 原样；请求序列 [null, "Y3Vyc29yOjY"] |
| S-03 | 再 sync 一次（无变化） | 200，pages=2，applied=0，skipped=11（synced=11） |
| S-04 | `/_control/throttle {"next":1}` 后 sync（先 reset 清库→11 条） | 返回 200，synced=11；模拟器日志含 429(cursor=null) → 200(cursor=null, n=6) → 200(cursor=Y3Vyc29yOjY, n=5)；重试仍带同一 cursor；总请求数 3；落库 11 条 |
| S-05 | 改期：对 PK-003 reschedule revision=2 且 needs 减量（机身1 镜头1 监视器1 三脚架1，日期不变）→ sync | 返回 200；本地 PK-003 revision=2，needs 为新值；`applied>=1, skipped=0`；其余 10 条不动 |
| S-06 | 乱序：PK-001 经 `/_control/replay-old` 后 sync | 200；skipped>=1；本地 PK-001 仍 revision=1、needs 不变、status=active |
| S-07 | 取消：`/_control/cancel PK-002`（revision 1→2，status=cancelled）→ sync | 200；本地 PK-002 revision=2 status=cancelled；**已确认的预占仍在、仍占日期**（占用仍体现，仍未删除） |
| S-08 | 已确认直属单与人工备注不得被同步改掉 | sync 后 `direct_orders` 7 行原样；`GET /api/orders` 中 note 仍为“客户要求装车前复核”等 |
| S-09 | 同步幂等（重复 sync 不产生重复通告） | `GET /api/v1/call-sheets` 始终 11 条、sheetId 唯一、无重漏 |
| I-01 | 建草稿：同 key 同 body（{sheetId}）重发 | 两次均 201；reservation id 相同；仅 1 条草稿 |
| I-02 | 建草稿：同 key 不同 body（{sheetId:其他}） | 409 IDEMPOTENCY_CONFLICT，未产生新草稿 |
| I-03 | confirm：同 key 同 body 重发 | 两次均 200；结果相同；仅 1 次副作用（days 不翻倍） |
| I-04 | confirm：同 key 不同 body | 409 IDEMPOTENCY_CONFLICT |
| I-05 | 不同 key 再次 confirm 已确认草稿 | 409 CONFLICT（已非 draft） |
| C-01 | 同一器材同一天不得有两张确认预占：两张草稿需求合计超过可用量 → 第二张 confirm | 409 CONFLICT，details 含缺件/冲突；第一张仍 confirmed |
| C-02 | 版本过时：建草稿后拍板改期到更高 revision 并 sync，再 confirm | 409 VERSION_CONFLICT |
| C-03 | 两个库管并发 confirm 同一草稿（同一 key 或各自 key） | 恰一 200、一 409；成功后 `GET /api/v1/reservations/[id]` 为 confirmed 且 days 非空 |
| C-04 | 取消：cancel 已确认预占 | 200；状态 cancelled；**占用日被释放**（详情 available 恢复）；但该 cancelled 记录仍可 GET 到（不删除） |
| C-05 | 取消草稿 | 200 或按实现；状态 cancelled |

## 6. 回归与权限期望（旧功能）

| # | 场景 | 期望 |
| --- | --- | --- |
| G-01 | `GET /api/gear` | 200，items 长度 18，total 18，字段 id/serialNo/name/category/status |
| G-02 | `GET /api/gear?category=机身` | 200，6 条，全部 category=机身 |
| G-03 | `GET /api/gear?q=JX-SN-0007` | 200，1 条 G-07 |
| G-04 | `GET /api/orders` | 200，orders 7 条，maintenance 2 条；note 原样 |
| G-05 | `POST /api/session` 正确/错误登录、GET /api/session、DELETE /api/session | 200/401/200/200；登录后 GET 返回角色；DELETE 后 GET 401 |
| G-06 | 页面 /gear、/orders 200 | 包含关键内容（18 件、7 张单、维修封锁） |

## 7. 交互/UI 期望（Playwright）

| # | 场景 | 期望 |
| --- | --- | --- |
| U-01 | /gear 页面（登录态） | 200，含“器材总览”与 18 件、筛选 category=机身显示 6 件 |
| U-02 | /orders 页面 | 含“直属单”、7 张单号、维修封锁 2 条 |
| U-03 | /shoots 列表 | 显示 11 条、PK-001..PK-011、PK-005 显示缺件/不齐套（缺件数 1）、其余齐套；PK-005 行占用区间 2027-02-06 → 2027-02-10 |
| U-04 | /shoots?category=监视器 | 4 条：PK-003、PK-005、PK-008、PK-011（按公开数据手算） |
| U-05 | /shoots?date=2027-02-07 | 1 条 PK-005（占用区间覆盖该日期） |
| U-06 | /shoots/PK-001 详情 | 显示占用区间 2027-01-07 → 2027-01-10；齐套；缺件数 0；有“一键建预占草稿”按钮 |
| U-07 | 详情页点“一键建预占草稿” | 产生 1 条 draft 预占（/api/v1/reservations 可查到草稿） |
| U-08 | 预占详情页（/reservations/[id]）以库管登录 | 显示“确认”“取消”按钮；点确认后状态 confirmed（页面或 API 可见） |
| U-09 | 未登录访问 /login 并用表单登录 keeper-1 | 登录成功（用公开演示账号） |
| U-10 | viewer 查看 /shoots | 页面可读（只读） |

（说明：契约未规定页面具体文案与交互流程，故 UI 断言以“合理可见行为”为准：标题/表格/数字/链接/按钮存在与状态变化；若某页面未提供某交互，则如实记录为“页面未提供”并在报告中说明，不判参考解失败。）
