import { execFileSync } from 'node:child_process';
import type { Rule } from './config.ts';
import { directory, type Kind } from './resources.ts';

export function revision(root = '.') {
    const git = (...args: string[]) =>
        execFileSync('git', args, {
            cwd: root,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
    try {
        if (git('rev-parse', '--show-prefix')) return 'unknown';
        const head = git('rev-parse', '--verify', 'HEAD');
        return git('status', '--porcelain') ? 'dirty' : head;
    } catch {
        return 'unknown';
    }
}

// 只识别文件首行的工具标记，比较时保留所有业务代码和其他注释。
export function withoutSource(type: Kind, text: string) {
    const end = text.indexOf('\n');
    if (end < 0) return text;
    const line = text.slice(0, end);
    const script = type === 'script';
    const prefix = script ? '/*! Echois-Source: ' : '<!-- Echois-Source: ';
    const suffix = script ? ' */' : ' -->';
    if (!line.startsWith(prefix) || !line.endsWith(suffix)) return text;
    const label = line.slice(prefix.length, -suffix.length);
    if (!label.startsWith('https://') || /[<>*\r\u2028\u2029]/.test(label)) return text;
    return text.slice(end + 1);
}

export function annotate(rule: Rule, type: Kind, key: string, text: string, ref = revision()) {
    if (!rule.repository) return text;
    const path = directory(type, key).replaceAll('\\', '/');
    const repo = rule.repository;
    const url =
        repo.startsWith('https://github.com/') && /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(ref)
            ? repo + '/tree/' + ref + '/' + path
            : repo + ' ' + path + ' @' + ref;
    const info = (rule.name + ' ' + rule.version).replace(/[<>*\r\n\u2028\u2029]/g, ' ');
    const header =
        type === 'script'
            ? `/*! Echois-Source: ${url} */`
            : `<!-- Echois-Source: ${url} | ${info} | pnpm build ${type} ${key} -->`;
    return header + '\n' + withoutSource(type, text);
}
