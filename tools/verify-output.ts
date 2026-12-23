import { readFileSync } from 'node:fs';
import type { Kind } from './resources.ts';
export function checkOutput(type: Kind, file: string) {
    const text = readFileSync(file, 'utf8');
    const limit = { template: 204800, sandbox: 409600, script: 10240 }[type];
    const length = type === 'template' ? text.length : Buffer.byteLength(text);
    const ratio = length / limit;
    console.log(
        file,
        length,
        type === 'template' ? 'UTF-16 码元' : '字节',
        (ratio * 100).toFixed(1) + '%',
    );
    if (ratio > 1) throw Error('产物超过平台限制 ' + file);
    if (ratio >= 0.8) console.warn('接近平台上限 ' + file);
    if (
        /\/__echois_dev__\/|__ECHOIS_ASSET__|installMock|data:[^,\s]{1,90};base64,[a-zA-Z0-9+/=]{1024}|(?:src=["']|url\(["']?)(?:\.?\/)?assets\//.test(
            text,
        )
    )
        throw Error('产物包含开发代码、本地素材或大体积内联文件 ' + file);
}
