import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const entries = {
    template: 'index.html',
    script: 'script.js',
    sandbox: 'index.html',
};
type Kind = keyof typeof entries;
type Project = {
    id?: string;
    sbid?: string;
    repo?: string;
    nodeId?: string;
    cover?: string;
    kind?: string;
    dataFiles?: string[];
    entry: string;
    fields?: { command?: string; ruleId?: string | null };
};

function parseKind(value: string): Kind {
    if (value === 'template' || value === 'sandbox' || value === 'script') return value;
    throw Error('请指定 template、script 或 sandbox 和有效的资源名');
}

const json = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8'));
const run = (cwd: string, cmd: string, ...args: string[]) =>
    execFileSync(cmd, args, { cwd, stdio: 'inherit' });
const cli = (type: Kind, ...args: string[]) =>
    run('.', 'echois', type === 'sandbox' ? 'frame' : type, ...args);
const directories = {
    template: 'templates',
    script: 'scripts',
    sandbox: 'sandbox',
} satisfies Record<Kind, string>;
function directory(type: Kind, key: string) {
    if (!key || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(key))
        throw Error('请指定 template、script 或 sandbox 和有效的资源名');
    return join(directories[type], key);
}

export function work(type: Kind, key: string) {
    return join('works', directory(type, key));
}
export function project(dir: string) {
    return json<Project>(join(dir, 'echois.json'));
}
export function* resources() {
    for (const type of Object.keys(entries).map(parseKind)) {
        const base = directories[type];
        const names = new Set<string>();
        for (const folder of [base, join('works', base)]) {
            if (!existsSync(folder)) continue;
            for (const item of readdirSync(folder, { withFileTypes: true })) {
                if (!item.isDirectory() || item.name.startsWith('.')) continue;
                const key = item.name;
                const src = directory(type, key);
                if (existsSync(join(src, 'echois.json')))
                    throw Error('旧工程请先运行 pnpm migrate ' + type + ' ' + key);
                if (existsSync(join(work(type, key), 'echois.json'))) names.add(key);
                else if (
                    existsSync(join(src, 'raw')) ||
                    existsSync(join(src, type === 'script' ? 'index.ts' : 'src/main.ts'))
                )
                    throw Error(src + ' 缺少 works 下的 echois.json，请从 Git 恢复绑定');
            }
        }
        for (const key of names) yield { type, key };
    }
}
export { entries, parseKind, json, run, cli, directory };
export type { Kind, Project };
