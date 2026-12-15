import React, { memo } from 'react';

interface StatCardProps {
    label: string;
    value: string;
    unit?: string;
}

export const StatCard: React.FC<StatCardProps> = memo(({ label, value, unit }) => {
    return (
        <div className="bg-background p-3 rounded-lg text-center border border-gray-700">
            <p className="text-sm text-text-secondary">{label}</p>
            <p className="text-xl font-bold text-text-primary">
                {value}
                {unit && <span className="text-sm font-normal text-text-secondary ml-1">{unit}</span>}
            </p>
        </div>
    );
});