import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { hash } from '../tools/assets.ts';
import { mkdirSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

test('三类资源可从空目录生成、检查并独立构建', (t) => {
    const cwd = mkdtempSync('.test-');
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    for (const dir of ['starters', 'tools', 'dev', 'packages'])
        cpSync(dir, join(cwd, dir), { recursive: true });
    writeFileSync(
        join(cwd, 'rule.config.ts'),
        'export default {name:"测试",version:"1",ruleId:"abcdefghij"}',
    );
    const run = (...args: string[]) =>
        execFileSync(
            process.execPath,
            ['--experimental-strip-types', resolve('tools/cli.ts'), ...args],
            {
                cwd,
                env: {
                    ...process.env,
                    ECHOIS_TOKEN: '',
                    ECHOIS_BOT_TOKEN: '',
                    ECHOIS_ROOM_ID: '',
                    PATH: resolve('node_modules/.bin') + ':' + process.env.PATH,
                },
                stdio: 'pipe',
            },
        );
    const read = (file: string) => readFileSync(join(cwd, file), 'utf8');
    for (const type of ['sandbox', 'template', 'script']) {
        run('add', type, 'example');
        const config = JSON.parse(
            read(
                join(
                    'works',
                    type === 'sandbox' ? 'sandbox' : type + 's',
                    'example',
                    'echois.json',
                ),
            ),
        );
        assert.equal(config.id ?? config.sbid, undefined);
        if (type !== 'sandbox') assert.equal(config.fields.ruleId, 'abcdefghij');
    }
    assert.throws(() => run('add', 'script', 'example'), /已存在/);
    assert.throws(() => run('push'), /资源名/);
    mkdirSync(join(cwd, 'assets'));
    writeFileSync(join(cwd, 'assets/demo.png'), 'mock-image');
    writeFileSync(
        join(cwd, 'assets/manifest.json'),
        JSON.stringify({
            'demo.png': { hash: hash(Buffer.from('mock-image')), src: 'echois-demo.png' },
        }),
    );
    const panel = join(cwd, 'sandbox/example/src/main.ts');
    writeFileSync(
        panel,
        read('sandbox/example/src/main.ts') +
            "\nimport {asset} from '../../../packages/platform/asset';document.title=asset('demo.png');",
    );
    for (const name of ['data', 'rule', 'local/data', 'templates/example/data'])
        mkdirSync(join(cwd, name), { recursive: true });
    writeFileSync(join(cwd, 'data/table.json'), '[1]');
    writeFileSync(join(cwd, 'local/data/table.json'), '[3]');
    writeFileSync(join(cwd, 'templates/example/data/table.json'), '[2]');
    assert.throws(() => run('build', 'template', 'example'), /dataFiles/);
    const file = 'works/templates/example/echois.json';
    writeFileSync(
        join(cwd, file),
        JSON.stringify({ ...JSON.parse(read(file)), dataFiles: ['data/table.json'] }),
    );
    for (const name of ['introduction', 'content'])
        writeFileSync(join(cwd, 'rule', name + '.md'), name);
    run('export:rule');
    run('export:data');
    assert.equal(read('dist/rule/content.md'), 'content');
    assert.equal(read('dist/data/table.json'), '[1]');
    run('build');
    assert.match(read('works/templates/example/index.html'), /echoisland-save-draft/);
    const sandbox = read('works/sandbox/example/index.html');
    assert.match(sandbox, /EI.ready/);
    assert.match(sandbox, /echois-demo.png/);
    assert.doesNotMatch(sandbox, /installMock/);
    assert.deepEqual(new Function(read('works/scripts/example/script.js'))(), { text: '你好！' });
});
