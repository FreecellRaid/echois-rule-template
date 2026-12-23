import { rulePlugin } from '../../tools/vite.ts';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({ plugins: [rulePlugin('template'), vue(), viteSingleFile()] });
