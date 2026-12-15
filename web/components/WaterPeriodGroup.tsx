import React, { useState, useContext, memo } from 'react';
import { GroupedWaterData, GroupBy, WaterIntake } from '../types';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { StatCard } from './StatCard';
import { WATER_AMOUNTS } from '../utils/waterCalculator';


const formatPeriod = (period: string, groupBy: GroupBy, language: string): string => {
    if (groupBy === GroupBy.Month) {
        // Expected YYYY-MM
        const parts = period.split('-');
        if (parts.length < 2) return period;
        const year = parseInt(parts[0]);
        const month = parseInt(parts[1]);
        const date = new Date(Date.UTC(year, month - 1, 1));
        return date.toLocaleDateString(language, { month: 'long', year: 'numeric', timeZone: 'UTC' });
    }
    
    if (groupBy === GroupBy.Week) {
        // Expected YYYY-WXX
        const parts = period.split('-W');
        if (parts.length < 2) return period;
        const year = parts[0];
        const weekStr = parts[1];
        return language.startsWith('ru') 
            ? `Неделя ${weekStr}, ${year}` 
            : `Week ${weekStr}, ${year}`;
    }

    // Default or Day: YYYY-MM-DD
    const date = new Date(`${period}T00:00:00Z`);
    if (isNaN(date.getTime())) return period;
    
    return date.toLocaleDateString(language, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};


interface WaterPeriodGroupProps {
    group: GroupedWaterData;
    groupBy: GroupBy;
    onDeleteIntake: (intake: WaterIntake) => void;
}

export const WaterPeriodGroup: React.FC<WaterPeriodGroupProps> = memo(({ group, groupBy, onDeleteIntake }) => {
    const { t, language } = useContext(LocalizationContext);
    const [isOpen, setIsOpen] = useState(true);

    const formattedPeriod = formatPeriod(group.period, groupBy, language);

    const getDaysInPeriod = () => {
        if (groupBy === GroupBy.Week) return 7;
        if (groupBy === GroupBy.Month) {
            // Expected YYYY-MM
            const parts = group.period.split('-');
            if (parts.length < 2) return 30;
            const year = parseInt(parts[0]);
            const month = parseInt(parts[1]);
            return new Date(Date.UTC(year, month, 0)).getUTCDate();
        }
        return 1;
    };

    const avgDailyWater = group.summary.totalMl / getDaysInPeriod();

    return (
        <div className="bg-background rounded-lg border border-gray-700 overflow-hidden">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex justify-between items-center p-4 bg-gray-800 hover:bg-gray-700 transition-colors text-left"
                aria-expanded={isOpen}
            >
                <h3 className="font-semibold text-lg text-text-primary">{formattedPeriod}</h3>
                <div className="flex items-center gap-4">
                     <span className="text-sm font-medium text-primary">
                        {group.summary.totalMl.toFixed(0)} ml
                    </span>
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className={`h-5 w-5 text-text-secondary transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
                        viewBox="0 0 20 20"
                        fill="currentColor"
                    >
                        <path
                            fillRule="evenodd"
                            d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                            clipRule="evenodd"
                        />
                    </svg>
                </div>
            </button>

            {isOpen && (
                <div className="p-4 space-y-4 animate-fade-in">
                    <div className="grid grid-cols-2 gap-4">
                        <StatCard label={t('totalWater')} value={group.summary.totalMl.toFixed(0)} unit="ml" />
                        {groupBy !== GroupBy.Day && (
                            <StatCard label={t('avgDailyWaterPeriod')} value={avgDailyWater.toFixed(0)} unit="ml" />
                        )}
                    </div>

                    <div className="space-y-2">
                        {group.intakes.map(intake => (
                             <div key={intake.id} className="flex items-center justify-between text-sm py-2 border-b border-gray-700 last:border-b-0">
                                <div className="flex items-center gap-3">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-accent flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                                        <path d="M10 3.522c-3.324 4.43-6.5 8.163-6.5 10.956C3.5 17.306 6.39 20 10 20s6.5-2.694 6.5-5.522C16.5 11.685 13.324 7.952 10 3.522z" />
                                    </svg>
                                    <span className="font-medium text-text-primary">
                                        {intake.amount === 'glass' ? t('waterGlass') : t('waterSips')}
                                    </span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-text-secondary text-right">
                                        {new Date(intake.created_at).toLocaleTimeString(language, {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                            hour12: false
                                        })}
                                    </span>
                                    <button
                                        onClick={() => onDeleteIntake(intake)}
                                        className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-gray-800 rounded-full transition-colors"
                                        aria-label={t('deleteIntake')}
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
});