import React, { useContext, memo } from 'react';
import { GroupedData, GroupBy } from '../types';
import { TrendChart } from './TrendChart';
import { ScoreTrendChart } from './ScoreTrendChart';
import { LocalizationContext } from '../i18n/LocalizationContext';

interface OverviewProps {
    groups: GroupedData[];
    groupBy: GroupBy;
}

export const Overview: React.FC<OverviewProps> = memo(({ groups, groupBy }) => {
    const { t } = useContext(LocalizationContext);

    return (
        <div className="bg-surface p-4 sm:p-6 rounded-xl shadow-2xl border border-gray-700 space-y-8 animate-fade-in">
            <div>
                <h2 className="text-2xl font-bold text-primary">{t('pageOverview')}</h2>
                <p className="text-text-secondary">{t('pageOverviewSubtitle', { count: groups.length })}</p>
            </div>
            
             <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                 <div>
                    <h3 className="text-xl font-semibold text-text-primary mb-4">{t('calorieTrend')}</h3>
                    <div className="p-4 bg-background rounded-lg">
                        <TrendChart data={groups} groupBy={groupBy} />
                    </div>
                </div>
                 <div>
                    <h3 className="text-xl font-semibold text-text-primary mb-4">{t('scoreTrend')}</h3>
                    <div className="p-4 bg-background rounded-lg">
                        <ScoreTrendChart data={groups} groupBy={groupBy} />
                    </div>
                </div>
            </div>
        </div>
    );
});