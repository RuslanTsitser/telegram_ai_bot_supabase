import React, { useCallback, useContext } from 'react';
import { Cell, Section } from '@telegram-apps/telegram-ui';
import { useAnalytics } from '../analytics/AnalyticsContext';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { deletePhysicalActivity, fetchPhysicalActivities } from '../services/api';
import { GroupBy, PhysicalActivity } from '../types';
import { formatNumber } from '../utils/format';
import { Records } from './Records';

interface ActivitiesProps {
    userId: string;
    active: boolean;
    timezone?: string;
    zoneVersion: number;
}

export const Activities: React.FC<ActivitiesProps> = ({ userId, active, timezone, zoneVersion }) => {
    const { t, language } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();

    const load = useCallback(async (groupBy: GroupBy, page: number) => {
        const result = await fetchPhysicalActivities({ telegram_user_id: userId, group_by: groupBy, page });
        return {
            periods: result.grouped_data.map(g => ({ period: g.period, items: g.activities })),
            page: result.current_page,
            totalPages: result.total_pages,
        };
        // Записи по дням раскладывает сервер, после смены часового пояса нужны новые
    }, [userId, zoneVersion]);

    return (
        <Records<PhysicalActivity>
            type="activity"
            active={active}
            timezone={timezone}
            load={load}
            remove={id => deletePhysicalActivity(id, userId)}
            onRemoved={id => logEvent('activity_deleted', { activity_id: id })}
            listTitle={t('workouts')}
            emptyTitle={t('noActivityData')}
            emptyHint={t('noActivityDataHint')}
            renderSummary={items => (
                <Section>
                    <Cell after={`${formatNumber(items.reduce((sum, item) => sum + Number(item.calories), 0), language)} ${t('kcal')}`}>
                        {t('caloriesBurned')}
                    </Cell>
                </Section>
            )}
        />
    );
};
