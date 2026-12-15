
import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import { UserProfile, Gender, ActivityLevel, UserStats } from '../types';
import { saveUserProfile, fetchUserStats } from '../services/api';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { Loader } from './Loader';
import { ErrorMessage } from './ErrorMessage';
import { useAnalytics } from '../analytics/AnalyticsContext';
import { Stats } from './Stats';
import { Reminders } from './Reminders';

interface ProfileProps {
    telegramUserId: string;
    setBottomNavVisible: (visible: boolean) => void;
    initialProfile: UserProfile | null;
    isLoading: boolean;
    error: string | null;
    onProfileSave: (profile: UserProfile) => void;
}

const initialProfileState: UserProfile = {
    telegram_user_id: 0,
    height_cm: null,
    weight_kg: null,
    target_weight_kg: null,
    gender: null,
    birth_year: null,
    activity_level: null,
    timezone: null,
};

const ProfileMenuCard: React.FC<{ title: string, subtitle: string, icon: React.ReactNode, onClick: () => void }> = ({ title, subtitle, icon, onClick }) => (
    <button onClick={onClick} className="w-full text-left bg-background p-4 rounded-lg border border-gray-700 hover:border-primary transition-all duration-300 flex items-center gap-4">
        <div className="flex-shrink-0 bg-surface p-3 rounded-full text-primary">
            {icon}
        </div>
        <div className="flex-1">
            <h3 className="font-semibold text-text-primary">{title}</h3>
            <p className="text-sm text-text-secondary">{subtitle}</p>
        </div>
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
    </button>
);


export const Profile: React.FC<ProfileProps> = ({ telegramUserId, setBottomNavVisible, initialProfile, isLoading, error, onProfileSave }) => {
    const { t } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();
    
    const [subView, setSubView] = useState<'main' | 'edit' | 'stats' | 'reminders'>('main');
    
    const [profile, setProfile] = useState<UserProfile>(initialProfileState);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const [userStats, setUserStats] = useState<UserStats | null>(null);
    const [statsLoading, setStatsLoading] = useState<boolean>(false);
    const [statsError, setStatsError] = useState<string | null>(null);

    // Get all supported IANA timezones with current UTC offsets, sorted by offset
    const timezoneOptions = useMemo(() => {
        let zones: string[] = [];
        try {
            // @ts-ignore
            if (typeof Intl.supportedValuesOf === 'function') {
                // @ts-ignore
                zones = Intl.supportedValuesOf('timeZone');
            } else {
                zones = ["UTC", "Europe/Moscow", "Europe/London", "America/New_York", "Asia/Tokyo", "Asia/Dubai"];
            }
        } catch (e) {
            console.error("Timezone detection not supported", e);
            zones = ["UTC", "Europe/Moscow", "Europe/London", "America/New_York", "Asia/Tokyo", "Asia/Dubai"];
        }

        const now = new Date();
        const mappedZones = zones.map(tz => {
            try {
                const parts = new Intl.DateTimeFormat('en-US', {
                    timeZone: tz,
                    timeZoneName: 'shortOffset',
                }).formatToParts(now);
                
                const offsetPart = parts.find(p => p.type === 'timeZoneName')?.value || 'GMT+0';
                
                // Calculate numeric offset for sorting
                let numericOffset = 0;
                const match = offsetPart.match(/([+-])(\d+)(?::(\d+))?/);
                if (match) {
                    const sign = match[1] === '+' ? 1 : -1;
                    const hours = parseInt(match[2], 10);
                    const minutes = match[3] ? parseInt(match[3], 10) : 0;
                    numericOffset = sign * (hours * 60 + minutes);
                }

                const formattedOffset = offsetPart.replace('GMT', 'UTC');
                
                return {
                    value: tz,
                    label: `${tz.replace(/_/g, ' ')} (${formattedOffset})`,
                    numericOffset
                };
            } catch (err) {
                return { value: tz, label: tz.replace(/_/g, ' '), numericOffset: 0 };
            }
        });

        return mappedZones.sort((a, b) => {
            if (a.numericOffset !== b.numericOffset) {
                return a.numericOffset - b.numericOffset;
            }
            return a.label.localeCompare(b.label);
        });
    }, []);

    const loadStats = useCallback(async () => {
        if (telegramUserId) {
            setStatsLoading(true);
            setStatsError(null);
            try {
                const statsData = await fetchUserStats(telegramUserId);
                setUserStats(statsData);
            } catch (err) {
                setStatsError(err instanceof Error ? err.message : t('unknownError'));
            } finally {
                setStatsLoading(false);
            }
        }
    }, [telegramUserId, t]);

     useEffect(() => {
        if (subView === 'stats' && !userStats && !statsLoading) {
            loadStats();
        }
    }, [subView, userStats, statsLoading, loadStats]);


    useEffect(() => {
        const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        if (initialProfile) {
            setProfile({
                ...initialProfile,
                // If timezone is missing in stored profile, default to browser timezone
                timezone: initialProfile.timezone || browserTimezone
            });
        } else {
            setProfile({ 
                ...initialProfileState, 
                telegram_user_id: Number(telegramUserId),
                timezone: browserTimezone
            });
        }
    }, [initialProfile, telegramUserId]);

     useEffect(() => {
        setBottomNavVisible(subView === 'main');
        return () => {
            setBottomNavVisible(true);
        };
    }, [subView, setBottomNavVisible]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        if (name === 'timezone') {
            setProfile(prev => ({ ...prev, [name]: value }));
        } else {
            const numValue = value === '' ? null : Number(value);
            setProfile(prev => ({ ...prev, [name]: numValue }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSaving(true);
            setFormError(null);
            setSuccessMessage(null);
            const saved = await saveUserProfile(profile);
            onProfileSave(saved);
            logEvent('profile_saved');
            setSuccessMessage(t('profileSavedSuccess'));
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err) {
            setFormError(err instanceof Error ? err.message : t('unknownError'));
        } finally {
            setSaving(false);
        }
    };

    const activityLevels = {
        [ActivityLevel.Sedentary]: t('sedentary'),
        [ActivityLevel.Light]: t('light'),
        [ActivityLevel.Moderate]: t('moderate'),
        [ActivityLevel.High]: t('high'),
        [ActivityLevel.VeryHigh]: t('veryHigh'),
    };

    if (isLoading) {
        return <Loader />;
    }

    if (error) {
        return <ErrorMessage message={error} />
    }
    
    if (subView === 'stats') {
        return (
            <Stats 
                telegramUserId={telegramUserId}
                onBack={() => setSubView('main')}
                stats={userStats}
                isLoading={statsLoading}
                error={statsError}
            />
        );
    }
    
    if (subView === 'reminders') {
        return (
             <Reminders 
                telegramUserId={telegramUserId}
                onBack={() => setSubView('main')}
            />
        );
    }
    
    if (subView === 'edit') {
        return (
            <div className="bg-surface p-4 sm:p-8 rounded-xl shadow-2xl border border-gray-700 animate-fade-in">
                <div className="flex items-center mb-6">
                    <button onClick={() => setSubView('main')} className="mr-4 p-2 rounded-full hover:bg-gray-700 transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                    </button>
                    <div>
                        <h2 className="text-3xl font-bold text-primary">{t('userProfileTitle')}</h2>
                        <p className="text-text-secondary mt-1">{t('userProfileSubtitle')}</p>
                    </div>
                </div>

                {formError && <ErrorMessage message={formError} />}
                {successMessage && (
                     <div className="bg-green-900/50 border border-green-700 text-green-300 px-4 py-3 rounded-lg relative text-center mb-4" role="alert">
                        {successMessage}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label htmlFor="height_cm" className="block text-sm font-medium text-text-secondary mb-1">{t('height')}</label>
                            <input type="number" name="height_cm" id="height_cm" value={profile.height_cm || ''} onChange={handleChange} className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary" placeholder="175" />
                        </div>
                        <div>
                            <label htmlFor="weight_kg" className="block text-sm font-medium text-text-secondary mb-1">{t('weight')}</label>
                            <input type="number" name="weight_kg" id="weight_kg" value={profile.weight_kg || ''} onChange={handleChange} className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary" placeholder="70" />
                        </div>
                        <div>
                            <label htmlFor="target_weight_kg" className="block text-sm font-medium text-text-secondary mb-1">{t('targetWeight')}</label>
                            <input type="number" name="target_weight_kg" id="target_weight_kg" value={profile.target_weight_kg || ''} onChange={handleChange} className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary" placeholder="65" />
                        </div>
                         <div>
                            <label htmlFor="birth_year" className="block text-sm font-medium text-text-secondary mb-1">{t('birthYear')}</label>
                            <input type="number" name="birth_year" id="birth_year" value={profile.birth_year || ''} onChange={handleChange} className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary" placeholder="1990" />
                        </div>
                        <div>
                            <label htmlFor="gender" className="block text-sm font-medium text-text-secondary mb-1">{t('gender')}</label>
                            <select name="gender" id="gender" value={profile.gender ?? ''} onChange={handleChange} className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary">
                                <option value="">Select...</option>
                                <option value={Gender.Male}>{t('male')}</option>
                                <option value={Gender.Female}>{t('female')}</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="activity_level" className="block text-sm font-medium text-text-secondary mb-1">{t('activityLevel')}</label>
                            <select name="activity_level" id="activity_level" value={profile.activity_level ?? ''} onChange={handleChange} className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary">
                                <option value="">Select...</option>
                                 {Object.entries(activityLevels).map(([key, label]) => (
                                    <option key={key} value={key}>{label}</option>
                                ))}
                            </select>
                        </div>
                        <div className="md:col-span-2">
                            <label htmlFor="timezone" className="block text-sm font-medium text-text-secondary mb-1">{t('timezone')}</label>
                            <div className="relative">
                                <select 
                                    name="timezone" 
                                    id="timezone" 
                                    value={profile.timezone || ''} 
                                    onChange={handleChange} 
                                    className="w-full bg-background border border-gray-600 rounded-md py-2.5 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer"
                                >
                                    {timezoneOptions.length === 0 && <option value="">{t('loading')}</option>}
                                    {timezoneOptions.map(tz => (
                                        <option key={tz.value} value={tz.value}>{tz.label}</option>
                                    ))}
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                                    <svg className="h-4 w-4 fill-current" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                                        <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
                                    </svg>
                                </div>
                            </div>
                            <p className="mt-1 text-xs text-gray-500">Auto-detected: {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
                        </div>
                    </div>
                    <div className="pt-4 flex justify-end">
                        <button type="submit" disabled={saving} className="w-full sm:w-auto bg-gradient-to-r from-primary to-accent text-background font-bold py-2.5 px-8 rounded-md shadow-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center">
                             {saving ? (
                                <>
                                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    {t('saving')}
                                </>
                             ) : t('saveProfile')}
                        </button>
                    </div>
                </form>

            </div>
        );
    }
    
    return (
        <div className="bg-surface p-4 sm:p-8 rounded-xl shadow-2xl border border-gray-700 animate-fade-in">
            <div className="flex items-center mb-8">
                <div>
                    <h2 className="text-3xl font-bold text-primary">{t('profileTitle')}</h2>
                    <p className="text-text-secondary mt-1">{t('profileSubtitle_new')}</p>
                </div>
            </div>

            <div className="space-y-4">
                <ProfileMenuCard 
                    title={t('editProfile')}
                    subtitle={t('userProfileSubtitle')}
                    icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>}
                    onClick={() => setSubView('edit')}
                />
                <ProfileMenuCard 
                    title={t('stats')}
                    subtitle={t('statsSubtitle')}
                    icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>}
                    onClick={() => setSubView('stats')}
                />
                <ProfileMenuCard 
                    title={t('reminders')}
                    subtitle={t('remindersSubtitle')}
                    icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>}
                    onClick={() => setSubView('reminders')}
                />
            </div>
        </div>
    );
};
