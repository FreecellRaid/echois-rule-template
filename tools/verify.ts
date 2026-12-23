import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { run } from './resources.ts';
if (existsSync('.git')) {
    const files = execFileSync(
        'git',
        ['ls-files', '-z', '--', 'references', 'local', 'works', '**/echois.local.json'],
        {
            encoding: 'utf8',
        },
    ).split('\0');
    for (const file of files) {
        if (!file || file === 'references/README.md') continue;
        if (
            /^works\/(templates|scripts|sandbox)\/[a-zA-Z0-9][a-zA-Z0-9_-]*\/echois\.json$/.test(
                file,
            )
        )
            continue;
        throw Error('请移除 Git 跟踪的本地资料、同步状态或产物 ' + file);
    }
}
for (const action of ['check:data', 'assets:check'])
    run('.', process.execPath, '--experimental-strip-types', 'tools/cli.ts', action);
