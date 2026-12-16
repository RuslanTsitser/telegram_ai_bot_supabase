import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Button, Cell, List, Section } from '@telegram-apps/telegram-ui';
import { useAnalytics } from '../analytics/AnalyticsContext';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { saveUserProfile } from '../services/api';
import { haptic, useBackButton } from '../services/telegram';
import { ActivityLevel, Gender, Goals, UserProfile } from '../types';
import { scrollToY } from '../utils/scroll';
import { formatNumber } from '../utils/format';
import { ChevronIcon } from './icons';
import { Products } from './Products';
import { Reminders } from './Reminders';
import { Stats } from './Stats';

type SubView = 'stats' | 'products' | 'reminders';

interface ProfileProps {
    userId: string;
    active: boolean;
    profile: UserProfile | null;
    goals: Goals;
    isProfileComplete: boolean;
    onSave: (profile: UserProfile) => void;
}

const deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const getTimezones = (): { value: string; label: string }[] => {
    const zones = typeof Intl.supportedValuesOf === 'function'
        ? Intl.supportedValuesOf('timeZone')
        : ['Europe/Moscow', 'Europe/London', 'America/New_York', 'Asia/Tokyo', 'Asia/Dubai'];

    return [...new Set(['UTC', deviceTimezone, ...zones])]
        .map(zone => {
            const offset = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
                .formatToParts(new Date())
                .find(part => part.type === 'timeZoneName')?.value ?? 'GMT';
            const [, sign, hours, minutes] = offset.match(/([+-])(\d+):(\d+)/) ?? [null, '+', '0', '0'];
            return {
                value: zone,
                label: `${zone.replace(/_/g, ' ')} (${offset.replace('GMT', 'UTC')})`,
                offset: (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes)),
            };
        })
        .sort((a, b) => a.offset - b.offset || a.label.localeCompare(b.label));
};

const NUMBER_FIELDS = [
    { name: 'height_cm', label: 'height', placeholder: '175' },
    { name: 'weight_kg', label: 'weight', placeholder: '70' },
    { name: 'target_weight_kg', label: 'targetWeight', placeholder: '65' },
    { name: 'birth_year', label: 'birthYear', placeholder: '1990' },
] as const;

export const Profile: React.FC<ProfileProps> = ({ userId, active, profile, goals, isProfileComplete, onSave }) => {
    const { t, language } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();
    const [subView, setSubView] = useState<SubView | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const saved = useMemo<UserProfile>(() => ({
        height_cm: null,
        weight_kg: null,
        target_weight_kg: null,
        gender: null,
        birth_year: null,
        activity_level: null,
        ...profile,
        telegram_user_id: Number(userId),
        timezone: profile?.timezone || deviceTimezone,
    }), [profile, userId]);
    const [form, setForm] = useState(saved);
    useEffect(() => setForm(saved), [saved]);

    const timezones = useMemo(getTimezones, []);
    const isChanged = JSON.stringify(form) !== JSON.stringify(saved);

    useBackButton(active && subView !== null, () => setSubView(null));

    if (subView === 'stats') return (
        <Stats userId={userId} goals={goals} isProfileComplete={isProfileComplete} timezone={profile?.timezone ?? undefined} />
    );
    if (subView === 'products') return <Products />;
    if (subView === 'reminders') return <Reminders userId={userId} />;

    const setNumber = (name: keyof UserProfile, value: string) =>
        setForm(prev => ({ ...prev, [name]: value === '' ? null : Number(value) }));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            onSave(await saveUserProfile(form));
            logEvent('profile_saved');
            haptic('success');
        } catch (err) {
            haptic('error');
            setError(err instanceof Error ? err.message : t('unknownError'));
        } finally {
            setSaving(false);
        }
    };

    const activityLevels: [ActivityLevel, string][] = [
        [ActivityLevel.Sedentary, t('sedentary')],
        [ActivityLevel.Light, t('light')],
        [ActivityLevel.Moderate, t('moderate')],
        [ActivityLevel.High, t('high')],
        [ActivityLevel.VeryHigh, t('veryHigh')],
    ];

    const openSubView = (view: SubView) => {
        scrollToY(0);
        setSubView(view);
    };

    return (
        <List>
            <Section>
                <Cell Component="button" className="button-cell" after={<ChevronIcon size={20} />} onClick={() => openSubView('stats')}>
                    {t('stats')}
                </Cell>
                <Cell Component="button" className="button-cell" after={<ChevronIcon size={20} />} onClick={() => openSubView('products')}>
                    {t('products')}
                </Cell>
                <Cell Component="button" className="button-cell" after={<ChevronIcon size={20} />} onClick={() => openSubView('reminders')}>
                    {t('reminders')}
                </Cell>
            </Section>
            <form onSubmit={handleSubmit}>
                <Section
                    header={t('aboutYou')}
                    footer={isProfileComplete
                        ? `${t('dailyGoal')}: ${formatNumber(goals.calories, language)} ${t('kcal')}, ${formatNumber(goals.waterGoal, language)} ${t('ml')}`
                        : t('fillProfileHint')}
                >
                    {NUMBER_FIELDS.map(({ name, label, placeholder }) => (
                        <Cell
                            key={name}
                            Component="label"
                            after={
                                <input
                                    className="field" type="number" inputMode="decimal" step="any" min="1"
                                    placeholder={placeholder} value={form[name] ?? ''}
                                    onChange={e => setNumber(name, e.target.value)}
                                />
                            }
                        >
                            {t(label)}
                        </Cell>
                    ))}
                    <Cell
                        Component="label"
                        after={
                            <select className="field" value={form.gender ?? ''} onChange={e => setNumber('gender', e.target.value)}>
                                <option value="">{t('notSet')}</option>
                                <option value={Gender.Male}>{t('male')}</option>
                                <option value={Gender.Female}>{t('female')}</option>
                            </select>
                        }
                    >
                        {t('gender')}
                    </Cell>
                    <Cell
                        Component="label"
                        after={
                            <select className="field" value={form.activity_level ?? ''} onChange={e => setNumber('activity_level', e.target.value)}>
                                <option value="">{t('notSet')}</option>
                                {activityLevels.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                        }
                    >
                        {t('activityLevel')}
                    </Cell>
                    <Cell
                        Component="label"
                        after={
                            <select
                                className="field" value={form.timezone ?? ''}
                                onChange={e => setForm(prev => ({ ...prev, timezone: e.target.value }))}
                            >
                                {timezones.map(zone => <option key={zone.value} value={zone.value}>{zone.label}</option>)}
                            </select>
                        }
                    >
                        {t('timezone')}
                    </Cell>
                </Section>
                {error && <p className="error" role="alert">{error}</p>}
                {(isChanged || saving) && (
                    <div className="save">
                        <Button type="submit" size="l" stretched loading={saving} disabled={saving}>{t('save')}</Button>
                    </div>
                )}
            </form>
            <p className="version">
                {t('version')} {__APP_VERSION__}, {new Date(__BUILD_TIME__).toLocaleString(language, { dateStyle: 'short', timeStyle: 'short' })}
            </p>
        </List>
    );
};
