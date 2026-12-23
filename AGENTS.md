# 回声岛规则项目

先读 README.md 和 rule.json。确认要改的资源，查看对应目录的 echois.json。新资源使用 pnpm add:类型 名称 创建。starters/ 只影响以后创建的资源。

- 车卡模板在 templates/，检查草稿恢复和提交。指令在 scripts/，检查参数和副作用。沙盒在 sandbox/，项目命令使用 sandbox，以对应的 ei.d.ts 为准，多客户端订阅和定时器要避免重复写入。
- 协议用 pnpm exec echois template guide、script guide 或 frame guide 查阅。共用规则放 packages/core/，不要直接修改 build/、dist/。
- 使用用户默认 pnpm store，运行 pnpm install --frozen-lockfile。单项验证用 pnpm build 类型 名称，完成后运行 pnpm verify。说明哪些行为还需网页或房间验收。
- 仅在用户明确要求时推送指定作品。保留已有绑定，令牌从环境读取，不记录令牌，不提交 echois.local.json。遇到冲突先拉到新目录比较。
