# 独立验收套件（reviewer-22210 自写）

对 ClawHunt 订单 22210「镜匣器材库·拍板通告接口联调（Next.js 全栈·接口联调·困难）」的独立黑盒验收套件。
预期值全部由“独立复核代理 reviewer-22210”从 repo/task 的 R1–R3、repo/contracts（openapi.yaml / error-codes.md / dates-and-kits.md）与公开种子数据、mock_partner 公开数据手算推导，写入 [EXPECTATIONS.md](./EXPECTATIONS.md)；未阅读 repo/solution 下任何实现文件，也未以旧 verifier 的断言作为预期来源（旧 verifier 仅在独立套件写完后才阅读，用于覆盖度评估）。

## 运行

```
cd verifier
npm install        # 仅首次；devDependencies: vitest / @playwright/test / typescript / @types/node
node run.mjs       # 默认 app=../prep/solution-app, mock=../prep/mock_partner, 端口 3330/4330, label=ref
```

常用参数：

```
node run.mjs --app <已构建且带 node_modules 的应用目录> --mock-dir <mock_partner 目录> \
             --port 3340 --mock-port 4340 --label ref|initial --logdir ../logs
```

- `--app` 指向其他应用（如 `../prep/initial-app`）即做反向对照；套件不要求实现代码可读，只经 HTTP 与页面观察。
- runner 自动：清理端口 → 重置 DB（`node <app>/db/reset.mjs`）→ 起 mock_partner → `POST /_reset` → 起 Next（`next start -p <port>`，env `JINGXIA_DB_PATH`、`MOCK_PARTNER_URL=http://[::1]:<mockport>`）→ 跑 Vitest API 套件 → 跑 Playwright UI 套件 → 记录退出码/日志 → 杀掉自己启动的子进程。
- 每条用例日志写入 `--logdir`（默认 `../logs`）：`<label>-api.log`、`<label>-ui.log`、`<label>-db-reset.log`、`<label>-summary.json`；日志内路径已折叠为 `<app>`/`<mock>`/`<verifier>`/`<review>`/`<workspace>`，URL 一律用 `http://[::1]:<port>`，不含密钥/个人隐私。
- 环境变量（直接单跑 vitest/playwright 时需要）：`APP_URL`（默认 `http://[::1]:3330`）、`MOCK_URL`（默认 `http://[::1]:4330`）、`APP_DIR`、`JINGXIA_DB_PATH`、`MOCK_DATA_DIR`、`APP_PORT`、`APP_CTL`（`app-ctl.mjs` 路径，API 套件部分用例会用它重启应用以重置到干净状态）。

## 目录

```
verifier/
  package.json / vitest.config.ts / playwright.config.ts
  run.mjs              # 一键运行器（reset db+mock、起服务、跑 API+UI、记录日志与退出码）
  app-ctl.mjs          # 测试内重启/重置应用（start/stop/reset-db/restart/stop-reset-start）
  EXPECTATIONS.md      # 手算预期表与推导
  tests/helpers.ts     # 请求辅助（cookie 会话、重试、错误体断言）
  tests/api.test.ts    # 40 个 API 黑盒用例（R/A/S/K/I/C/X 组）
  tests/ui.spec.ts     # 10 个 Playwright 页面用例（U-01..U-10）
  i04-probe.mjs        # I-04 的聚焦探测脚本（独立复核用，非套件用例）
```

## 用例清单（编号 → 依据条款 → 预期 → 判定）

判定：全部 `expect` 通过 = 通过；任一断言失败或超时 = 失败。期望推导与手算过程详见 [EXPECTATIONS.md](./EXPECTATIONS.md)。

| 编号 | 类型 | 依据（AC/R 条款） | 预期（摘要） | 判定 |
| --- | --- | --- | --- | --- |
| R-01 | 回归 | R1 旧功能回归 / contracts：旧接口保留 | `GET /api/gear` → 200，total=18、items 18 | 200 且 total/len=18 |
| R-02 | 回归 | 同上 | `GET /api/gear?category=机身` → 6 件全为机身 | 200，len=6 |
| R-03 | 回归 | 同上 | `GET /api/gear?q=JX-SN-0007` → 命中 G-07 | 200，len=1，id=G-07 |
| R-04 | 回归 | R2「已确认直属单及人工备注不得被同步改掉」 | `GET /api/orders` → 7 张 confirmed 直属单 + 2 条维修封锁，备注原样（如“客户要求装车前复核”“镜头先到先得”“老客户加急”“需随箱带遮光罩”） | 200，orders=7/maintenance=2，备注逐条相等 |
| R-05 | 回归 | 既有登录接口 | `POST /api/session` 正确凭证 200 + Set-Cookie `jx_session`；错误凭证 401；`GET /api/session` 返回已登录用户；`DELETE /api/session` 清除 | 逐步断言 |
| R-06 | 回归 | 旧页面不回归 | `GET /gear`、`GET /orders` → 200 且含“器材总览”/“直属单” | 200 + 内容 |
| A-01 | 权限 | R3「未登录 401、越权 403」/ error-codes：AUTH_REQUIRED | 未登录访问 sync、列表、详情、建草稿、confirm、cancel 全部 401 `AUTH_REQUIRED` | 每个端点 401 + 错误体 |
| A-02 | 权限 | R3：只读仅查看 / FORBIDDEN | viewer 对写端点（sync、建草稿、confirm、cancel）→ 403 `FORBIDDEN` | 每个写端点 403 + 错误体 |
| A-03 | 权限 | R3：助理可同步/建草稿，库管可确认/取消 | keeper sync → 403；keeper 建草稿 → 403；assistant confirm → 403；assistant cancel → 403 | 全部 403 `FORBIDDEN` |
| A-04 | 权限 | R3 / error-codes 优先级 | 未登录或越权时即使缺 Idempotency-Key 也返回 401/403（而非 400） | 401/403 |
| A-05 | 边界 | error-codes：缺 Idempotency-Key → 400 VALIDATION_ERROR | 有权限但缺 key 的草稿/确认 → 400 `VALIDATION_ERROR` | 400 + 错误体 |
| A-06 | 边界 | error-codes：缺 sheetId 400；sheetId/预占不存在 404 NOT_FOUND | 缺 sheetId→400；不存在 sheetId→404；不存在预占 confirm/cancel→404 | 逐步状态码与错误体 |
| S-01 | 功能/正确性 | R1/AC：分页同步全量落库；openapi sync | 首次 sync（干净库）→ 200 `{synced:11,pages:2,applied:11,skipped:0}` | 字段逐一相等 |
| S-02 | 正确性 | openapi：cursor 原样带到下一页、nextCursor null 结束 | mock `/_stats` 日志恰 2 条 200：cursor=null 返回 6 条；cursor=Y3Vyc29yOjY 原样返回 5 条 | 状态/cursor/条数/N 逐一核对 |
| S-03 | 功能 | openapi：「幂等，按 revision 单调」 | 无变化再 sync → 200、synced=11、pages=2，applied+skipped=11；再次同步后列表仍 11 条且内容/版本不变（同 revision 计 applied 或 skipped 均可，记录实际值） | 断言成立（不强制 applied/skipped 分配） |
| S-04 | 正确性 | AC：本地列表 11 条、无重漏、sheetId 唯一 | `GET /api/v1/call-sheets` → 11 条，sheetId 集合 11 个唯一 | 11 且 Set=11 |
| S-05 | 正确性 | openapi CallSheet 字段；R2/R3 | 逐条字段 title/shootOn/loadInAt/returnAt(+00:00 原样)/needs/revision/status 与公开 mock 数据文件一致 | 11 条逐字段深比较 |
| S-06 | 功能/正确性 | R2「429 按 Retry-After 重试同一页，不重复不跳页」 | mock `throttle next:1` 后 sync → 200、11 条、2 页；至少 1 次 429；总耗时≥900ms（Retry-After: 1）；请求日志按序为 `429(null) → 200(null,6) → 200(Y3Vyc29yOjY,5)` | 全断言成立 |
| S-07 | 功能/正确性 | R2「高 revision 重发、需求可能减量」 | mock 改期 PK-003 → revision 2、needs=[机身1,镜头1]；sync 后本地 PK-003 revision=2、needs 长度 2 且内容为新需求 | 逐项相等 |
| S-08 | 正确性 | R3「乱序低 revision 不得覆盖高版本」 | PK-003 先到 r2 并同步，再 replay-old（r1）同步 → 本地仍 revision=2、needs 为 r2 | revision=2、needs 长度 2 |
| S-09 | 功能 | R3「通告取消只作标记提示，不删已确认预占」；R2「直属单/备注不被改」 | mock cancel PK-002 → sync → 本地 PK-002 status=cancelled、revision 增 1；7 张直属单与备注不变 | 状态/版本/直属单/备注 |
| K-01 | 功能/正确性 | openapi：详情返回占用区间 + 逐类可用量/缺件数 + 齐套 | `GET /api/v1/call-sheets/PK-001` → 200，含 sheet/occupancy{start,end}/availability[{category,qty,available,shortage}]/complete/shortage | 结构存在 + PK-001 complete=true、shortage=0 |
| K-02 | 正确性 | R2/contracts dates-and-kits：UTC（+00:00）→ Asia/Shanghai 业务日 | PK-001 loadInAt=2027-01-07T16:30:00+00:00（上海 01-08）→ 占用 start=2027-01-07（装车日前 1 天）；PK-004 returnAt=2027-02-04T16:30:00+00:00（上海 02-05）→ 占用 end=2027-02-06 | 两个区间断言 |
| K-03 | 正确性 | 同上：占用区间=装车日前 1 天至还回日后 1 天，首尾含 | 11 条逐条 occupancy 等于手算表（见 EXPECTATIONS.md） | 11 条全等 |
| K-04 | 正确性 | R2：套机 A/B 齐套与缺件数；可用量扣直属单与维修 | 11 条逐条 complete/shortage/availability 与手算表一致（仅 PK-005 complete=false/shortage=1，监视器可用 1；其余 complete=true/shortage=0；各条最小可用量见表） | 11 条全等 |
| K-05 | 正确性 | 同上 | PK-005 详情：complete=false、shortage=1；监视器 avail=1（2−G-15 维修/直属单）、qty=2 | 逐项相等 |
| K-06 | 正确性 | R2「套机 A/B，实物序列号不能重复，整组必须齐套」 | PK-001（齐套）可用件对 A 套机（机身1+镜头1+电池2）≥ 1 组；PK-005 可用监视器仅 1 < B 套机需要的 2 → B 套机不齐套，shortage=1 | 工日可用量与手算一致 |
| K-07 | 功能 | openapi：列表 ?date=&category=&status= | 干净同步后：`?category=监视器` → PK-003/005/008/011（4 条）；`?date=2027-02-07` → 仅 PK-005（占用区间覆盖 02-07）；`?status=active` → 11 条 | 集合逐一相等 |
| I-01 | 功能 | R3：同键同体返回原结果 | 建草稿 201；同 key 同 body 再发 → 201 同 reservation.id；本地仅 1 条该 sheetId 的草稿 | 同 id、仅 1 条 |
| I-02 | 正确性 | R3/error-codes：同键异体 409 IDEMPOTENCY_CONFLICT | 建草稿后同 key 改 sheetId → 409 `IDEMPOTENCY_CONFLICT`，不产生新草稿 | 409 + 错误体 + 数量不变 |
| I-03 | 功能 | openapi confirm 200 {reservation}；error-codes 同键同体 | confirm（新 key）→ 200 confirmed、days 非空；同 key 重发 → 200 且响应体与首次相等；异 key 再确认已 confirmed → 409 `CONFLICT`（details.status=confirmed）；days 数量不变 | 逐步断言 |
| I-04 | 正确性 | error-codes：同一 key + 不同请求体 → 409 IDEMPOTENCY_CONFLICT | 首次 confirm 带 body `{note:'first'}` → 200；同 key 带 `{note:'second',force:true}` → 409 `IDEMPOTENCY_CONFLICT`；再带首次 body → 200 同结果 | 200/409/200 + 错误体 |
| I-05 | 观察（容忍） | error-codes：同一 key 不同请求体；路径目标是否属于请求体未明 | 同一 key 用于另一张预占的 confirm：若 409 `IDEMPOTENCY_CONFLICT` 且该预占仍 draft → 通过；若 200 且该预占 confirmed → 通过但 `console.warn [OBSERVATION]` 记录（不判缺陷，供报告讨论） | 两者皆通过，实际行为入报告 |
| C-01 | 正确性 | R3：确认事务内重查齐套；error-codes 第 2 条 | 干净的库同步后，PK-005 建草稿 201；confirm → 409 `CONFLICT`，details.shortage=1 且 detail 含监视器 shortage=1；草稿仍存在且 status=draft | 409 + details + 草稿保留 |
| C-02 | 正确性 | R3/error-codes 确认事务第 1 条：revision 过时 → VERSION_CONFLICT | PK-003 建草稿（记录 r1 快照）；mock 改期 r2 + sync；confirm → 409 `VERSION_CONFLICT`；草稿仍在 | 409 + 错误码 + 状态 draft |
| C-03 | 正确性 | R3：同一器材同一天不得有两张确认预占；error-codes 第 3 条 | PK-003 建两张草稿（不同 key），先后 confirm：第一张 200（days=占用区间 5 天 × 每日 8 件 = 40 项）、第二张 409 `CONFLICT` 且 details 含 shortage/detail（无重复占用）；第二张仍 draft | 200/409 + days=40 + details |
| C-04 | 性能/并发 | R3：两库管并发确认同一草稿，仅一成一 409 且能读到最新状态 | 同一草稿两张 keeper 并发 confirm（不同 key，Promise.all）→ 状态码集合恰 [200,409]；胜者 reservation.status=confirmed；随后 GET → confirmed 且 days 非空 | [200,409] + 最新状态可读 |
| C-05 | 功能 | openapi cancel：取消预占并释放占用日 | PK-001 草稿 confirm 后，可用量 withheld（如机身 4→3）；cancel → 200 cancelled、days=[]；详情恢复可用量、占用释放；再 cancel → 200 幂等；记录仍可读 | 状态/days/可用量恢复/幂等 |
| C-06 | 功能 | R3：通告取消只作标记，不删已确认预占 | PK-002 草稿 confirm 后，mock cancel PK-002 → sync → 本地通告 cancelled，预占仍 confirmed、days 保留且占用仍计入（如机身可用 4→3） | 状态保留 + 占用仍生效 |
| X-01 | 正确性 | R3：乱序低 revision 不覆盖高版（第 2 组独立样本） | PK-001 改期 r2 减量并同步（新需求），replay-old r1 → sync → 本地仍 r2 新需求 | revision=2 + 新 needs |
| U-01 | 交互/回归 | R1 旧页 /gear | 打开 /gear：h1「器材总览」、18 行；点类别链接“机身”→ 6 行 | 18 行、筛选后 6 行 |
| U-02 | 交互/回归 | R1 旧页 /orders | /orders：h1「直属单」、7 张直属单、2 条维修、备注可见 | 行数与备注文本 |
| U-03 | 交互 | R2 页面显示齐套/缺件数 | /shoots：h1「拍摄通告」、11 行、PK-001 占用区间文本、PK-005 缺件且缺件数 1 | 11 行 + 文本 |
| U-04 | 交互 | R2：按类别筛选 | /shoots?category=监视器 → 仅 PK-003/005/008/011 四行 | 4 行，集合一致 |
| U-05 | 交互 | R2：按日期筛选（按占用区间） | /shoots?date=2027-02-07 → 仅 PK-005 | 1 行 PK-005 |
| U-06 | 交互 | R2：详情显示占用区间、齐套/缺件数、一键建预占草稿 | /shoots/PK-001：h1 含 PK-001、区间 2027-01-07 → 2027-01-10、齐套、缺件 0、按钮「一键建预占草稿」 | 文本与按钮可见 |
| U-07 | 交互 | R1/R2：详情页一键建草稿（Server Action） | 在 /shoots/PK-001 点「一键建预占草稿」→ /reservations 出现 PK-001 且状态 draft | 跳转/列表存在 PK-001 + draft |
| U-08 | 交互 | R3：库管在预占详情页确认 | API 建 PK-002 草稿 → keeper 打开 /reservations/{id}：可见「确认」「取消」按钮；点「确认」→ API GET status=confirmed；重新打开详情页 → 页面显示 confirmed（若 Server Action 将页面 redirect 到其它路由，则重新导航到详情页核对） | API confirmed + 详情页 confirmed |
| U-09 | 交互/回归 | 既有 /login 表单 | /login 填写 username=keeper-1、loginCode=keeper-2001 提交 → 页面显示「已登录」 | 文本可见 |
| U-10 | 权限/交互 | R3：只读仅查看，页面不提供写操作 | viewer 登录后 /shoots 与 /shoots/PK-001 可读（200，见通告/按钮的有无按实际页面记录）；viewer 直接调 sync API → 403 `FORBIDDEN`（页面隐藏不等于接口不校验） | 页面 200 + API 403 |

## 说明与限制

- 套件共 50 条用例：API 40（`tests/api.test.ts`）+ UI 10（`tests/ui.spec.ts`）。
- 套件顺序执行（vitest fileParallelism=false 单文件内串行；playwright workers=1）；会改动数据的用例自行调用 `app-ctl.mjs stop-reset-start` 重置到干净种子状态（重置 DB 后需要重新 sync，因为 mock 是数据源）。
- I-05 为观察型用例：契约未明确“同一 Idempotency-Key 用于不同预占 id”是否等价于“不同请求体”，两种实际行为都通过并记录；`i04-probe.mjs` 是 I-04 的聚焦探测脚本，用来核对 200/409/200 行为，不是计分用例。
- 性能仅覆盖并发确认（C-04）与 429 重试耗时下界（S-06）；题包未给出吞吐/延迟硬指标。
- 被测应用版本：参考解 commit 45d958b 黑盒；初始 workspace 反向对照见 `../REPORT.md`。
