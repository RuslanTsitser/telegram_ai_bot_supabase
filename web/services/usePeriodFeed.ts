import { useCallback, useEffect, useRef, useState } from 'react';
import { GroupBy } from '../types';
import { readStored, writeStored } from './storage';
import { onForeground } from './telegram';

export interface Period<T> {
    period: string;
    items: T[];
}

export interface FeedPage<T> {
    periods: Period<T>[];
    page: number;
    totalPages: number;
}

interface Entry<T> {
    feed: FeedPage<T>;
    /** Открытый период. */
    index: number;
}

type Entries<T> = Partial<Record<GroupBy, Entry<T>>>;

// Данные моложе этого срока при переключении не обновляются
const FRESH_MS = 60_000;

// Столько последних дней сохраняется до следующего запуска: это первая страница
const STORED_DAYS = 5;

const newSession = () => ({
    loadedAt: {} as Partial<Record<GroupBy, number>>,
    inFlight: new Set<GroupBy>(),
});

/** Вставляет свежую первую страницу, сохраняя загруженную историю и открытый период. */
const mergeFirstPage = <T>(prev: Entry<T> | undefined, fresh: FeedPage<T>): Entry<T> => {
    const last = fresh.periods.at(-1)?.period;
    const cut = prev?.feed.periods.findIndex(p => p.period === last) ?? -1;
    const hasHistory = prev !== undefined && cut >= 0;
    const periods = hasHistory ? [...fresh.periods, ...prev.feed.periods.slice(cut + 1)] : fresh.periods;

    const opened = prev && prev.index > 0 ? prev.feed.periods[prev.index]?.period : undefined;
    return {
        feed: { periods, page: hasHistory ? prev.feed.page : fresh.page, totalPages: fresh.totalPages },
        index: Math.max(0, periods.findIndex(p => p.period === opened)),
    };
};

/**
 * Листает периоды от новых к старым и подгружает следующие страницы заранее.
 * День, неделя и месяц хранятся отдельно: при переключении данные видны сразу
 * и при необходимости обновляются в фоне. Последние дни хранятся под именем
 * `storageKey` и видны сразу при следующем запуске.
 */
export const usePeriodFeed = <T extends { id: string }>(
    load: (groupBy: GroupBy, page: number) => Promise<FeedPage<T>>,
    storageKey: string,
) => {
    const [groupBy, setGroupBy] = useState(GroupBy.Day);
    const [entries, setEntries] = useState<Entries<T>>(() => {
        const feed = readStored<FeedPage<T>>(storageKey);
        return feed ? { [GroupBy.Day]: { feed, index: 0 } } : {};
    });
    const [errors, setErrors] = useState<Partial<Record<GroupBy, string>>>({});
    const session = useRef(newSession());
    // Растёт при каждой правке: ответ, запрошенный до неё, уже устарел
    const version = useRef(0);

    const entry = entries[groupBy];

    const refresh = useCallback(async (group: GroupBy) => {
        const current = session.current;
        if (current.inFlight.has(group)) return;
        current.inFlight.add(group);
        try {
            let result: FeedPage<T>;
            let requested: number;
            do {
                requested = version.current;
                result = await load(group, 1);
                if (session.current !== current) return;
            } while (requested !== version.current);

            current.loadedAt[group] = Date.now();
            setErrors(prev => ({ ...prev, [group]: undefined }));
            setEntries(prev => ({ ...prev, [group]: mergeFirstPage(prev[group], result) }));
        } catch (err) {
            if (session.current !== current) return;
            const message = err instanceof Error ? err.message : String(err);
            setErrors(prev => ({ ...prev, [group]: message }));
        } finally {
            current.inFlight.delete(group);
        }
    }, [load]);

    const days = entries[GroupBy.Day]?.feed;
    useEffect(() => {
        if (days) writeStored(storageKey, { ...days, periods: days.periods.slice(0, STORED_DAYS), page: 1 });
    }, [days, storageKey]);

    // Другой пользователь или часовой пояс: прежние данные не подходят
    const loadedWith = useRef(load);
    useEffect(() => {
        if (loadedWith.current === load) return;
        loadedWith.current = load;
        session.current = newSession();
        setEntries({});
        setErrors({});
    }, [load]);

    useEffect(() => {
        const loadedAt = session.current.loadedAt[groupBy] ?? 0;
        if (Date.now() - loadedAt > FRESH_MS) refresh(groupBy);
    }, [refresh, groupBy]);

    // Пока приложение было свёрнуто, в чате могли появиться записи
    useEffect(() => onForeground(() => {
        session.current.loadedAt = {};
        refresh(groupBy);
    }), [refresh, groupBy]);

    const nextPage = entry && entry.feed.page < entry.feed.totalPages && entry.index >= entry.feed.periods.length - 2
        ? entry.feed.page + 1
        : null;

    useEffect(() => {
        if (!nextPage) return;
        let cancelled = false;
        load(groupBy, nextPage)
            .then(result => {
                if (cancelled) return;
                setEntries(prev => {
                    const previous = prev[groupBy];
                    if (!previous) return prev;
                    const known = new Set(previous.feed.periods.map(p => p.period));
                    const periods = [...previous.feed.periods, ...result.periods.filter(p => !known.has(p.period))];
                    return { ...prev, [groupBy]: { ...previous, feed: { ...result, periods } } };
                });
            })
            .catch(err => { if (!cancelled) setErrors(prev => ({ ...prev, [groupBy]: err.message })); });
        return () => { cancelled = true; };
    }, [load, groupBy, nextPage]);

    /** Меняет записи сразу в дне, неделе и месяце. */
    const changeItems = useCallback((change: (items: T[]) => T[]) => {
        version.current++;
        setEntries(prev => Object.fromEntries(Object.entries(prev).map(([group, { feed, index }]) => {
            const periods = feed.periods
                .map(p => ({ ...p, items: change(p.items) }))
                .filter(p => p.items.length > 0);
            // После удаления последней записи период исчезает, и индекс может выйти за край
            return [group, { feed: { ...feed, periods }, index: Math.min(index, Math.max(0, periods.length - 1)) }];
        })));
    }, []);

    const removeItem = useCallback((id: string) =>
        changeItems(items => items.filter(item => item.id !== id)), [changeItems]);

    const updateItem = useCallback((updated: T) =>
        changeItems(items => items.map(item => item.id === updated.id ? updated : item)), [changeItems]);

    const index = entry?.index ?? 0;
    const open = (next: number) =>
        setEntries(prev => ({ ...prev, [groupBy]: prev[groupBy] && { ...prev[groupBy], index: next } }));

    return {
        groupBy,
        setGroupBy,
        current: entry?.feed.periods[index] as Period<T> | undefined,
        loading: !entry && !errors[groupBy],
        // Сбой фонового обновления не мешает: на экране остаются прежние данные
        error: entry && !nextPage ? undefined : errors[groupBy],
        goOlder: entry && index < entry.feed.periods.length - 1 ? () => open(index + 1) : undefined,
        goNewer: index > 0 ? () => open(index - 1) : undefined,
        removeItem,
        updateItem,
    };
};
