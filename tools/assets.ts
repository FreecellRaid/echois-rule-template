import { createHash } from 'node:crypto';
import { basename, extname, join, relative } from 'node:path';
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { json } from './resources.ts';
type RecordEntry = { hash: string; src: string };
type Manifest = Record<string, RecordEntry>;
export const mime: Record<string, string> = {
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.avif': 'image/avif',
    '.glb': 'model/gltf-binary',
    '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg',
    '.wav': 'audio/wav',
    '.mp4': 'video/mp4',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
};
export function scan(root: string, local = false) {
    const files = new Map<string, string>();
    function visit(base: string, dir: string) {
        if (!existsSync(dir)) return;
        for (const file of readdirSync(dir, { withFileTypes: true })) {
            if (file.name.startsWith('.')) continue;
            const path = join(dir, file.name);
            if (file.isDirectory()) visit(base, path);
            else if (file.isFile() && mime[extname(path).toLowerCase()])
                files.set(relative(base, path), path);
        }
    }
    for (const folder of local ? ['assets', 'local/assets'] : ['assets']) {
        const base = join(root, folder);
        visit(base, base);
    }
    return files;
}
export const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
function manifest(root: string) {
    const file = join(root, 'assets/manifest.json');
    const records = existsSync(file) ? json<Manifest>(file) : {};
    if (!records || typeof records !== 'object' || Array.isArray(records))
        throw Error('素材映射应为对象');
    for (const [key, item] of Object.entries(records)) {
        if (!/^[a-f0-9]{64}$/.test(item?.hash) || !/^echois-[^/\\\s"'<>]+$/.test(item.src))
            throw Error('无效素材映射 ' + key);
    }
    return records;
}
export function assetResolver(root: string, dev: boolean) {
    const files = scan(root, dev);
    const records = manifest(root);
    return (key: string) => {
        const path = files.get(key);
        if (dev) {
            if (!path) throw Error('找不到本地素材 ' + key);
            return '/__echois_dev__/assets/' + encodeURIComponent(key);
        }
        const item = records[key];
        if (!item || !Object.hasOwn(records, key)) throw Error('缺少素材映射 ' + key);
        if (path && item.hash !== hash(readFileSync(path))) throw Error('素材已变更 ' + key);
        return item.src;
    };
}
export async function upload(key: string, bytes: Buffer) {
    const token = process.env.ECHOIS_BOT_TOKEN;
    const postId = process.env.ECHOIS_ROOM_ID;
    if (!token || !postId) throw Error('需要 ECHOIS_ROOM_ID 和 ECHOIS_BOT_TOKEN');
    const ext = extname(key).toLowerCase();
    if (
        !['.glb', '.mp3', '.mp4', '.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ||
        bytes.length > 10 * 1024 * 1024
    )
        throw Error('请手动核对平台格式与大小 ' + key);
    const cate = ext === '.glb' ? 'models' : ext === '.mp3' ? 'bgms' : 'materials';
    const file = {
        name: basename(key),
        base64: bytes.toString('base64'),
        md5: createHash('md5').update(bytes).digest('hex'),
    };
    const response = await fetch('https://s1.echois.fun/parse/functions/botLibraryUpload', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
        headers: { 'Content-Type': 'application/json', 'X-Bot-Token': token },
        body: JSON.stringify({ postId, cate, file }),
    });
    const result = (await response.json()) as { result?: { link: string }; code?: number };
    const link = result.result?.link;
    if (!response.ok || !link)
        throw Error('上传失败 ' + key + ' ' + (result.code ?? response.status));
    const filename = link.split(/[?#]/)[0].split('/').pop();
    if (!filename || !/^[-\w.]+$/.test(filename)) throw Error('上传已完成，请手动核对引用 ' + key);
    return filename.startsWith('echois-') ? filename : 'echois-' + filename;
}
export async function syncAssets(mode: 'preview' | 'check' | 'upload', root = '.', send = upload) {
    const records = manifest(root);
    const file = join(root, 'assets/manifest.json');
    const pending = [];
    for (const [key, path] of scan(root)) {
        const digest = hash(readFileSync(path));
        if (records[key]?.hash !== digest) pending.push({ key, path, digest });
    }
    for (const { key, digest } of pending) console.log('待同步', key, digest);
    console.log('待同步素材', pending.length);
    if (mode === 'check' && pending.length) throw Error('请先同步素材或手动填写映射');
    if (mode !== 'upload') return;
    for (const { key, path, digest } of pending) {
        const bytes = readFileSync(path);
        if (hash(bytes) !== digest) throw Error('扫描后素材被修改 ' + key);
        const src = await send(key, bytes);
        records[key] = { hash: digest, src };
        writeFileSync(file + '.tmp', JSON.stringify(records, null, 4) + '\n');
        renameSync(file + '.tmp', file);
    }
}
