
import React, { useState, useEffect, useCallback, useContext, useMemo, useRef } from 'react';
import { FoodAnalysesResponse, GroupBy, FetchParams, UserProfile, GroupSummary, GroupedData, Analysis, WaterIntake, UserStats, PhysicalActivitiesResponse, PhysicalActivity, ActivityGroupSummary, GroupedActivityData } from './types';
import { fetchFoodAnalyses, fetchUserProfile, deleteFoodAnalysis, fetchWaterIntakes, fetchUserStats, fetchPhysicalActivities, deletePhysicalActivity } from './services/api';
import { ControlPanel } from './components/ControlPanel';
import { Loader } from './components/Loader';
import { ErrorMessage } from './components/ErrorMessage';
import { PeriodGroup } from './components/PeriodGroup';
import { LocalizationContext } from './i18n/LocalizationContext';
import { Profile } from './components/Profile';
import { BottomNav } from './components/BottomNav';
import { useGoals } from './i18n/GoalsContext';
import { calculateGoals } from './utils/nutritionCalculator';
import { DeleteConfirmationModal } from './components/DeleteConfirmationModal';
import { Reminders } from './components/Reminders';
import { useAnalytics } from './analytics/AnalyticsContext';
import { Water } from './components/Water';
import { Stats } from './components/Stats';
import { ActivityPeriodGroup } from './components/ActivityPeriodGroup';


const mascotUrl = "https://sun9-78.userapi.com/s/v1/ig2/0bHDWIogf3hsHHCTCawibK_jAhaQV7lFOp0pzBZxoBHFNwFT-Pt0mDAEboZQ7kDR_5dhHftAz1_8Q5SdvLmNutwq.jpg?quality=95&as=32x32,48x48,72x72,108x108,160x160,240x240,360x360,480x480,540x540,640x640,720x720,1024x1024&from=bu&cs=1024x0";

const formatPeriod = (period: string, groupBy: GroupBy, language: string, options: Intl.DateTimeFormatOptions): string => {
    if (groupBy === GroupBy.Month) {
        const parts = period.split('-');
        if (parts.length < 2) return period;
        const year = parseInt(parts[0]);
        const month = parseInt(parts[1]);
        const date = new Date(Date.UTC(year, month - 1, 1));
        return date.toLocaleDateString(language, { month: 'long', year: 'numeric', timeZone: 'UTC' });
    }
    
    if (groupBy === GroupBy.Week) {
        const parts = period.split('-W');
        if (parts.length < 2) return period;
        const year = parts[0];
        const weekStr = parts[1];
        return language.startsWith('ru') 
            ? `Неделя ${weekStr}, ${year}` 
            : `Week ${weekStr}, ${year}`;
    }

    const date = new Date(`${period}T00:00:00Z`);
    if (isNaN(date.getTime())) {
        return period;
    }
    
    return date.toLocaleDateString(language, { ...options, timeZone: 'UTC' });
};

const DashboardIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h7.5" />
    </svg>
);

const ActivityIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.657 7.343A8 8 0 0117.657 18.657z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 16.5c1.5 1.5 3.791 1.5 5 0" />
    </svg>
);


const App: React.FC = () => {
    const { t, setLanguage, language } = useContext(LocalizationContext);
    const { setGoals } = useGoals();
    const { logEvent, setAnalyticsUserId } = useAnalytics();
    const appOpenedEventSent = useRef(false);
    const [outsideTelegram, setOutsideTelegram] = useState(false);
    const isInitialViewRender = useRef(true);

    const [params, setParams] = useState<FetchParams>({
        telegram_user_id: '',
        page: 1,
        limit: 5,
        group_by: GroupBy.Day,
    });
    const [data, setData] = useState<FoodAnalysesResponse | null>(null);
    const [allWaterIntakes, setAllWaterIntakes] = useState<WaterIntake[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [loadingMore, setLoadingMore] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<string>('');
    const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 768);
    const [view, setView] = useState<'dashboard' | 'profile' | 'water' | 'activities'>('dashboard');
    const [isBottomNavVisible, setIsBottomNavVisible] = useState(true);
    
    const [activityParams, setActivityParams] = useState<FetchParams>({
        telegram_user_id: '',
        page: 1,
        limit: 5,
        group_by: GroupBy.Day,
    });
    const [activityData, setActivityData] = useState<PhysicalActivitiesResponse | null>(null);
    const [activityLoading, setActivityLoading] = useState<boolean>(true);
    const [activityLoadingMore, setActivityLoadingMore] = useState<boolean>(false);
    const [activityError, setActivityError] = useState<string | null>(null);
    const [activeActivityTab, setActiveActivityTab] = useState<string>('');


    const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
    const [profileLoading, setProfileLoading] = useState<boolean>(true);
    const [profileError, setProfileError] = useState<string | null>(null);

    const [analysisToDelete, setAnalysisToDelete] = useState<{ id: string; period: string; description: string } | null>(null);
    const [activityToDelete, setActivityToDelete] = useState<{ id: string; period: string; description: string } | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        window.Telegram?.WebApp?.expand?.();
    }, []);

    useEffect(() => {
        const handleResize = () => {
            setIsDesktop(window.innerWidth >= 768);
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);
    
     useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    useEffect(() => {
        const telegramUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
        setLanguage(telegramUser?.language_code || 'ru');

        // Без подписи Telegram сервер не отдаст данные
        if (!telegramUser?.id || !window.Telegram?.WebApp?.initData) {
            setOutsideTelegram(true);
            return;
        }
        const finalUserId = telegramUser.id.toString();

        setParams(prev => ({ ...prev, telegram_user_id: finalUserId }));
        setActivityParams(prev => ({ ...prev, telegram_user_id: finalUserId }));
        setAnalyticsUserId(finalUserId);
    }, [setLanguage, setAnalyticsUserId]);
    
    useEffect(() => {
        if (params.telegram_user_id && !appOpenedEventSent.current) {
            logEvent('web_app_opened');
            appOpenedEventSent.current = true;
        }
    }, [params.telegram_user_id, logEvent]);
    
    useEffect(() => {
        if (isInitialViewRender.current) {
            isInitialViewRender.current = false;
            return;
        }
        logEvent('view_changed', { view });
    }, [view, logEvent]);

    const loadProfile = useCallback(async () => {
        if (params.telegram_user_id) {
            setProfileLoading(true);
            setProfileError(null);
            try {
                const profileData = await fetchUserProfile(params.telegram_user_id);
                setUserProfile(profileData);
                if (profileData) {
                    const newGoals = calculateGoals(profileData);
                    if (newGoals) {
                        setGoals(newGoals);
                    }
                    // Sync timezone to fetch params
                    if (profileData.timezone) {
                        setParams(prev => ({ ...prev, timezone: profileData.timezone }));
                        setActivityParams(prev => ({ ...prev, timezone: profileData.timezone }));
                    }
                }
            } catch (err) {
                setProfileError(err instanceof Error ? err.message : t('unknownError'));
            } finally {
                setProfileLoading(false);
            }
        }
    }, [params.telegram_user_id, t, setGoals]);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    const loadData = useCallback(async () => {
        if (!params.telegram_user_id) {
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const [foodResult, waterResult] = await Promise.all([
                fetchFoodAnalyses(params),
                fetchWaterIntakes(params.telegram_user_id),
            ]);

            setAllWaterIntakes(waterResult);
            setData(foodResult);

            if (foodResult.grouped_data.length > 0) {
                setActiveTab(foodResult.grouped_data[0].period);
            } else {
                setActiveTab('');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : t('unknownError'));
            setData(null);
        } finally {
            setLoading(false);
        }
    }, [params, t]);
    
    const loadActivities = useCallback(async () => {
        if (!activityParams.telegram_user_id) {
            return;
        }
        setActivityLoading(true);
        setActivityError(null);
        try {
            const result = await fetchPhysicalActivities(activityParams);
            setActivityData(result);
            if (result.grouped_data.length > 0) {
                setActiveActivityTab(result.grouped_data[0].period);
            } else {
                setActiveActivityTab('');
            }
        } catch (err) {
            setActivityError(err instanceof Error ? err.message : t('unknownError'));
            setActivityData(null);
        } finally {
            setActivityLoading(false);
        }
    }, [activityParams, t]);

    useEffect(() => {
        if (params.telegram_user_id) {
            loadData();
        }
        if (activityParams.telegram_user_id) {
             loadActivities();
        }
    }, [loadData, loadActivities]);
    
    const loadMoreData = useCallback(async () => {
        if (loading || loadingMore || !data || data.current_page >= data.total_pages) {
            return;
        }

        setLoadingMore(true);
        setError(null);
        try {
            const nextPageParams = { ...params, page: data.current_page + 1 };
            const result = await fetchFoodAnalyses(nextPageParams);
            
            setData(prevData => {
                if (!prevData) return result;
                
                const existingPeriods = new Set(prevData.grouped_data.map(g => g.period));
                const newGroups = result.grouped_data.filter(g => !existingPeriods.has(g.period));

                return {
                    ...result,
                    grouped_data: [...prevData.grouped_data, ...newGroups],
                    current_page: result.current_page,
                };
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : t('unknownError'));
        } finally {
            setLoadingMore(false);
        }
    }, [params, data, loading, loadingMore, t]);
    
    const loadMoreActivities = useCallback(async () => {
        if (activityLoading || activityLoadingMore || !activityData || activityData.current_page >= activityData.total_pages) {
            return;
        }

        setActivityLoadingMore(true);
        setActivityError(null);
        try {
            const nextPageParams = { ...activityParams, page: activityData.current_page + 1 };
            const result = await fetchPhysicalActivities(nextPageParams);
            
            setActivityData(prevData => {
                if (!prevData) return result;
                const existingPeriods = new Set(prevData.grouped_data.map(g => g.period));
                const newGroups = result.grouped_data.filter(g => !existingPeriods.has(g.period));
                return {
                    ...result,
                    grouped_data: [...prevData.grouped_data, ...newGroups],
                    current_page: result.current_page,
                };
            });
        } catch (err) {
            setActivityError(err instanceof Error ? err.message : t('unknownError'));
        } finally {
            setActivityLoadingMore(false);
        }
    }, [activityParams, activityData, activityLoading, activityLoadingMore, t]);

    const tabIds = useMemo(() => {
        if (!data) return [];
        return data.grouped_data.map(g => g.period);
    }, [data]);
    
    const activityTabIds = useMemo(() => {
        if (!activityData) return [];
        return activityData.grouped_data.map(g => g.period);
    }, [activityData]);

    useEffect(() => {
        if (!data || data.grouped_data.length === 0) return;
        const activeTabIndex = tabIds.indexOf(activeTab);
        if (activeTabIndex > 0 && activeTabIndex === tabIds.length - 2) {
            loadMoreData();
        }
    }, [activeTab, data, loadMoreData, tabIds]);

    useEffect(() => {
        if (!activityData || activityData.grouped_data.length === 0) return;
        const activeTabIndex = activityTabIds.indexOf(activeActivityTab);
        if (activeTabIndex > 0 && activeTabIndex === activityTabIds.length - 2) {
            loadMoreActivities();
        }
    }, [activeActivityTab, activityData, loadMoreActivities, activityTabIds]);

    const handleProfileSave = useCallback((updatedProfile: UserProfile) => {
        setUserProfile(updatedProfile);
        const newGoals = calculateGoals(updatedProfile);
        if (newGoals) {
            setGoals(newGoals);
        }
        if (updatedProfile.timezone) {
            setParams(prev => ({ ...prev, timezone: updatedProfile.timezone }));
            setActivityParams(prev => ({ ...prev, timezone: updatedProfile.timezone }));
        }
    }, [setGoals]);

    const handleOpenDeleteModal = useCallback((analysisId: string, period: string) => {
        if (!data) return;
        const group = data.grouped_data.find(g => g.period === period);
        const analysis = group?.analyses.find(a => a.id === analysisId);
        if (analysis) {
            setAnalysisToDelete({ id: analysis.id, period: period, description: analysis.description });
        }
    }, [data]);

    const handleCloseDeleteModal = () => {
        setAnalysisToDelete(null);
        setActivityToDelete(null);
    };

    const handleConfirmDelete = async () => {
        if (!analysisToDelete || !data) return;
    
        setIsDeleting(true);
        setError(null);
    
        try {
            await deleteFoodAnalysis(analysisToDelete.id, params.telegram_user_id);
            logEvent('analysis_deleted', { analysis_id: analysisToDelete.id });
            setSuccessMessage(t('deleteSuccess'));
            setTimeout(() => setSuccessMessage(null), 3000);
    
            setData(prevData => {
                if (!prevData) return null;
    
                let analysisWasRemoved = false;
                
                const updatedGroupedData = prevData.grouped_data.map(group => {
                    if (group.period === analysisToDelete.period) {
                        const analysisToRemove = group.analyses.find(a => a.id === analysisToDelete.id);
                        if (analysisToRemove) {
                            analysisWasRemoved = true;
                            const updatedAnalyses = group.analyses.filter(a => a.id !== analysisToDelete.id);
                            
                            if (updatedAnalyses.length === 0) {
                                return null;
                            }
    
                            const updatedSummary: GroupSummary = {
                               ...group.summary,
                               totalCalories: group.summary.totalCalories - analysisToRemove.calories,
                               totalProtein: group.summary.totalProtein - analysisToRemove.protein,
                               totalCarbs: group.summary.totalCarbs - analysisToRemove.carbs,
                               totalFats: group.summary.totalFats - analysisToRemove.fats,
                               count: group.summary.count - 1,
                               averageNutritionScore: (group.summary.count > 1) 
                                   ? ((group.summary.averageNutritionScore * group.summary.count) - analysisToRemove.nutrition_score) / (group.summary.count - 1)
                                   : 0,
                            };
    
                            return { ...group, analyses: updatedAnalyses, summary: updatedSummary };
                        }
                    }
                    return group;
                }).filter((g): g is GroupedData => g !== null);
    
                if (activeTab === analysisToDelete.period && !updatedGroupedData.some(g => g.period === analysisToDelete.period)) {
                    setActiveTab(updatedGroupedData.length > 0 ? updatedGroupedData[0].period : '');
                }
    
                if (analysisWasRemoved) {
                    const newTotalCount = prevData.total_count - 1;
                    return {
                        ...prevData,
                        grouped_data: updatedGroupedData,
                        total_count: newTotalCount,
                        count: updatedGroupedData.length,
                        total_pages: Math.ceil(newTotalCount / prevData.limit),
                    };
                }

                return prevData;
            });
    
            handleCloseDeleteModal();
    
        } catch (err) {
            setError(err instanceof Error ? err.message : t('deleteError'));
        } finally {
            setIsDeleting(false);
        }
    };
    
    const handleOpenDeleteActivityModal = useCallback((activityId: string, period: string) => {
        if (!activityData) return;
        const group = activityData.grouped_data.find(g => g.period === period);
        const activity = group?.activities.find(a => a.id === activityId);
        if (activity) {
            setActivityToDelete({ id: activity.id, period: period, description: activity.description });
        }
    }, [activityData]);

    const handleConfirmDeleteActivity = async () => {
        if (!activityToDelete || !activityData) return;

        setIsDeleting(true);
        setActivityError(null);

        try {
            await deletePhysicalActivity(activityToDelete.id, activityParams.telegram_user_id);
            logEvent('activity_deleted', { activity_id: activityToDelete.id });
            setSuccessMessage(t('deleteSuccess'));
            setTimeout(() => setSuccessMessage(null), 3000);

            setActivityData(prevData => {
                if (!prevData) return null;

                let activityWasRemoved = false;
                
                const updatedGroupedData = prevData.grouped_data.map(group => {
                    if (group.period === activityToDelete.period) {
                        const activityToRemove = group.activities.find(a => a.id === activityToDelete.id);
                        if (activityToRemove) {
                            activityWasRemoved = true;
                            const updatedActivities = group.activities.filter(a => a.id !== activityToDelete.id);
                            
                            if (updatedActivities.length === 0) {
                                return null;
                            }
                            
                            const updatedSummary: ActivityGroupSummary = {
                                ...group.summary,
                                totalCalories: group.summary.totalCalories - activityToRemove.calories,
                                count: group.summary.count - 1,
                            };
                            return { ...group, activities: updatedActivities, summary: updatedSummary };
                        }
                    }
                    return group;
                }).filter((g): g is GroupedActivityData => g !== null);

                if (activeActivityTab === activityToDelete.period && !updatedGroupedData.some(g => g.period === activityToDelete.period)) {
                    setActiveActivityTab(updatedGroupedData.length > 0 ? updatedGroupedData[0].period : '');
                }

                if (activityWasRemoved) {
                    const newTotalCount = prevData.total_count - 1;
                    return {
                        ...prevData,
                        grouped_data: updatedGroupedData,
                        total_count: newTotalCount,
                        count: updatedGroupedData.length,
                        total_pages: Math.ceil(newTotalCount / prevData.limit),
                    };
                }
                
                return prevData;
            });

            handleCloseDeleteModal();
        } catch (err) {
            setActivityError(err instanceof Error ? err.message : t('deleteActivityError'));
        } finally {
            setIsDeleting(false);
        }
    };

    const handleWaterIntakeAdded = (newIntake: WaterIntake) => {
        setAllWaterIntakes(prev => [newIntake, ...prev].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
        setSuccessMessage(t('addWaterSuccess'));
        setTimeout(() => setSuccessMessage(null), 3000);
    };

    const handleWaterIntakeDeleted = (intakeId: string) => {
        setAllWaterIntakes(prev => prev.filter(intake => intake.id !== intakeId));
        setSuccessMessage(t('deleteWaterSuccess'));
        setTimeout(() => setSuccessMessage(null), 3000);
    };

    const renderDashboard = () => {
        if (!data || data.grouped_data.length === 0) {
            return (
                 <div className="text-center py-16 px-4 bg-surface rounded-lg shadow-lg flex flex-col items-center justify-center">
                    <img src={mascotUrl} alt="Friendly mascot helping with nutrition" className="h-48 w-48 object-contain mb-8" />
                    <p className="text-xl text-text-secondary font-semibold">{t('noData')}</p>
                    <p className="mt-2 text-sm text-gray-500">{t('noDataHint')}</p>
                </div>
            );
        }

        const activeGroup = data.grouped_data.find(g => g.period === activeTab);
        
        const renderNavigation = () => {
            if (isDesktop) {
                return (
                    <div className="border-b border-gray-700">
                        <nav className="-mb-px flex space-x-6 overflow-x-auto" aria-label="Tabs">
                            {tabIds.map(tabId => {
                                const title = formatPeriod(tabId, params.group_by, language, { day: 'numeric', month: 'short', year: 'numeric' });
                                return (
                                    <button
                                        key={tabId}
                                        onClick={() => setActiveTab(tabId)}
                                        className={`${
                                            activeTab === tabId
                                                ? 'border-primary text-primary'
                                                : 'border-transparent text-text-secondary hover:text-text-primary hover:border-gray-500'
                                        } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors focus:outline-none`}
                                    >
                                        {title}
                                    </button>
                                );
                            })}
                        </nav>
                    </div>
                );
            }

            const activeTabIndex = tabIds.indexOf(activeTab);
            const handlePrevTab = () => {
                if (activeTabIndex > 0) setActiveTab(tabIds[activeTabIndex - 1]);
            };
            const handleNextTab = () => {
                if (activeTabIndex < tabIds.length - 1) {
                    setActiveTab(tabIds[activeTabIndex + 1])
                } else {
                    loadMoreData();
                }
            };
            const activeTabTitle = activeTab ? formatPeriod(activeTab, params.group_by, language, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
            
            return (
                <div className="flex items-center justify-between border-b border-gray-700">
                    <button
                        onClick={handlePrevTab}
                        disabled={activeTabIndex === 0}
                        className="p-3 text-text-secondary hover:text-text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        aria-label={t('prevTab')}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                    </button>
                    <h3 className="py-4 px-3 font-medium text-lg text-primary whitespace-nowrap text-center">
                        {activeTabTitle}
                    </h3>
                    <button
                        onClick={handleNextTab}
                        disabled={activeTabIndex >= tabIds.length - 1 && data.current_page >= data.total_pages}
                        className="p-3 text-text-secondary hover:text-text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        aria-label={t('nextTab')}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                    </button>
                </div>
            );
        };

        return (
            <div>
                 {renderNavigation()}
                <div className="mt-8">
                    {activeGroup && <PeriodGroup group={activeGroup} onDeleteAnalysis={handleOpenDeleteModal} groupBy={params.group_by} userProfile={userProfile} />}
                </div>

                {loadingMore && <div className="my-4"><Loader /></div>}

            </div>
        )
    };
    
    const renderActivities = () => {
        if (!activityData || activityData.grouped_data.length === 0) {
            return (
                 <div className="text-center py-16 px-4 bg-surface rounded-lg shadow-lg flex flex-col items-center justify-center">
                    <img src={mascotUrl} alt="Friendly mascot helping with workouts" className="h-48 w-48 object-contain mb-8" />
                    <p className="text-xl text-text-secondary font-semibold">{t('noActivityData')}</p>
                    <p className="mt-2 text-sm text-gray-500">{t('noActivityDataHint')}</p>
                </div>
            );
        }

        const activeGroup = activityData.grouped_data.find(g => g.period === activeActivityTab);
        
        const renderNavigation = () => {
            if (isDesktop) {
                return (
                    <div className="border-b border-gray-700">
                        <nav className="-mb-px flex space-x-6 overflow-x-auto" aria-label="Tabs">
                            {activityTabIds.map(tabId => {
                                const title = formatPeriod(tabId, activityParams.group_by, language, { day: 'numeric', month: 'short', year: 'numeric' });
                                return (
                                    <button
                                        key={tabId}
                                        onClick={() => setActiveActivityTab(tabId)}
                                        className={`${
                                            activeActivityTab === tabId
                                                ? 'border-primary text-primary'
                                                : 'border-transparent text-text-secondary hover:text-text-primary hover:border-gray-500'
                                        } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors focus:outline-none`}
                                    >
                                        {title}
                                    </button>
                                );
                            })}
                        </nav>
                    </div>
                );
            }

            const activeTabIndex = activityTabIds.indexOf(activeActivityTab);
            const handlePrevTab = () => {
                if (activeTabIndex > 0) setActiveActivityTab(activityTabIds[activeTabIndex - 1]);
            };
            const handleNextTab = () => {
                if (activeTabIndex < activityTabIds.length - 1) {
                    setActiveActivityTab(activityTabIds[activeTabIndex + 1])
                } else {
                    loadMoreActivities();
                }
            };
            const activeTabTitle = activeActivityTab ? formatPeriod(activeActivityTab, activityParams.group_by, language, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
            
            return (
                <div className="flex items-center justify-between border-b border-gray-700">
                    <button
                        onClick={handlePrevTab}
                        disabled={activeTabIndex === 0}
                        className="p-3 text-text-secondary hover:text-text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        aria-label={t('prevTab')}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                    </button>
                    <h3 className="py-4 px-3 font-medium text-lg text-primary whitespace-nowrap text-center">
                        {activeTabTitle}
                    </h3>
                    <button
                        onClick={handleNextTab}
                        disabled={activeTabIndex >= activityTabIds.length - 1 && activityData.current_page >= activityData.total_pages}
                        className="p-3 text-text-secondary hover:text-text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        aria-label={t('nextTab')}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                    </button>
                </div>
            );
        };

        return (
            <div>
                {renderNavigation()}
                <div className="mt-8">
                    {activeGroup && <ActivityPeriodGroup group={activeGroup} onDeleteActivity={handleOpenDeleteActivityModal} groupBy={activityParams.group_by} userProfile={userProfile} />}
                </div>
                {activityLoadingMore && <div className="my-4"><Loader /></div>}
            </div>
        )
    };
    
    type ViewType = 'dashboard' | 'profile' | 'water' | 'activities';
    const handleMenuClick = (targetView: ViewType) => (e: React.MouseEvent) => {
        e.preventDefault();
        setView(targetView);
        setIsMenuOpen(false);
    };


    if (outsideTelegram) {
        return (
            <div className="min-h-screen flex items-center justify-center p-6 text-center text-text-secondary">
                {t('openInTelegram')}
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background text-text-primary p-4 sm:p-6 lg:p-8">
            <div className="max-w-7xl mx-auto pb-20 md:pb-0">
                <header className="mb-8">
                    <div className="flex justify-center items-center relative text-center">
                        <div className="flex flex-col sm:flex-row justify-center items-center gap-4">
                            <img src={mascotUrl} alt="Mascot" className="h-20 w-20 rounded-full object-cover shadow-lg border-2 border-primary" />
                            <div>
                                <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">
                                    Food Analyze Bot
                                </h1>
                                <p className="mt-2 text-text-secondary">
                                    {t('appSubtitle')}
                                </p>
                            </div>
                        </div>
                         <div className="absolute right-0 top-1/2 -translate-y-1/2 hidden md:block">
                            <div className="relative" ref={menuRef}>
                                <button
                                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                                    className="bg-surface p-2 rounded-full text-text-secondary hover:text-primary hover:bg-gray-700 transition-colors"
                                    aria-label="Open menu"
                                    aria-haspopup="true"
                                    aria-expanded={isMenuOpen}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                                    </svg>
                                </button>
                                {isMenuOpen && (
                                    <div
                                        className="absolute right-0 mt-2 w-56 bg-surface rounded-md shadow-lg py-1 z-50 border border-gray-600 animate-fade-in"
                                        role="menu"
                                        aria-orientation="vertical"
                                        aria-labelledby="menu-button"
                                    >
                                        <a href="#" onClick={handleMenuClick('dashboard')} className="flex items-center gap-3 px-4 py-2 text-sm text-text-secondary hover:bg-gray-700 hover:text-text-primary transition-colors" role="menuitem">
                                            <DashboardIcon />
                                            <span>{t('overview')}</span>
                                        </a>
                                        <a href="#" onClick={handleMenuClick('activities')} className="flex items-center gap-3 px-4 py-2 text-sm text-text-secondary hover:bg-gray-700 hover:text-text-primary transition-colors" role="menuitem">
                                            <ActivityIcon />
                                            <span>{t('activities')}</span>
                                        </a>
                                        <a href="#" onClick={handleMenuClick('water')} className="flex items-center gap-3 px-4 py-2 text-sm text-text-secondary hover:bg-gray-700 hover:text-text-primary transition-colors" role="menuitem">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M10 3.522c-3.324 4.43-6.5 8.163-6.5 10.956C3.5 17.306 6.39 20 10 20s6.5-2.694 6.5-5.522C16.5 11.685 13.324 7.952 10 3.522z" /></svg>
                                            <span>{t('water')}</span>
                                        </a>
                                        <div className="border-t border-gray-600 my-1"></div>
                                        <a href="#" onClick={handleMenuClick('profile')} className="flex items-center gap-3 px-4 py-2 text-sm text-text-secondary hover:bg-gray-700 hover:text-text-primary transition-colors" role="menuitem">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                                            <span>{t('profile')}</span>
                                        </a>
                                    </div>
                                )}
                            </div>
                         </div>
                    </div>
                </header>
                
                {successMessage && (
                    <div className="bg-green-900/50 border border-green-700 text-green-300 px-4 py-3 rounded-lg relative text-center mb-4 animate-fade-in" role="alert">
                        {successMessage}
                    </div>
                )}

                <div>
                    <div className={view === 'dashboard' ? 'animate-fade-in' : 'hidden'}>
                        <ControlPanel params={params} setParams={setParams} />
                        <main className="mt-8">
                            {loading && <Loader />}
                            {error && <ErrorMessage message={error} />}
                            {!loading && !error && renderDashboard()}
                        </main>
                    </div>
                    
                     <div className={view === 'activities' ? 'animate-fade-in' : 'hidden'}>
                        <ControlPanel params={activityParams} setParams={setActivityParams} />
                        <main className="mt-8">
                            {activityLoading && <Loader />}
                            {activityError && <ErrorMessage message={activityError} />}
                            {!activityLoading && !activityError && renderActivities()}
                        </main>
                    </div>

                    <div className={view === 'profile' ? 'animate-fade-in' : 'hidden'}>
                        {params.telegram_user_id && (
                            <Profile 
                                telegramUserId={params.telegram_user_id}
                                setBottomNavVisible={setIsBottomNavVisible}
                                initialProfile={userProfile}
                                isLoading={profileLoading}
                                error={profileError}
                                onProfileSave={handleProfileSave}
                            />
                        )}
                    </div>

                    <div className={view === 'water' ? 'animate-fade-in' : 'hidden'}>
                         {params.telegram_user_id && (
                            <Water 
                                telegramUserId={params.telegram_user_id}
                                onBack={() => setView('dashboard')}
                                allWaterIntakes={allWaterIntakes}
                                isLoading={loading}
                                error={error}
                                userProfile={userProfile}
                                onWaterIntakeAdded={handleWaterIntakeAdded}
                                onWaterIntakeDeleted={handleWaterIntakeDeleted}
                            />
                        )}
                    </div>
                </div>
                
                {analysisToDelete && (
                    <DeleteConfirmationModal
                        isOpen={!!analysisToDelete}
                        onClose={handleCloseDeleteModal}
                        onConfirm={handleConfirmDelete}
                        isDeleting={isDeleting}
                        title={t('deleteAnalysis')}
                        confirmMessage={t('deleteAnalysisConfirm')}
                        itemDescription={`${t('deleteItemDescription')} "${analysisToDelete.description}"`}
                    />
                )}
                
                {activityToDelete && (
                    <DeleteConfirmationModal
                        isOpen={!!activityToDelete}
                        onClose={handleCloseDeleteModal}
                        onConfirm={handleConfirmDeleteActivity}
                        isDeleting={isDeleting}
                        title={t('deleteActivity')}
                        confirmMessage={t('deleteActivityConfirm')}
                        itemDescription={`${t('deleteItemDescription')} "${activityToDelete.description}"`}
                    />
                )}

                <footer className="text-center mt-12 text-sm text-gray-500">
                    <p>&copy; {new Date().getFullYear()} Food Analyze Bot. {t('footerRights')}</p>
                </footer>
            </div>
            {isBottomNavVisible && <BottomNav activeView={view} setView={setView} />}
        </div>
    );
};

export default App;
