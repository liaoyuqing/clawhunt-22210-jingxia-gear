# 参考解 · 镜匣器材库 × 拍板通告接口

`solution/files/` 是覆盖在初始 workspace 之上的完整参考实现（同路径覆盖 + 新增文件）。
`apply.mjs` 把 workspace 复制到目标目录并盖上参考解。

```bash
node solution/apply.mjs <目标目录>
cd <目标目录>
npm ci
npm run db:reset   # 输出：{"gear":18,"kits":2,"directOrders":7,"maintenance":2,"callSheets":11,"users":4}
npm run build
npm run start
```

## 参考解新增/改动

- `db/migrations/002_call_sheets.sql`：call_sheets / call_sheet_needs / reservations / reservation_items / reservation_days / idempotency_keys
- `db/reset.mjs` + `db/seed/call-sheets.json`：重置时灌入 11 条拍板通告
- `lib/time.ts`：Asia/Shanghai 日换算、占用区间（装车日前 1 天至还回日后 1 天，首尾含）
- `lib/auth.ts`：Route Handler 角色门（401/403）
- `lib/availability.ts`：逐日可用量（直属单 + 维修封锁 + 已确认预占日）
- `lib/call-sheets.ts`：拍板分页同步（429 按 Retry-After 重试同页；revision 单调 upsert）
- `lib/reservations.ts`：草稿、幂等、事务内重查确认、取消
- `lib/actions.ts`：Server Action 版本的角色检查
- `app/api/v1/**`：本地接口 7 件
- `app/shoots/**`、`app/reservations/**`：新增页面

## 关键点

- 事务：`BEGIN IMMEDIATE` 内重查状态、revision、可用量，再写 `reservation_days`（PRIMARY KEY (gear_id, day) 唯一约束兜底同日冲突）。
- 幂等：idempotency_keys 表（key 为主键，+ endpoint + request_hash + status_code + response_text）。幂等指纹 = 端点（含预占 id）+ 规范化请求体；同键同目标同体重放原结果（同状态码、同响应体），同键用于不同目标或不同请求体 → 409 `IDEMPOTENCY_CONFLICT`，不产生副作用。v2 返修修正：v1 的 confirm 幂等指纹只含预占 id、未含请求体，且按 key+endpoint 查询会覆写同键记录；`findIdempotency(key)` 改为按 key 全局查找并比对 endpoint 与指纹。
- 权限：所有写路由首先 `requireRoles`（assistant 可 sync/建草稿，keeper 可 confirm/cancel，viewer 只读，未登录 401）。
