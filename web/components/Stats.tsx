import React, { useContext } from 'react';
import { UserStats } from '../types';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { Loader } from './Loader';
import { ErrorMessage } from './ErrorMessage';
import { UserStatsOverview } from './UserStatsOverview';
import { GoalProgress } from './GoalProgress';
import { useGoals } from '../i18n/GoalsContext';
import { SummaryChart } from './SummaryChart';

interface StatsProps {
    telegramUserId: string;
    onBack: () => void;
    stats: UserStats | null;
    isLoading: boolean;
    error: string | null;
}

export const Stats: React.FC<StatsProps> = ({ onBack, stats, isLoading, error }) => {
    const { t } = useContext(LocalizationContext);
    const { goals } = useGoals();

    const renderContent = () => {
        if (isLoading) {
            return <Loader />;
        }
        if (error) {
            return <ErrorMessage message={error} />;
        }
        if (!stats) {
            return <div className="text-center py-10 text-text-secondary">{t('noData')}</div>;
        }

        return (
            <div className="space-y-8">
                <UserStatsOverview stats={stats} />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-gray-700">
                    <div>
                        <h3 className="text-xl font-semibold text-text-primary mb-4">{t('avgDailyProgress')}</h3>
                        <div className="space-y-4 bg-background p-4 rounded-lg border border-gray-600">
                            <GoalProgress label={t('calories')} value={stats.avg_daily_calories ?? 0} goal={goals.calories} unit="kcal" />
                            <GoalProgress label={t('protein')} value={stats.avg_daily_protein ?? 0} goal={goals.protein} unit="g" />
                            <GoalProgress label={t('carbs')} value={stats.avg_daily_carbs ?? 0} goal={goals.carbs} unit="g" />
                            <GoalProgress label={t('fats')} value={stats.avg_daily_fats ?? 0} goal={goals.fats} unit="g" />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-xl font-semibold text-text-primary mb-4">{t('macroBreakdown')}</h3>
                        <div className="flex items-center justify-center p-4 bg-background rounded-lg min-h-[250px]">
                            <SummaryChart
                                protein={stats.avg_daily_protein ?? 0}
                                carbs={stats.avg_daily_carbs ?? 0}
                                fats={stats.avg_daily_fats ?? 0}
                            />
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="bg-surface p-4 sm:p-8 rounded-xl shadow-2xl border border-gray-700 animate-fade-in">
            <div className="flex items-center mb-6">
                <button onClick={onBack} className="mr-4 p-2 rounded-full hover:bg-gray-700 transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                </button>
                <div>
                    <h2 className="text-3xl font-bold text-primary">{t('statsTitle')}</h2>
                    <p className="text-text-secondary mt-1">{t('statsSubtitle')}</p>
                </div>
            </div>

            {renderContent()}
        </div>
    );
};