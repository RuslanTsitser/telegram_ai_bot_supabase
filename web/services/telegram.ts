import { useEffect, useRef, useState } from 'react';

const webApp = () => window.Telegram?.WebApp;
const supports = (version: string) => webApp()?.isVersionAtLeast(version) ?? false;

export const initTelegram = () => {
    const app = webApp();
    if (!app) return;
    app.ready();
    app.expand();
    if (supports('6.1')) {
        app.setHeaderColor('secondary_bg_color');
        app.setBackgroundColor('secondary_bg_color');
    }
    if (supports('7.7')) {
        // Иначе прокрутка списка вниз сворачивает приложение
        app.disableVerticalSwipes();
    }
    if (supports('7.10')) {
        app.setBottomBarColor('bottom_bar_bg_color');
    }
};

export const confirmAction = (message: string): Promise<boolean> => {
    const app = webApp();
    if (!app || !supports('6.2')) {
        return Promise.resolve(window.confirm(message));
    }
    // Telegram принимает не больше 256 символов
    const text = message.length > 256 ? `${message.slice(0, 255)}…` : message;
    return new Promise(resolve => app.showConfirm(text, resolve));
};

export const haptic = (type: 'success' | 'error' | 'selection') => {
    if (!supports('6.1')) return;
    const feedback = webApp()?.HapticFeedback;
    if (type === 'selection') feedback?.selectionChanged();
    else feedback?.notificationOccurred(type);
};

/** Тема Telegram может отличаться от темы системы, поэтому берём её у Telegram. */
export const useColorScheme = () => {
    const [scheme, setScheme] = useState(webApp()?.initData ? webApp()?.colorScheme : undefined);
    useEffect(() => {
        const app = webApp();
        if (!app?.initData) return;
        const update = () => setScheme(app.colorScheme);
        app.onEvent('themeChanged', update);
        return () => app.offEvent('themeChanged', update);
    }, []);
    return scheme;
};

/** Показывает системную кнопку «Назад», пока открыт вложенный экран. */
export const useBackButton = (visible: boolean, onBack: () => void) => {
    const callback = useRef(onBack);
    callback.current = onBack;

    useEffect(() => {
        const button = webApp()?.BackButton;
        if (!visible || !button || !supports('6.1')) return;
        const handleClick = () => callback.current();
        button.onClick(handleClick);
        button.show();
        return () => {
            button.offClick(handleClick);
            button.hide();
        };
    }, [visible]);
};

/** Сообщает, что приложение снова на экране. Возвращает отписку. */
export const onForeground = (callback: () => void): (() => void) => {
    const app = webApp();
    // Браузер и Telegram сообщают о возврате по отдельности, второй сигнал лишний
    let last = 0;
    const notify = () => {
        if (document.visibilityState !== 'visible' || Date.now() - last < 1000) return;
        last = Date.now();
        callback();
    };
    document.addEventListener('visibilitychange', notify);
    app?.onEvent('activated', notify);
    return () => {
        document.removeEventListener('visibilitychange', notify);
        app?.offEvent('activated', notify);
    };
};
