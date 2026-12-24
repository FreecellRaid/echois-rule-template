# 回声岛规则开发模板

一套规则对应一个仓库。车卡模板、指令和沙盒工具均可独立添加多个实例。使用 Node.js 22.12+、pnpm 10.33.2 和 TypeScript。模板本身不绑定任何作品。

## 开始

在派生仓库根目录执行 `pnpm install --frozen-lockfile`。编辑 [rule.config.ts](rule.config.ts) 的名称和版本。已有规则可通过 `pnpm exec echois rules search "规则名"` 核对规则 ID，填入 ruleId。本地开发允许留空。旧项目从 rule.json 迁移时保留原 ID，删除旧配置前核对所有绑定。

```sh
pnpm add:template player
pnpm add:template monster
pnpm add:script check
pnpm add:sandbox spellbook
pnpm add:sandbox combat-tracker
pnpm dev sandbox spellbook
# 在另一个终端运行
pnpm dev template player
```

目录名用英文字母或数字开头，可含短横线和下划线。工具从 works/ 下的 echois.json 发现作品。创建器和指令在创建时复制 ruleId，后续修改要自行核对各作品，构建检查一致性。沙盒在平台节点属性中关联规则。

| 类型     | 编辑入口                   | 预览及产物                                                                                                  |
| -------- | -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| template | templates/名称/src/App.vue | 输入即保存本标签页草稿，可粘贴草稿或含 creatorState 的角色 JSON 再编辑。提交结果显示在页面，构建为单个 HTML |
| script   | scripts/名称/index.ts      | 默认导出执行函数，esbuild 输出 JS 函数体。用 dev/mock/script.ts 测试                                        |
| sandbox  | sandbox/名称/src/App.vue   | dev/fixture.ts 设置当前角色与变量，刷新重置。生产使用宿主 Vue，工具调用官方 frame 命令                      |

已有派生项目升级时还要对照 starters/ 更新各自入口、Vite 配置和类型路径。脚手架不会自动覆盖已有源码。

## 作品工作区

源码路径和官方 CLI 项目一一对应。以创建器为例，编辑 `templates/player/` 下的源码，在 `works/templates/player/echois.json` 维护作品配置。构建会把最终 HTML、专属数据和封面写入后者。指令和沙盒分别使用 `works/scripts/名称/` 和 `works/sandbox/名称/`。可直接执行 `pnpm exec echois template lint works/templates/player`。

**不要清空 works/。** 该目录仅提交每个作品的 echois.json，首次推送后记得提交 CLI 回写的绑定。echois.local.json 由官方 CLI 管理，包含本机基线或创建重试信息，不提交、不手改。常规构建无需令牌，不修改这两个文件。

| 场景                           | 根目录命令                                     |
| ------------------------------ | ---------------------------------------------- |
| 旧版源码目录里已有 echois.json | `pnpm migrate template player`                 |
| 首次接管现有线上作品           | `pnpm pull script check 作品ID`                |
| 接管多节点沙盒中的指定节点     | `pnpm pull sandbox panel 作品ID --node 节点ID` |
| 换电脑或重新克隆后补齐缺失基线 | `pnpm restore`                                 |
| 单独比较并恢复已有绑定         | `pnpm restore template player`                 |

接管和远端恢复需要有权读取作品的 ECHOIS_TOKEN。接管会将平台提供的最终文件保存到源码目录的 `raw/index.html` 或 `raw/script.js`，可以直接编辑、构建。平台无法还原原始 Vue 或 TypeScript 工程。已有 Git 源码时优先克隆并恢复。具体差异处理和迁移步骤见[发布说明](docs/release.md)。

## 审核与源码链接

创建器和沙盒开发时使用本地 Vue，生产构建使用回声岛注入的全局 Vue 3。旧创建器使用共享的 rulePlugin 即可生效。直接打开构建后的 HTML 需要自行提供 Vue。接管的 raw/ 原文不重新打包。

派生仓库可在 rule.config.ts 设置 `repository: 'https://github.com/owner/project'`。这个地址随作品公开，请确认审核人员可以访问。默认留空，不自动读取 Git 远端。启用后，三类产物首行都会加入 Echois-Source 注释，并计入体积限制。HTML 另含规则名称、版本和构建命令。新建沙盒同时写入官方 repo 字段，已有沙盒请单独核对其 echois.json。

在干净的 Git 仓库根目录构建时，GitHub 链接指向该提交的作品源码目录，其他支持的托管站点显示仓库、目录和提交号。工作区有改动时标记 dirty，无法确定版本时标记 unknown。送审前请确认相应提交已在远端可见。restore 比较入口文件时忽略首行源码标记，仍核对业务代码、配置与附件。

## 数据与逻辑

- 共用纯函数放 packages/core，类型放 packages/models。指令从 `../../packages/core` 导入，Vue 的 src 下使用 `../../../packages/core`。
- [规则数据](data/README.md)放在 data/。创建器和沙盒通过 `await EI.loadData('skills.json')` 读取，指令使用 `getData('skills.json')`。请处理缺失数据，创建器可能没有 EI。不要直接 import 运行数据。
- `pnpm export:rule` 导出 rule/introduction.md 与 rule/content.md。规则正文及数据通过网页维护，详见[平台验收](docs/release.md)。
- 本地只读资料放 [references/](references/README.md)。local/data 与 local/assets 仅用于开发覆盖，不参与导出和上传。

## 素材

在沙盒或创建器 src 下使用固定字符串路径。在 Vue 组件中先在 script setup 声明变量，再绑定到 img 的 src。

```ts
import { asset } from '../../../packages/platform/asset';
const portrait = asset('images/portrait.webp');
```

使用具名导入 asset，不要重命名或拼接路径。预览从 assets/ 或 local/assets/ 读取。沙盒可以调用 `await EI.loadModel(asset('models/dice.glb'))`，本地用 Three.js 解析自包含 GLB，不模拟平台完整渲染环境。

`pnpm assets:sync --dry-run` 列出待同步路径与 SHA-256。手动上传后可将哈希和站内引用填入 assets/manifest.json，例如下方的占位值需替换为真实值。

```json
{
    "images/portrait.webp": { "hash": "64 位小写十六进制哈希", "src": "echois-文件名.webp" }
}
```

构建把调用替换为对应引用。生产构建可仅凭映射完成，原始文件存在时还会核验内容。沙盒不会自动解析 CSS url 中的站内引用，创建器、字体和外链支持须另行在平台核验。自动上传的权限及限制见[发布说明](docs/release.md)。

## 验证

```sh
pnpm check
pnpm check:data
pnpm assets:check
pnpm build script check
pnpm build sandbox spellbook
pnpm build
pnpm test
pnpm verify
```

单项构建执行类型检查、打包、体积检查及官方 lint。达到限制的 80% 会预警。最终作品写入 works/，Vue 工程内的 build/、dist/ 只是中间产物。根目录 dist/ 仅供数据和正文导出。全量 verify 还检查 Git 跟踪范围、数据、素材，并在临时目录测试三类脚手架。无需令牌，测试会短暂启动本机 Vite 服务。

业务测试放在 tests/\*.test.ts。先构建指令，再在测试中调用 `runScript('check', { args: { skill: '力量' }, dice: [35] })`。辅助函数仅用于可信的本地代码，支持单角色基础属性和按顺序取骰值。脚手架测试使用隔离目录，不需要项目已有作品。

## 格式化与提交

使用仓库锁定的 Prettier。VS Code 推荐安装 Prettier 和 Vue Official，工作区已启用保存时格式化。运行 `pnpm format` 整理全仓，或用 `pnpm exec prettier --write tools/cli.ts` 只整理指定文件。`pnpm format:check` 只读检查，已纳入 `pnpm verify`。排除范围见 [.prettierignore](.prettierignore)。

本地提交使用 `类型-模块: 中文简介`，空一行后分条说明改动。类型、模块和示例见 [AGENTS.md](AGENTS.md#git-提交)。
