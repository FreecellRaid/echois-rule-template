import { readFileSync } from 'node:fs';
import { ruleData } from '../../tools/data.ts';
import { directory } from '../../tools/resources.ts';
import { player } from '../fixtures/player.ts';

type Options = {
    args?: Record<string, unknown>;
    character?: { name: string; attributes: Record<string, unknown> };
    dice?: number[];
    root?: string;
};
export function runScript(name: string, options: Options = {}) {
    const { args = {}, character = player, dice = [], root = '.' } = options;
    const source = readFileSync(
        root + '/works/' + directory('script', name) + '/script.js',
        'utf8',
    );
    const files = ruleData(root, true);
    let index = 0;
    const roll = (expr: string) => {
        const result = dice[index++];
        if (result === undefined) throw Error('没有为 ' + expr + ' 提供测试骰值');
        return { dice: expr, result, details: [] };
    };
    const getAttr = (target: string, key: string) => {
        if (target !== character.name) throw Error('未配置测试角色 ' + target);
        const attr = Object.keys(character.attributes).find(
            (k) => k.toLowerCase() === key.toLowerCase(),
        );
        return attr ? character.attributes[attr] : undefined;
    };
    return new Function('cmdArgs', 'character', 'roll', 'getAttr', 'getData', source)(
        args,
        character.name,
        roll,
        getAttr,
        (key: string) => files.get(key),
    );
}
