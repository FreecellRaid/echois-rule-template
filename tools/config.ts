import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
export type Rule = { name: string; version: string; ruleId?: string; repository?: string };
export function defineRule(rule: Rule) {
    for (const value of [
        rule.name,
        rule.version,
        ...(rule.ruleId === undefined ? [] : [rule.ruleId]),
    ])
        if (typeof value !== 'string' || !value.trim())
            throw Error('请检查 rule.config.ts 的名称、版本与规则 ID');
    const repo = rule.repository;
    if (
        repo !== undefined &&
        (typeof repo !== 'string' ||
            repo.length > 200 ||
            !/^https:\/\/(github\.com|gitee\.com|gitcode\.com|codeberg\.org|gitlab\.com|cnb\.cool)\/[\w.-]+\/[\w.-]+$/.test(
                repo,
            ) ||
            repo.endsWith('.git') ||
            /\/\.{1,2}(?:\/|$)/.test(repo))
    )
        throw Error(
            'repository 应为可公开的 HTTPS 仓库地址，例如 https://github.com/owner/project',
        );
    return rule;
}
export async function loadRule(): Promise<Rule> {
    return defineRule((await import(pathToFileURL(resolve('rule.config.ts')).href)).default);
}
