import { loadRule } from './config.ts';
import { resources, parseKind, directory, run } from './resources.ts';
import { add } from './create.ts';
import { compile } from './build.ts';
import { push } from './push.ts';
import { exportFiles, ruleData, dataFiles } from './data.ts';
import { syncAssets } from './assets.ts';

const [action, kind, name, ...rest] = process.argv.slice(2);
const rule = await loadRule();
if (rest.length) throw Error('参数过多');
if (action === 'check:data') {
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
    else if (action === 'dev' && type !== 'script') run(directory(type, name), 'vite');
    else if (action === 'build') await compile(rule, type, name);
    else if (action === 'push') await push(rule, type, name);
    else throw Error('预览支持 template 或 sandbox');
}
