import React, { useContext, useEffect, useState } from 'react';
import { Button, Cell, IconButton, List, Section, Switch } from '@telegram-apps/telegram-ui';
import { useAnalytics } from '../analytics/AnalyticsContext';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { createReminder, deleteReminder, fetchReminders, updateReminder } from '../services/api';
import { confirmAction, haptic } from '../services/telegram';
import { Reminder, ReminderType } from '../types';
import { ErrorMessage, Loader } from './common';
import { DeleteIcon } from './icons';

const pad = (value: number) => String(value).padStart(2, '0');

// Сервер хранит время в UTC
const localToUtc = (time: string): string => {
    const [hours, minutes] = time.split(':').map(Number);
    const date = new Date();
    date.setHours(hours, minutes, 0, 0);
    return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
};

const utcToLocal = (time: string | null): string => {
    if (!time) return '';
    const [hours, minutes] = time.split(':').map(Number);
    const date = new Date();
    date.setUTCHours(hours, minutes, 0, 0);
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const INTERVALS = [30, 60, 90, 120, 180, 240];

export const Reminders: React.FC<{ userId: string }> = ({ userId }) => {
    const { t } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();
    const [reminders, setReminders] = useState<Reminder[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [time, setTime] = useState('12:00');
    const [interval, setInterval] = useState(60);

    useEffect(() => {
        fetchReminders(userId).then(setReminders).catch(err => setLoadError(err.message));
    }, [userId]);

    if (loadError) return <ErrorMessage message={loadError} />;
    if (!reminders) return <Loader />;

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

    const add = (type: ReminderType) => run(async () => {
        const created = await createReminder(userId, {
            reminder_type: type,
            is_enabled: true,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
            ...(type === ReminderType.Meal ? { reminder_time: localToUtc(time) } : { interval_minutes: interval }),
        });
        setReminders(prev => [...(prev ?? []), created]);
        logEvent('reminder_created', { type });
    });

    const toggle = (reminder: Reminder) => run(async () => {
        const is_enabled = !reminder.is_enabled;
        const updated = await updateReminder(reminder.id, userId, { is_enabled });
        setReminders(prev => (prev ?? []).map(r => r.id === reminder.id ? updated : r));
        logEvent('reminder_updated', { reminder_id: reminder.id, is_enabled });
    });

    const remove = async (reminder: Reminder) => {
        if (!await confirmAction(t('deleteConfirm'))) return;
        await run(async () => {
            await deleteReminder(reminder.id, userId);
            setReminders(prev => (prev ?? []).filter(r => r.id !== reminder.id));
            logEvent('reminder_deleted', { reminder_id: reminder.id, type: reminder.reminder_type });
        });
    };

    const every = (minutes: number | null) => `${t('every')} ${minutes} ${t('minutes')}`;

    const renderSection = (type: ReminderType, header: string, field: React.ReactNode) => {
        const title = (r: Reminder) => type === ReminderType.Meal ? utcToLocal(r.reminder_time) : every(r.interval_minutes);
        return (
            <Section header={header}>
                {reminders
                    .filter(r => r.reminder_type === type)
                    .sort((a, b) => title(a).localeCompare(title(b), undefined, { numeric: true }))
                    .map(r => (
                        <Cell
                            key={r.id}
                            after={
                                <div className="controls">
                                    <IconButton
                                        mode="plain" size="m" className="delete" disabled={busy}
                                        aria-label={`${t('delete')}: ${title(r)}`} onClick={() => remove(r)}
                                    >
                                        <DeleteIcon />
                                    </IconButton>
                                    <Switch checked={r.is_enabled} disabled={busy} aria-label={title(r)} onChange={() => toggle(r)} />
                                </div>
                            }
                        >
                            {title(r)}
                        </Cell>
                    ))}
                <Cell after={<Button size="s" mode="bezeled" disabled={busy} onClick={() => add(type)}>{t('add')}</Button>}>
                    {field}
                </Cell>
            </Section>
        );
    };

    return (
        <List>
            {actionError && <p className="error" role="alert">{actionError}</p>}
            {renderSection(ReminderType.Meal, t('meals'), (
                <input
                    className="field start" type="time" required aria-label={t('reminderTime')}
                    value={time} onChange={e => e.target.value && setTime(e.target.value)}
                />
            ))}
            {renderSection(ReminderType.Water, t('water'), (
                <select
                    className="field start" aria-label={t('reminderInterval')}
                    value={interval} onChange={e => setInterval(Number(e.target.value))}
                >
                    {INTERVALS.map(minutes => <option key={minutes} value={minutes}>{every(minutes)}</option>)}
                </select>
            ))}
        </List>
    );
};
