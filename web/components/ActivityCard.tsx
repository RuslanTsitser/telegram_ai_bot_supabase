
import React, { useContext, memo } from 'react';
import { PhysicalActivity } from '../types';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { Photo } from './Photo';

interface ActivityCardProps {
    activity: PhysicalActivity;
    onDelete: (id: string) => void;
    timezone?: string;
}

const CaloriesBadge: React.FC<{ calories: number }> = memo(({ calories }) => {
    const { t } = useContext(LocalizationContext);
    return (
        <div className="px-3 py-1 text-sm font-bold rounded-full bg-accent text-background">
            {calories.toFixed(0)} kcal
        </div>
    );
});
CaloriesBadge.displayName = 'CaloriesBadge';

export const ActivityCard: React.FC<ActivityCardProps> = memo(({ activity, onDelete, timezone }) => {
    const { t, language } = useContext(LocalizationContext);
    const createdAtDate = new Date(activity.created_at).toLocaleString(language, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: timezone // Explicitly use profile timezone if provided
    });

    return (
        <div className="bg-background rounded-lg border border-gray-700 hover:border-primary transition-all duration-300 overflow-hidden">
            {activity.has_image && <Photo id={activity.id} type="activity" alt={activity.description} />}
            <div className="relative p-4">
                <button
                    onClick={() => onDelete(activity.id)}
                    className="absolute top-4 right-4 p-1.5 text-gray-500 hover:text-red-400 hover:bg-gray-700 rounded-full transition-colors z-10"
                    aria-label={t('deleteActivity')}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                </button>

                <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4">
                    <div className="flex-1">
                        <div className="flex items-start justify-between gap-4 mb-2 pr-8">
                            <h3 className="text-lg font-semibold text-text-primary flex-1">{activity.description}</h3>
                            <div className="hidden sm:block flex-shrink-0">
                                <CaloriesBadge calories={activity.calories} />
                            </div>
                        </div>
                        
                        <p className="text-sm text-text-secondary italic mb-3">"{activity.recommendation}"</p>
                        
                        <div className="sm:hidden mb-3 flex justify-end">
                            <CaloriesBadge calories={activity.calories} />
                        </div>
                    </div>
                </div>
                <div className="text-right text-xs text-gray-500 mt-3">
                    {createdAtDate}
                </div>
            </div>
        </div>
    );
});
ActivityCard.displayName = 'ActivityCard';
