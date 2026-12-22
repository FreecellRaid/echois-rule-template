import { execFileSync } from 'node:child_process';
import {
    cpSync,
    existsSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const entries = {
    template: 'dist/index.html',
    script: 'dist/script.js',
    frame: 'build/index.html',
};
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const run = (cwd, cmd, ...args) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });
const cli = (...args) => run('.', 'echois', ...args);
const [action, kind, name, ...rest] = process.argv.slice(2);
const rule = json('rule.json');
if (rule.ruleId !== undefined && (typeof rule.ruleId !== 'string' || !rule.ruleId.trim()))
    throw Error('rule.json 中的 ruleId 应为非空字符串');

function directory(type, key) {
    if (!Object.hasOwn(entries, type) || !key || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(key))
        throw Error('请指定 template、script 或 frame 和有效的资源名');
    return join(type + 's', key);
}

function add(type, key) {
    const dir = directory(type, key);
    if (existsSync(dir)) throw Error(dir + ' 已存在');
    const tmp = mkdtempSync('.init-');
    try {
        cli(type, 'init', tmp, '--title', key);
        const config = json(join(tmp, 'echois.json'));
        config.entry = entries[type];
        if (type === 'script') config.fields.command = key;
        if (type !== 'frame') config.fields.ruleId = rule.ruleId;
        cpSync(join('starters', type), dir, { recursive: true, errorOnExist: true, force: false });
        if (type === 'frame') cpSync(join(tmp, 'ei.d.ts'), join(dir, 'ei.d.ts'));
        writeFileSync(join(dir, 'echois.json'), JSON.stringify(config, null, 2) + '\n');
        console.log('已创建', dir);
    } finally {
        rmSync(tmp, { recursive: true, force: true });
    }
}

async function compile(type, key) {
    const dir = directory(type, key);
    const config = json(join(dir, 'echois.json'));
    if (config.entry !== entries[type]) throw Error(dir + ' 的 entry 应为 ' + entries[type]);
    if (type !== 'frame' && rule.ruleId && config.fields.ruleId !== rule.ruleId)
        throw Error(dir + ' 的规则 ID 与 rule.json 不一致');
    console.log('构建', dir);
    const file = join(dir, config.entry);
    if (type === 'script') {
        run(dir, 'tsc', '--noEmit');
        await build({
            entryPoints: [join(dir, 'index.ts')],
            bundle: true,
            format: 'iife',
            globalName: 'commandModule',
            target: 'es2022',
            charset: 'utf8',
            minifyWhitespace: true,
            footer: { js: 'return commandModule.default();' },
            outfile: file,
        });
    } else {
        run(dir, 'vue-tsc', '--noEmit');
        run(dir, 'vite', 'build');
    }
    const output = resolve('dist', dir, type === 'script' ? 'script.js' : 'index.html');
    if (type === 'frame') cli(type, 'build', dir, '--out', output);
    cli(type, 'lint', dir);
    if (type !== 'frame') cpSync(file, output);
}

if (rest.length) throw Error('参数过多');
if (action === 'add') add(kind, name);
else if (action === 'dev' && ['template', 'frame'].includes(kind))
    run(directory(kind, name), 'vite');
else if (action === 'build' && !kind) {
    let count = 0;
    for (const type of Object.keys(entries)) {
        const base = type + 's';
        if (!existsSync(base)) continue;
        for (const item of readdirSync(base, { withFileTypes: true })) {
            if (!item.isDirectory() || item.name.startsWith('.')) continue;
            await compile(type, item.name);
            count++;
        }
    }
    console.log('已检查 ' + count + ' 个资源');
} else if (action === 'build' || action === 'push') {
    await compile(kind, name);
    if (action === 'push') cli(kind, 'push', directory(kind, name));
} else throw Error('预览支持 template 或 frame');
