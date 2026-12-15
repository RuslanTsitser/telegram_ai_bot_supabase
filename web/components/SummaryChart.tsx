import React, { useContext, memo } from 'react';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { LocalizationContext } from '../i18n/LocalizationContext';

interface SummaryChartProps {
    protein: number;
    carbs: number;
    fats: number;
}

const COLORS = {
    protein: '#38BDF8', // primary
    carbs: '#818CF8', // secondary
    fats: '#F59E0B', // amber-500
};

export const SummaryChart: React.FC<SummaryChartProps> = memo(({ protein, carbs, fats }) => {
    const { t } = useContext(LocalizationContext);
    
    const data = [
        { name: t('protein'), value: protein, key: 'protein' },
        { name: t('carbs'), value: carbs, key: 'carbs' },
        { name: t('fats'), value: fats, key: 'fats' },
    ].filter(item => item.value > 0);

    if (data.length === 0) {
        return <div className="text-center text-text-secondary">{t('noMacroData')}</div>;
    }

    return (
        <ResponsiveContainer width="100%" height={200}>
            <PieChart>
                <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    nameKey="name"
                    stroke="none"
                >
                    {data.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[entry.key as keyof typeof COLORS]} />
                    ))}
                </Pie>
                <Tooltip 
                    contentStyle={{ 
                        backgroundColor: '#1F2937', // surface
                        border: '1px solid #4B5563', // gray-600
                        borderRadius: '0.5rem',
                    }}
                    itemStyle={{ color: '#F9FAFB' }}
                    formatter={(value: number, name: string) => [`${value.toFixed(1)}g`, name]}
                />
                <Legend 
                    formatter={(value) => <span style={{ color: '#9CA3AF' }}>{value}</span>}
                />
            </PieChart>
        </ResponsiveContainer>
    );
});