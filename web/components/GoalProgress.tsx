import React, { memo } from 'react';

interface GoalProgressProps {
    label: string;
    value: number;
    goal: number;
    unit: string;
}

export const GoalProgress: React.FC<GoalProgressProps> = memo(({ label, value, goal, unit }) => {
    const percentage = goal > 0 ? (value / goal) * 100 : 0;
    const displayPercentage = Math.min(percentage, 100); // Cap visual bar at 100% to prevent overflow

    const getBarColor = () => {
        if (percentage >= 85 && percentage <= 115) return 'bg-green-500';
        if (percentage < 40 || percentage > 150) return 'bg-red-500';
        return 'bg-yellow-500';
    };

    return (
        <div>
            <div className="flex justify-between items-baseline mb-1 text-sm">
                <span className="font-medium text-text-secondary">{label}</span>
                <span className="font-semibold text-text-primary">
                    {value.toFixed(0)} / <span className="text-text-secondary">{goal} {unit}</span>
                </span>
            </div>
            <div className="w-full bg-background rounded-full h-2.5 border border-gray-700">
                <div
                    className={`h-2.5 rounded-full transition-all duration-500 ${getBarColor()}`}
                    style={{ width: `${displayPercentage}%` }}
                ></div>
            </div>
        </div>
    );
});