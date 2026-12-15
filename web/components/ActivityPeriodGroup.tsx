
import React, { useContext, memo } from 'react';
import { GroupedActivityData, GroupBy, UserProfile } from '../types';
import { StatCard } from './StatCard';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { ActivityCard } from './ActivityCard';

const formatPeriod = (period: string, groupBy: GroupBy, language: string, options: Intl.DateTimeFormatOptions): string => {
    const date = new Date(`${period}T00:00:00Z`);

    if (isNaN(date.getTime())) {
        return period;
    }

    if (groupBy === GroupBy.Week) {
        const startDate = date;
        const endDate = new Date(startDate);
        endDate.setUTCDate(startDate.getUTCDate() + 6);

        const startMonthVal = startDate.getUTCMonth();
        const endMonthVal = endDate.getUTCMonth();
        const startYearVal = startDate.getUTCFullYear();
        const endYearVal = endDate.getUTCFullYear();

        if (startMonthVal === endMonthVal && startYearVal === endYearVal) {
            return `${startDate.getUTCDate()} - ${endDate.toLocaleDateString(language, {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'})}`;
        } else if (startYearVal === endYearVal) {
            return `${startDate.toLocaleDateString(language, {day: 'numeric', month: 'long', timeZone: 'UTC'})} - ${endDate.toLocaleDateString(language, {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'})}`;
        } else {
            return `${startDate.toLocaleDateString(language, {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'})} - ${endDate.toLocaleDateString(language, {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'})}`;
        }
    }
    
    if (groupBy === GroupBy.Month) {
        return date.toLocaleDateString(language, { month: 'long', year: 'numeric', timeZone: 'UTC' });
    }
    
    return date.toLocaleDateString(language, { ...options, timeZone: 'UTC' });
};

interface ActivityPeriodGroupProps {
    group: GroupedActivityData;
    onDeleteActivity: (activityId: string, period: string) => void;
    groupBy: GroupBy;
    userProfile: UserProfile | null;
}

export const ActivityPeriodGroup: React.FC<ActivityPeriodGroupProps> = memo(({ group, onDeleteActivity, groupBy, userProfile }) => {
    const { t, language } = useContext(LocalizationContext);
    const { summary } = group;

    const formattedPeriod = formatPeriod(group.period, groupBy, language, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    return (
        <div className="bg-surface p-4 sm:p-6 rounded-xl shadow-2xl border border-gray-700">
            <h2 className="text-2xl font-bold text-primary mb-6">{formattedPeriod}</h2>
            
            <div className="grid grid-cols-2 gap-4 mb-6">
                <StatCard label={t('caloriesBurned')} value={summary.totalCalories.toFixed(0)} unit="kcal" />
                <StatCard label={t('totalActivities')} value={summary.count.toString()} />
            </div>

            <div className="space-y-4">
                {group.activities.map(activity => (
                    <ActivityCard 
                        key={activity.id} 
                        activity={activity}
                        onDelete={(id) => onDeleteActivity(id, group.period)}
                        timezone={userProfile?.timezone || undefined}
                    />
                ))}
            </div>
        </div>
    );
});
