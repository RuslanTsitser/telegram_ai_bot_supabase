import React from 'react';

interface WaterGoalProgressProps {
    currentAmount: number;
    goalAmount: number;
}

export const WaterGoalProgress: React.FC<WaterGoalProgressProps> = ({ currentAmount, goalAmount }) => {
    const percentage = goalAmount > 0 ? (currentAmount / goalAmount) * 100 : 0;
    const displayPercentage = Math.min(percentage, 100);

    return (
        <div className="bg-background p-4 rounded-lg border border-gray-600">
            <div className="flex justify-between items-baseline mb-2">
                <span className="font-semibold text-text-primary text-lg">
                    {currentAmount}ml
                </span>
                <span className="text-sm text-text-secondary">
                    / {goalAmount}ml
                </span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-3">
                <div
                    className="bg-gradient-to-r from-secondary to-primary h-3 rounded-full transition-all duration-500"
                    style={{ width: `${displayPercentage}%` }}
                ></div>
            </div>
        </div>
    );
};