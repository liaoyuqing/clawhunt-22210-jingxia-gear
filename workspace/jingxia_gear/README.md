# 镜匣器材库 · 初始工程

Next.js 15（App Router）+ TypeScript + SQLite（Node 22 自带 `node:sqlite`）的器材库内部系统初始状态。

## 已有功能（不要破坏）

- `/gear` 器材总览（类别筛选、关键词搜索）
- `/orders` 直属单与维修封锁
- `GET /api/gear`、`GET /api/orders`
- `POST /api/session` 演示账号登录（`username` + `loginCode`），`GET /api/session` 当前用户，`DELETE /api/session` 退出

## 命令

```bash
npm ci
npm run db:reset   # 生成 data/jingxia.db 并写入种子
npm run test
npm run build
npm run start
```

种子：18 件序列号器材、2 种套机（`kits` / `kit_items` 已建表）、7 张直属单、2 条维修封锁、4 个演示账号（`db/seed/users.json`）。

## 数据文件

- `db/migrations/001_initial.sql`：现有表结构
- `db/reset.mjs`：重置数据库并灌入 `db/seed/*.json`
- 默认数据库文件在 `data/jingxia.db`（可用 `JINGXIA_DB_PATH` 覆盖）
