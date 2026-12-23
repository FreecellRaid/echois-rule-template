interface CreatorData {
    dataFiles: string[];
    loadData<T = unknown>(name: string): Promise<T>;
}
interface Window {
    EI?: CreatorData;
}
declare const EI: CreatorData | undefined;
