import { loadPreview } from './data';
export async function installCreator() {
    Object.defineProperty(window, 'EI', { configurable: true, value: await loadPreview() });
    const key = 'echois-draft:' + import.meta.env.VITE_ECHOIS_TEMPLATE;
    const output = document.createElement('pre');
    const draft = document.createElement('textarea');
    draft.placeholder = '粘贴草稿或带 creatorState 的角色 JSON';
    draft.value = sessionStorage.getItem(key) ?? '';
    const restore = document.createElement('button');
    restore.textContent = '载入草稿 / 再编辑';
    restore.onclick = () => {
        try {
            const saved = JSON.parse(draft.value);
            window.postMessage(
                { type: 'echoisland-restore-draft', data: saved.creatorState ?? saved },
                location.origin,
            );
        } catch {
            output.textContent = '请填入有效的 JSON 草稿';
        }
    };
    document.body.append(draft, restore, output);
    window.addEventListener('message', ({ source, data }) => {
        if (source !== window) return;
        if (data?.type === 'echoisland-save-draft') {
            draft.value = JSON.stringify(data.data);
            sessionStorage.setItem(key, draft.value);
        } else if (data?.type !== 'echoisland-character-result') return;
        output.textContent = JSON.stringify(data, null, 2);
    });
}
