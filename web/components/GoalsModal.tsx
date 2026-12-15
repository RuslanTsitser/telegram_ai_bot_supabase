
import React, { useState, useContext } from 'react';
import { GoalsContext } from '../i18n/GoalsContext';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { Goals } from '../types';

interface GoalsModalProps {
    onClose: () => void;
}

export const GoalsModal: React.FC<GoalsModalProps> = ({ onClose }) => {
    const { goals, setGoals } = useContext(GoalsContext);
    const { t } = useContext(LocalizationContext);
    const [localGoals, setLocalGoals] = useState<Goals>(goals);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setLocalGoals(prev => ({ ...prev, [name]: Number(value) || 0 }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setGoals(localGoals);
        onClose();
    };

    return (
        <div 
            className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50 animate-fade-in"
            onClick={onClose}
        >
            <div 
                className="bg-surface rounded-xl shadow-2xl p-6 w-full max-w-md border border-gray-700"
                onClick={e => e.stopPropagation()} // Prevent closing when clicking inside modal
            >
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-2xl font-bold text-primary">{t('goalsTitle')}</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-white">&times;</button>
                </div>
                <p className="text-text-secondary mb-6">{t('goalsSubtitle')}</p>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="calories" className="block text-sm font-medium text-text-secondary mb-1">{t('calorieGoal')}</label>
                        <input
                            type="number"
                            name="calories"
                            id="calories"
                            value={localGoals.calories}
                            onChange={handleChange}
                            className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                     <div>
                        <label htmlFor="protein" className="block text-sm font-medium text-text-secondary mb-1">{t('proteinGoal')}</label>
                        <input
                            type="number"
                            name="protein"
                            id="protein"
                            value={localGoals.protein}
                            onChange={handleChange}
                            className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                     <div>
                        <label htmlFor="carbs" className="block text-sm font-medium text-text-secondary mb-1">{t('carbGoal')}</label>
                        <input
                            type="number"
                            name="carbs"
                            id="carbs"
                            value={localGoals.carbs}
                            onChange={handleChange}
                            className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                     <div>
                        <label htmlFor="fats" className="block text-sm font-medium text-text-secondary mb-1">{t('fatGoal')}</label>
                        <input
                            type="number"
                            name="fats"
                            id="fats"
                            value={localGoals.fats}
                            onChange={handleChange}
                            className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div className="flex justify-end space-x-4 pt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-600 rounded-md text-sm font-medium text-text-primary hover:bg-gray-700 transition-colors">
                            {t('close')}
                        </button>
                        <button type="submit" className="px-4 py-2 bg-primary rounded-md text-sm font-bold text-background hover:opacity-90 transition-opacity">
                            {t('saveGoals')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
