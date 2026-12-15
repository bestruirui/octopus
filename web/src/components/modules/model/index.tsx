import { useEffect, useMemo } from 'react';
import { ArrowUpAZ, ListChecks, X } from 'lucide-react';
import { useTranslations } from 'use-intl';
import { useModelList } from '@/api/model';
import { PageActions, usePageActionsStore } from '@/components/common/PageActions';
import { IconButton } from '@/components/common/IconButton';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ModelItem } from './Item';
import { CreateDialogContent } from './Create';
import { BatchEditDialog } from './BatchEdit';
import { VirtualizedGrid } from '@/components/common/VirtualizedGrid';
import { useModelSelectionStore } from '@/stores/model-selection';
import { filterAndSortModels } from './utils';

// ModelActions 向稳定顶栏提供模型页面的搜索、视图选项和创建入口。
export function ModelActions() {
    const t = useTranslations('toolbar');
    const selectionT = useTranslations('model.selection');
    const searchTerm = usePageActionsStore((state) => state.searchTerms.model || '');
    const layout = usePageActionsStore((state) => state.layouts.model || 'grid');
    const sortOrder = usePageActionsStore((state) => state.sortOrders.model === 'desc' ? 'desc' : 'asc');
    const filter = usePageActionsStore((state) => state.modelFilter);
    const setSearchTerm = usePageActionsStore((state) => state.setSearchTerm);
    const setLayout = usePageActionsStore((state) => state.setLayout);
    const setSort = usePageActionsStore((state) => state.setSort);
    const setFilter = usePageActionsStore((state) => state.setModelFilter);
    const selectionMode = useModelSelectionStore((state) => state.selectionMode);
    const enterSelectionMode = useModelSelectionStore((state) => state.enterSelectionMode);

    return (
        <PageActions
            searchTerm={searchTerm}
            onSearchTermChange={(value) => setSearchTerm('model', value)}
            layout={layout}
            onLayoutChange={(value) => setLayout('model', value)}
            sortOptions={[
                { value: 'asc', label: t('popover.nameAsc'), icon: ArrowUpAZ },
                { value: 'desc', label: t('popover.nameDesc'), icon: ArrowUpAZ },
            ]}
            sortValue={sortOrder}
            onSortChange={(value) => {
                if (value === 'asc' || value === 'desc') setSort('model', value);
            }}
            filterOptions={[
                { value: 'all', label: t('popover.filter.model.all') },
                { value: 'priced', label: t('popover.filter.model.priced') },
                { value: 'free', label: t('popover.filter.model.free') },
            ]}
            filterValue={filter}
            onFilterChange={(value) => {
                if (value === 'all' || value === 'priced' || value === 'free') setFilter(value);
            }}
            extraActions={!selectionMode ? (
                <IconButton
                    aria-label={selectionT('enter')}
                    tip={selectionT('enter')}
                    onClick={enterSelectionMode}
                    className="size-9 rounded-xl"
                >
                    <ListChecks className="size-4" />
                </IconButton>
            ) : undefined}
        >
            <CreateDialogContent />
        </PageActions>
    );
}

// Model 渲染模型列表正文。
export function Model() {
    const { data: models } = useModelList();
    const selectionT = useTranslations('model.selection');
    const searchTerm = usePageActionsStore((state) => state.searchTerms.model || '');
    const layout = usePageActionsStore((state) => state.layouts.model || 'grid');
    const sortOrder = usePageActionsStore((state) => state.sortOrders.model === 'desc' ? 'desc' : 'asc');
    const filter = usePageActionsStore((state) => state.modelFilter);
    const selectionMode = useModelSelectionStore((state) => state.selectionMode);
    const selectedNames = useModelSelectionStore((state) => state.selectedNames);
    const toggleModel = useModelSelectionStore((state) => state.toggleModel);
    const toggleModels = useModelSelectionStore((state) => state.toggleModels);
    const clearSelection = useModelSelectionStore((state) => state.clearSelection);
    const exitSelectionMode = useModelSelectionStore((state) => state.exitSelectionMode);
    const syncModels = useModelSelectionStore((state) => state.syncModels);

    const visibleModels = useMemo(() => {
        if (!models) return [];
        return filterAndSortModels(models, searchTerm, sortOrder, filter);
    }, [models, searchTerm, sortOrder, filter]);

    const visibleNames = useMemo(() => visibleModels.map((model) => model.name), [visibleModels]);
    const selectedVisibleCount = useMemo(
        () => visibleNames.reduce((count, name) => count + (selectedNames.has(name) ? 1 : 0), 0),
        [visibleNames, selectedNames],
    );
    const allVisibleSelected = visibleNames.length > 0 && selectedVisibleCount === visibleNames.length;
    const someVisibleSelected = selectedVisibleCount > 0 && !allVisibleSelected;

    useEffect(() => {
        if (!models) return;
        syncModels(new Set(models.map((model) => model.name)));
    }, [models, syncModels]);

    useEffect(() => () => exitSelectionMode(), [exitSelectionMode]);

    return (
        <div className="flex h-full min-h-0 flex-col gap-3">
            {selectionMode && (
                <div className="flex flex-none flex-wrap items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 shadow-sm">
                    <div className="flex items-center gap-2">
                        <Checkbox
                            checked={allVisibleSelected ? true : someVisibleSelected ? 'indeterminate' : false}
                            disabled={visibleNames.length === 0}
                            onCheckedChange={() => toggleModels(visibleNames)}
                            aria-label={selectionT('selectAll')}
                        />
                        <span className="text-sm font-medium">
                            {selectionT('selected', { count: selectedNames.size })}
                        </span>
                        <span className="hidden text-xs text-muted-foreground sm:inline">
                            {selectionT('visible', { count: visibleNames.length })}
                        </span>
                    </div>
                    <div className="ml-auto flex items-center gap-1.5">
                        {selectedNames.size > 0 && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={clearSelection}
                                className="rounded-xl"
                            >
                                {selectionT('clear')}
                            </Button>
                        )}
                        <BatchEditDialog models={models ?? []} />
                        <IconButton
                            aria-label={selectionT('exit')}
                            tip={selectionT('exit')}
                            onClick={exitSelectionMode}
                            className="size-8 rounded-lg"
                        >
                            <X className="size-4" />
                        </IconButton>
                    </div>
                </div>
            )}
            <div className="min-h-0 flex-1">
                <VirtualizedGrid
                    items={visibleModels}
                    layout={layout}
                    columns={{ default: 1, md: 2, lg: 3 }}
                    estimateItemHeight={112}
                    getItemKey={(model) => `model-${model.name}`}
                    renderItem={(model) => (
                        <ModelItem
                            model={model}
                            layout={layout}
                            selectionMode={selectionMode}
                            selected={selectedNames.has(model.name)}
                            onToggleSelect={toggleModel}
                        />
                    )}
                />
            </div>
        </div>
    );
}
