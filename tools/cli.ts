import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadRule } from './config.ts';
import { resources, parseKind, directory, run } from './resources.ts';
import { pull, restore } from './sync.ts';
import { add, migrate } from './create.ts';
import { compile } from './build.ts';
import { push } from './push.ts';
import { exportFiles, ruleData, dataFiles } from './data.ts';
import { syncAssets } from './assets.ts';

const [action, kind, name, ...rest] = process.argv.slice(2);
const rule = await loadRule();
if (action === 'pull') {
    const type = parseKind(kind);
    if (rest.length !== 1 && !(type === 'sandbox' && rest.length === 3 && rest[1] === '--node'))
        throw Error('用法：pnpm pull 类型 名称 作品ID [--node 节点ID]');
    pull(rule, type, name, rest[0], rest[2]);
} else if (action === 'restore') {
    if (!kind) {
        const errors = [];
        for (const { type, key } of resources()) {
            try {
                await restore(rule, type, key, true);
            } catch (error) {
                errors.push(error);
            }
        }
        if (errors.length) throw new AggregateError(errors, '部分作品恢复失败');
    } else {
        if (rest.length && !(rest.length === 2 && rest[0] === '--accept'))
            throw Error('用法：pnpm restore 类型 名称 [--accept 确认码]');
        await restore(rule, parseKind(kind), name, false, rest[1]);
    }
} else if (rest.length) throw Error('参数过多');
else if (action === 'check:data') {
    console.log('规则数据', ruleData().size);
    for (const { type, key } of resources())
        if (type === 'template') dataFiles(directory(type, key) + '/data', 10);
} else if (action === 'export:data' || action === 'export:rule')
    exportFiles(action === 'export:data' ? 'data' : 'rule');
else if (action === 'assets:sync' || action === 'assets:check') {
    if (name || (kind && kind !== '--dry-run')) throw Error('仅支持 --dry-run');
    await syncAssets(action === 'assets:check' ? 'check' : kind ? 'preview' : 'upload');
} else if (action === 'build' && !kind) {
    let count = 0;
    for (const { type, key } of resources()) {
        await compile(rule, type, key);
        count++;
    }
    console.log('已检查', count, '个资源');
} else {
    const type = parseKind(kind);
    if (action === 'add') add(rule, type, name);
    else if (action === 'migrate') migrate(type, name);
    else if (action === 'dev' && type !== 'script') {
        const dir = directory(type, name);
        if (existsSync(join(dir, 'raw')))
            throw Error('原始作品请直接编辑 raw 入口并构建，迁移到 Vue 后再启动预览');
        run(dir, 'vite');
    } else if (action === 'build') await compile(rule, type, name);
    else if (action === 'push') await push(rule, type, name);
    else throw Error('预览支持 template 或 sandbox');
}
