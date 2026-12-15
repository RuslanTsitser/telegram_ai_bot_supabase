import React, { useContext, useMemo, memo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { GroupedData, GroupBy } from '../types';
import { LocalizationContext } from '../i18n/LocalizationContext';

interface ScoreTrendChartProps {
    data: GroupedData[];
    groupBy: GroupBy;
}

export const ScoreTrendChart: React.FC<ScoreTrendChartProps> = memo(({ data, groupBy }) => {
    const { t, language } = useContext(LocalizationContext);

    const chartData = useMemo(() => data.map(group => {
        const date = new Date(`${group.period}T00:00:00Z`);
        let periodLabel: string;

        if (isNaN(date.getTime())) {
            periodLabel = group.period;
        } else {
            switch (groupBy) {
                case GroupBy.Month:
                    periodLabel = date.toLocaleDateString(language, { month: 'short', year: '2-digit', timeZone: 'UTC' });
                    break;
                case GroupBy.Week:
                case GroupBy.Day:
                default:
                    periodLabel = date.toLocaleDateString(language, { month: 'short', day: 'numeric', timeZone: 'UTC' });
                    break;
            }
        }
        
        return {
            period: periodLabel,
            [t('avgScore')]: parseFloat(group.summary.averageNutritionScore.toFixed(2)),
        }
    }).reverse(), [data, t, language, groupBy]); // API returns newest first, so reverse for chronological order

    return (
        <ResponsiveContainer width="100%" height={300}>
            <LineChart
                data={chartData}
                margin={{
                    top: 5, right: 20, left: -10, bottom: 5,
                }}
            >
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="period" tick={{ fill: '#9CA3AF' }} fontSize={12} interval="preserveStartEnd" />
                <YAxis tick={{ fill: '#9CA3AF' }} fontSize={12} domain={[0, 10]} />
                <Tooltip 
                    cursor={{fill: '#37415180'}}
                    contentStyle={{ 
                        backgroundColor: '#1F2937',
                        border: '1px solid #4B5563',
                        borderRadius: '0.5rem',
                    }}
                    labelStyle={{ color: '#9CA3AF', fontWeight: 'bold' }}
                    itemStyle={{ color: '#F9FAFB' }}
                />
                <Legend wrapperStyle={{ color: '#9CA3AF', paddingTop: '10px' }} />
                <Line type="monotone" dataKey={t('avgScore')} stroke="#818CF8" strokeWidth={2} activeDot={{ r: 8 }} />
            </LineChart>
        </ResponsiveContainer>
    );
});
