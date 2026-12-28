# 拍板 拍摄通告 API 模拟器

虚构的「拍板」拍摄通告服务，供「镜匣器材库」接口联调题做本地对端。纯 Node 标准库，无依赖。

## 启动

```bash
node mock_partner/server.mjs
```

端口由 `MOCK_PARTNER_PORT` 环境变量指定（未设时用默认端口，以启动输出为准）。

## 两个页面

- `/`：通告总览页（11 条、当前 revision/status）。
- `/control`：控制台页（改期、取消、429、乱序的触发说明）。

## 接口

- `GET /v1/call-sheets?cursor=`：分页通告。每页 6 条，共 2 页 11 条；`nextCursor` 为 null 表示结束。
  不透明游标必须原样带回。
- `GET /_stats`：已收到的请求日志（验证「只翻 2 页」）。
- `POST /_reset`：重置到初始状态。
- `POST /_control/reschedule`：改期重发同一 `sheetId`、更高 `revision`（可减量）。
- `POST /_control/cancel`：把某条通告置为 `cancelled`（revision +1）。
- `POST /_control/throttle`：`{ "next": N }` 让随后 N 次请求返回 429 + `Retry-After`；`{ "every": N }` 每 N 次限流一次。
- `POST /_control/replay-old`：`{ "sheetId": "PK-001" }` 让下一次列表把该条以旧 revision 回放（乱序）。
- `POST /_control/replay-clear`：清除回放。

## 数据

`data/call-sheets.json`：11 条初始通告（`sheetId`、`title`、`shootOn`、`loadInAt`、`returnAt`、`needs`、`revision`、`status`）。
`loadInAt` / `returnAt` 带 `+00:00`，业务日期按 Asia/Shanghai 日算（见 `contracts/dates-and-kits.md`）。
