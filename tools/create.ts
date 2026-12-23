import { cli, json, directory, entries, type Kind, type Project } from './resources.ts';
import type { Rule } from './config.ts';
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function add(rule: Rule, type: Kind, key: string) {
    const dir = directory(type, key);
    if (existsSync(dir)) throw Error(dir + ' 已存在');
    const tmp = mkdtempSync('.init-');
    try {
        cli(type, 'init', tmp, '--title', key);
        const config = json<Project>(join(tmp, 'echois.json'));
        config.entry = entries[type];
        if (type !== 'sandbox') {
            if (!config.fields) throw Error('缺少 echois.json 的 fields');
            if (type === 'script') config.fields.command = key;
            config.fields.ruleId = rule.ruleId;
        }
        cpSync(join('starters', type), dir, { recursive: true, errorOnExist: true, force: false });
        if (type === 'sandbox') cpSync(join(tmp, 'ei.d.ts'), join(dir, 'ei.d.ts'));
        writeFileSync(join(dir, 'echois.json'), JSON.stringify(config, null, 2) + '\n');
        console.log('已创建', dir);
    } finally {
        rmSync(tmp, { recursive: true, force: true });
    }
}
