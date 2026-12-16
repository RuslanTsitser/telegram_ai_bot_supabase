import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Button, Cell, IconButton, List, Section } from '@telegram-apps/telegram-ui';
import { useAnalytics } from '../analytics/AnalyticsContext';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { createWaterIntake, deleteWaterIntake, fetchWaterIntakes } from '../services/api';
import { confirmAction, haptic } from '../services/telegram';
import { WaterIntake } from '../types';
import { dayKey, formatDay, formatNumber, formatTime } from '../utils/format';
import { WATER_AMOUNTS } from '../utils/waterCalculator';
import { ErrorMessage, GoalHeader, Loader } from './common';
import { DeleteIcon } from './icons';

const HISTORY_DAYS = 30;

export const Water: React.FC<{ userId: string; goal: number; timezone?: string }> = ({ userId, goal, timezone }) => {
    const { t, language } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();
    const [intakes, setIntakes] = useState<WaterIntake[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        fetchWaterIntakes(userId).then(setIntakes).catch(err => setLoadError(err.message));
    }, [userId]);

    const today = dayKey(new Date(), timezone);
    const { todayIntakes, history } = useMemo(() => {
        const totals = new Map<string, number>();
        const current: WaterIntake[] = [];
        for (const intake of intakes ?? []) {
            const key = dayKey(intake.created_at, timezone);
            if (key === today) current.push(intake);
            else totals.set(key, (totals.get(key) ?? 0) + WATER_AMOUNTS[intake.amount]);
        }
        return {
            todayIntakes: current,
            history: [...totals].sort(([a], [b]) => b.localeCompare(a)).slice(0, HISTORY_DAYS),
        };
    }, [intakes, today, timezone]);

    if (loadError) return <ErrorMessage message={loadError} />;
    if (!intakes) return <Loader />;

    const ml = (value: number) => `${formatNumber(value, language)} ${t('ml')}`;
    const total = todayIntakes.reduce((sum, intake) => sum + WATER_AMOUNTS[intake.amount], 0);

    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        setActionError(null);
        try {
            await action();
            haptic('success');
        } catch (err) {
            haptic('error');
            setActionError(err instanceof Error ? err.message : t('unknownError'));
        } finally {
            setBusy(false);
        }
    };

    const add = (amount: WaterIntake['amount']) => run(async () => {
        const { data } = await createWaterIntake(userId, amount);
        setIntakes(prev => [data, ...(prev ?? [])]);
        logEvent('water_intake_added', { amount });
    });

    const remove = async (intake: WaterIntake) => {
        if (!await confirmAction(t('deleteConfirm'))) return;
        await run(async () => {
            await deleteWaterIntake(intake.id, userId);
            setIntakes(prev => (prev ?? []).filter(i => i.id !== intake.id));
            logEvent('water_intake_deleted', { intake_id: intake.id });
        });
    };

    return (
        <List>
            <Section footer={actionError}>
                <div className="summary">
                    <GoalHeader
                        value={formatNumber(total, language)}
                        goal={`${t('of')} ${ml(goal)}`}
                        percent={total / goal * 100}
                    />
                    <div className="buttons">
                        <Button size="l" stretched disabled={busy} onClick={() => add('glass')}>
                            {t('glass')}, {ml(WATER_AMOUNTS.glass)}
                        </Button>
                        <Button size="l" stretched mode="bezeled" disabled={busy} onClick={() => add('sips')}>
                            {t('sips')}, {ml(WATER_AMOUNTS.sips)}
                        </Button>
                    </div>
                </div>
            </Section>
            {todayIntakes.length > 0 && (
                <Section header={t('today')}>
                    {todayIntakes.map(intake => (
                        <Cell
                            key={intake.id}
                            subtitle={formatTime(intake.created_at, language, timezone)}
                            after={
                                <IconButton
                                    mode="plain" size="m" className="delete" disabled={busy}
                                    aria-label={t('delete')} onClick={() => remove(intake)}
                                >
                                    <DeleteIcon />
                                </IconButton>
                            }
                        >
                            {t(intake.amount)}, {ml(WATER_AMOUNTS[intake.amount])}
                        </Cell>
                    ))}
                </Section>
            )}
            {history.length > 0 && (
                <Section header={t('history')}>
                    {history.map(([day, amount]) => (
                        <Cell key={day} after={ml(amount)}>{formatDay(day, language, timezone)}</Cell>
                    ))}
                </Section>
            )}
        </List>
    );
};
