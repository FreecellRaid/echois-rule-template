# 回声岛规则开发

本文件是项目唯一的 Agent 入口。先读 README.md 和 rule.config.ts，再按任务查看 works/ 下相关资源的 echois.json 与模块说明。资源可独立存在，不预设玩家卡、怪物卡或面板之间的对应关系。

| 任务                   | 位置                                            | 从根目录验证             |
| ---------------------- | ----------------------------------------------- | ------------------------ |
| 规则、模型             | packages/core、packages/models                  | pnpm test、pnpm verify   |
| 数据、索引             | data/README.md、tools/data.ts                   | pnpm check:data          |
| 创建器                 | templates/名称、packages/platform/template.d.ts | pnpm build template 名称 |
| 自定义指令             | scripts/名称、packages/platform/script.d.ts     | pnpm build script 名称   |
| 沙盒工具               | sandbox/名称、该目录 ei.d.ts                    | pnpm build sandbox 名称  |
| 素材映射               | tools/assets.ts、tools/vite.ts                  | pnpm assets:check        |
| 模拟、脚手架、工程命令 | dev/mock、starters、tools                       | pnpm verify              |

## 维护约定

- 使用中文说明和 TypeScript，依赖版本集中在 pnpm-workspace.yaml。使用默认 pnpm store，执行 pnpm install --frozen-lockfile。安装受阻时申请权限。
- 新资源用 pnpm add:类型 名称。修改 starters/ 仅影响新资源。修改源码，由构建更新 works/ 内的产物。保留作品配置和本机状态，禁止清空 works/。共用逻辑保持纯函数，变更数据和角色字段后联查所有使用方。
- 官方协议通过 pnpm exec echois template guide、script guide 或 frame guide 查阅。保留官方类型原样。规则依据以规则正文和印刷页码为准，资料缺失时说明。不要另建交接文档。
- references/ 只读，除 README.md 外与 local/ 一律不提交，不强制添加或复制未获授权的内容。素材、数据和规则正文提交前确认授权。
- 订阅主要用于刷新，避免多客户端重复写入。沙盒自动写共享数据时按官方要求设置 GM 守卫。创建器核对草稿、提交和再编辑。指令检查缺参、边界及副作用。
- 完成后执行 pnpm verify，区分本地与平台验证结果，详见 docs/release.md。验证通过后主动在本地提交，仅暂存本次任务的改动。
- 仅在明确授权范围内上传素材、写房间、推送回声岛或 GitHub。令牌只从环境读取，禁止记录。保留作品绑定，冲突时用 pnpm restore 类型 名称 隔离比较。先合并差异，再采用确认码。

## 代码格式

- TypeScript 开启严格检查。新工具和测试用 .ts，Vue 组件使用 `<script setup lang="ts">`。命名保持与同模块一致。
- 遵循 .editorconfig 和 .prettierrc.json。使用 UTF-8、LF、四个空格缩进、单引号和分号。Prettier 的目标行宽为 100，Vue 顶层 script 和 style 内容不额外缩进。
- 用 `pnpm exec prettier --write 路径` 格式化改动文件，整仓整理时用 `pnpm format`。提交前运行 `pnpm verify`，其中 `pnpm format:check` 只检查，不修改文件。不要顺带格式化其他人的改动。
- 官方声明、作品绑定、锁文件、数据 JSON、素材、规则正文、参考资料与生成目录见 .prettierignore。修改脚手架时同时验证新生成的作品。

## Git 提交

标题格式为 `类型-模块: 中文简介`，英文冒号后留一个空格。标题与正文间空一行，正文用 `- ` 开头的无序列表逐项说明行为变化和原因。

```text
feat-sandbox: 支持按法术等级筛选

- 复用规则数据中的等级字段
- 增加无等级法术和空结果的测试
```

类型可选 feat、fix、refactor、test、docs、style、chore。模块按改动范围选用 rule、template、script、sandbox、core、data、assets、mock、tools 等。纯排版用 style，逻辑修改按实际目的选择类型。

提交前核对 `git status --short`、`git diff --cached` 和 `git diff --cached --check`。不提交本地资料、凭据和构建产物。GitHub 推送与回声岛发布分开授权，以前的授权不延续到后续任务。
