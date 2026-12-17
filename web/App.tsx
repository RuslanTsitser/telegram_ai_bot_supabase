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
import { removeStored } from './services/storage';
import { haptic, useColorScheme } from './services/telegram';
import { useCached } from './services/useCached';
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

const Screens: React.FC<{ userId: string }> = ({ userId }) => {
    const { t } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();
    const [view, setView] = useState<View>('dashboard');
    const [opened, setOpened] = useState<ReadonlySet<View>>(new Set(['dashboard']));
    const { data, error, update } = useCached('profile', () => fetchUserProfile(userId), { persist: true });
    const loading = data === undefined;
    const profile = data ?? null;
    const [zoneVersion, setZoneVersion] = useState(0);

    useEffect(() => logEvent('web_app_opened'), [logEvent]);

    const saveProfile = (next: UserProfile) => {
        if (next.timezone !== profile?.timezone) {
            removeStored('food-feed');
            removeStored('activity-feed');
            setZoneVersion(version => version + 1);
        }
        update(() => next);
    };

    // У каждой вкладки своя прокрутка
    const scrolls = useRef<Partial<Record<View, number>>>({});
    useLayoutEffect(() => { scrollToY(scrolls.current[view] ?? 0); }, [view]);

    const calculatedGoals = useMemo(() => profile && calculateGoals(profile), [profile]);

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
            <Food userId={userId} active={view === 'dashboard'} goals={goals} isProfileComplete={isProfileComplete} timezone={timezone} zoneVersion={zoneVersion} />
        ),
        activities: <Activities userId={userId} active={view === 'activities'} timezone={timezone} zoneVersion={zoneVersion} />,
        water: <Water userId={userId} goal={goals.waterGoal} timezone={timezone} />,
        profile: (
            <Profile
                userId={userId} active={view === 'profile'} profile={profile} goals={goals}
                isProfileComplete={isProfileComplete} onSave={saveProfile}
            />
        ),
    };

    return (
        <>
            {/* Дневник загружается одновременно с профилем, но без целей и часового пояса его не показываем */}
            {loading && <Loader />}
            <main hidden={loading}>
                {TABS.map(({ id }) => opened.has(id) && (
                    <div key={id} hidden={id !== view}>{screens[id]}</div>
                ))}
            </main>
            {!loading && <Tabbar className="tabbar">
                {TABS.map(({ id, label, Icon }) => (
                    <Tabbar.Item
                        key={id} text={t(label)} selected={id === view}
                        aria-current={id === view ? 'page' : undefined} onClick={() => openView(id)}
                    >
                        <Icon />
                    </Tabbar.Item>
                ))}
            </Tabbar>}
        </>
    );
};

const Start: React.FC = () => {
    const { t, setLanguage } = useContext(LocalizationContext);
    const { setAnalyticsUserId } = useAnalytics();

    useEffect(() => {
        setLanguage(telegramUser?.language_code || 'ru');
        setAnalyticsUserId(userId);
    }, [setLanguage, setAnalyticsUserId]);

    return userId
        ? <Screens userId={userId} />
        : <div className="center"><Placeholder description={t('openInTelegram')} /></div>;
};

const App: React.FC = () => (
    <AppRoot appearance={useColorScheme()}>
        <Start />
    </AppRoot>
);

export default App;
