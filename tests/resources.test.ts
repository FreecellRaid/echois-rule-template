import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { checkTables, previewData, ruleData } from '../tools/data.ts';
import { assetResolver, syncAssets } from '../tools/assets.ts';
import { checkOutput } from '../tools/verify-output.ts';
import { runScript } from '../dev/mock/script.ts';
import { createServer } from 'vite';
import { rulePlugin } from '../tools/vite.ts';

function sample() {
    const root = mkdtempSync('.test-');
    for (const folder of [
        'assets/images',
        'data',
        'templates/test/data',
        'local/data',
        'works/scripts/check',
    ])
        mkdirSync(join(root, folder), { recursive: true });
    const write = (path: string, content: string) => writeFileSync(join(root, path), content);
    write('data/table.json', '[1]');
    write('templates/test/data/table.json', '[2]');
    write('assets/images/a.png', 'mock-png');
    return { root, write, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}
test('表分片与模板覆盖、预览专用数据和指令固定骰值', (t) => {
    const { root, write, cleanup } = sample();
    t.after(cleanup);
    const table = { id: 'x', title: '表', file: ['table.json'], fields: { title: 'name' } };
    write(
        'data/echo-tables.json',
        JSON.stringify({ format: 'echo-tables', version: 1, tables: [table] }),
    );
    const data = ruleData(root);
    data.delete('table.json');
    assert.throws(() => checkTables(data), /引用/);
    write('local/data/table.json', '[3]');
    assert.deepEqual(ruleData(root).get('table.json'), [1]);
    assert.deepEqual(previewData(root).get('table.json'), [3]);
    assert.deepEqual(previewData(root, join(root, 'templates/test')).get('table.json'), [2]);
    write(
        'works/scripts/check/script.js',
        "return [getAttr(character,'力量'),roll('1d6').result,getData('table.json'),getData('missing.json')]",
    );
    assert.deepEqual(runScript('check', { root, dice: [4] }), [50, 4, [3], undefined]);
    assert.throws(() => runScript('check', { root }), /骰值/);
});
test('素材预览不上传，增量同步按内容判断，拦截过期映射和内联文件', async (t) => {
    const { root, write, cleanup } = sample();
    t.after(cleanup);
    let uploads = 0;
    const send = async () => {
        uploads++;
        return 'echois-sample.png';
    };
    const key = 'images/a.png';
    await syncAssets('preview', root, send);
    assert.equal(uploads, 0);
    assert.throws(() => assetResolver(root, false)(key), /缺少/);
    await syncAssets('upload', root, send);
    await syncAssets('upload', root, send);
    assert.equal(uploads, 1);
    assert.equal(assetResolver(root, false)(key), 'echois-sample.png');
    write('assets/' + key, 'changed');
    assert.throws(() => assetResolver(root, false)(key), /变更/);
    write('test.html', 'data:image/png;base64,' + 'x'.repeat(1024));
    assert.throws(() => checkOutput('template', join(root, 'test.html')), /内联/);
});
test('Vite 本地服务按资源返回数据和素材', async (t) => {
    const { root, cleanup } = sample();
    t.after(cleanup);
    for (const type of ['template', 'sandbox'] as const) {
        const dir = join(root, type === 'template' ? 'templates/test' : 'sandbox/test');
        mkdirSync(dir, { recursive: true });
        const server = await createServer({
            configFile: false,
            root: dir,
            plugins: [rulePlugin(type)],
            server: { host: '127.0.0.1', port: 0 },
            optimizeDeps: { noDiscovery: true },
        });
        try {
            await server.listen();
            const base = server.resolvedUrls!.local[0].replace('localhost', '127.0.0.1');
            const files = (await (
                await fetch(base + '__echois_dev__/data', { headers: { Connection: 'close' } })
            ).json()) as Record<string, unknown>;
            assert.deepEqual(files['table.json'], type === 'template' ? [2] : [1]);
            const path = assetResolver(root, true)('images/a.png');
            assert.equal(
                await (
                    await fetch(new URL(path, base), { headers: { Connection: 'close' } })
                ).text(),
                'mock-png',
            );
        } finally {
            await server.close();
        }
    }
});

test('GLB 上传只向指定接口发送并保存站内引用，不使用真实凭据', async (t) => {
    const { upload } = await import('../tools/assets.ts');
    const original = { ...process.env };
    t.after(() => {
        for (const key of ['ECHOIS_BOT_TOKEN', 'ECHOIS_ROOM_ID']) {
            if (original[key] === undefined) delete process.env[key];
            else process.env[key] = original[key];
        }
    });
    process.env.ECHOIS_BOT_TOKEN = 'test';
    process.env.ECHOIS_ROOM_ID = 'room';
    const request = t.mock.method(
        globalThis,
        'fetch',
        async (url: string, options: RequestInit) => {
            assert.equal(url, 'https://s1.echois.fun/parse/functions/botLibraryUpload');
            const body = JSON.parse(String(options.body));
            assert.equal(body.postId, 'room');
            assert.equal(body.cate, 'models');
            assert.equal(body.file.name, 'model.glb');
            return Response.json({ result: { link: 'https://example.invalid/model.glb' } });
        },
    );
    assert.equal(await upload('models/model.glb', Buffer.from('model')), 'echois-model.glb');
    assert.equal(request.mock.callCount(), 1);
});
