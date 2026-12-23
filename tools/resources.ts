import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const entries = {
    template: 'dist/index.html',
    script: 'dist/script.js',
    sandbox: 'build/index.html',
};
type Kind = keyof typeof entries;
type Project = {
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

export function* resources() {
    for (const type of Object.keys(entries).map(parseKind)) {
        const base = directories[type];
        if (!existsSync(base)) continue;
        for (const item of readdirSync(base, { withFileTypes: true })) {
            if (
                !item.isDirectory() ||
                item.name.startsWith('.') ||
                !existsSync(join(base, item.name, 'echois.json'))
            )
                continue;
            yield { type, key: item.name };
        }
    }
}
export { entries, parseKind, json, run, cli, directory };
export type { Kind, Project };
