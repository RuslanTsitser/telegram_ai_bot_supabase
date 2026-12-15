import React, { useState, useContext } from 'react';
import { Reminder, ReminderType } from '../types';
import { LocalizationContext } from '../i18n/LocalizationContext';

interface ReminderCardProps {
    reminder: Reminder;
    onUpdate: (id: string, update: Partial<Reminder>) => void;
    onDelete: (id: string) => void;
}

const ToggleSwitch: React.FC<{ checked: boolean; onChange: (checked: boolean) => void }> = ({ checked, onChange }) => (
    <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary focus:ring-offset-surface
            ${checked ? 'bg-primary' : 'bg-gray-600'}`}
    >
        <span
            className={`inline-block w-4 h-4 transform bg-white rounded-full transition-transform
                ${checked ? 'translate-x-6' : 'translate-x-1'}`}
        />
    </button>
);


export const ReminderCard: React.FC<ReminderCardProps> = ({ reminder, onUpdate, onDelete }) => {
    const { t } = useContext(LocalizationContext);

    const handleToggle = (isEnabled: boolean) => {
        onUpdate(reminder.id, { is_enabled: isEnabled });
    };

    const formatLocalTime = (utcTime: string | null): string => {
        if (!utcTime) return '';
        const [hours, minutes] = utcTime.split(':').map(Number);
        const date = new Date();
        date.setUTCHours(hours, minutes, 0, 0);
        return date.toLocaleTimeString(navigator.language, {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        });
    };

    return (
        <div className="bg-background p-4 rounded-lg border border-gray-700 flex items-center justify-between gap-4">
            <div className="flex-1">
                {reminder.reminder_type === ReminderType.Meal && (
                    <span className="text-lg font-semibold text-text-primary">{formatLocalTime(reminder.reminder_time)}</span>
                )}
                 {reminder.reminder_type === ReminderType.Water && (
                    <span className="text-lg text-text-primary">
                        {t('every')} <span className="font-semibold">{reminder.interval_minutes}</span> {t('minutes')}
                    </span>
                )}
            </div>
            <div className="flex items-center gap-4">
                <ToggleSwitch checked={reminder.is_enabled} onChange={handleToggle} />
                 <button
                    onClick={() => onDelete(reminder.id)}
                    className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-gray-700 rounded-full transition-colors"
                    aria-label={t('deleteReminder')}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                </button>
            </div>
        </div>
    );
};