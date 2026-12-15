
import React, { useContext, memo } from 'react';
import { Analysis } from '../types';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { Photo } from './Photo';

interface AnalysisCardProps {
    analysis: Analysis;
    onDelete: (id: string) => void;
    timezone?: string;
}

const NutritionScoreBadge: React.FC<{ score: number }> = memo(({ score }) => {
    const { t } = useContext(LocalizationContext);
    const getColor = () => {
        if (score >= 7) return 'bg-green-500 text-green-900';
        if (score >= 4) return 'bg-yellow-500 text-yellow-900';
        return 'bg-red-500 text-red-900';
    };

    return (
        <div className={`px-3 py-1 text-sm font-bold rounded-full ${getColor()}`}>
            {t('score')}: {score.toFixed(1)}
        </div>
    );
});
NutritionScoreBadge.displayName = 'NutritionScoreBadge';

export const AnalysisCard: React.FC<AnalysisCardProps> = memo(({ analysis, onDelete, timezone }) => {
    const { t, language } = useContext(LocalizationContext);
    const createdAtDate = new Date(analysis.created_at).toLocaleString(language, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: timezone // Explicitly use profile timezone if provided
    });

    return (
        <div className="bg-background rounded-lg border border-gray-700 hover:border-primary transition-all duration-300 overflow-hidden">
            {analysis.has_image && <Photo id={analysis.id} type="food" alt={analysis.description} />}
            <div className="relative p-4">
                <button
                    onClick={() => onDelete(analysis.id)}
                    className="absolute top-4 right-4 p-1.5 text-gray-500 hover:text-red-400 hover:bg-gray-700 rounded-full transition-colors z-10"
                    aria-label={t('deleteAnalysis')}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                </button>

                <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4">
                    <div className="flex-1">
                        <div className="flex items-start justify-between gap-4 mb-2 pr-8">
                            <h3 className="text-lg font-semibold text-text-primary flex-1">{analysis.description}</h3>
                            <div className="hidden sm:block flex-shrink-0">
                                <NutritionScoreBadge score={analysis.nutrition_score} />
                            </div>
                        </div>
                        
                        <p className="text-sm text-text-secondary italic mb-3">"{analysis.recommendation}"</p>
                        
                        <div className="sm:hidden mb-3 flex justify-end">
                            <NutritionScoreBadge score={analysis.nutrition_score} />
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-sm">
                            <div className="flex justify-between sm:block"><span className="text-text-secondary">{t('calories')}:</span> <span className="font-medium text-text-primary">{analysis.calories.toFixed(0)} kcal</span></div>
                            <div className="flex justify-between sm:block"><span className="text-text-secondary">{t('protein')}:</span> <span className="font-medium text-text-primary">{analysis.protein.toFixed(1)} g</span></div>
                            <div className="flex justify-between sm:block"><span className="text-text-secondary">{t('carbs')}:</span> <span className="font-medium text-text-primary">{analysis.carbs.toFixed(1)} g</span></div>
                            <div className="flex justify-between sm:block"><span className="text-text-secondary">{t('fats')}:</span> <span className="font-medium text-text-primary">{analysis.fats.toFixed(1)} g</span></div>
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
AnalysisCard.displayName = 'AnalysisCard';
