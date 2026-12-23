// 仅接受静态字符串。Vite 在开发和构建时替换调用。
export function asset(_key: string): string {
    throw Error('__ECHOIS_ASSET__ 请使用字面量路径');
}
