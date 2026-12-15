import React, { useContext, memo } from 'react';
import { UserStats } from '../types';
import { StatCard } from './StatCard';
import { LocalizationContext } from '../i18n/LocalizationContext';

interface UserStatsOverviewProps {
    stats: UserStats;
}

export const UserStatsOverview: React.FC<UserStatsOverviewProps> = memo(({ stats }) => {
    const { t } = useContext(LocalizationContext);
    
    return (
        <div className="space-y-8">
            <div>
                <h3 className="text-xl font-semibold text-secondary mb-4">{t('foodAnalysisStats')}</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <StatCard label={t('totalAnalyses')} value={stats.total_analyses.toString()} />
                    <StatCard label={t('analysesWithImages')} value={`${stats.analyses_with_images}`} />
                    <StatCard label={t('activeDays')} value={stats.active_days.toString()} />
                    <StatCard label={t('avgScore')} value={stats.avg_nutrition_score?.toFixed(1) ?? 'N/A'} />
                </div>
            </div>

            <div>
                <h3 className="text-xl font-semibold text-accent mb-4">{t('waterStats')}</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <StatCard label={t('totalWaterIntake')} value={stats.total_water_intake.toString()} />
                    <StatCard label={t('totalWaterMl')} value={stats.total_water_ml.toString()} unit="ml" />
                    <StatCard label={t('avgDailyWater')} value={stats.avg_daily_water?.toFixed(0) ?? 'N/A'} unit="ml" />
                </div>
            </div>
            
            <div>
                <h3 className="text-xl font-semibold text-primary mb-4">{t('streaks')}</h3>
                <div className="grid grid-cols-2 gap-4">
                    <StatCard label={t('currentStreak')} value={stats.current_streak.toString()} unit={t('days')} />
                    <StatCard label={t('longestStreak')} value={stats.longest_streak.toString()} unit={t('days')} />
                </div>
            </div>
        </div>
    );
});