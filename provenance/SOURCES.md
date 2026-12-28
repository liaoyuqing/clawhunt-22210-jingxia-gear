# 逐项来源

| 组 | 文件 | 来源 | 说明 |
| --- | --- | --- | --- |
| 任务书与三轮反馈 | task/brief.md、task/R1.md、task/R2.md、task/R3.md | 原创虚构 | 三轮反馈按时间顺序，冲突以 R3 为准 |
| 契约 | contracts/* | 原创虚构 | OpenAPI、错误码、日期与套机口径 |
| 初始工程 | workspace/jingxia_gear/** | 原创代码 | Next.js 15 App Router + TypeScript + SQLite，全部虚构数据 |
| 模拟器 | mock_partner/** | 原创代码 | 拍板通告 API 模拟器（纯 Node 标准库） |
| 参考解 | solution/** | 原创代码 | 覆盖在初始工程上的参考实现 |
| 验收器 | verifier/** | 独立原创代码 | 黑盒 Vitest + Playwright |
| 种子数据 | workspace/jingxia_gear/db/seed/*.json | 原创合成 | 18 件序列号器材、2 种套机、7 张直属单、2 条维修、4 个演示账号 |
| 通告数据 | mock_partner/data/call-sheets.json | 原创合成 | 11 条通告，2 页 |

无外部图片、字体或文章引用。所有数字均由本题种子数据推导。
