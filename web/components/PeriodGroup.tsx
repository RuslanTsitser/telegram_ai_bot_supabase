
import React, { useContext, memo } from 'react';
import { GroupedData, GroupBy, UserProfile } from '../types';
import { AnalysisCard } from './AnalysisCard';
import { SummaryChart } from './SummaryChart';
import { StatCard } from './StatCard';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { useGoals } from '../i18n/GoalsContext';
import { GoalProgress } from './GoalProgress';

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


interface PeriodGroupProps {
    group: GroupedData;
    onDeleteAnalysis: (analysisId: string, period: string) => void;
    groupBy: GroupBy;
    userProfile: UserProfile | null;
}

export const PeriodGroup: React.FC<PeriodGroupProps> = memo(({ group, onDeleteAnalysis, groupBy, userProfile }) => {
    const { t, language } = useContext(LocalizationContext);
    const { goals } = useGoals();
    const { summary } = group;

    const formattedPeriod = formatPeriod(group.period, groupBy, language, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    const getDaysInPeriod = () => {
        if (groupBy === GroupBy.Week) {
            return 7;
        }
        if (groupBy === GroupBy.Month) {
            const parts = group.period.split('-');
            if (parts.length < 2) return 30;
            const year = parseInt(parts[0]);
            const month = parseInt(parts[1]);
            return new Date(Date.UTC(year, month, 0)).getUTCDate();
        }
        return 1;
    };

    const daysInPeriod = getDaysInPeriod();

    const avgDailySummary = {
        calories: summary.totalCalories / daysInPeriod,
        protein: summary.totalProtein / daysInPeriod,
        carbs: summary.totalCarbs / daysInPeriod,
        fats: summary.totalFats / daysInPeriod,
    };

    const progressTitle = groupBy === GroupBy.Day ? t('progressTowardsGoals') : t('avgDailyProgress');

    return (
        <div className="bg-surface p-4 sm:p-6 rounded-xl shadow-2xl border border-gray-700">
            <h2 className="text-2xl font-bold text-primary mb-6">{formattedPeriod}</h2>
            
            <div className="mb-6 grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
                <div className="grid grid-cols-2 gap-4">
                    <StatCard label={t('calories')} value={summary.totalCalories.toFixed(0)} unit="kcal" />
                    <StatCard label={t('protein')} value={summary.totalProtein.toFixed(1)} unit="g" />
                    <StatCard label={t('carbs')} value={summary.totalCarbs.toFixed(1)} unit="g" />
                    <StatCard label={t('fats')} value={summary.totalFats.toFixed(1)} unit="g" />
                </div>
                <div className="flex items-center justify-center p-4 bg-background rounded-lg min-h-[200px]">
                    <SummaryChart 
                        protein={summary.totalProtein} 
                        carbs={summary.totalCarbs} 
                        fats={summary.totalFats} 
                    />
                </div>
            </div>
             <div className="grid grid-cols-2 sm:grid-cols-2 gap-4 mb-6">
                <StatCard label={t('analyses')} value={summary.count.toString()} />
                <StatCard label={t('avgScore')} value={summary.averageNutritionScore.toFixed(1)} />
            </div>

            <div className="mb-6">
                <h3 className="text-xl font-semibold text-text-primary mb-4">{progressTitle}</h3>
                <div className="space-y-4 bg-background p-4 rounded-lg border border-gray-600">
                    <GoalProgress label={t('calories')} value={avgDailySummary.calories} goal={goals.calories} unit="kcal" />
                    <GoalProgress label={t('protein')} value={avgDailySummary.protein} goal={goals.protein} unit="g" />
                    <GoalProgress label={t('carbs')} value={avgDailySummary.carbs} goal={goals.carbs} unit="g" />
                    <GoalProgress label={t('fats')} value={avgDailySummary.fats} goal={goals.fats} unit="g" />
                </div>
            </div>

            <div className="space-y-4">
                {group.analyses.map(analysis => (
                    <AnalysisCard 
                        key={analysis.id} 
                        analysis={analysis}
                        onDelete={(id) => onDeleteAnalysis(id, group.period)}
                        timezone={userProfile?.timezone || undefined}
                    />
                ))}
            </div>

        </div>
    );
});
