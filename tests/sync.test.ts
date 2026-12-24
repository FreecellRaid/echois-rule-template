import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// 让官方 CLI 的 pull 逻辑处理离线响应，禁止访问真实账号。
const offline = `#!/usr/bin/env node
const [group,action,id,...args]=process.argv.slice(2);
if(action==='lint') {
 const {execFileSync}=await import('node:child_process');
 execFileSync('../node_modules/.bin/echois',[group,action,id],{stdio:'inherit'});
} else if(action==='push' && group==='script') {
 const {writeFileSync}=await import('node:fs');
 const {assetCommand}=await import('../node_modules/@echois/cli/src/assets.js');
 await assetCommand(group,action,id,{},()=>({saveAsset:async request=>{
    writeFileSync('request.json',JSON.stringify(request));
    return {id:request.id,revision:'c',fields:request.fields};
 }}));
} else if(action==='pull') {
 const {readFileSync}=await import('node:fs');
 const data=JSON.parse(readFileSync('remote.json'));
 const dir=args[args.indexOf('--dir')+1];
 if(group==='frame') {
  const {pull}=await import('../node_modules/@echois/cli/src/frame/commands.js');
  await pull(id,{getWork:async()=>data},{dir,nodeId:args[args.indexOf('--node')+1]});
 } else {
  const {assetCommand}=await import('../node_modules/@echois/cli/src/assets.js');
  await assetCommand(group,'pull',id,{dir},()=>({getAsset:async()=>data,download:async url=>Buffer.from(data[url])}));
 }
} else throw Error('意外的 CLI 调用 '+action);
`;
function fixture(t: test.TestContext) {
    const cwd = mkdtempSync('.test-');
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const path = (file: string) => join(cwd, file);
    const read = (file: string) => readFileSync(path(file), 'utf8');
    const write = (file: string, value: unknown) =>
        writeFileSync(path(file), JSON.stringify(value));
    writeFileSync(path('echois'), offline, { mode: 0o755 });
    writeFileSync(path('rule.config.ts'), 'export default {name:"测试",version:"1"}');
    const run = (...args: string[]) =>
        execFileSync(
            process.execPath,
            ['--experimental-strip-types', resolve('tools/cli.ts'), ...args],
            {
                cwd,
                stdio: 'pipe',
                env: {
                    PATH: resolve(cwd) + ':' + process.env.PATH,
                    ECHOIS_TOKEN: '',
                    ECHOIS_BOT_TOKEN: '',
                },
            },
        );
    return { run, read, write, path };
}

test('接管指令、换机、差异确认与远端二次修改', (t) => {
    const { run, read, write, path } = fixture(t);
    const target = 'works/scripts/check/';
    const config = target + 'echois.json';
    const state = target + 'echois.local.json';
    const remote = {
        revision: 'a',
        fields: {
            title: '检定',
            content: '',
            command: 'check',
            isCheck: false,
            cmdArgs: [],
            funcArgs: [],
            code: 'return {text:"A"}',
        },
    };
    write('remote.json', remote);
    run('pull', 'script', 'check', 'abcdefghij');
    assert.throws(() => run('pull', 'script', 'check', 'abcdefghij'), /已存在/);
    assert.equal(read('scripts/check/raw/script.js'), remote.fields.code);
    const baseline = read(state);
    const binding = read(config);
    run('build');
    assert.equal(read(state), baseline);
    assert.equal(read(config), binding);
    rmSync(path(state));
    rmSync(path(target + 'script.js'));
    assert.throws(() => run('push', 'script', 'check'), /基线不完整/);
    run('restore');
    assert.equal(read(target + 'script.js'), remote.fields.code);
    assert.equal(read(state), baseline);
    remote.fields.code = 'return {text:"B"}';
    remote.revision = 'b';
    write('remote.json', remote);
    run('restore');
    let code = '';
    assert.throws(
        () => run('restore', 'script', 'check'),
        (error: Error) => {
            code = error.message.match(/--accept ([a-f0-9]{16})/)?.[1] ?? '';
            return !!code;
        },
    );
    assert.equal(read(state), baseline);
    remote.fields.code = 'return {text:"C"}';
    write('remote.json', remote);
    assert.throws(() => run('restore', 'script', 'check', '--accept', code), /确认码已过期/);
    remote.fields.code = 'return {text:"B"}';
    write('remote.json', remote);
    run('restore', 'script', 'check', '--accept', code);
    assert.equal(JSON.parse(read(state)).revision, 'b');
    assert.equal(read(config), binding);
    assert.equal(read('scripts/check/raw/script.js'), 'return {text:"A"}');
    run('push', 'script', 'check');
    const request = JSON.parse(read('request.json'));
    assert.equal(request.id, 'abcdefghij');
    assert.equal(request.expectedRevision, 'b');
    assert.equal(request.fields.code, 'return {text:"A"}');
    assert.equal(JSON.parse(read(state)).revision, 'c');
});

test('接管内嵌模板时归位数据和封面，附件差异阻止恢复', (t) => {
    const { run, read, write, path } = fixture(t);
    const remote = {
        revision: 'a',
        fields: {
            title: '模板',
            content: '',
            creatorHtml:
                '<html>echoisland-save-draft echoisland-character-result echoisland-restore-draft</html>',
            files: ['image'],
            dataFiles: [{ name: 'table.json', url: 'table' }],
        },
        image: 'RIFF0000WEBP',
        table: '[1]',
    };
    write('remote.json', remote);
    run('pull', 'template', 'player', 'abcdefghij');
    assert.equal(read('templates/player/data/table.json'), '[1]');
    assert.equal(read('templates/player/cover.webp'), remote.image);
    const base = 'works/templates/player/';
    assert.deepEqual(JSON.parse(read(base + 'echois.json')).dataFiles, ['data/table.json']);
    run('build');
    assert.equal(read(base + 'data/table.json'), '[1]');
    const state = base + 'echois.local.json';
    rmSync(path(state));
    write('remote.json', { ...remote, table: '[2]' });
    assert.throws(() => run('restore', 'template', 'player'), /data\/table.json/);
    assert.ok(!existsSync(path(state)));
    assert.equal(read(base + 'data/table.json'), '[1]');
});

test('多节点沙盒按 nodeId 恢复，缺少 codeHash 拒绝推送', (t) => {
    const { run, read, write, path } = fixture(t);
    const node = {
        type: 'V3CodeFrame',
        uuid: 'abc',
        props: { code: '<html><body>ok</body></html>' },
    };
    write('remote.json', {
        id: 'v',
        revision: 2,
        sbid: 'demo',
        title: '面板',
        data: { list: [node, { ...node, uuid: 'def' }] },
    });
    run('pull', 'sandbox', 'panel', 'demo', '--node', 'def');
    const base = 'works/sandbox/panel/';
    const state = base + 'echois.local.json';
    assert.equal(JSON.parse(read(base + 'echois.json')).nodeId, 'def');
    rmSync(path(state));
    assert.throws(() => run('push', 'sandbox', 'panel'), /基线不完整/);
    run('restore');
    assert.ok(JSON.parse(read(state)).codeHash);
});

test('旧项目迁移保留 ID、本机状态和源码', (t) => {
    const { run, read, write, path } = fixture(t);
    mkdirSync(path('scripts/test'), { recursive: true });
    write('scripts/test/echois.json', { entry: 'dist/script.js', id: 'old' });
    write('scripts/test/echois.local.json', { revision: 9, id: 'old' });
    writeFileSync(path('scripts/test/index.ts'), 'export default function run() {}');
    run('migrate', 'script', 'test');
    assert.deepEqual(JSON.parse(read('works/scripts/test/echois.json')), {
        entry: 'script.js',
        id: 'old',
    });
    assert.equal(JSON.parse(read('works/scripts/test/echois.local.json')).revision, 9);
    assert.ok(existsSync(path('scripts/test/index.ts')));
    assert.ok(!existsSync(path('scripts/test/echois.json')));
});

test('恢复忽略源码标记的提交变化，保留正文差异检查', (t) => {
    const { run, write, path } = fixture(t);
    const remote = {
        revision: 'a',
        fields: {
            title: '测试',
            content: '',
            command: 'check',
            isCheck: false,
            cmdArgs: [],
            funcArgs: [],
            code: '/*! Echois-Source: https://github.com/example/rule scripts/demo @dirty */\nreturn {text:"A"}',
        },
    };
    write('remote.json', remote);
    run('pull', 'script', 'demo', 'abcdefghij');
    remote.fields.code = remote.fields.code.replace('@dirty', '@unknown');
    write('remote.json', remote);
    run('restore', 'script', 'demo');
    remote.fields.code = remote.fields.code.replace('"A"', '"B"');
    write('remote.json', remote);
    assert.throws(() => run('restore', 'script', 'demo'), /存在差异/);
    assert.ok(existsSync(path('works/scripts/demo/echois.local.json')));
});
