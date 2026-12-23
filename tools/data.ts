import {
    existsSync,
    readdirSync,
    readFileSync,
    statSync,
    mkdirSync,
    copyFileSync,
    rmSync,
} from 'node:fs';
import { join } from 'node:path';

export function dataFiles(dir: string, limit = 20) {
    const files = new Map<string, unknown>();
    const seen = new Set<string>();
    if (!existsSync(dir)) return files;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const name = entry.name;
        if (name.startsWith('.') || name === 'README.md') continue;
        const path = join(dir, name);
        if (!entry.isFile() || !name.endsWith('.json') || seen.has(name.toLowerCase()))
            throw Error('非法或重复数据文件 ' + path);
        seen.add(name.toLowerCase());
        if (seen.size > limit || statSync(path).size > 5 * 1024 * 1024)
            throw Error('数据数量或大小超限 ' + path);
        try {
            files.set(name, JSON.parse(readFileSync(path, 'utf8')));
        } catch (error) {
            throw Error(path + ' ' + error);
        }
    }
    return files;
}
export function checkTables(files: Map<string, unknown>) {
    if (!files.has('echo-tables.json')) return;
    const index = files.get('echo-tables.json') as {
        format: string;
        version: number;
        tables: unknown[];
    };
    if (index?.format !== 'echo-tables' || index.version !== 1 || !Array.isArray(index.tables))
        throw Error('echo-tables.json 格式或版本错误');
    const ids = new Set<string>();
    for (const entry of index.tables) {
        const t = entry as {
            id: string;
            title: string;
            fields: { title: string };
            file: string | string[];
            at?: string;
        };
        if (
            ![t?.id, t?.title, t?.fields?.title].every((v) => typeof v === 'string' && v.trim()) ||
            ids.has(t.id)
        )
            throw Error('表索引缺少必填项或 id 重复 ' + t?.id);
        ids.add(t.id);
        const names = Array.isArray(t.file) ? t.file : [t.file];
        if (!names.length) throw Error('缺少数据分片 ' + t.id);
        for (const name of names) {
            if (!files.has(name) || name === 'echo-tables.json')
                throw Error('无效的表索引引用 ' + name);
            let rows = files.get(name);
            for (const key of t.at?.split('.').filter(Boolean) ?? []) {
                if (!rows || typeof rows !== 'object' || !Object.hasOwn(rows, key))
                    throw Error(name + ' 找不到 ' + t.at);
                rows = (rows as Record<string, unknown>)[key];
            }
            if (!rows || typeof rows !== 'object') throw Error(name + ' 缺少行集合');
        }
    }
}
export function ruleData(root = '.', local = false) {
    const files = dataFiles(join(root, 'data'));
    if (local)
        for (const [key, value] of dataFiles(join(root, 'local/data'))) files.set(key, value);
    checkTables(files);
    return files;
}
export function previewData(root: string, template?: string) {
    const result = ruleData(root, true);
    if (template)
        for (const [key, value] of dataFiles(join(template, 'data'), 10)) result.set(key, value);
    return result;
}
export function exportFiles(dir: 'rule' | 'data') {
    const names = dir === 'data' ? [...ruleData().keys()] : ['introduction.md', 'content.md'];
    if (dir === 'rule' && readFileSync('rule/content.md', 'utf8').length > 50000)
        throw Error('正文超过 5 万字符');
    const target = join('dist', dir);
    rmSync(target, { force: true, recursive: true });
    mkdirSync(target, { recursive: true });
    for (const name of names) copyFileSync(join(dir, name), join(target, name));
    console.log(target, names.length, '个文件');
}
