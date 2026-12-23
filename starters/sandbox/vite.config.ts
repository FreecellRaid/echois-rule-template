import { rulePlugin } from '../../tools/vite.ts';
import { readFile, writeFile } from 'node:fs/promises';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
    publicDir: false,
    plugins: [
        rulePlugin('sandbox'),
        vue(),
        {
            name: 'echois-sandbox-html',
            apply: 'build',
            async writeBundle(options, bundle) {
                const entry = Object.values(bundle).find(
                    (file) => file.type === 'chunk' && file.isEntry,
                );
                if (!entry || !options.dir) this.error('缺少构建入口或输出目录');
                const styles = Object.values(bundle).filter((file) =>
                    file.fileName.endsWith('.css'),
                );
                const links = styles
                    .map((file) => `<link rel="stylesheet" href="./${file.fileName}">`)
                    .join('\n');
                const template = await readFile(new URL('./index.html', import.meta.url), 'utf8');
                const marker = '<script type="module" src="/src/main.ts"></script>';
                if (!template.includes(marker)) this.error('index.html 缺少 src/main.ts 入口');
                const source = template
                    .replace('</head>', () => links + '</head>')
                    .replace(marker, () => `<script src="./${entry.fileName}"></script>`);
                await writeFile(options.dir + '/index.html', source);
            },
        },
    ],
    build: {
        outDir: 'build',
        lib: {
            entry: 'src/main.ts',
            name: 'EchoisSandbox',
            formats: ['iife'],
            fileName: () => 'app.js',
        },
        rolldownOptions: { external: ['vue'], output: { globals: { vue: 'Vue' } } },
    },
});
