import { cli, run, project, directory, entries, work, type Kind } from './resources.ts';
import type { Rule } from './config.ts';
import { dataFiles } from './data.ts';
import { join, resolve, dirname } from 'node:path';
import { annotate } from './source.ts';
import {
    readFileSync,
    writeFileSync,
    cpSync,
    mkdirSync,
    existsSync,
    mkdtempSync,
    renameSync,
    rmSync,
    lstatSync,
} from 'node:fs';
import { build } from 'esbuild';
import { checkOutput } from './verify-output.ts';
export async function compile(rule: Rule, type: Kind, key: string, destination = work(type, key)) {
    const dir = directory(type, key);
    const target = work(type, key);
    const config = project(target);
    if (existsSync(join(dir, 'echois.json'))) throw Error('源码目录仍有旧绑定 ' + dir);
    const files = [entries[type]];
    if (config.entry !== entries[type]) throw Error(dir + ' 的 entry 应为 ' + entries[type]);
    if (type !== 'sandbox' && rule.ruleId && config.fields?.ruleId !== rule.ruleId)
        throw Error(dir + ' 的规则 ID 与 rule.config.ts 不一致');
    if (type === 'template') {
        const names = [...dataFiles(join(dir, 'data'), 10).keys()].map((name) => 'data/' + name);
        const configured = new Set(config.dataFiles ?? []);
        if (
            names.length !== (config.dataFiles?.length ?? 0) ||
            names.length !== configured.size ||
            names.some((name) => !configured.has(name))
        )
            throw Error(
                dir + ' 的 data/ 文件与 echois.json 的 dataFiles 不一致，请显式列出模板专属文件',
            );
        files.push(...names);
        if (config.cover !== undefined) {
            if (!/^[^/\\]+[.]webp$/i.test(config.cover))
                throw Error('封面应为源码根目录中的 WebP 文件');
            files.push(config.cover);
        }
    }
    const stage = mkdtempSync('.init-');
    try {
        cpSync(join(target, 'echois.json'), join(stage, 'echois.json'));
        for (const name of files.slice(1)) cpSync(join(dir, name), join(stage, name));
        console.log('构建', dir);
        const file = resolve(stage, config.entry);
        const raw = join(dir, 'raw', config.entry);
        if (existsSync(raw)) {
            if (existsSync(join(dir, type === 'script' ? 'index.ts' : 'src/main.ts')))
                throw Error('请先选择保留 raw 或源码入口 ' + dir);
            writeFileSync(file, readFileSync(raw));
        } else if (!existsSync(join(dir, type === 'script' ? 'index.ts' : 'src/main.ts'))) {
            throw Error('缺少源码或 raw 入口 ' + dir);
        } else if (type === 'script') {
            run(dir, 'tsc', '--noEmit');
            await build({
                entryPoints: [join(dir, 'index.ts')],
                bundle: true,
                plugins: [
                    {
                        name: 'rule-boundaries',
                        setup(builder) {
                            builder.onLoad({ filter: /.*/ }, ({ path }) => {
                                if (
                                    ['data', 'assets', 'references', 'local', 'dev'].some(
                                        (folder) => path.startsWith(resolve(folder) + '/'),
                                    )
                                )
                                    throw Error('禁止在指令中打包 ' + path);
                            });
                        },
                    },
                ],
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
            if (type === 'sandbox')
                cli(type, 'build', join(dir, 'build/index.html'), '--out', file);
            else cpSync(join(dir, 'dist/index.html'), file);
        }
        if (rule.repository)
            writeFileSync(file, annotate(rule, type, key, readFileSync(file, 'utf8')));
        checkOutput(type, file);
        cli(type, 'lint', stage);
        publishFiles(stage, destination, files);
        return files;
    } finally {
        rmSync(stage, { recursive: true, force: true });
    }
}

export function publishFiles(stage: string, destination: string, files: string[]) {
    // 只替换已验证的产物，绝不让打包器清理 CLI 工作区。
    if (
        existsSync(join(destination, 'data')) &&
        lstatSync(join(destination, 'data')).isSymbolicLink()
    )
        throw Error('工作区 data 不能是符号链接');
    for (const name of files) {
        const output = join(destination, name);
        mkdirSync(dirname(output), { recursive: true });
        renameSync(join(stage, name), output);
    }
}
