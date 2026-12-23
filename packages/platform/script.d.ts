declare const character: string, cmdArgs: Record<string, unknown>;
declare function getData<T = unknown>(name: string): T | undefined;
declare function roll(expr: string): { dice: string; result: number; details: unknown };
declare function getAttr(target: string, key: string): unknown;
