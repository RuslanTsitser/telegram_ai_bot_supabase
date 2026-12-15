import React, { useContext, memo } from 'react';
import { GroupBy, FetchParams } from '../types';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { useAnalytics } from '../analytics/AnalyticsContext';

interface ControlPanelProps {
    params: FetchParams;
    setParams: React.Dispatch<React.SetStateAction<FetchParams>>;
}

export const ControlPanel: React.FC<ControlPanelProps> = memo(({ params, setParams }) => {
    const { t } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();
    
    const handleGroupByChange = (groupBy: GroupBy) => {
        setParams(prev => ({ ...prev, group_by: groupBy, page: 1 }));
        logEvent('group_by_changed', { group_by: groupBy });
    };
    
    const groupByOptions = {
        [GroupBy.Day]: t('day'),
        [GroupBy.Week]: t('week'),
        [GroupBy.Month]: t('month'),
    };

    return (
        <div className="flex bg-surface border border-gray-600 rounded-md p-1 max-w-sm mx-auto">
            {Object.values(GroupBy).map((group) => (
                <button
                    key={group}
                    type="button"
                    onClick={() => handleGroupByChange(group)}
                    className={`w-full text-sm py-1.5 rounded-md transition-colors capitalize ${params.group_by === group ? 'bg-primary text-background font-semibold' : 'text-text-secondary hover:bg-gray-700'}`}
                >
                    {groupByOptions[group]}
                </button>
            ))}
        </div>
    );
});