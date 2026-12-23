import { cli, json, directory, entries, type Kind, type Project } from './resources.ts';
import type { Rule } from './config.ts';
import { run } from './resources.ts';
import { dataFiles } from './data.ts';
import { join, resolve } from 'node:path';
import { cpSync } from 'node:fs';
import { build } from 'esbuild';
import { checkOutput } from './verify-output.ts';
export async function compile(rule: Rule, type: Kind, key: string) {
    const dir = directory(type, key);
    const config = json<Project>(join(dir, 'echois.json'));
    if (config.entry !== entries[type]) throw Error(dir + ' 的 entry 应为 ' + entries[type]);
    if (type !== 'sandbox' && rule.ruleId && config.fields?.ruleId !== rule.ruleId)
        throw Error(dir + ' 的规则 ID 与 rule.json 不一致');
    if (type === 'template') {
        const names = [...dataFiles(join(dir, 'data'), 10).keys()].map((name) => 'data/' + name);
        const configured = new Set(config.dataFiles ?? []);
        if (names.length !== configured.size || names.some((name) => !configured.has(name)))
            throw Error(
                dir + ' 的 data/ 文件与 echois.json 的 dataFiles 不一致，请显式列出模板专属文件',
            );
    }
    console.log('构建', dir);
    const file = join(dir, config.entry);
    if (type === 'script') {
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
                                ['data', 'assets', 'references', 'local', 'dev'].some((folder) =>
                                    path.startsWith(resolve(folder) + '/'),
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
    }
    const output = resolve('dist', dir, type === 'script' ? 'script.js' : 'index.html');
    if (type === 'sandbox') cli(type, 'build', dir, '--out', output);
    checkOutput(type, type === 'sandbox' ? output : file);
    cli(type, 'lint', dir);
    if (type !== 'sandbox') cpSync(file, output);
}
