import React, { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppRoot, Placeholder, Tabbar } from '@telegram-apps/telegram-ui';
import { useAnalytics } from './analytics/AnalyticsContext';
import { Activities } from './components/Activities';
import { ErrorMessage, Loader } from './components/common';
import { Food } from './components/Food';
import { ActivityIcon, DiaryIcon, ProfileIcon, WaterIcon } from './components/icons';
import { Profile } from './components/Profile';
import { Water } from './components/Water';
import { LocalizationContext } from './i18n/LocalizationContext';
import { fetchUserProfile } from './services/api';
import { haptic, useColorScheme } from './services/telegram';
import { UserProfile } from './types';
import { getScroll, scrollToY } from './utils/scroll';
import { calculateGoals, DEFAULT_GOALS } from './utils/nutritionCalculator';

const TABS = [
    { id: 'dashboard', label: 'diary', Icon: DiaryIcon },
    { id: 'activities', label: 'activities', Icon: ActivityIcon },
    { id: 'water', label: 'water', Icon: WaterIcon },
    { id: 'profile', label: 'profile', Icon: ProfileIcon },
] as const;

type View = typeof TABS[number]['id'];

const telegramUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
// Без подписи Telegram сервер не отдаст данные
const userId = window.Telegram?.WebApp?.initData && telegramUser ? String(telegramUser.id) : null;

const Screens: React.FC = () => {
    const { t, setLanguage } = useContext(LocalizationContext);
    const { logEvent, setAnalyticsUserId } = useAnalytics();
    const [view, setView] = useState<View>('dashboard');
    const [opened, setOpened] = useState<ReadonlySet<View>>(new Set(['dashboard']));
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setLanguage(telegramUser?.language_code || 'ru');
        setAnalyticsUserId(userId);
    }, [setLanguage, setAnalyticsUserId]);

    useEffect(() => {
        if (userId) logEvent('web_app_opened');
    }, [logEvent]);

    useEffect(() => {
        if (!userId) return;
        fetchUserProfile(userId)
            .then(setProfile)
            .catch(err => setError(err.message))
            .finally(() => setLoading(false));
    }, []);

    // У каждой вкладки своя прокрутка
    const scrolls = useRef<Partial<Record<View, number>>>({});
    useLayoutEffect(() => { scrollToY(scrolls.current[view] ?? 0); }, [view]);

    const calculatedGoals = useMemo(() => profile && calculateGoals(profile), [profile]);

    if (!userId) {
        return <div className="center"><Placeholder description={t('openInTelegram')} /></div>;
    }
    if (loading) return <Loader />;
    if (error) return <ErrorMessage message={error} />;

    const goals = calculatedGoals ?? DEFAULT_GOALS;
    const isProfileComplete = calculatedGoals !== null;
    const timezone = profile?.timezone ?? undefined;

    const openView = (next: View) => {
        if (next === view) return;
        haptic('selection');
        setOpened(prev => new Set(prev).add(next));
        scrolls.current[view] = getScroll();
        setView(next);
        logEvent('view_changed', { view: next });
    };

    const screens: Record<View, React.ReactNode> = {
        dashboard: (
            <Food userId={userId} active={view === 'dashboard'} goals={goals} isProfileComplete={isProfileComplete} timezone={timezone} />
        ),
        activities: <Activities userId={userId} active={view === 'activities'} timezone={timezone} />,
        water: <Water userId={userId} goal={goals.waterGoal} timezone={timezone} />,
        profile: (
            <Profile
                userId={userId} active={view === 'profile'} profile={profile} goals={goals}
                isProfileComplete={isProfileComplete} onSave={setProfile}
            />
        ),
    };

    return (
        <>
            <main>
                {TABS.map(({ id }) => opened.has(id) && (
                    <div key={id} hidden={id !== view}>{screens[id]}</div>
                ))}
            </main>
            <Tabbar className="tabbar">
                {TABS.map(({ id, label, Icon }) => (
                    <Tabbar.Item
                        key={id} text={t(label)} selected={id === view}
                        aria-current={id === view ? 'page' : undefined} onClick={() => openView(id)}
                    >
                        <Icon />
                    </Tabbar.Item>
                ))}
            </Tabbar>
        </>
    );
};

const App: React.FC = () => (
    <AppRoot appearance={useColorScheme()}>
        <Screens />
    </AppRoot>
);

export default App;
