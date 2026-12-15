import React, { useMemo, useContext } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { DailyCalorieData } from '../types';
import { Loader } from './Loader';
import { ErrorMessage } from './ErrorMessage';
import { useGoals } from '../i18n/GoalsContext';
import { LocalizationContext } from '../i18n/LocalizationContext';

interface ActivityCalendarProps {
    dailyData: DailyCalorieData[];
    isLoading: boolean;
    error: string | null;
}

const COLORS = {
    fire: '#22c55e', // green-500
    thumbsUp: '#38bdf8', // primary (sky-400)
    warning: '#ef4444', // red-500
};

export const ActivityCalendar: React.FC<ActivityCalendarProps> = ({ dailyData, isLoading, error }) => {
    const { t, language } = useContext(LocalizationContext);
    const { goals } = useGoals();

    const chartData = useMemo(() => {
        // Filter out items with invalid date format
        const validData = dailyData.filter(item => item && item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date));

        if (!validData || validData.length === 0) return [];

        // Sort data by date string ascending, which is safe for YYYY-MM-DD
        const sortedData = [...validData].sort((a, b) => a.date.localeCompare(b.date));
        const recentData = sortedData.slice(-30);

        return recentData.map(item => {
            // Robust date parsing using UTC to prevent timezone issues
            const [year, month, day] = item.date.split('-').map(Number);
            const date = new Date(Date.UTC(year, month - 1, day));
            
            const periodLabel = date.toLocaleDateString(language, { month: 'short', day: 'numeric', timeZone: 'UTC' });
            
            let color = COLORS.thumbsUp;

            if (item.calories !== undefined && goals.calories > 0) {
                const lowerBound = goals.calories * 0.85;
                const upperBound = goals.calories * 1.15;

                if (item.calories >= lowerBound && item.calories <= upperBound) {
                    color = COLORS.fire;
                } else if (item.calories < lowerBound) {
                    color = COLORS.thumbsUp;
                } else { // Over upperBound
                    color = COLORS.warning;
                }
            }

            return {
                date: periodLabel,
                calories: item.calories,
                color,
            };
        });
    }, [dailyData, goals.calories, language]);
    
    if (isLoading) {
        return (
            <div className="flex justify-center items-center min-h-[350px]">
                <Loader />
            </div>
        );
    }

    if (error) {
        return <ErrorMessage message={error} />;
    }
    
    if (chartData.length === 0) {
        return (
            <div className="bg-background p-4 rounded-lg border border-gray-700 min-h-[350px] flex items-center justify-center">
                <p className="text-text-secondary">{t('noData')}</p>
            </div>
        );
    }

    return (
        <div className="bg-background p-4 rounded-lg border border-gray-700 h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={chartData}
                    margin={{
                        top: 20, right: 20, left: -10, bottom: 5,
                    }}
                >
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis dataKey="date" tick={{ fill: '#9CA3AF' }} fontSize={12} interval="preserveStartEnd" />
                    <YAxis tick={{ fill: '#9CA3AF' }} fontSize={12} />
                    <Tooltip 
                        cursor={{fill: '#37415180'}}
                        contentStyle={{ 
                            backgroundColor: '#1F2937',
                            border: '1px solid #4B5563',
                            borderRadius: '0.5rem',
                        }}
                        labelStyle={{ color: '#9CA3AF', fontWeight: 'bold' }}
                        itemStyle={{ color: '#F9FAFB' }}
                        formatter={(value: number) => [`${value.toFixed(0)} kcal`, t('calories')]}
                    />
                    <Bar dataKey="calories" radius={[4, 4, 0, 0]}>
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};
