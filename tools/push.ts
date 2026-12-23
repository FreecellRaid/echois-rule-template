import { cli, directory, type Kind } from './resources.ts';
import type { Rule } from './config.ts';
import { compile } from './build.ts';
export async function push(rule: Rule, type: Kind, key: string) {
    await compile(rule, type, key);
    cli(type, 'push', directory(type, key));
}
