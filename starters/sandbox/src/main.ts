import { createApp } from 'vue';
import App from './App.vue';

async function start() {
    if (import.meta.env.DEV && !window.EI) {
        const { installMock } = await import('../../../dev/mock/sandbox');
        await installMock((await import('../dev/fixture')).fixture);
    }
    await EI.ready;
    createApp(App).mount('#app');
}

void start();
