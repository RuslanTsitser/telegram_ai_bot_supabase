import React, { useCallback, useContext } from 'react';
import { Cell, Progress, Section } from '@telegram-apps/telegram-ui';
import { useAnalytics } from '../analytics/AnalyticsContext';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { deleteFoodAnalysis, fetchFoodAnalyses } from '../services/api';
import { Analysis, Goals, GroupBy } from '../types';
import { dayKey, formatNumber } from '../utils/format';
import { GoalHeader } from './common';
import { Records } from './Records';

interface FoodProps {
    userId: string;
    active: boolean;
    goals: Goals;
    isProfileComplete: boolean;
    timezone?: string;
}

const MACROS = ['protein', 'carbs', 'fats'] as const;

export const Food: React.FC<FoodProps> = ({ userId, active, goals, isProfileComplete, timezone }) => {
    const { t, language } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();

    const load = useCallback(async (groupBy: GroupBy, page: number) => {
        const result = await fetchFoodAnalyses({ telegram_user_id: userId, group_by: groupBy, page, timezone });
        return {
            periods: result.grouped_data.map(g => ({ period: g.period, items: g.analyses })),
            page: result.current_page,
            totalPages: result.total_pages,
        };
    }, [userId, timezone]);

    const renderSummary = (items: Analysis[], groupBy: GroupBy) => {
        // Для недели и месяца показываем среднее по дням, в которых есть записи
        const days = new Set(items.map(item => dayKey(item.created_at, timezone))).size;
        const perDay = (key: 'calories' | typeof MACROS[number]) =>
            items.reduce((sum, item) => sum + Number(item[key]), 0) / days;
        const score = items.reduce((sum, item) => sum + Number(item.nutrition_score), 0) / items.length;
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
                <Cell after={`${formatNumber(score, language, 1)} / 10`}>{t('avgScore')}</Cell>
            </Section>
        );
    };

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
            renderDetails={item => [
                ...MACROS.map(key => (
                    <Cell key={key} after={`${formatNumber(Number(item[key]), language, 1)} ${t('g')}`}>{t(key)}</Cell>
                )),
                <Cell key="mass" after={`${formatNumber(Number(item.mass), language)} ${t('g')}`}>{t('mass')}</Cell>,
                <Cell key="score" after={`${formatNumber(Number(item.nutrition_score), language, 1)} / 10`}>{t('score')}</Cell>,
            ]}
        />
    );
};
