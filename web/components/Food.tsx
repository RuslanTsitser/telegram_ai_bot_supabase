import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Cell, Progress, Section } from '@telegram-apps/telegram-ui';
import { useAnalytics } from '../analytics/AnalyticsContext';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { deleteFoodAnalysis, fetchAnalysisByMessage, fetchFoodAnalyses } from '../services/api';
import { Analysis, Goals, GroupBy } from '../types';
import { dayKey, formatNumber } from '../utils/format';
import { countDaysInGoal, FIBER_GOAL } from '../utils/nutritionCalculator';
import { GoalHeader, Loader } from './common';
import { FoodDetails } from './FoodDetails';
import { Records } from './Records';

interface FoodProps {
    userId: string;
    active: boolean;
    goals: Goals;
    isProfileComplete: boolean;
    timezone?: string;
    zoneVersion: number;
}

// Кнопка «Исправить» в чате открывает приложение с номером сообщения
const openedMessageId = new URLSearchParams(window.location.search).get('message');

const MACROS = ['protein', 'carbs', 'fats'] as const;

export const Food: React.FC<FoodProps> = ({ userId, active, goals, isProfileComplete, timezone, zoneVersion }) => {
    const { t, language } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();

    const [initialItem, setInitialItem] = useState<Analysis | null>(null);
    const [opening, setOpening] = useState(openedMessageId !== null);

    useEffect(() => {
        if (!openedMessageId) return;
        fetchAnalysisByMessage(openedMessageId)
            .then(setInitialItem)
            // Запись могли удалить: тогда показываем дневник
            .catch(error => console.error(error))
            .finally(() => setOpening(false));
    }, []);

    const load = useCallback(async (groupBy: GroupBy, page: number) => {
        const result = await fetchFoodAnalyses({ telegram_user_id: userId, group_by: groupBy, page });
        return {
            periods: result.grouped_data.map(g => ({ period: g.period, items: g.analyses })),
            page: result.current_page,
            totalPages: result.total_pages,
        };
        // Записи по дням раскладывает сервер, после смены часового пояса нужны новые
    }, [userId, zoneVersion]);

    const renderSummary = (items: Analysis[], groupBy: GroupBy) => {
        // Для недели и месяца показываем среднее по дням, в которых есть записи
        const dailyCalories: Record<string, number> = {};
        for (const item of items) {
            const day = dayKey(item.created_at, timezone);
            dailyCalories[day] = (dailyCalories[day] ?? 0) + Number(item.calories);
        }
        const days = Object.keys(dailyCalories).length;
        const goalDays = countDaysInGoal(dailyCalories, goals.calories, dayKey(new Date(), timezone));
        const perDay = (key: 'calories' | 'fiber' | typeof MACROS[number]) =>
            items.reduce((sum, item) => sum + Number(item[key] ?? 0), 0) / days;
        const calories = perDay('calories');

        return (
            <Section
                header={groupBy === GroupBy.Day ? undefined : t('avgPerDay')}
                footer={isProfileComplete ? undefined : t('fillProfileHint')}
            >
                <div className="summary">
                    <GoalHeader
                        value={formatNumber(calories, language)}
                        goal={`${t('of')} ${formatNumber(goals.calories, language)} ${t('kcal')}`}
                        percent={calories / goals.calories * 100}
                    />
                    <div className="macros">
                        {MACROS.map(key => (
                            <div key={key}>
                                <span className="hint">{t(key)}</span>
                                <span>{formatNumber(perDay(key), language)} / {goals[key]} {t('g')}</span>
                                <Progress value={goals[key] > 0 ? Math.min(perDay(key) / goals[key] * 100, 100) : 0} />
                            </div>
                        ))}
                    </div>
                </div>
                {groupBy === GroupBy.Day && (
                    <Cell after={`${formatNumber(perDay('fiber'), language)} ${t('of')} ${FIBER_GOAL} ${t('g')}`}>{t('fiber')}</Cell>
                )}
                {groupBy !== GroupBy.Day && isProfileComplete && goalDays.total > 0 && (
                    <Cell multiline after={<span className="value">{goalDays.inGoal} {t('of')} {goalDays.total}</span>} subtitle={t('daysInGoalHint')}>{t('daysInGoal')}</Cell>
                )}
            </Section>
        );
    };

    if (opening) return <Loader />;

    return (
        <Records<Analysis>
            type="food"
            active={active}
            timezone={timezone}
            load={load}
            remove={id => deleteFoodAnalysis(id, userId)}
            onRemoved={id => logEvent('analysis_deleted', { analysis_id: id })}
            listTitle={t('meals')}
            emptyTitle={t('noData')}
            emptyHint={t('noDataHint')}
            renderSummary={renderSummary}
            initialItem={initialItem}
            renderDetails={(item, actions) => <FoodDetails key={item.id} item={item} {...actions} />}
        />
    );
};
