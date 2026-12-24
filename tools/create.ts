import { cli, directory, entries, project, work, type Kind, type Project } from './resources.ts';
import type { Rule } from './config.ts';
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    renameSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

export function saveProject(dir: string, config: Project) {
    writeFileSync(join(dir, 'echois.json'), JSON.stringify(config, null, 2) + '\n');
}

// 只安装完整的新目录，已有源码和官方状态均不覆盖。
export function install(src: string, target: string) {
    if (existsSync(target)) throw Error(target + ' 已存在');
    mkdirSync(dirname(target), { recursive: true });
    renameSync(src, target);
}

export function add(rule: Rule, type: Kind, key: string) {
    const dir = directory(type, key);
    const target = work(type, key);
    if (existsSync(dir) || existsSync(target)) throw Error(dir + ' 或 ' + target + ' 已存在');
    const tmp = mkdtempSync('.init-');
    try {
        const out = join(tmp, 'work');
        const src = join(tmp, 'source');
        cli(type, 'init', out, '--title', key);
        const config = project(out);
        if (type !== 'sandbox') {
            if (!config.fields) throw Error('缺少 echois.json 的 fields');
            if (type === 'script') config.fields.command = key;
            config.fields.ruleId = rule.ruleId;
            saveProject(out, config);
        } else if (rule.repository && config.repo === undefined) {
            saveProject(out, { ...config, repo: rule.repository });
        }
        cpSync(join('starters', type), src, { recursive: true });
        if (type === 'sandbox') cpSync(join(out, 'ei.d.ts'), join(src, 'ei.d.ts'));
        // init 自带的示例不能作为本项目的发布产物。
        rmSync(join(out, entries[type]));
        install(src, dir);
        install(out, target);
        console.log('已创建', dir, target);
    } finally {
        rmSync(tmp, { recursive: true, force: true });
    }
}

export function migrate(type: Kind, key: string) {
    const dir = directory(type, key);
    const target = work(type, key);
    const config = project(dir);
    const old = join(type === 'sandbox' ? 'build' : 'dist', entries[type]);
    if (config.entry !== old || existsSync(target))
        throw Error('旧入口不匹配或工作目录已存在 ' + target);
    const tmp = mkdtempSync('.init-');
    try {
        saveProject(tmp, { ...config, entry: entries[type] });
        const state = join(dir, 'echois.local.json');
        if (existsSync(state)) cpSync(state, join(tmp, 'echois.local.json'));
        install(tmp, target);
        // 保留旧配置备份，直到新工作区安装完成。
        const backup = join(target, 'legacy');
        mkdirSync(backup);
        renameSync(join(dir, 'echois.json'), join(backup, 'echois.json'));
        if (existsSync(state)) renameSync(state, join(backup, 'echois.local.json'));
        console.log('已迁移', target);
    } finally {
        rmSync(tmp, { recursive: true, force: true });
    }
}
