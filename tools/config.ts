import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
export type Rule = { name: string; version: string; ruleId?: string };
export function defineRule(rule: Rule) {
    for (const value of [
        rule.name,
        rule.version,
        ...(rule.ruleId === undefined ? [] : [rule.ruleId]),
    ])
        if (typeof value !== 'string' || !value.trim())
            throw Error('请检查 rule.config.ts 的名称、版本与规则 ID');
    return rule;
}
export async function loadRule(): Promise<Rule> {
    return defineRule((await import(pathToFileURL(resolve('rule.config.ts')).href)).default);
}
