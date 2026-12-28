# 错误码口径

所有 /api/v1 接口失败时统一返回：

```json
{ "error": { "code": "CODE", "message": "人类可读说明", "details": { } } }
```

| code | HTTP | 什么时候 |
| --- | --- | --- |
| AUTH_REQUIRED | 401 | 没有登录会话（cookie jx_session 缺失或无效） |
| FORBIDDEN | 403 | 已登录但角色无权做这件事（只读做任何写操作；助理做确认/取消；库管做同步/建草稿） |
| VALIDATION_ERROR | 400 | 参数缺失或格式不对（含缺 Idempotency-Key、缺 sheetId） |
| NOT_FOUND | 404 | sheetId / reservation id 不存在 |
| IDEMPOTENCY_CONFLICT | 409 | 同一 Idempotency-Key 配了不同请求体 |
| CONFLICT | 409 | 确认时重查失败：齐套不足 / 缓冲冲突 / 同日已有确认预占 / 草稿已非 draft |
| VERSION_CONFLICT | 409 | 草稿基于的 revision 已经过时（新 revision 已到） |

## 幂等口径

- `POST /api/v1/reservations` 与 `POST /api/v1/reservations/{id}/confirm` 必须带 `Idempotency-Key` 请求头。
- 同一 key + 同一请求体 → 返回第一次的结果（同 HTTP 状态码、同响应体），不再执行副作用。
- 同一 key + 不同请求体 → 409 `IDEMPOTENCY_CONFLICT`。
- 幂等键要落库（进程重启后仍有效），不能只放内存。

## 确认事务

`POST /api/v1/reservations/{id}/confirm` 必须在一个事务里重查：
1. 通告 revision 是否仍等于草稿记录的快照 revision（不等 → 409 VERSION_CONFLICT）；
2. 占用区间内每一类别的可用量是否仍然够（不足 → 409 CONFLICT，details 带缺件明细）；
3. 是否已有同一器材同日的确认预占（有 → 409 CONFLICT）；
4. 然后写入占用日，状态改 confirmed。
两个库管同时确认同一张草稿：只能一个人成功，另一人 409 且读得到最新状态。
