# 发布与平台验收

1. 核对 rule.config.ts、各作品 echois.json 和账号。已有作品用对应的官方 list、pull 在新目录读取，保留绑定及本机同步基线。遇到冲突先比较合并，不默认强制覆盖。
2. 本地执行 pnpm verify。需要更新规则正文或共享数据时，分别运行 pnpm export:rule、pnpm export:data，核对 dist 内的导出内容，通过规则页手动更新。模板专属文件随模板保存。
3. 素材优先用 pnpm assets:sync --dry-run 检查所有新增和修改的文件。可以手动录入映射。仅在获准向目标房主素材库写入时设置 ECHOIS_ROOM_ID 与 ECHOIS_BOT_TOKEN，运行 pnpm assets:sync。Bot 需要 author.library.add，真实上传消耗房主额度，房间每小时最多直传 20 个文件。仅上传 assets/ 下支持的文件，包含尚未被作品引用的文件。GLB 进入 models，MP3 进入 bgms，常见图片及 MP4 进入 materials。单文件上限 10 MiB，其他格式请手动核对。更换目标房主时重新核对映射的可用性。每个成功项单独保存。失败或超时时先查素材库再重试。
4. 仅在授权范围内使用环境变量 ECHOIS_TOKEN 和 pnpm run push 类型 名称 保存单个作品。首次默认为私密，后续保留原绑定。作者房间可能使用最新指令稿。公开、转私密与送审由网页操作。不要提交 echois.local.json。
5. 在授权的测试环境分别验证创建器恢复、提交、再编辑，沙盒规则绑定、素材加载、多人订阅与权限，指令缺参、正常输入、属性变化和重复结算。上传素材要以普通玩家身份跨房间验证，尤其是创建器图片和沙盒 GLB。开发预览不能证明平台权限、外链许可或并发行为。
6. 记录本地已验证、平台已验证及未验证项。不要将回声岛发布授权延伸到 GitHub 推送，反之亦然。

## 迁移旧版工程

每个仍在源码目录保存 echois.json 的作品运行一次 `pnpm migrate 类型 名称`。命令只接受旧脚手架默认入口，将配置迁到 works/，改用 index.html 或 script.js，已有 echois.local.json 原样保留。旧文件备份在工作区的 legacy/，不进 Git。核对构建后将旧配置移除和新配置加入同一次提交。没有本机基线时再运行 restore。自定义入口请先核对配置，不要重新初始化已绑定作品。

## 接管已有作品

用 `pnpm exec echois template list`、`script list` 或 `frame list` 核对账号和作品。通过环境变量提供 ECHOIS_TOKEN。以下操作只读取平台，不会触发 push。

```sh
pnpm pull template player 作品ID
pnpm pull script check 作品ID
pnpm pull sandbox panel 作品ID --node 节点ID
```

单节点沙盒可以省略 --node。源码和工作目录均需尚不存在。若规则 ID 不匹配，先核对选定的作品。外链创建器请使用官方 CLI。平台只提供最终文件，接管保留其原文到 raw/，模板数据和封面分别放到源码目录的 data/ 和根目录。提交前确认代码及附件授权。不要执行未审查的远端代码。

raw/ 入口跳过重新打包，仍检查体积和官方 lint。要使用 Vue 预览或 TypeScript，请在版本控制中保存原文后，按 starters/ 对应目录迁移源码并移走 raw/。构建拒绝同时存在的两套入口。

## 换机恢复与冲突处理

1. 克隆包含 works/ 下 echois.json 的提交，安装锁定依赖，准备获授权的本地附件和 ECHOIS_TOKEN。运行 `pnpm restore`。批量模式跳过未绑定作品和基线完整的作品。单个作品出现 NO_BASELINE、CONFLICT 或 REMOTE_CHANGED 时运行 `pnpm restore 类型 名称`，即使已有基线也会重新比较。试跑绑定或待重试状态请先核对账号和官方记录，避免丢失试跑作品或重复创建。
2. 工具把远端拉到 local/ 下的独立目录，对照本地构建结果、配置、封面和模板数据。完全一致时安装本地产物和官方拉取的基线。差异或失败时保留比较目录，不变更原有基线。远端元数据默认值、数组顺序或换行差异也可能触发比较。
3. 根据输出查看 local/ 和 remote/ 两个子目录。把需要保留的变化合并回源码、附件和 works/ 的 echois.json。不要直接编辑比较目录。若合并后与远端完全一致，重跑单项恢复即可。若仍有计划保留的本地差异，确认合并完成后运行输出中的 `pnpm restore 类型 名称 --accept 确认码`。它会重新拉取并核对远端内容，采用这次官方拉取的同步基线，同时保留本地版本。远端再次修改会使旧确认码失效。
4. 恢复不会发布。核验后仅在授权范围内运行 `pnpm run push 类型 名称`。直接运行官方 push 会绕过项目的基线检查，尤其不要在缺少 codeHash 时直接推送已有沙盒。首次发布后核对并提交 works/ 中官方回写的 echois.json。
