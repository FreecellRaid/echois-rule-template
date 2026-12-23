import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

test('三类资源可从空目录生成、检查并独立构建', (t) => {
    const cwd = mkdtempSync('.test-');
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    cpSync('starters', join(cwd, 'starters'), { recursive: true });
    writeFileSync(join(cwd, 'rule.json'), '{"ruleId":"abcdefghij"}');
    const run = (...args: string[]) =>
        execFileSync(
            process.execPath,
            ['--experimental-strip-types', resolve('tools/rule.ts'), ...args],
            {
                cwd,
                env: {
                    ...process.env,
                    ECHOIS_TOKEN: '',
                    PATH: resolve('node_modules/.bin') + ':' + process.env.PATH,
                },
                stdio: 'pipe',
            },
        );
    const read = (file: string) => readFileSync(join(cwd, file), 'utf8');
    for (const type of ['sandbox', 'template', 'script']) {
        run('add', type, 'example');
        const config = JSON.parse(
            read(join(type === 'sandbox' ? 'sandbox' : type + 's', 'example', 'echois.json')),
        );
        assert.equal(config.id ?? config.sbid, undefined);
        if (type !== 'sandbox') assert.equal(config.fields.ruleId, 'abcdefghij');
    }
    assert.throws(() => run('add', 'script', 'example'), /已存在/);
    assert.throws(() => run('push'), /资源名/);
    run('build');
    assert.match(read('dist/templates/example/index.html'), /echoisland-save-draft/);
    const sandbox = read('dist/sandbox/example/index.html');
    assert.match(sandbox, /EI.ready/);
    assert.doesNotMatch(sandbox, /installMock/);
    assert.deepEqual(new Function(read('dist/scripts/example/script.js'))(), { text: '你好！' });
});
