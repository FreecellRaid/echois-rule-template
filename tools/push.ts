import { cli, work, type Kind } from './resources.ts';
import type { Rule } from './config.ts';
import { compile } from './build.ts';
import { checkBinding } from './sync.ts';
export async function push(rule: Rule, type: Kind, key: string) {
    checkBinding(type, key);
    await compile(rule, type, key);
    cli(type, 'push', work(type, key));
}
