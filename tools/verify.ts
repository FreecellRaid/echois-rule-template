import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { run } from './resources.ts';
if (existsSync('.git')) {
    const files = execFileSync('git', ['ls-files', '-z', '--', 'references', 'local'], {
        encoding: 'utf8',
    }).split('\0');
    if (files.some((file) => file && file !== 'references/README.md'))
        throw Error('请移除 Git 跟踪的本地资料');
}
for (const action of ['check:data', 'assets:check'])
    run('.', process.execPath, '--experimental-strip-types', 'tools/cli.ts', action);
