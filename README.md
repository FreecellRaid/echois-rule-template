# 回声岛规则开发模板

一个仓库管理一套规则的车卡模板、自定义指令和沙盒面板。三类资源都可以按需添加多个。仓库初始为空，使用 Node.js 22.12+、pnpm 10.33.2 和 @echois/cli 0.1.5。

## 开始

在派生仓库根目录运行 `pnpm install --frozen-lockfile`。已有规则时，用 `pnpm exec echois rules search "规则名"` 核对 ID，再把 rule.json 写成 `{"ruleId":"实际规则ID"}`。本地试做可保留空对象。

```sh
pnpm add:template creator
pnpm add:script check
pnpm add:sandbox panel
pnpm dev template creator
# 在另一个终端预览面板
pnpm dev sandbox panel
```

目录名用英文字母或数字开头，可包含短横线和下划线。新指令默认用目录名作为触发词。作品标题、简介、参数和触发词在各自的 echois.json 编辑。新增车卡和指令时复制规则 ID，后续更改 rule.json 时请同步核对已有作品的 fields.ruleId。构建会检查一致性。沙盒单独绑定作品。每个沙盒位于 `sandbox/<名称>/`，构建结果在 `dist/sandbox/<名称>/index.html`。项目命令使用 `sandbox`，底层调用官方 `echois frame`。

| 资源 | 编辑入口 | 本地行为 |
| --- | --- | --- |
| 车卡 | templates/creator/src/App.vue | Vue 单文件构建，独立预览显示草稿与提交消息 |
| 指令 | scripts/check/index.ts | 导出默认函数，esbuild 打包为平台函数体 |
| 沙盒 | sandbox/panel/src/App.vue | 编辑 dev/fixture.ts 设置模拟数据，生产使用宿主 Vue |

跨资源复用的类型与纯函数放在 packages/core/index.ts。指令可从 `../../packages/core` 导入，面板和车卡的 src 下使用 `../../../packages/core`。修改 starters/ 仅影响以后创建的资源。工程命令见 tools/rule.ts。

## 验证

```sh
pnpm check  # 检查工具、测试、共享代码和 Vite 配置
pnpm build script check
pnpm build sandbox panel
pnpm build
pnpm verify
```

构建自动发现资源，执行类型检查、打包和官方 lint。根目录 dist/ 按资源路径汇总结果。各资源内部的 build/ 或 dist/ 供官方 CLI 读取。verify 还会在临时目录从零创建并构建三类示例，测试结束后清理。业务测试可添加到 tests/*.test.ts。

本地模拟仅覆盖单客户端常用操作。在平台另行验证车卡恢复和再编辑、指令参数与写入效果、面板权限与多人同步。协议可用 `pnpm exec echois guide` 及各类型的 guide 离线查阅。

## 保存到回声岛

仅在派生仓库内核对目标后运行，例如 `pnpm run push script check`。一次指定一个资源，先构建检查，再由官方 CLI 使用环境变量 ECHOIS_TOKEN 保存。首次保存默认私密，可能影响作者自己已启用指令的房间。公开和送审在网页操作。

保留 CLI 写回的 echois.json 绑定，echois.local.json 只保留在本机。已有作品先通过对应类型的 pull 拉到新目录对照，保留原绑定及本地同步基线，按工程入口迁移源码。遇到冲突时重新拉取比较，避免覆盖线上改动。不要把令牌写入仓库。
