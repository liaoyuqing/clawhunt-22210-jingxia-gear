# 日期与套机口径

## 时间

- 拍板的 `loadInAt` / `returnAt` 是带 `+00:00` 的 UTC 时间戳。
- 所有「哪一天」的判断按 **Asia/Shanghai** 的日历日算：把时间戳换算到 UTC+8 再取日期（`YYYY-MM-DD`）。
  - 例：`2027-01-07T16:30:00+00:00` 在 Asia/Shanghai 是 2027-01-08 00:30，属于 1 月 8 日。
- `shootOn` 是拍板直接给的 Asia/Shanghai 业务日期。

## 占用（缓冲）

一张通告的**占用区间** = 装车日（loadInAt 的 Asia/Shanghai 日）**前 1 天** 至 还回日（returnAt 的 Asia/Shanghai 日）**后 1 天**，**首尾都含**。

例：loadInAt → 2027-01-08，returnAt → 2027-01-09 ⇒ 占用 2027-01-07 至 2027-01-10 共 4 天。

占用区间内的每一天，都要把相关器材从可用量里扣掉（已确认的预占按 reservation_days 逐日占）。

## 可用量

某类别某天的可用量 = 该类别 active 器材数 − 当天被以下任一占用的器材数：

- 已确认直属单（`direct_orders.status = confirmed`，`start_date <= 当天 <= end_date`）
- 维修封锁（`maintenance.start_date <= 当天 <= end_date`）
- 已确认预占的占用日（`reservation_days.day = 当天`）
- 草稿不算占用。

「整段可用」= 占用区间内**每一天**都可用（不是只看某一天）。

## 套机

| 套机 | 组成 |
| --- | --- |
| A | 机身×1 + 镜头×1 + 电池×2 |
| B | 机身×2 + 镜头×2 + 监视器×2 + 三脚架×2 |

- 套机必须**整组齐套**：每个类别的数量都要够；同一套内**实物序列号不得重复**（不能拿同一件器材顶两个坑）。
- 「缺件数」= 各需求类别 `max(0, qty − 可用量)` 之和。
- 页面/详情同时给「齐套」布尔与「缺件数」整数，可按日期、按类别筛选。

## 修订（revision）

- 同一 `sheetId` 的 `revision` 单调：只接受更大的 revision；乱序到达的低 revision 不得覆盖高版本（静默跳过并计数）。
- 拍板重发高 revision 时可减量，或把 `status` 改成 `cancelled`。
- `cancelled` 只是标记提示，**不删已确认的预占**（已确认的预占仍在、仍占日期）。
- 已确认直属单及人工备注（`direct_orders.note`）不得被同步改掉。
