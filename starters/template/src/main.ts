import { createApp } from 'vue';
import App from './App.vue';
async function start() {
    if (import.meta.env.DEV && parent === window)
        await (await import('../../../dev/mock/template')).installCreator();
    createApp(App).mount('#app');
}
void start();
