import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader, Search, Tags } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'use-intl';
import { toast } from 'sonner';
import {
    useBatchUpdateModels,
    useOfficialModelPrices,
    type LLMInfo,
    type LLMPrice,
} from '@/api/model';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useModelSelectionStore } from '@/stores/model-selection';
import { hasModelPricing } from './utils';

type PriceValues = {
    input: string;
    output: string;
    cache_read: string;
    cache_write: string;
};

type PriceReference = {
    key: string;
    name: string;
    source: 'configured' | 'official';
    price: LLMPrice;
};

function toPriceValues(price: LLMPrice): PriceValues {
    return {
        input: String(price.input),
        output: String(price.output),
        cache_read: String(price.cache_read),
        cache_write: String(price.cache_write),
    };
}

function BatchEditDialogContent({
    configuredModels,
    onClose,
}: {
    configuredModels: LLMInfo[];
    onClose: () => void;
}) {
    const t = useTranslations('model.batch');
    const selectedNames = useModelSelectionStore((state) => state.selectedNames);
    const clearSelection = useModelSelectionStore((state) => state.clearSelection);
    const exitSelectionMode = useModelSelectionStore((state) => state.exitSelectionMode);
    const { data: officialPrices } = useOfficialModelPrices();
    const batchUpdate = useBatchUpdateModels();

    const [referenceSearch, setReferenceSearch] = useState('');
    const [selectedReferenceKey, setSelectedReferenceKey] = useState<string | null>(null);
    const [priceValues, setPriceValues] = useState<PriceValues>({
        input: '',
        output: '',
        cache_read: '',
        cache_write: '',
    });

    const selectedNameList = useMemo(() => [...selectedNames].sort((a, b) => a.localeCompare(b)), [selectedNames]);

    const references = useMemo<PriceReference[]>(() => {
        const configured = configuredModels
            .filter(hasModelPricing)
            .map((model) => ({
                key: `configured:${model.name}`,
                name: model.name,
                source: 'configured' as const,
                price: model,
            }))
            .sort((a, b) => a.name.localeCompare(b.name));
        const official = (officialPrices ?? [])
            .map((model) => ({
                key: `official:${model.name}`,
                name: model.name,
                source: 'official' as const,
                price: model,
            }))
            .sort((a, b) => a.name.localeCompare(b.name));
        return [...configured, ...official];
    }, [configuredModels, officialPrices]);

    const filteredReferences = useMemo(() => {
        const term = referenceSearch.toLowerCase().trim();
        const matched = !term
            ? references
            : references.filter((reference) => reference.name.toLowerCase().includes(term));
        return matched.slice(0, 100);
    }, [referenceSearch, references]);

    const hasPriceInput = Object.values(priceValues).some((value) => value.trim() !== '');

    const handleSelectReference = (reference: PriceReference) => {
        setPriceValues(toPriceValues(reference.price));
        setSelectedReferenceKey(reference.key);
    };

    const handlePriceChange = (field: keyof PriceValues, value: string) => {
        setPriceValues((prev) => ({ ...prev, [field]: value }));
        setSelectedReferenceKey(null);
    };

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (selectedNameList.length === 0 || !hasPriceInput) return;

        batchUpdate.mutate({
            names: selectedNameList,
            input: parseFloat(priceValues.input) || 0,
            output: parseFloat(priceValues.output) || 0,
            cache_read: parseFloat(priceValues.cache_read) || 0,
            cache_write: parseFloat(priceValues.cache_write) || 0,
        }, {
            onSuccess: ({ count }) => {
                toast.success(t('updated', { count }));
                onClose();
                clearSelection();
                exitSelectionMode();
            },
            onError: (error) => {
                toast.error(t('updateFailed'), { description: error.message });
            },
        });
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
                <div className="grid gap-1">
                    <h2 id="batch-edit-title" className="text-xl font-semibold">{t('title')}</h2>
                    <p className="text-sm text-muted-foreground">
                        {t('description', { count: selectedNameList.length })}
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-muted/20 p-3">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{t('selectedModels')}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">{selectedNameList.length}</span>
                    </div>
                    <div className="mt-2 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                        {selectedNameList.map((name) => (
                            <Badge key={name} variant="secondary" className="max-w-full" title={name}>
                                <span className="truncate">{name}</span>
                            </Badge>
                        ))}
                    </div>
                </div>

                <div className="rounded-2xl border border-border bg-muted/20 p-3">
                    <FieldGroup className="gap-2">
                        <Field className="gap-1.5">
                            <FieldLabel htmlFor="batch-reference-search">{t('referenceTitle')}</FieldLabel>
                            <FieldDescription>{t('referenceHint')}</FieldDescription>
                            <div className="relative mt-1">
                                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    id="batch-reference-search"
                                    autoFocus
                                    value={referenceSearch}
                                    onChange={(event) => setReferenceSearch(event.target.value)}
                                    placeholder={t('searchPlaceholder')}
                                    className="rounded-xl pl-9"
                                />
                            </div>
                        </Field>
                        <div className="h-48 overflow-y-auto rounded-xl border border-border bg-background">
                            {filteredReferences.length === 0 ? (
                                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                                    {t('noReference')}
                                </p>
                            ) : (
                                <div className="grid gap-1 p-1.5">
                                    {filteredReferences.map((reference) => {
                                        const selected = selectedReferenceKey === reference.key;
                                        return (
                                            <button
                                                key={reference.key}
                                                type="button"
                                                onClick={() => handleSelectReference(reference)}
                                                className={cn(
                                                    'flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors',
                                                    selected
                                                        ? 'border-primary/40 bg-primary/10'
                                                        : 'border-transparent hover:bg-muted/50',
                                                )}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex min-w-0 items-center gap-2">
                                                        <span className="truncate text-sm font-medium">{reference.name}</span>
                                                        <Badge variant={reference.source === 'configured' ? 'secondary' : 'outline'}>
                                                            {t(reference.source)}
                                                        </Badge>
                                                    </div>
                                                    <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums">
                                                        {t('priceSummary', {
                                                            input: String(reference.price.input),
                                                            output: String(reference.price.output),
                                                            cacheRead: String(reference.price.cache_read),
                                                            cacheWrite: String(reference.price.cache_write),
                                                        })}
                                                    </p>
                                                </div>
                                                {selected && <Check className="size-4 shrink-0 text-primary" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </FieldGroup>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <Field className="gap-1.5">
                        <FieldLabel htmlFor="batch-input">{t('input')}</FieldLabel>
                        <Input
                            id="batch-input"
                            type="number"
                            min={0}
                            step="any"
                            placeholder="0"
                            value={priceValues.input}
                            onChange={(event) => handlePriceChange('input', event.target.value)}
                            className="rounded-xl"
                        />
                    </Field>
                    <Field className="gap-1.5">
                        <FieldLabel htmlFor="batch-output">{t('output')}</FieldLabel>
                        <Input
                            id="batch-output"
                            type="number"
                            min={0}
                            step="any"
                            placeholder="0"
                            value={priceValues.output}
                            onChange={(event) => handlePriceChange('output', event.target.value)}
                            className="rounded-xl"
                        />
                    </Field>
                    <Field className="gap-1.5">
                        <FieldLabel htmlFor="batch-cache-read">{t('cacheRead')}</FieldLabel>
                        <Input
                            id="batch-cache-read"
                            type="number"
                            min={0}
                            step="any"
                            placeholder="0"
                            value={priceValues.cache_read}
                            onChange={(event) => handlePriceChange('cache_read', event.target.value)}
                            className="rounded-xl"
                        />
                    </Field>
                    <Field className="gap-1.5">
                        <FieldLabel htmlFor="batch-cache-write">{t('cacheWrite')}</FieldLabel>
                        <Input
                            id="batch-cache-write"
                            type="number"
                            min={0}
                            step="any"
                            placeholder="0"
                            value={priceValues.cache_write}
                            onChange={(event) => handlePriceChange('cache_write', event.target.value)}
                            className="rounded-xl"
                        />
                    </Field>
                </div>

                <p
                    className={cn(
                        'text-center text-xs text-muted-foreground',
                        hasPriceInput && 'invisible',
                    )}
                >
                    {t('submitDisabledHint')}
                </p>

                <div className="flex gap-2 pt-1">
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={onClose}
                        disabled={batchUpdate.isPending}
                        className="h-11 flex-1 rounded-xl"
                    >
                        {t('cancel')}
                    </Button>
                    <Button
                        type="submit"
                        disabled={batchUpdate.isPending || selectedNameList.length === 0 || !hasPriceInput}
                        className="h-11 flex-[1.4] rounded-xl"
                    >
                        {batchUpdate.isPending ? <Loader className="size-4 animate-spin" /> : <Check className="size-4" />}
                        {batchUpdate.isPending ? t('applying') : t('apply', { count: selectedNameList.length })}
                    </Button>
                </div>
            </form>
        </div>
    );
}

export function BatchEditDialog({ models }: { models: LLMInfo[] }) {
    const t = useTranslations('model.batch');
    const selectedCount = useModelSelectionStore((state) => state.selectedNames.size);
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsOpen(false);
        };

        document.body.classList.add('overflow-hidden');
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.classList.remove('overflow-hidden');
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    return (
        <>
            <Button
                size="sm"
                disabled={selectedCount === 0}
                onClick={() => setIsOpen(true)}
                className="rounded-xl"
            >
                <Tags className="size-4" />
                {selectedCount === 0 ? t('button') : t('buttonWithCount', { count: selectedCount })}
            </Button>
            {typeof document !== 'undefined' ? createPortal(
                <AnimatePresence>
                    {isOpen && selectedCount > 0 && (
                        <motion.div
                            key="batch-edit-overlay"
                            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.16, ease: 'easeOut' }}
                            onClick={() => setIsOpen(false)}
                        >
                            <motion.div
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="batch-edit-title"
                                className="flex h-[min(48rem,calc(100vh-2rem))] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-card px-6 py-4 text-card-foreground shadow-2xl"
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 4 }}
                                transition={{ duration: 0.16, ease: 'easeOut' }}
                                onClick={(event) => event.stopPropagation()}
                            >
                                <BatchEditDialogContent
                                    configuredModels={models}
                                    onClose={() => setIsOpen(false)}
                                />
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body,
            ) : null}
        </>
    );
}
