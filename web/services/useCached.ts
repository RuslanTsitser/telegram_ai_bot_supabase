import { useCallback, useEffect, useRef, useState } from 'react';
import { onForeground } from './telegram';

const cache = new Map<string, unknown>();

/**
 * Показывает сохранённые данные сразу, а свежие загружает в фоне.
 * Кэш живёт, пока открыто приложение. `key` и `load` относятся к одному экрану и пользователю.
 */
export const useCached = <T>(key: string, load: () => Promise<T>) => {
    const [data, setData] = useState(() => cache.get(key) as T | undefined);
    const [error, setError] = useState<string | null>(null);
    const loadRef = useRef(load);
    loadRef.current = load;
    // Растёт при каждой правке: ответ, запрошенный до неё, уже устарел
    const version = useRef(0);

    const store = useCallback((value: T) => {
        cache.set(key, value);
        setData(value);
    }, [key]);

    useEffect(() => {
        let cancelled = false;
        const refresh = async () => {
            const requested = version.current;
            try {
                const fresh = await loadRef.current();
                if (cancelled || requested !== version.current) return;
                store(fresh);
                setError(null);
            } catch (err) {
                if (!cancelled) setError(err instanceof Error ? err.message : String(err));
            }
        };
        refresh();
        const unsubscribe = onForeground(refresh);
        return () => {
            cancelled = true;
            unsubscribe();
        };
    }, [store]);

    const update = useCallback((change: (prev: T) => T) => {
        version.current++;
        store(change(cache.get(key) as T));
    }, [key, store]);

    // Сбой фонового обновления не мешает: на экране остаются прежние данные
    return { data, error: data === undefined ? error : null, update };
};
