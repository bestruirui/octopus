import type { LLMInfo } from '@/api/model';

export type ModelPriceFilter = 'all' | 'priced' | 'free';

// hasModelPricing 判断模型是否已经配置了任意价格项。
export function hasModelPricing(model: LLMInfo) {
    return model.input + model.output + model.cache_read + model.cache_write > 0;
}

// filterAndSortModels 按搜索词、价格筛选和名称排序生成模型列表。
export function filterAndSortModels(
    models: LLMInfo[],
    searchTerm: string,
    sortOrder: 'asc' | 'desc',
    filter: ModelPriceFilter,
) {
    const sorted = [...models].sort((a, b) =>
        sortOrder === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
    );
    const term = searchTerm.toLowerCase().trim();
    const byName = !term ? sorted : sorted.filter((model) => model.name.toLowerCase().includes(term));

    if (filter === 'priced') return byName.filter(hasModelPricing);
    if (filter === 'free') return byName.filter((model) => !hasModelPricing(model));
    return byName;
}
