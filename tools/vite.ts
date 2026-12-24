import { readFileSync } from 'node:fs';
import { basename, extname, resolve } from 'node:path';
import { type Plugin } from 'vite';
import ts from 'typescript';
import { assetResolver, scan, mime } from './assets.ts';
import { previewData } from './data.ts';
export function rulePlugin(type: 'sandbox' | 'template'): Plugin {
    let root: string;
    let dir: string;
    let dev: boolean;
    return {
        name: 'echois-rule',
        enforce: 'post',
        config(_, env) {
            if (type === 'template' && env.command === 'build')
                return {
                    build: {
                        rolldownOptions: {
                            external: ['vue'],
                            output: { format: 'iife', globals: { vue: 'Vue' } },
                        },
                    },
                };
            if (env.command === 'serve')
                return {
                    define: {
                        'import.meta.env.VITE_ECHOIS_TEMPLATE': JSON.stringify(
                            basename(process.cwd()),
                        ),
                    },
                };
        },
        configResolved(config) {
            dir = config.root;
            root = resolve(dir, '../..');
            dev = config.command === 'serve';
        },
        configureServer(server) {
            server.watcher.add(
                ['data', 'assets', 'local', 'packages', 'dev'].map((key) => resolve(root, key)),
            );
            server.watcher.on('all', (_, path) => {
                if (
                    path.startsWith(dir + '/data/') ||
                    ['data', 'assets', 'local'].some((folder) =>
                        path.startsWith(resolve(root, folder) + '/'),
                    )
                )
                    server.ws.send({ type: 'full-reload' });
            });
            server.middlewares.use('/__echois_dev__', (req, res) => {
                try {
                    const path = req.url?.split('?')[0] ?? '';
                    res.setHeader('Cache-Control', 'no-store');
                    if (path === '/data') {
                        const files = previewData(root, type === 'template' ? dir : undefined);
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify(Object.fromEntries(files)));
                        return;
                    }
                    if (path.startsWith('/assets/')) {
                        const file = scan(root, true).get(decodeURIComponent(path.slice(8)));
                        if (file) {
                            res.setHeader('Content-Type', mime[extname(file).toLowerCase()]);
                            res.end(readFileSync(file));
                            return;
                        }
                    }
                    res.statusCode = 404;
                    res.end();
                } catch (error) {
                    res.statusCode = 500;
                    res.end(String(error));
                }
            });
        },
        generateBundle(_, bundle) {
            for (const chunk of Object.values(bundle)) {
                if (chunk.type !== 'chunk') continue;
                for (const id of chunk.moduleIds) {
                    if (
                        [resolve(root, 'dev'), resolve(dir, 'dev')].some((path) =>
                            id.startsWith(path + '/'),
                        )
                    )
                        this.error('模拟器不可进入生产包 ' + id);
                }
            }
        },
        transform(code, id) {
            const path = id.split('?')[0];
            if (
                (!dev && path.startsWith(resolve(dir, 'data') + '/')) ||
                ['data', 'local', 'references', 'assets'].some((key) =>
                    path.startsWith(resolve(root, key) + '/'),
                )
            )
                this.error('禁止直接打包项目资料 ' + path);
            if (
                id.includes('node_modules') ||
                !code.includes('platform/asset') ||
                !/[.](vue|[jt]s)$/.test(path) ||
                id.includes('type=style')
            )
                return;
            const source = ts.createSourceFile(
                path,
                code,
                ts.ScriptTarget.Latest,
                true,
                ts.ScriptKind.TS,
            );
            const changes: { start: number; end: number; text: string }[] = [];
            const resolveAsset = assetResolver(root, dev);
            function visit(node: ts.Node) {
                if (
                    ts.isCallExpression(node) &&
                    ts.isIdentifier(node.expression) &&
                    node.expression.text === 'asset'
                ) {
                    const arg = node.arguments[0];
                    if (node.arguments.length !== 1 || !ts.isStringLiteralLike(arg))
                        throw Error('asset() 需要静态路径 ' + id);
                    changes.push({
                        start: node.getStart(source),
                        end: node.end,
                        text: JSON.stringify(resolveAsset(arg.text)),
                    });
                } else ts.forEachChild(node, visit);
            }
            visit(source);
            if (!changes.length) return;
            for (const change of changes.reverse())
                code = code.slice(0, change.start) + change.text + code.slice(change.end);
            return { code, map: null };
        },
    };
}
