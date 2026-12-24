import test from 'node:test';
import assert from 'node:assert/strict';
import { defineRule } from '../tools/config.ts';
import { annotate, withoutSource } from '../tools/source.ts';

test('源码注释定位提交，保留业务注释，重复构建只替换首行标记', () => {
    const rule = defineRule({
        name: '测试 -->',
        version: '1',
        repository: 'https://github.com/example/rule',
    });
    const sha = 'a'.repeat(40);
    for (const type of ['template', 'script', 'sandbox'] as const) {
        const body = type === 'script' ? '/* 业务 */\nreturn 1;' : '<!doctype html>\n<!-- 业务 -->';
        const text = annotate(rule, type, 'demo', body, sha);
        assert.ok(text.includes(rule.repository + '/tree/' + sha + '/'));
        assert.equal(withoutSource(type, text), body);
        const dirty = annotate(rule, type, 'demo', text, 'dirty');
        assert.ok(dirty.includes('@dirty'));
        assert.ok(!dirty.includes(sha));
        assert.equal(withoutSource(type, dirty), body);
        assert.equal(annotate({ ...rule, repository: undefined }, type, 'demo', body, sha), body);
    }
    for (const repository of [
        'https://user:pass@github.com/a/b',
        'https://github.com/a/b?token=x',
        'file:///tmp/repo',
    ])
        assert.throws(() => defineRule({ ...rule, repository }), /repository/);
});
