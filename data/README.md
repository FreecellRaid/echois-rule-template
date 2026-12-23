# 规则数据

每个共享文件放在本目录第一层，使用唯一的 .json 文件名。最多 20 个文件，每个最多 5 MiB。可选的 echo-tables.json 占一个名额。pnpm check:data 检查 JSON、大小、数量、表索引必填项、重复表 ID、分片文件和 at 路径。具体规则的字段和引用约束另写业务测试。

创建器独有文件放在 templates/名称/data/，最多 10 个，需同步列入works/templates/名称/echois.json 的 dataFiles，例如 `["data/skills.json"]`。封面文件放在 templates/名称/ 根目录，cover 填写 WebP 文件名。构建只复制当前声明的附件，移除声明后工作区残留文件不会上传。省略 dataFiles 保留线上数据，显式空数组清空线上数据。

本地预览按 data/、local/data/、当前创建器 data/ 的顺序以同名文件覆盖。示例可以用自行编写的测试数据。沙盒和指令不读取创建器专属数据。pnpm export:data 重建 dist/data/，只导出共享文件，供作者在规则页手动维护。
