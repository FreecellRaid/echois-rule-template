export async function loadAsset(src: string) {
    if (!src.startsWith('/__echois_dev__/assets/'))
        throw Error('本地预览请使用 asset() 返回的路径');
    const response = await fetch(src);
    if (!response.ok) throw Error('素材读取失败 ' + src);
    return response.arrayBuffer();
}
export async function loadModel(src: string) {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    return new GLTFLoader().parseAsync(await loadAsset(src), '');
}
