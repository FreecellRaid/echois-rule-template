export async function loadPreview() {
    const res = await fetch('/__echois_dev__/data');
    if (!res.ok) throw Error(await res.text());
    const files = await res.json();
    return {
        dataFiles: Object.keys(files),
        async loadData<T = unknown>(name: string): Promise<T> {
            if (!Object.hasOwn(files, name)) throw Error('File not found: ' + name);
            return structuredClone(files[name]);
        },
    };
}
