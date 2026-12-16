import { useCallback, useEffect, useState } from 'react';
import { GroupBy } from '../types';

export interface Period<T> {
    period: string;
    items: T[];
}

export interface FeedPage<T> {
    periods: Period<T>[];
    page: number;
    totalPages: number;
}

/** Листает периоды от новых к старым и подгружает следующие страницы заранее. */
export const usePeriodFeed = <T extends { id: string }>(
    load: (groupBy: GroupBy, page: number) => Promise<FeedPage<T>>,
) => {
    const [groupBy, setGroupBy] = useState(GroupBy.Day);
    const [feed, setFeed] = useState<FeedPage<T> | null>(null);
    const [index, setIndex] = useState(0);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        setFeed(null);
        setIndex(0);
        setError(null);
        load(groupBy, 1)
            .then(result => { if (!cancelled) setFeed(result); })
            .catch(err => { if (!cancelled) setError(err.message); });
        return () => { cancelled = true; };
    }, [load, groupBy]);

    const nextPage = feed && feed.page < feed.totalPages && index >= feed.periods.length - 2
        ? feed.page + 1
        : null;

    useEffect(() => {
        if (!nextPage) return;
        let cancelled = false;
        load(groupBy, nextPage)
            .then(result => {
                if (cancelled) return;
                setFeed(prev => {
                    if (!prev) return result;
                    const known = new Set(prev.periods.map(p => p.period));
                    return { ...result, periods: [...prev.periods, ...result.periods.filter(p => !known.has(p.period))] };
                });
            })
            .catch(err => { if (!cancelled) setError(err.message); });
        return () => { cancelled = true; };
    }, [load, groupBy, nextPage]);

    const removeItem = useCallback((id: string) => {
        setFeed(prev => prev && {
            ...prev,
            periods: prev.periods
                .map(p => ({ ...p, items: p.items.filter(item => item.id !== id) }))
                .filter(p => p.items.length > 0),
        });
    }, []);

    const updateItem = useCallback((updated: T) => {
        setFeed(prev => prev && {
            ...prev,
            periods: prev.periods.map(p => ({
                ...p,
                items: p.items.map(item => item.id === updated.id ? updated : item),
            })),
        });
    }, []);

    const periods = feed?.periods ?? [];
    // После удаления последней записи период исчезает, и индекс может выйти за край
    const safeIndex = Math.min(index, Math.max(0, periods.length - 1));

    return {
        groupBy,
        setGroupBy,
        current: periods[safeIndex] as Period<T> | undefined,
        loading: !feed && !error,
        error,
        goOlder: safeIndex < periods.length - 1 ? () => setIndex(safeIndex + 1) : undefined,
        goNewer: safeIndex > 0 ? () => setIndex(safeIndex - 1) : undefined,
        removeItem,
        updateItem,
    };
};
