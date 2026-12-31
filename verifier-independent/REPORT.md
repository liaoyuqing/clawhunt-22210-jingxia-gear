# 独立复核报告 · ClawHunt 订单 22210「镜匣器材库·拍板通告接口联调（Next.js 全栈·接口联调·困难）」

- 复核身份：独立复核代理 reviewer-22210（全新上下文，未参与参考解实现）
- 会话 id：bef13e48-6655-4ddf-8bd9-f9a75b74f3fc（已原样写入 [session-id.txt](./session-id.txt)）
- 复核日期：2026-12-31（Asia/Shanghai）
- 复核范围：仅独立验收复核（黑盒运行、独立套件、期望推导、报告）；未调用任何 ClawHunt 平台写接口、未 git push、未修改 solution。

## 1. 复核范围与版本

| 项 | 内容 |
| --- | --- |
| 被测对象 | 参考解黑盒 `prep/solution-app`（commit `45d958b` 的已 apply+install+db:reset+build 运行目录；只作为进程启动，不读其源码） |
| 被测 API | `/api/v1/shoots/sync`、`/api/v1/call-sheets`、`/api/v1/call-sheets/{sheetId}`、`/api/v1/reservations`、`/api/v1/reservations/{id}`（GET）、`/confirm`、`/cancel`；旧 `/api/gear`、`/api/orders`、`/api/session` |
| 被测页面 | `/gear`、`/orders`、`/shoots`（列表/筛选）、`/shoots/{sheetId}`、`/reservations`、`/reservations/{id}`、`/login` |
| 数据源 | 公开 mock_partner 模拟器（`prep/mock_partner`，端口 4340/4350）与公开种子数据（18 件器材、7 张 confirmed 直属单、2 条维修封锁、套机 A/B、4 个账号） |
| 独立 verifier | `verifier/`（本目录，见 [verifier/README.md](./verifier/README.md)、[verifier/EXPECTATIONS.md](./verifier/EXPECTATIONS.md)）；版本 v1.0.0；共 50 条用例（API 40 + UI 10） |
| 运行方式 | `verifier/run.mjs`：自动重置 DB 与 mock、起 mock_partner 与 Next 应用、依次跑 Vitest API 与 Playwright UI、记录真实退出码与日志、结束杀掉自己启动的子进程 |
| 运行端口 | 参考解 app 3340 / mock 4340；初始 workspace 反向对照 app 3350 / mock 4350；聚焦探测 3360/4360（脚本内固定） |
| 重要时间线 | 1) 修复前参考解跑出 I-04 失败（同键异体确认误返 200）；2) 交付代理通知参考解已修复并重建黑盒（幂等指纹含端点+请求体）；3) 独立套件完整重跑参考解 50/50 通过；4) 独立聚焦探测脚本复核修复后 200/409/200 与同 key 异目标 409；5) 初始 workspace 反向对照 9 通过 / 41 失败 |

### 1.1 重要声明（依据独立性）

- 已读依据：`repo/task/{brief,R1,R2,R3,README}.md`、`repo/contracts/{openapi.yaml,error-codes.md,dates-and-kits.md,README.md}`、`repo/README.md`、`repo/workspace/jingxia_gear/README.md` 与公开初始工程（页面、接口、种子、旧测试）、`repo/mock_partner/{README.md,server.mjs,data/call-sheets.json}`。
- **未读 `repo/solution/` 下任何文件**（实现、README、apply.mjs 均未打开）；未以参考解实现作为预期来源。
- **预期独立推导**：先完成独立套件与 `verifier/EXPECTATIONS.md`（手算 11 条通告的占用区间、逐类最小可用量、齐套/缺件数、套机规则、权限与幂等口径），之后才阅读 `repo/verifier/` 旧套件并仅用于覆盖度评估（见第 6 节）。
- 对被测应用只通过 HTTP 与页面观察；`app-ctl.mjs` 仅用于进程启停与数据库重置（`node <app>/db/reset.mjs`），未解析被测实现代码。
- 署名只使用「独立复核代理 reviewer-22210」+ 会话 id，未出现任何伪造人名/签名/联系方式。

## 2. 独立套件与用例×预期×实测结果

### 2.1 汇总

| 轮次 | 命令 | API（40） | UI（10） | 合计 | 退出码 | 日志 |
| --- | --- | --- | --- | --- | --- | --- |
| 修复前参考解（pre-fix，保留为证据） | `node run.mjs --app <prep>/solution-app --mock-dir <prep>/mock_partner --port 3340 --mock-port 4340 --label ref --logdir <logs>` | 39 通过 / **1 失败（I-04）** | 10 通过 / 0 失败 | 49 / 1 | runner=1，api=1，ui=0 | [pre-fix-ref-api.log](./logs/pre-fix-ref-api.log)、[pre-fix-ref-ui.log](./logs/pre-fix-ref-ui.log)、[pre-fix-ref-summary.json](./logs/pre-fix-ref-summary.json)、[pre-fix-ref-run.log](./logs/pre-fix-ref-run.log) |
| 修复后参考解（post-fix，当前被测版本） | 同上命令（交付代理已重建黑盒） | **40 通过 / 0 失败** | **10 通过 / 0 失败** | **50 / 0** | runner=0，api=0，ui=0 | [ref-api.log](./logs/ref-api.log)、[ref-ui.log](./logs/ref-ui.log)、[ref-summary.json](./logs/ref-summary.json)、[ref-run.log](./logs/ref-run.log) |
| 初始 workspace 反向对照 | `node run.mjs --app <prep>/initial-app --mock-dir <prep>/mock_partner --port 3350 --mock-port 4350 --label initial --logdir <logs>` | 6 通过 / 34 失败 | 3 通过 / 7 失败 | 9 / 41 | runner=1，api=1，ui=1 | [initial-api.log](./logs/initial-api.log)、[initial-ui.log](./logs/initial-ui.log)、[initial-summary.json](./logs/initial-summary.json)、[initial-run.log](./logs/initial-run.log)、[initial-build.log](./logs/initial-build.log) |

说明：修复前第一次完整运行（更早，日志已被修复前版本覆盖）曾出现 API 29/11 与 UI 9/1，其中多数为套件自身对服务重启/首轮页面的断言问题，已在写套件过程中修正；修复前最终保存的证据是上表 pre-fix 轮（仅 I-04 失败）。

### 2.2 API 用例（`verifier/tests/api.test.ts`，40 条；实测基于修复后参考解 ref-api.log 与初始对照 initial-api.log）

| 编号 | 类型 | 依据条款 | 预期 | 实测（修复后参考解） | 结果 | 证据日志 |
| --- | --- | --- | --- | --- | --- | --- |
| R-01 | 回归 | R1 旧功能 / contracts 保留旧接口 | `/api/gear` 200，total=18、18 条 | 200，total=18，18 条 | 通过 | ref-api.log R-01 |
| R-02 | 回归 | 同上 | `?category=机身` 6 件全为机身 | 6 件全为机身 | 通过 | ref-api.log R-02 |
| R-03 | 回归 | 同上 | `?q=JX-SN-0007` 命中 G-07 | 1 条 G-07 | 通过 | ref-api.log R-03 |
| R-04 | 回归 | R2「已确认直属单及人工备注不得被同步改掉」 | `/api/orders` 7 单 + 2 维修，备注逐条原样（客户要求装车前复核/镜头先到先得/老客户加急/需随箱带遮光罩） | 7 单 + 2 维修，4 条备注原样 | 通过 | ref-api.log R-04 |
| R-05 | 回归 | 既有登录接口 | 正确凭证 200+Set-Cookie jx_session；错误凭证 401；GET 返回已登录用户；DELETE 清除 | 均符合 | 通过 | ref-api.log R-05 |
| R-06 | 回归 | 旧页面不回归 | GET /gear、/orders 200 且含「器材总览」/「直属单」 | 均 200 且含关键词 | 通过 | ref-api.log R-06 |
| A-01 | 权限 | R3 未登录 401 / error-codes AUTH_REQUIRED | 未登录访问 sync/列表/详情/建草稿/confirm/cancel 全部 401 AUTH_REQUIRED | 全部 401 AUTH_REQUIRED | 通过 | ref-api.log A-01 |
| A-02 | 权限 | R3 只读仅查看 / FORBIDDEN | viewer 写操作（sync/建草稿/confirm/cancel）全 403 FORBIDDEN | 全 403 FORBIDDEN | 通过 | ref-api.log A-02 |
| A-03 | 权限 | R3 角色分工 | keeper sync/建草稿 403；assistant confirm/cancel 403 | 4 项全 403 FORBIDDEN | 通过 | ref-api.log A-03 |
| A-04 | 权限 | R3 权限优先 | 未登录/越权且缺 Idempotency-Key 时返回 401/403 而非 400 | 401/403 | 通过 | ref-api.log A-04 |
| A-05 | 边界 | error-codes 缺 Idempotency-Key 400 VALIDATION_ERROR | 有权限但缺 key 的建草稿、confirm 均 400 | 均 400 VALIDATION_ERROR | 通过 | ref-api.log A-05 |
| A-06 | 边界 | error-codes 缺 sheetId 400；不存在 404 NOT_FOUND | 缺 sheetId 400；不存在 sheetId 404；不存在预占 confirm/cancel 404 | 均符合 | 通过 | ref-api.log A-06 |
| S-01 | 功能/正确性 | R1/openapi 分页同步全量落库 | 首次 sync 200 `{synced:11,pages:2,applied:11,skipped:0}` | 完全一致 | 通过 | ref-api.log S-01 |
| S-02 | 正确性 | openapi cursor 原样、nextCursor null 结束 | mock /_stats 恰 2 条 200：cursor=null→6 条；cursor=Y3Vyc29yOjY→5 条 | 2 条 200，null/6、Y3Vyc29yOjY/5 | 通过 | ref-api.log S-02 |
| S-03 | 功能 | openapi 幂等按 revision 单调 | 无变化再 sync 200，synced=11，pages=2，applied+skipped=11；列表仍 11 条内容/版本不变（记录实际分配） | 200；重复同步实际仍为 applied=11/skipped=0（套件记 `[OBSERVATION]` 容忍）；列表不变 | 通过（含观察项） | ref-api.log S-03 |
| S-04 | 正确性 | AC 列表 11 条无重漏、sheetId 唯一 | 11 条，sheetId 集合大小 11 | 11 条，唯一 11 | 通过 | ref-api.log S-04 |
| S-05 | 正确性 | openapi CallSheet 字段 / R2 R3 | 11 条逐字段（title/shootOn/loadInAt/returnAt(+00:00)/needs/revision/status）与公开 mock 数据一致 | 11 条全等 | 通过 | ref-api.log S-05 |
| S-06 | 功能/正确性 | R2 429 按 Retry-After 重试同一页，不重复不跳页 | throttle next:1 后 sync 200、11 条、2 页；至少 1 次 429；耗时≥900ms；日志按序 429(null)→200(null,6)→200(Y3Vyc29yOjY,5) | 200/11/2 页，日志序列完全一致，耗时约 8.5s（含 reset 重启）≥900ms | 通过 | ref-api.log S-06 |
| S-07 | 功能/正确性 | R2 高 revision 重发，需求可能减量 | mock 改期 PK-003 r2 needs=[机身1,镜头1]；sync 后本地 r2、needs 长度 2 且为新需求 | r2，needs 长度 2，内容一致 | 通过 | ref-api.log S-07 |
| S-08 | 正确性 | R3 乱序低 revision 不覆盖高版 | PK-003 先 r2 后 replay-old(r1) sync → 仍 r2、needs 长度 2 | 仍 r2，needs 长度 2 | 通过 | ref-api.log S-08 |
| S-09 | 功能 | R3 取消只作标记；R2 直属单/备注不被改 | PK-002 取消后本地 status=cancelled、revision 增 1；7 张直属单与备注不变 | cancelled、r2；直属单 7 条、备注不变 | 通过 | ref-api.log S-09 |
| K-01 | 功能/正确性 | openapi 详情结构 + 齐套摘要 | PK-001 详情含 sheet/occupancy/availability/complete/shortage；complete=true、shortage=0 | 结构完整，complete=true，shortage=0 | 通过 | ref-api.log K-01 |
| K-02 | 正确性 | R2 dates-and-kits UTC(+00:00)→Asia/Shanghai | PK-001 load 01-07T16:30Z（上海 01-08）→ occupancy.start=2027-01-07；PK-004 return 02-04T16:30Z（上海 02-05）→ occupancy.end=2027-02-06 | 07..10 与 ..02-06 一致 | 通过 | ref-api.log K-02 |
| K-03 | 正确性 | 占用区间=装车日前 1 天至还回日后 1 天，首尾含 | 11 条逐条 occupancy 等于手算表（EXPECTATIONS.md） | 11 条全等 | 通过 | ref-api.log K-03 |
| K-04 | 正确性 | R2 套机 A/B 齐套与缺件数；扣直属单与维修 | 11 条逐条 availability/complete/shortage 等于手算表（仅 PK-005 缺件 1，监视器可用 1；其余齐套 0） | 11 条全等 | 通过 | ref-api.log K-04 |
| K-05 | 正确性 | 同上 | PK-005 complete=false、shortage=1、监视器 available=1（qty=2） | 一致 | 通过 | ref-api.log K-05 |
| K-06 | 正确性 | R2 套机 A/B 实物不重复、整组必须齐套 | PK-001 可用件满足 A 套机≥1 组；PK-005 可用监视器 1<2 → B 套机不齐套，shortage=1 | 一致 | 通过 | ref-api.log K-06 |
| K-07 | 功能 | openapi 列表 ?date=&category=&status= | 干净同步后 ?category=监视器 → PK-003/005/008/011；?date=2027-02-07 → 仅 PK-005；?status=active → 11 条 | 集合与条数全等 | 通过 | ref-api.log K-07 |
| I-01 | 功能 | R3 同键同体返回原结果 | 建草稿 201；同 key 同 body → 201 同 id；仅 1 条该 sheetId 草稿 | 201/201 同 id，仅 1 条 | 通过 | ref-api.log I-01 |
| I-02 | 正确性 | R3/error-codes 同键异体 409 IDEMPOTENCY_CONFLICT | 建草稿后同 key 改 sheetId → 409 IDEMPOTENCY_CONFLICT，不产生新草稿 | 409，错误体正确，数量不变 | 通过 | ref-api.log I-02 |
| I-03 | 功能 | openapi confirm 200；error-codes 同键同体/异 key 再确认 | confirm 200 confirmed、days 非空；同 key 同体重发 200 响应体相等；异 key 再确认已 confirmed → 409 CONFLICT（details.status=confirmed）；days 不变 | 全部符合 | 通过 | ref-api.log I-03 |
| I-04 | 正确性 | error-codes 同 key + 不同请求体 → 409 IDEMPOTENCY_CONFLICT | 首次 confirm 带 body `{note:'first'}` → 200；同 key 带 `{note:'second',force:true}` → 409 IDEMPOTENCY_CONFLICT；再带首次 body → 200 同结果 | **修复前：第二次返回 200（失败）**；修复后：200/409 IDEMPOTENCY_CONFLICT/200 | 修复前失败 → 修复后通过 | [pre-fix-ref-api.log](./logs/pre-fix-ref-api.log)（FAIL I-04）、[i04-probe.log](./logs/i04-probe.log)、ref-api.log I-04 |
| I-05 | 观察（容忍） | error-codes 同键不同请求体（路径目标是否计入请求体未明） | 同 key 用于另一张预占 confirm：409 IDEMPOTENCY_CONFLICT 且该预占仍 draft → 通过；200 且 confirmed → 通过但记 `[OBSERVATION]` | 修复后：409 IDEMPOTENCY_CONFLICT 且第二张仍 draft（修复前为 200 并确认成功，已记入观察） | 通过（观察项已收敛） | ref-api.log I-05、i04-probe.log |
| C-01 | 正确性 | R3 确认事务内重查齐套；error-codes 第 2 条 | 干净同步后 PK-005 建草稿 201；confirm → 409 CONFLICT，details.shortage=1 且 detail 含监视器 shortage=1；草稿仍 draft | 409 CONFLICT，shortage=1，监视器 detail 一致，草稿保留 | 通过 | ref-api.log C-01 |
| C-02 | 正确性 | R3/error-codes 确认事务第 1 条 VERSION_CONFLICT | PK-003 建草稿（r1）；改期 r2 并 sync；confirm → 409 VERSION_CONFLICT；草稿仍 draft | 409 VERSION_CONFLICT，草稿保留 | 通过 | ref-api.log C-02 |
| C-03 | 正确性 | R3 同一器材同日不得有两张确认预占；error-codes 第 3 条 | PK-003 两张草稿先后确认：第一张 200（days=5 天×8 件=40 项），第二张 409 CONFLICT 且 details 含 shortage/detail；第二张仍 draft | 200（days=40）/409 CONFLICT 带明细；第二张仍 draft | 通过 | ref-api.log C-03 |
| C-04 | 性能/并发 | R3 两库管并发确认同一草稿仅一成一 409 且能读到最新状态 | Promise.all 同稿两 keeper（不同 key）→ [200,409]；胜者 confirmed；后续 GET confirmed 且 days 非空 | [200,409]（胜者 confirmed），GET 最新 confirmed、days 非空 | 通过 | ref-api.log C-04 |
| C-05 | 功能 | openapi cancel 取消并释放占用日 | PK-001 confirm 后取消 → 200 cancelled、days=[]；可用量恢复（机身 4、镜头 3、电池 4）；再 cancel 200 幂等；记录仍可读 | 均符合 | 通过 | ref-api.log C-05 |
| C-06 | 功能 | R3 通告取消不删已确认预占 | PK-002 确认后 mock 取消并 sync → 本地通告 cancelled；预占仍 confirmed、days 保留且占用仍生效（机身可用 3） | 一致 | 通过 | ref-api.log C-06 |
| X-01 | 正确性 | R3 乱序低 revision 不覆盖高版（第 2 组独立样本 PK-001） | PK-001 改期 r2 减量并同步，replay-old r1 sync → 本地仍 r2 新需求 | 仍 r2 新需求 | 通过 | ref-api.log X-01 |

### 2.3 UI 用例（`verifier/tests/ui.spec.ts`，10 条；Playwright Chromium headless，workers=1）

| 编号 | 类型 | 依据条款 | 预期 | 实测（修复后参考解） | 结果 | 证据日志 |
| --- | --- | --- | --- | --- | --- | --- |
| U-01 | 交互/回归 | R1 旧页 /gear | h1「器材总览」、18 行；点「机身」链接 → 6 行 | 18 行，筛选后 6 行 | 通过 | ref-ui.log U-01 |
| U-02 | 交互/回归 | R1 旧页 /orders | h1「直属单」、7 张直属单、2 条维修、备注可见 | 7+2 行，备注可见 | 通过 | ref-ui.log U-02 |
| U-03 | 交互 | R2 页面显示齐套/缺件数 | /shoots h1「拍摄通告」、11 行、PK-001 区间 2027-01-07 → 2027-01-10、PK-005 缺件且缺件数 1 | 11 行、区间文本、缺件 1、其余齐套 | 通过 | ref-ui.log U-03 |
| U-04 | 交互 | R2 按类别筛选 | /shoots?category=监视器 → 仅 PK-003/005/008/011 四行 | 4 行，集合一致 | 通过 | ref-ui.log U-04 |
| U-05 | 交互 | R2 按日期筛选（按占用区间） | /shoots?date=2027-02-07 → 仅 PK-005 | 1 行 PK-005 | 通过 | ref-ui.log U-05 |
| U-06 | 交互 | R2 详情占用区间、齐套/缺件数、一键建预占草稿 | /shoots/PK-001：h1 含 PK-001、区间 2027-01-07 → 2027-01-10、齐套、缺件 0、按钮「一键建预占草稿」 | 均可见 | 通过 | ref-ui.log U-06 |
| U-07 | 交互 | R1/R2 详情页一键建草稿（Server Action） | 点按钮 → 跳转/列表出现 PK-001 且 draft（/reservations） | 生成 PK-001 draft | 通过 | ref-ui.log U-07 |
| U-08 | 交互 | R3 库管在预占详情页确认 | API 建 PK-002 草稿 → keeper 打开 /reservations/{id} 见「确认」「取消」按钮；点「确认」→ API GET status=confirmed；重新打开详情页显示 confirmed（点确认后页面被 Server Action redirect 到 /shoots 列表，故重新导航到详情页核对） | API confirmed；详情页 confirmed | 通过 | ref-ui.log U-08 |
| U-09 | 交互/回归 | 既有 /login 表单 | /login 填 keeper-1/keeper-2001 提交 → 页面「已登录」 | 已登录文本可见 | 通过 | ref-ui.log U-09 |
| U-10 | 权限/交互 | R3 只读仅查看、不能只藏按钮 | viewer 登录后 /shoots 与 /shoots/PK-001 可读（200）；viewer 直接调 sync API → 403 FORBIDDEN | 页面 200；API 403 | 通过 | ref-ui.log U-10 |

### 2.4 反向对照（初始 workspace，`prep/initial-app`）

初始 workspace 为未实现 v1 接口/页面的公开初始工程（复制自 `repo/workspace/jingxia_gear`，排除 node_modules/.next/data 后 `npm ci`、`node db/reset.mjs`、`npm run build` 成功，见 [initial-build.log](./logs/initial-build.log)）。同一套件结果：

- API：6 通过 / 34 失败（[initial-api.log](./logs/initial-api.log)）。通过的都是旧功能回归：R-01、R-02、R-03、R-04、R-05、R-06。失败为 A-01..A-06（权限/错误包络缺失，/api/v1 不存在）、S-01..S-09、K-01..K-07、I-01..I-05、C-01..C-06、X-01（均因 /api/v1/* 返回 404 或旧页面不含新内容）。
- UI：3 通过 / 7 失败（[initial-ui.log](./logs/initial-ui.log)）。通过：U-01（/gear 旧页）、U-02（/orders 旧页）、U-09（/login 旧页）。失败：U-03、U-04、U-05、U-06、U-07、U-08、U-10（/shoots 及 /reservations 等新页面 404／不存在）。
- 结论：反向对照按预期暴露缺失（runner EXIT=1），说明套件对“未完成初始工程”不会误判为通过。

## 3. 发现的问题与修复验证（缺陷→修复→复跑）

### 3.1 真实缺陷：确认接口同键异体未返回 409（修复前）

- **发现时间线**：独立套件在修复前参考解黑盒上跑出 I-04 失败；交付代理随后修复并重建 `prep/solution-app`；本代理保留修复前日志并完整复跑。
- **最小复现（修复前完整套件运行，原始断言见 [pre-fix-ref-api.log](./logs/pre-fix-ref-api.log)）**：
  - 助理登录 → `POST /api/v1/shoots/sync` → 200 `{synced:11,pages:2,applied:11,skipped:0}`；
  - `POST /api/v1/reservations`（Idempotency-Key `idem-draft-3`，body `{sheetId:'PK-006'}`）→ 201；
  - `POST /api/v1/reservations/{id}/confirm`（key `idem-confirm-3`，body `{note:'first'}`）→ 200 confirmed；
  - **同一 key `idem-confirm-3`，body 改为 `{note:'second',force:true}` → 修复前实际返回 200（应 409 IDEMPOTENCY_CONFLICT）**；
  - 原始失败摘要：`AssertionError: expected 200 to be 409 // Object.is equality`，位置 `tests/api.test.ts:446:23`（`expect(c2.status).toBe(409)`），一轮 Vitest 汇总 `Tests 1 failed | 39 passed (40)`；同轮 UI 10/10 通过。草稿端点同 key 异体在同一轮已正确返回 409（I-02 通过），说明缺陷仅在 confirm 路径的幂等指纹/比对未包含请求体与端点。
- **违反条款**：`repo/contracts/error-codes.md` 第 22–23 行「同一 key + 不同请求体 → 409 IDEMPOTENCY_CONFLICT」；`repo/task/R3.md`「`POST /api/v1/reservations` 与 `/confirm` 必须带 Idempotency-Key：同键同体返回原结果，异体 409」。
- **修复追踪**：交付代理于 2026-12-31 通知已修复「幂等指纹含端点+请求体；同 key 全局查找比对 endpoint/指纹，不同→409 无副作用；同键同目标同体重放」并重建黑盒。
- **修复后复跑**：I-04（200/409 IDEMPOTENCY_CONFLICT/200）、I-05（同 key 异目标 confirm → 409 且目标仍 draft）、全部 50 条用例通过（ref-api.log / ref-ui.log / ref-summary.json，runner EXIT=0）。独立聚焦探测脚本 `verifier/i04-probe.mjs` 修复后实际输出见 [i04-probe.log](./logs/i04-probe.log)：`confirm bodyA -> 200`、`confirm bodyB diff -> 409 {"code":"IDEMPOTENCY_CONFLICT",...}`、`confirm bodyA again -> 200`、`diff key same body -> 409 CONFLICT（预占不是草稿状态）`；另同 key 异目标 confirm 修复前实测为 200 并确认成功（修复前首次黑盒探测观察到），修复后由 I-05 断言为 409 且目标仍 draft。
- **结论**：缺陷真实、已修复、复跑验证通过；未修改 solution。

### 3.2 观察项（非缺陷，建议澄清文档口径）

1. **重复同步计数**：同 revision 无变化时再次同步，参考解返回 `applied=11, skipped=0`（即把未变化也计为 applied）；契约只要求返回 `{synced,pages,applied,skipped}` 与「幂等、按 revision 单调」，未定义无变化应计哪边。独立套件 S-03 容忍 `applied+skipped=11` 并记录观察值。建议文档明确该计数语义（不影响功能正确性）。
2. **页面上未登录可访问 /shoots、/gear、/orders**：未登录 GET /shoots 与详情返回 200 只读页面；写操作按钮/Server Action 仍按权限拦截（API 401/403 已验证；U-10 验证 viewer 调 API 403）。R3 要求「未登录 401、越权 403，不能只藏按钮」主要针对接口与 Server Action；未明确页面层是否必须 401/跳登录，故记为观察不判缺陷。
3. **U-08 页面跳转**：点击预占详情的「确认」后 Server Action 导致浏览器落到 /shoots 列表（非详情页）；功能上 API 已 confirmed、重新打开详情页显示 confirmed。页面交互体验可改进（确认后应留在详情页或跳预占列表），但契约未规定跳转目标，记为观察。
4. **UI 的 U-10 对 viewer 页面元素的断言**：套件主要断言页面只读可访问（200）与 API 越权 403；不强制页面是否隐藏按钮（页面实际未提供写操作按钮或对 viewer 不渲染写表单）。

## 4. 实跑命令、输出路径与退出码

```
# 参考解（修复前，独立套件第 2 轮）
cd verifier && node run.mjs --app <review>/prep/solution-app --mock-dir <review>/prep/mock_partner --port 3340 --mock-port 4340 --label ref --logdir <review>/logs
# → runner EXIT=1；API 39 passed / 1 failed（I-04），UI 10 passed / 0 failed（保存为 pre-fix-* 日志）

# I-04 聚焦探测（修复前与修复后各一次）
cd verifier && node i04-probe.mjs <review>/prep/solution-app <review>/prep/mock_partner 3360 4360
# → EXIT=0；输出见 logs/i04-probe.log（最终保存为修复后 200/409/200 输出；修复前的 200 响应对应日志在交回前已由修复后重跑覆盖，但 pre-fix-ref-api.log 保留 I-04 FAIL 原始断言）

# 参考解（修复后，当前被测版本）
cd verifier && node run.mjs --app <review>/prep/solution-app --mock-dir <review>/prep/mock_partner --port 3340 --mock-port 4340 --label ref --logdir <review>/logs
# → runner EXIT=0；API 40 passed / 0 failed；UI 10 passed / 0 failed；合计 50/50
#   logs/ref-api.log、logs/ref-ui.log、logs/ref-db-reset.log、logs/ref-summary.json、logs/ref-run.log（runner 控制台）

# 初始 workspace 构建与反向对照
cd <review>/prep/initial-app && npm ci && node db/reset.mjs && npm run build   # BUILD EXIT=0
cd verifier && node run.mjs --app <review>/prep/initial-app --mock-dir <review>/prep/mock_partner --port 3350 --mock-port 4350 --label initial --logdir <review>/logs
# → runner EXIT=1；API 6 passed / 34 failed；UI 3 passed / 7 failed；合计 9 passed / 41 failed
#   logs/initial-api.log、logs/initial-ui.log、logs/initial-db-reset.log、logs/initial-summary.json、logs/initial-run.log、logs/initial-build.log
```

每条日志首部均有 `### CMD`、`### START`（ISO 时间）、`### EXIT CODE` 与 `### ORIGINAL STDOUT+STDERR`（原始输出）；`result.json` 的 `ref`/`initial` 字段取自各轮真实 summary。

## 5. 性能说明

- 题包没有吞吐/延迟硬门槛；套件不做性能基准。
- 并发类交互已覆盖：C-04（两库管同稿并发确认，Promise.all，恰一 200 一 409 且最新状态可读）；S-06（429 重试耗时下界≥900ms 与同页重试序列）。
- 套件按顺序执行以避免共享 DB 干扰；需要干净状态的用例通过 `app-ctl.mjs stop-reset-start` 重置（每次约数秒）。运行耗时：参考解 API 约 88–91s、UI 约 22–25s；初始对照 UI 约 2.6 分钟（失败用例等待 10s 超时为主）。

## 6. 对旧 verifier（repo/verifier）的覆盖评估（写完独立套件后才阅读）

旧 verifier 组件：`tests/api.test.ts`（181 行，约 19 个 `it`，分 AC3-1..AC3-10 片段）、`tests/ui.spec.ts`（5 个 test）、`tests/helpers.ts`、`run_all.mjs`、`README.md`。

### 6.1 旧 verifier 覆盖点

- 同步：2 页 11 条、`synced=11/pages=2`；本地列表 11 条 sheetId 唯一。
- 日期：PK-001 区间 start=2027-01-07；PK-002 end=2027-01-14。
- 齐套：PK-001 complete=true/shortage=0；PK-005 complete=false/shortage=1；PK-001 机身可用 4。
- 429：throttle next:1 后 sync 仍 11 条 2 页，/stats 最近 5 条含 429（仅查 statuses.includes(429)，不核对 cursor/条数顺序与耗时）。
- 改期/取消/乱序：PK-002 r2 needs 长度 2；PK-004 cancel status；PK-003 replay-old 仍 r2。
- 幂等（草稿）：同键同体 201 同 id、同键异体 409 IDEMPOTENCY_CONFLICT、缺 key 400。
- 并发确认（同 key 不同 key 两请求 Promise.all）[200,409] 与最新 confirmed；权限：未登录 401 AUTH_REQUIRED、viewer sync 403、assistant confirm 403、keeper sync 403；旧 /api/gear 与 /api/orders 回归。
- UI：/gear 18 行+机身筛选 6、/orders 7 行、/shoots 11 行+三脚架 4+date 1 行、PK-001 详情区间/齐套/按钮、PK-005「缺件数 1」。

### 6.2 旧 verifier 的遗漏 / 偏差（独立套件的补充）

1. **幂等只覆盖草稿端点，未覆盖 /confirm 的同键异体与同键异目标**：旧版没有任何 confirm 请求体不一致断言 → 正是本次修复前参考解 I-04 缺陷所在，旧 verifier 会漏检。独立套件 I-04/I-05 补上（I-04 曾真实失败并驱动修复）。
2. **幂等键持久性（进程重启后仍有效）未覆盖**：error-codes 明确「幂等键要落库（进程重启后仍有效）」，旧版无重启类用例；独立套件说明：本轮独立套件未实际重启验证该条（列为未覆盖项，见第 7 节）。
3. **缺 Idempotency-Key 仅测建草稿，未测 confirm**；独立套件 A-05 两者都测。缺 sheetId 400、不存在 sheetId/reservation 404 未覆盖；独立 A-06 补上；权限优先级（401/403 优先于 400）未覆盖；独立 A-04 补上；assistant cancel 403、keeper 建草稿 403 未覆盖；独立 A-02/A-03 补上。
4. **全部 11 条通告的占用区间与最小可用量/齐套缺件数未覆盖**：旧版只抽查 PK-001、PK-002、PK-005；独立 K-03/K-04 用公开种子+通告手算全 11 条（见 EXPECTATIONS.md）逐条核对，K-02 补 PK-004 return 跨日（02-04T16:30Z→上海 02-05→end 02-06），K-06 补套机 A/B 整组校验，K-07 补列表 /api/v1/call-sheets 的 ?date/?category/?status 筛选。
5. **字段落库逐条核对缺失**：旧版只查数量/版本/needs 长度，不核对 title/shootOn/loadInAt/returnAt 原样、needs 具体内容；独立 S-05 逐条深比较公开 mock 数据。
6. **429 断言偏弱**：旧版只查 /stats 最近 5 条含 429，不核对重试时是否用同一 cursor、是否 6+5 条、是否等待 Retry-After；独立 S-06 断言日志序列 `429(null) → 200(null,6) → 200(Y3Vyc29yOjY,5)` 与耗时≥900ms。
7. **取消与占用释放未覆盖**：旧版只查通告 status=cancelled，没有预占取消（/cancel）及释放占用日/幂等取消、取消通告不删已确认预占（R3）；独立 C-05/C-06 补上。
8. **确认事务重查版本过时 VERSION_CONFLICT、齐套不足 CONFLICT 明细、同日唯一（两张草稿先后确认）未覆盖**：旧版完全没有这几类冲突断言；独立 C-01/C-02/C-03 补上。
9. **确认同键同体重放 200 同结果未覆盖**：旧版只测建草稿同键同体；独立 I-03 补 confirm 重放 + 异 key 再确认 409 CONFLICT + days 不变。
10. **UI 未覆盖草稿/确认页面交互、viewer 权限、日期/类别筛选的集合断言**：旧版只查行数与静态文本；独立 U-03/04/05/06/07/08/09/10 覆盖点击一键建草稿、keeper 确认按钮→API→详情 confirmed、登录表单、viewer 只读+API 403，并断言筛选后的 PK 集合。
11. **旧 UI 用例筛选口径偏浅**：`/shoots?category=三脚架` 期望 4 行与公开 mock 数据一致（needs 含三脚架的为 PK-003、PK-005、PK-009、PK-011 共 4 条；`监视器` 为 PK-003、PK-005、PK-008、PK-011 共 4 条），但旧用例只断言行数、不断言具体 PK 集合，无法区分错选；旧版 `/shoots?date=2027-01-08` 期望 1 行：公开数据里 shootOn=2027-01-08 与占用区间覆盖 2027-01-08 都只命中 PK-001，因此该样例无法区分筛选是“按拍摄日”还是“按占用区间”（契约口径为占用区间）；独立版使用 `?date=2027-02-07`（PK-005 shootOn=2027-02-08，仅占用区间 02-06..02-10 覆盖 02-07）并按占用区间口径推导，`?category=监视器` 断言 PK 集合为 PK-003/005/008/011。
12. **旧 runner 风险**：`run_all.mjs` 先跑 UI 再跑 API（依赖干净种子）、`partner.kill()/next.kill()` 只杀父进程不保证子进程树（Windows 上 next start 常为子进程树），且无日志退出码落盘；独立 runner 用 detached+taskkill /T /F、清端口、DB/mock 重置、逐步记录退出码。

### 6.3 旧 verifier 与独立 verifier 的用例数对比

旧版约 19 个 API it + 5 个 UI test（共约 24）；独立版 40 API + 10 UI = 50。

## 7. 限制与未覆盖项

1. **幂等键跨进程/重启持久性未实际测试**：error-codes 要求落库、重启后仍有效；独立套件未包含“重启后重放同 key”用例（时间与稳定性原因列为未覆盖项；旧 verifier 亦未覆盖）。建议后续补一条：建草稿+确认后重启 Next，再以同 key 重放应得原结果且不产生副作用。
2. 仅以公开种子/公开 mock 数据推导期望，未做模糊测试、未测并发同步/并发建草稿竞争（仅测并发确认同一草稿）。
3. 页面层只读/未登录行为按实际 200 页面记为观察，不判定为违约（文档未明确页面必须 401/重定向）。
4. 参考解在修复后的重复同步计数语义（applied=11/skipped=0）与文档未冲突但未明示，已记为观察项。
5. 初始 workspace 反向对照的 UI 失败中包含超时等待（10s），属预期失败；未对其做进一步功能细分。

## 8. 结论

- 修复前参考解黑盒在独立套件下暴露 1 个真实缺陷：`/confirm` 同 Idempotency-Key 异请求体未返回 409 IDEMPOTENCY_CONFLICT（I-04）；该缺陷已由交付代理修复（幂等指纹含端点+请求体、同 key 全局比对 endpoint/指纹、异体 409 无副作用、同键同目标同体重放），修复后独立套件 50/50 全通过（runner EXIT=0）。
- 初始 workspace 反向对照 9 通过 / 41 失败（runner EXIT=1），证明套件对未实现工程具备区分力。
- 旧 verifier 偏重冒烟与少量抽查，遗漏了本次真实缺陷（confirm 幂等异体）、VERSION_CONFLICT/齐套明细/同日唯一、取消释放、全 11 条手算核验、429 cursor 级校验、字段落库核对、UI 交互与权限等；独立套件已补充，并在 README 与 EXPECTATIONS.md 逐条列明依据与预期。
- 遗留未覆盖项：幂等键跨进程重启持久性。

---
独立复核代理 reviewer-22210
会话 id：bef13e48-6655-4ddf-8bd9-f9a75b74f3fc
2026-12-31（Asia/Shanghai）
