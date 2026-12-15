import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Pencil, Trash2, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslations } from 'use-intl';
import { useUpdateModel, useDeleteModel, type LLMInfo } from '@/api/model';
import { getModelIcon } from '@/lib/model-icons';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Checkbox } from '@/components/ui/checkbox';
import { ModelDeleteOverlay, ModelEditOverlay } from './ItemOverlays';
import { cn } from '@/lib/utils';
import { createPortal } from 'react-dom';

interface ModelItemProps {
    model: LLMInfo;
    layout?: 'grid' | 'list';
    selectionMode?: boolean;
    selected?: boolean;
    onToggleSelect?: (name: string) => void;
}

// 缓存编辑弹层实测高度，首次打开即可正确判断是否需要向上弹出
let cachedEditOverlayHeight = 0;

export const ModelItem = memo(function ModelItem({
    model,
    layout = 'grid',
    selectionMode = false,
    selected = false,
    onToggleSelect,
}: ModelItemProps) {
    const t = useTranslations('model');
    const isListLayout = layout === 'list';
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [overlayRect, setOverlayRect] = useState<{ top: number; left: number; width: number } | null>(null);
    const instanceId = useId();
    const editLayoutId = `edit-btn-${model.name}-${instanceId}`;
    const deleteLayoutId = `delete-btn-${model.name}-${instanceId}`;
    const cardRef = useRef<HTMLElement | null>(null);
    const [editValues, setEditValues] = useState(() => ({
        input: model.input.toString(),
        output: model.output.toString(),
        cache_read: model.cache_read.toString(),
        cache_write: model.cache_write.toString(),
    }));

    const updateModel = useUpdateModel();
    const deleteModel = useDeleteModel();

    const { Icon, className: iconClassName, color: brandColor } = useMemo(() => getModelIcon(model.name), [model.name]);

    const updateOverlayRect = useCallback(() => {
        const card = cardRef.current;
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const height = cachedEditOverlayHeight;
        // 下方空间不足时改为向上弹出，避免最后一行弹层被视口底部截断
        const flipUp = height > 0 && rect.top + height > window.innerHeight;
        const top = flipUp
            ? Math.min(Math.max(rect.bottom - height, 0), Math.max(window.innerHeight - height, 0))
            : rect.top;
        setOverlayRect((prev) => {
            if (prev && prev.top === top && prev.left === rect.left && prev.width === rect.width) {
                return prev;
            }
            return { top, left: rect.left, width: rect.width };
        });
    }, []);

    const closeEdit = useCallback(() => {
        setIsEditOpen(false);
    }, []);

    const handleOverlayHeightChange = useCallback((height: number) => {
        if (height === cachedEditOverlayHeight) return;
        cachedEditOverlayHeight = height;
        updateOverlayRect();
    }, [updateOverlayRect]);

    const handleEditClick = () => {
        setConfirmDelete(false);
        setEditValues({
            input: model.input.toString(),
            output: model.output.toString(),
            cache_read: model.cache_read.toString(),
            cache_write: model.cache_write.toString(),
        });
        // Ensure first open already has anchor geometry so layout animation can run.
        updateOverlayRect();
        setIsEditOpen(true);
    };

    const handleCancelEdit = () => {
        closeEdit();
    };

    const handleSaveEdit = () => {
        updateModel.mutate({
            name: model.name,
            input: parseFloat(editValues.input) || 0,
            output: parseFloat(editValues.output) || 0,
            cache_read: parseFloat(editValues.cache_read) || 0,
            cache_write: parseFloat(editValues.cache_write) || 0,
        }, {
            onSuccess: () => {
                closeEdit();
                toast.success(t('toast.updated'));
            },
            onError: (error) => {
                toast.error(t('toast.updateFailed'), { description: error.message });
            }
        });
    };

    const handleDeleteClick = () => {
        closeEdit();
        setConfirmDelete(true);
    };
    const handleCancelDelete = () => setConfirmDelete(false);
    const handleConfirmDelete = () => {
        deleteModel.mutate(model.name, {
            onSuccess: () => {
                setConfirmDelete(false);
                toast.success(t('toast.deleted'));
            },
            onError: (error) => {
                setConfirmDelete(false);
                toast.error(t('toast.deleteFailed'), { description: error.message });
            }
        });
    };

    useEffect(() => {
        if (!isEditOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') closeEdit();
        };

        updateOverlayRect();
        window.addEventListener('resize', updateOverlayRect);
        window.addEventListener('scroll', updateOverlayRect, true);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('resize', updateOverlayRect);
            window.removeEventListener('scroll', updateOverlayRect, true);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isEditOpen, updateOverlayRect, closeEdit]);

    useEffect(() => {
        if (!selectionMode) return;
        closeEdit();
        setConfirmDelete(false);
    }, [selectionMode, closeEdit]);

    const shouldRenderEditPortal = isEditOpen || overlayRect !== null;

    return (
        <article
            ref={cardRef}
            onClick={selectionMode ? () => onToggleSelect?.(model.name) : undefined}
            className={cn(
                'group relative rounded-3xl border border-border bg-card flex items-center gap-3 p-4',
                selectionMode && 'cursor-pointer transition-colors hover:bg-muted/30',
                selected && 'border-primary/60 bg-primary/5 ring-1 ring-primary/20',
                (isEditOpen || confirmDelete) && 'z-50'
            )}
        >
            {selectionMode && (
                <span className="shrink-0" onClick={(event) => event.stopPropagation()}>
                    <Checkbox
                        checked={selected}
                        onCheckedChange={() => onToggleSelect?.(model.name)}
                        aria-label={model.name}
                    />
                </span>
            )}

            <Icon aria-hidden="true" className={iconClassName} width={52} height={52} />

            <div className="flex-1 min-w-0 flex flex-col justify-center gap-2">
                <Tooltip>
                    <TooltipTrigger asChild>
                        <span className="w-fit max-w-full text-base font-semibold text-card-foreground leading-tight truncate">
                            {model.name}
                        </span>
                    </TooltipTrigger>
                    <TooltipContent key={model.name} side="top" sideOffset={10} align="center">
                        {model.name}
                    </TooltipContent>
                </Tooltip>

                {isListLayout ? (
                    <p className="flex items-center gap-2 overflow-hidden text-sm text-muted-foreground whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                            <ArrowDownToLine className="size-3.5 shrink-0" style={{ color: brandColor }} />
                            {t('card.inputCache')}
                            <span className="tabular-nums">{model.input.toFixed(2)}/{model.cache_read.toFixed(2)}$</span>
                        </span>
                        <span className="text-muted-foreground/60">|</span>
                        <span className="inline-flex items-center gap-1 overflow-hidden">
                            <ArrowUpFromLine className="size-3.5 shrink-0" style={{ color: brandColor }} />
                            {t('card.outputCache')}
                            <span className="tabular-nums truncate">{model.output.toFixed(2)}/{model.cache_write.toFixed(2)}$</span>
                        </span>
                    </p>
                ) : (
                    <>
                        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <ArrowDownToLine className="size-3.5" style={{ color: brandColor }} />
                            {t('card.inputCache')}
                            <span className="tabular-nums">{model.input.toFixed(2)}/{model.cache_read.toFixed(2)}$</span>
                        </p>

                        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <ArrowUpFromLine className="size-3.5" style={{ color: brandColor }} />
                            {t('card.outputCache')}
                            <span className="tabular-nums">{model.output.toFixed(2)}/{model.cache_write.toFixed(2)}$</span>
                        </p>
                    </>
                )}
            </div>

            {!selectionMode && (
                <div
                    className={cn(
                        isListLayout
                            ? 'shrink-0 flex items-center gap-2 self-center'
                            : 'shrink-0 flex flex-col justify-between self-stretch',
                        (isEditOpen || confirmDelete) && 'invisible pointer-events-none'
                    )}
                >
                    <motion.button
                        layoutId={editLayoutId}
                        type="button"
                        onClick={handleEditClick}
                        disabled={isEditOpen || confirmDelete}
                        className="h-9 w-9 flex items-center justify-center rounded-lg bg-muted/60 text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
                    >
                        <Pencil className="size-4" />
                    </motion.button>

                    <motion.button
                        layoutId={deleteLayoutId}
                        type="button"
                        onClick={handleDeleteClick}
                        disabled={isEditOpen || confirmDelete}
                        className="h-9 w-9 flex items-center justify-center rounded-lg bg-destructive/10 text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50"
                    >
                        <Trash2 className="size-4" />
                    </motion.button>
                </div>
            )}

            <AnimatePresence>
                {!selectionMode && confirmDelete && (
                    <ModelDeleteOverlay
                        layoutId={deleteLayoutId}
                        isPending={deleteModel.isPending}
                        onCancel={handleCancelDelete}
                        onConfirm={handleConfirmDelete}
                    />
                )}
            </AnimatePresence>

            {!selectionMode && shouldRenderEditPortal && typeof document !== 'undefined'
                ? createPortal(
                    <AnimatePresence onExitComplete={() => setOverlayRect(null)}>
                        {isEditOpen && overlayRect && (
                            <div
                                className="fixed z-[90]"
                                style={{
                                    top: `${overlayRect.top}px`,
                                    left: `${overlayRect.left}px`,
                                    width: `${overlayRect.width}px`,
                                }}
                            >
                                <ModelEditOverlay
                                    layoutId={editLayoutId}
                                    onHeightChange={handleOverlayHeightChange}
                                    modelName={model.name}
                                    brandColor={brandColor}
                                    editValues={editValues}
                                    isPending={updateModel.isPending}
                                    onChange={setEditValues}
                                    onCancel={handleCancelEdit}
                                    onSave={handleSaveEdit}
                                />
                            </div>
                        )}
                    </AnimatePresence>,
                    document.body
                )
                : null}
        </article>
    );
});
