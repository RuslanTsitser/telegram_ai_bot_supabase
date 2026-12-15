import React, { useState, useContext, FormEvent } from 'react';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { Reminder, ReminderType } from '../types';

interface AddReminderModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdd: (reminder: Partial<Reminder>) => void;
    type: ReminderType;
}

export const AddReminderModal: React.FC<AddReminderModalProps> = ({ isOpen, onClose, onAdd, type }) => {
    const { t } = useContext(LocalizationContext);
    const [time, setTime] = useState(() => {
        const now = new Date();
        const hours = now.getHours().toString().padStart(2, '0');
        const minutes = now.getMinutes().toString().padStart(2, '0');
        return `${hours}:${minutes}`;
    });
    const [interval, setInterval] = useState(60);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        const newReminder: Partial<Reminder> = {
            reminder_type: type,
            is_enabled: true,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        };

        if (type === ReminderType.Meal) {
            const [hours, minutes] = time.split(':').map(Number);
            const localDate = new Date();
            localDate.setHours(hours, minutes, 0, 0);

            const utcHours = localDate.getUTCHours().toString().padStart(2, '0');
            const utcMinutes = localDate.getUTCMinutes().toString().padStart(2, '0');
            
            newReminder.reminder_time = `${utcHours}:${utcMinutes}`;
        } else {
            newReminder.interval_minutes = interval;
        }
        
        onAdd(newReminder);
        // Parent component will handle closing the modal on success
        setIsSubmitting(false);
    };

    if (!isOpen) return null;

    const title = type === ReminderType.Meal ? t('addMealReminder') : t('addWaterReminder');
    const label = type === ReminderType.Meal ? t('reminderTime') : t('reminderInterval');

    return (
        <div
            className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50 animate-fade-in"
            onClick={onClose}
        >
            <div
                className="bg-surface rounded-xl shadow-2xl p-6 w-full max-w-sm border border-gray-700"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold text-primary">{title}</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-white text-3xl leading-none">&times;</button>
                </div>
                
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label htmlFor="reminderValue" className="block text-sm font-medium text-text-secondary mb-1">{label}</label>
                        {type === ReminderType.Meal ? (
                            <input
                                type="time"
                                id="reminderValue"
                                value={time}
                                onChange={e => setTime(e.target.value)}
                                required
                                className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                        ) : (
                             <input
                                type="number"
                                id="reminderValue"
                                value={interval}
                                onChange={e => setInterval(Number(e.target.value))}
                                required
                                min="15"
                                max="1440"
                                step="5"
                                className="w-full bg-background border border-gray-600 rounded-md py-2 px-3 text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                        )}
                    </div>

                    <div className="flex justify-end space-x-4 pt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-600 rounded-md text-sm font-medium text-text-primary hover:bg-gray-700 transition-colors">
                            {t('cancel')}
                        </button>
                        <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-primary rounded-md text-sm font-bold text-background hover:opacity-90 transition-opacity disabled:opacity-50">
                            {isSubmitting ? t('saving') : t('add')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};