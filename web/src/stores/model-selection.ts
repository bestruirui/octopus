import { create } from 'zustand';

interface ModelSelectionState {
    selectionMode: boolean; // 是否处于模型批量选择模式。
    selectedNames: Set<string>; // 已选中的模型名。
    enterSelectionMode: () => void; // 进入批量选择模式并清空上次选择。
    exitSelectionMode: () => void; // 退出批量选择模式并清空选择。
    toggleModel: (name: string) => void; // 切换单个模型的选中状态。
    toggleModels: (names: string[]) => void; // 全选或取消一组模型。
    clearSelection: () => void; // 清空当前已选模型。
    syncModels: (existingNames: Set<string>) => void; // 移除已不存在的模型选择。
}

// useModelSelectionStore 保存模型价格页的临时批量选择状态。
export const useModelSelectionStore = create<ModelSelectionState>((set) => ({
    selectionMode: false,
    selectedNames: new Set(),
    enterSelectionMode: () => set({ selectionMode: true, selectedNames: new Set() }),
    exitSelectionMode: () => set({ selectionMode: false, selectedNames: new Set() }),
    toggleModel: (name) => set((state) => {
        const next = new Set(state.selectedNames);
        if (next.has(name)) next.delete(name);
        else next.add(name);
        return { selectedNames: next };
    }),
    toggleModels: (names) => set((state) => {
        if (names.length === 0) return state;
        const next = new Set(state.selectedNames);
        const allSelected = names.every((name) => next.has(name));
        for (const name of names) {
            if (allSelected) next.delete(name);
            else next.add(name);
        }
        return { selectedNames: next };
    }),
    clearSelection: () => set({ selectedNames: new Set() }),
    syncModels: (existingNames) => set((state) => {
        let changed = false;
        const next = new Set<string>();
        for (const name of state.selectedNames) {
            if (existingNames.has(name)) next.add(name);
            else changed = true;
        }
        return changed ? { selectedNames: next } : state;
    }),
}));
