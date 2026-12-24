import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    renameSync,
    rmSync,
} from 'node:fs';
import { withoutSource } from './source.ts';
import { basename, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';
import {
    cli,
    directory,
    entries,
    json,
    project,
    work,
    type Kind,
    type Project,
} from './resources.ts';
import { install, saveProject } from './create.ts';
import { compile, publishFiles } from './build.ts';
import type { Rule } from './config.ts';

const stateFile = 'echois.local.json';
type State = {
    id?: string;
    revision?: unknown;
    codeHash?: string;
    trial?: unknown;
    creationKey?: string;
};
function state(dir: string) {
    const file = join(dir, stateFile);
    return existsSync(file) ? json<State>(file) : {};
}
function identity(type: Kind, config: Project) {
    return type === 'sandbox' ? config.sbid : config.id;
}
function validBaseline(type: Kind, config: Project, local: State) {
    return type === 'sandbox' ? !!local.codeHash : !!local.revision && local.id === config.id;
}

export function checkBinding(type: Kind, key: string) {
    const target = work(type, key);
    const config = project(target);
    const local = state(target);
    const id = identity(type, config);
    if (id === undefined && !local.id && !local.revision && !local.codeHash && !config.nodeId)
        return;
    if (!id || (type === 'sandbox' && !config.nodeId) || !validBaseline(type, config, local))
        throw Error('绑定或基线不完整，请先核对作品并运行 pnpm restore ' + type + ' ' + key);
}

// pull 输出的是最终文件。只调整附件路径，官方基线文件保持原样。
function download(type: Kind, id: string, dir: string, node?: string) {
    if (!id || id.startsWith('-') || node?.startsWith('-'))
        throw Error('请提供有效的作品 ID 和节点 ID');
    cli(type, 'pull', id, '--dir', dir, ...(node ? ['--node', node] : []));
    const config = project(dir);
    if (
        identity(type, config) !== id ||
        !validBaseline(type, config, state(dir)) ||
        (type === 'sandbox' && (!config.nodeId || (node && config.nodeId !== node)))
    )
        throw Error('拉取的作品、节点或同步基线不匹配');
    if (config.entry !== entries[type])
        throw Error('只支持有本地入口的作品，外链创建器请使用官方 CLI');
    if (config.cover && config.cover !== 'cover.webp') throw Error('非标准封面路径');
    if (config.dataFiles) {
        mkdirSync(join(dir, 'data'));
        config.dataFiles = config.dataFiles.map((name) => {
            if (
                basename(name) !== name ||
                !name.endsWith('.json') ||
                name.startsWith('.') ||
                /^echois([.]local)?[.]json$/i.test(name)
            )
                throw Error('不支持的数据文件名 ' + name);
            const file = join('data', name);
            renameSync(join(dir, name), join(dir, file));
            return file;
        });
        saveProject(dir, config);
    }
    return config;
}
function attachments(config: Project) {
    return [...(config.dataFiles ?? []), ...(config.cover ? [config.cover] : [])];
}
function staging(key: string) {
    mkdirSync('local', { recursive: true });
    return mkdtempSync(join('local', key + '-'));
}

export function pull(rule: Rule, type: Kind, key: string, id: string, node?: string) {
    const dir = directory(type, key);
    const target = work(type, key);
    if (existsSync(dir) || existsSync(target))
        throw Error('源码或工作目录已存在，已绑定作品请用 restore');
    const tmp = staging(key);
    const remote = join(tmp, 'remote');
    const src = join(tmp, 'source');
    try {
        const config = download(type, id, remote, node);
        if (type !== 'sandbox' && rule.ruleId && config.fields?.ruleId !== rule.ruleId)
            throw Error('远端规则 ID 与 rule.config.ts 不一致');
        cpSync(join(remote, config.entry), join(src, 'raw', config.entry));
        for (const name of attachments(config)) cpSync(join(remote, name), join(src, name));
        if (type === 'sandbox') cpSync(join(remote, 'ei.d.ts'), join(src, 'ei.d.ts'));
        install(src, dir);
        install(remote, target);
        console.log('已接管，原始入口保存在', join(dir, 'raw', config.entry));
    } catch (error) {
        console.error('接管未完成，临时文件位于', tmp);
        throw error;
    }
    rmSync(tmp, { recursive: true, force: true });
}

// 确认码只对应这次看到的远端内容。再次拉取时远端若已改变，必须重新比较。
function compare(type: Kind, local: string, remote: string) {
    const left = project(local);
    const right = project(remote);
    const changes: string[] = [];
    const digest = createHash('sha256').update(JSON.stringify(right));
    if (!isDeepStrictEqual(left, right)) changes.push('echois.json');
    const names = new Set([right.entry, ...attachments(right)]);
    const localNames = new Set([left.entry, ...attachments(left)]);
    for (const name of names) {
        const bytes = readFileSync(join(remote, name));
        digest.update(JSON.stringify([name, bytes.length])).update(bytes);
        if (!localNames.delete(name)) {
            changes.push(name);
            continue;
        }
        const built = readFileSync(join(local, name));
        if (bytes.equals(built)) continue;
        if (
            name === right.entry &&
            withoutSource(type, bytes.toString()) === withoutSource(type, built.toString())
        )
            continue;
        changes.push(name);
    }
    return { changes: [...changes, ...localNames], code: digest.digest('hex').slice(0, 16) };
}

export async function restore(rule: Rule, type: Kind, key: string, all = false, accept?: string) {
    const target = work(type, key);
    const config = project(target);
    const id = identity(type, config);
    const current = state(target);
    if (!id) {
        if (
            all &&
            id === undefined &&
            !current.id &&
            !current.revision &&
            !current.codeHash &&
            !config.nodeId
        )
            return;
        throw Error('作品尚未绑定，请核对 ' + target + '/echois.json');
    }
    if (all && validBaseline(type, config, current)) return;
    if (current.trial || current.creationKey || (current.id && current.id !== id))
        throw Error('本机存在试跑、待重试或不同作品的状态，请先核对 ' + target);
    if (type === 'sandbox' && !config.nodeId) throw Error('请先核对沙盒 nodeId');
    const tmp = staging(key);
    const remote = join(tmp, 'remote');
    const local = join(tmp, 'local');
    try {
        download(type, id, remote, type === 'sandbox' ? config.nodeId : undefined);
        mkdirSync(local);
        cpSync(join(target, 'echois.json'), join(local, 'echois.json'));
        const files = await compile(rule, type, key, local);
        const { changes, code } = compare(type, local, remote);
        if ((changes.length || accept) && accept !== code)
            throw Error(
                '远端与本地存在差异或确认码已过期：' +
                    changes.join('、') +
                    '\n请比较并合并到源码和作品配置，确认后运行 pnpm restore ' +
                    type +
                    ' ' +
                    key +
                    ' --accept ' +
                    code,
            );
        if (
            !isDeepStrictEqual(project(target), config) ||
            !isDeepStrictEqual(state(target), current)
        )
            throw Error('恢复期间绑定或本机状态已变化');
        // 只采用官方 pull 产生的状态，仓库中的配置及源码始终由开发者维护。
        publishFiles(local, target, files);
        renameSync(join(remote, stateFile), join(target, stateFile));
        console.log('已恢复同步基线', target);
    } catch (error) {
        console.error('保留比较目录', tmp);
        throw error;
    }
    rmSync(tmp, { recursive: true, force: true });
}
