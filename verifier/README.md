# verifier · 独立验收器

独立工程师编写（未参与参考解实现）的黑盒验收器：只通过 HTTP 接口与页面观察行为，不引用被测实现的内部模块。

- `tests/api.test.ts` — Vitest 黑盒接口套件（AC1–AC5 的接口与回归断言）
- `tests/ui.spec.ts` — Playwright 页面套件（/gear、/shoots、详情、/orders）
- `tests/helpers.ts` — 登录会话与请求辅助

## 运行

```bash
# 先准备一份已应用参考解的工程在 ../.scratch/soltest （或任意目录）
# 启动 mock_partner（端口 4310）与应用（端口 3310）之后：
VERIFY_BASE_URL=<应用地址> MOCK_PARTNER_URL=<模拟器地址> npx vitest run --config vitest.config.ts
VERIFY_BASE_URL=<应用地址> npx playwright test --config playwright.config.ts
```

环境变量 `VERIFY_BASE_URL` 与 `MOCK_PARTNER_URL` 由 runner 注入（`run_all.mjs` 自动完成起服务）。

## 覆盖

| 文件 | 覆盖 |
| --- | --- |
| api.test.ts | 两页 cursor 无重漏；+00:00 转 Asia/Shanghai；套机齐套与缺件；前后 1 天边界；直属单/维修回归；429 重试；改期与取消；旧 revision 不覆盖；幂等重放；并发确认一成一 409；401/403 与旧页回归 |
| ui.spec.ts | /gear 18 件与类别筛选、/orders 直属单、/shoots 列表与筛选、详情占用区间/齐套/缺件、一键建草稿按钮 |
