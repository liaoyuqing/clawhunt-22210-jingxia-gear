# verification · 实跑证据

本目录只放实际执行过的命令输出与汇总，不包含未发生的运行。

| 文件 | 内容 |
| --- | --- |
| `ac1-package.txt` | `node scripts/verify-package.mjs` 输出：missing=[]，counts 全部相符，PACKAGE CHECK PASS，EXIT=0 |
| `ac2-clean-run.txt` | 干净目录两轮复跑汇总（第一轮初始 workspace：npm ci/db:reset×2/test/typecheck/build；第二轮参考解：apply/ci/db:reset/typecheck/build/verifier） |
| `clean-initial-raw.txt` | 第一轮 5 条命令的原始输出（已脱敏本机路径前缀），含 EXIT 行 |
| `clean-verifier-raw.txt` | 第二轮 verifier 的原始输出：Playwright UI 5 passed；Vitest API 19 passed；VERIFIER ui exit=0 api exit=0 |
| `clean-install-round1.txt` | 第一轮 npm ci 的原始输出（added 76 packages in 44s，EXIT=0） |
| `ac4-reverse-initial-raw.txt` | 反向对照：未应用参考解的初始 workspace 跑同一 verifier → UI 2 passed/3 failed；API suite failed；VERIFIER ui exit=1 api exit=1（证明不完整实现不通过） |
| `ac5-uniqueness.txt` | 来源授权与唯一性签核 |

环境：Windows、Node v22.22.2、npm 11.12.1、Playwright 1.66.1 Chromium headless、Asia/Shanghai。
日志脱敏：本机工作目录前缀折叠为 `<workspace>`；不改数字、耗时、退出码。
