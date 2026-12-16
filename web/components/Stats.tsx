import React, { useContext, useEffect, useState } from 'react';
import { Cell, List, Section } from '@telegram-apps/telegram-ui';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { fetchUserStats } from '../services/api';
import { Goals, UserStats } from '../types';
import { dayKey, formatNumber } from '../utils/format';
import { countDaysInGoal } from '../utils/nutritionCalculator';
import { ErrorMessage, Loader } from './common';

interface StatsProps {
    userId: string;
    goals: Goals;
    isProfileComplete: boolean;
    timezone?: string;
}

export const Stats: React.FC<StatsProps> = ({ userId, goals, isProfileComplete, timezone }) => {
    const { t, language } = useContext(LocalizationContext);
    const [stats, setStats] = useState<UserStats | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchUserStats(userId).then(setStats).catch(err => setError(err.message));
    }, [userId]);

    if (error) return <ErrorMessage message={error} />;
    if (!stats) return <Loader />;

    const number = (value: number | null, digits = 0) => value === null ? '—' : formatNumber(value, language, digits);
    const average = (value: number | null, goal: number, unit: string) =>
        `${number(value)} / ${number(goal)} ${unit}`;

    const goalDays = countDaysInGoal(stats.daily_calories, goals.calories, dayKey(new Date(), timezone));

    return (
        <List>
            <Section header={t('streak')}>
                <Cell after={number(stats.current_streak)}>{t('currentStreak')}</Cell>
                <Cell after={number(stats.longest_streak)}>{t('longestStreak')}</Cell>
                <Cell after={number(stats.active_days)}>{t('activeDays')}</Cell>
            </Section>
            <Section header={t('avgPerDay')} footer={t('statsHint')}>
                <Cell after={average(stats.avg_daily_calories, goals.calories, t('kcal'))}>{t('calories')}</Cell>
                <Cell after={average(stats.avg_daily_protein, goals.protein, t('g'))}>{t('protein')}</Cell>
                <Cell after={average(stats.avg_daily_carbs, goals.carbs, t('g'))}>{t('carbs')}</Cell>
                <Cell after={average(stats.avg_daily_fats, goals.fats, t('g'))}>{t('fats')}</Cell>
                <Cell after={average(stats.avg_daily_water, goals.waterGoal, t('ml'))}>{t('water')}</Cell>
            </Section>
            <Section header={t('allTime')}>
                <Cell after={number(stats.total_analyses)}>{t('totalMeals')}</Cell>
                {isProfileComplete && goalDays.total > 0 && (
                    <Cell multiline after={<span className="value">{goalDays.inGoal} {t('of')} {goalDays.total}</span>} subtitle={t('daysInGoalHint')}>{t('daysInGoal')}</Cell>
                )}
            </Section>
        </List>
    );
};
