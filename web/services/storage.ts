/**
 * Данные прошлого запуска: их видно сразу, пока загружаются свежие.
 * При несовместимом изменении сохраняемых данных увеличьте номер в PREFIX.
 */
const PREFIX = 'cache:v1:';

// На одном телефоне бывает несколько аккаунтов Telegram
const keyOf = (name: string) => `${PREFIX}${window.Telegram?.WebApp?.initDataUnsafe?.user?.id}:${name}`;

// Хранилище бывает запрещено или переполнено: тогда приложение просто загружает всё заново
export const readStored = <T>(name: string): T | undefined => {
    try {
        const value = localStorage.getItem(keyOf(name));
        return value === null ? undefined : JSON.parse(value);
    } catch {
        return undefined;
    }
};

export const removeStored = (name: string) => {
    try {
        localStorage.removeItem(keyOf(name));
    } catch {
        // Удалять нечего
    }
};

export const writeStored = (name: string, value: unknown) => {
    try {
        localStorage.setItem(keyOf(name), JSON.stringify(value));
    } catch {
        // Лучше ничего, чем устаревшее
        removeStored(name);
    }
};
