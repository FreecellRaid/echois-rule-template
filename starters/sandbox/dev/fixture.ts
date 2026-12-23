// 修改后刷新页面即可重置本地房间。每个浏览器标签页独立运行。
export const fixture = {
    me: 'GM',
    players: ['调查员'],
    npcs: ['向导'],
    speaker: '调查员',
    local: {} as Record<string, EIJson>,
    global: {} as Record<string, EIJson>,
};
