import React, { useState, useEffect, useContext, useCallback } from 'react';
import { Reminder, ReminderType } from '../types';
import { fetchReminders, createReminder, updateReminder, deleteReminder } from '../services/api';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { Loader } from './Loader';
import { ErrorMessage } from './ErrorMessage';
import { AddReminderModal } from './AddReminderModal';
import { ReminderCard } from './ReminderCard';
import { DeleteConfirmationModal } from './DeleteConfirmationModal';
import { useAnalytics } from '../analytics/AnalyticsContext';

interface RemindersProps {
    telegramUserId: string;
    onBack: () => void;
}

export const Reminders: React.FC<RemindersProps> = ({ telegramUserId, onBack }) => {
    const { t } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();
    const [reminders, setReminders] = useState<Reminder[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [addModalType, setAddModalType] = useState<ReminderType>(ReminderType.Meal);
    
    const [reminderToDelete, setReminderToDelete] = useState<Reminder | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const loadReminders = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await fetchReminders(telegramUserId);
            setReminders(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : t('fetchRemindersError'));
        } finally {
            setLoading(false);
        }
    }, [telegramUserId, t]);

    useEffect(() => {
        loadReminders();
    }, [loadReminders]);

    const showSuccessMessage = (message: string) => {
        setSuccessMessage(message);
        setTimeout(() => setSuccessMessage(null), 3000);
    };

    const handleAddReminder = async (newReminder: Partial<Reminder>) => {
        try {
            const created = await createReminder(telegramUserId, newReminder);
            setReminders(prev => [...prev, created].sort((a,b) => (a.reminder_time || '').localeCompare(b.reminder_time || '')));
            logEvent('reminder_created', { type: newReminder.reminder_type });
            showSuccessMessage(t('reminderSavedSuccess'));
            setIsAddModalOpen(false);
        } catch (err) {
            setError(err instanceof Error ? err.message : t('reminderCreateError'));
        }
    };

    const handleUpdateReminder = async (id: string, updateData: Partial<Reminder>) => {
        try {
            const updated = await updateReminder(id, telegramUserId, updateData);
            setReminders(prev => prev.map(r => r.id === id ? updated : r));
            logEvent('reminder_updated', { reminder_id: id, is_enabled: updateData.is_enabled });
        } catch (err) {
            setError(err instanceof Error ? err.message : t('reminderUpdateError'));
            // Revert optimistic UI update if API call fails
            loadReminders();
        }
    };
    
    const handleConfirmDelete = async () => {
        if (!reminderToDelete) return;
        
        setIsDeleting(true);
        setError(null);
        try {
            await deleteReminder(reminderToDelete.id, telegramUserId);
            setReminders(prev => prev.filter(r => r.id !== reminderToDelete.id));
            logEvent('reminder_deleted', { reminder_id: reminderToDelete.id, type: reminderToDelete.reminder_type });
            showSuccessMessage(t('reminderDeletedSuccess'));
            setReminderToDelete(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : t('reminderDeleteError'));
        } finally {
            setIsDeleting(false);
        }
    };

    const openAddModal = (type: ReminderType) => {
        setAddModalType(type);
        setIsAddModalOpen(true);
    };

    const mealReminders = reminders.filter(r => r.reminder_type === ReminderType.Meal);
    const waterReminders = reminders.filter(r => r.reminder_type === ReminderType.Water);

    const getReminderDescription = () => {
        if (!reminderToDelete) return '';
        if (reminderToDelete.reminder_type === ReminderType.Meal) {
            return `${t('mealReminders')} at <span class="font-bold text-text-primary">${reminderToDelete.reminder_time}</span>`;
        } else {
            return `${t('waterReminders')} ${t('every').toLowerCase()} <span class="font-bold text-text-primary">${reminderToDelete.interval_minutes} ${t('minutes').toLowerCase()}</span>`;
        }
    };

    return (
        <div className="bg-surface p-4 sm:p-8 rounded-xl shadow-2xl border border-gray-700 animate-fade-in">
             <div className="flex items-center mb-6">
                <button onClick={onBack} className="mr-4 p-2 rounded-full hover:bg-gray-700 transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                </button>
                <div>
                    <h2 className="text-3xl font-bold text-primary">{t('remindersTitle')}</h2>
                    <p className="text-text-secondary mt-1">{t('remindersSubtitle')}</p>
                </div>
            </div>

            {error && <ErrorMessage message={error} />}
            {successMessage && (
                 <div className="bg-green-900/50 border border-green-700 text-green-300 px-4 py-3 rounded-lg relative text-center mb-4" role="alert">
                    {successMessage}
                </div>
            )}
            
            {loading ? <Loader /> : (
                <div className="space-y-8">
                    {/* Meal Reminders */}
                    <div>
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-semibold text-secondary">{t('mealReminders')}</h3>
                            <button onClick={() => openAddModal(ReminderType.Meal)} className="text-sm bg-primary text-background font-bold py-1.5 px-3 rounded-md hover:opacity-90 transition-opacity">
                                {t('add')} +
                            </button>
                        </div>
                        {mealReminders.length > 0 ? (
                            <div className="space-y-3">
                                {mealReminders.map(r => (
                                    <ReminderCard key={r.id} reminder={r} onUpdate={handleUpdateReminder} onDelete={() => setReminderToDelete(r)} />
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-6 px-4 bg-background rounded-lg border border-gray-700">
                                <p className="text-text-secondary">{t('noReminders')}</p>
                                <p className="text-sm text-gray-500">{t('noRemindersHint')}</p>
                            </div>
                        )}
                    </div>
                    
                    {/* Water Reminders */}
                    <div>
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-semibold text-accent">{t('waterReminders')}</h3>
                             <button onClick={() => openAddModal(ReminderType.Water)} className="text-sm bg-primary text-background font-bold py-1.5 px-3 rounded-md hover:opacity-90 transition-opacity">
                                {t('add')} +
                            </button>
                        </div>
                         {waterReminders.length > 0 ? (
                            <div className="space-y-3">
                                {waterReminders.map(r => (
                                    <ReminderCard key={r.id} reminder={r} onUpdate={handleUpdateReminder} onDelete={() => setReminderToDelete(r)} />
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-6 px-4 bg-background rounded-lg border border-gray-700">
                                <p className="text-text-secondary">{t('noReminders')}</p>
                                <p className="text-sm text-gray-500">{t('noRemindersHint')}</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {isAddModalOpen && (
                <AddReminderModal 
                    isOpen={isAddModalOpen}
                    onClose={() => setIsAddModalOpen(false)}
                    onAdd={handleAddReminder}
                    type={addModalType}
                />
            )}

            {reminderToDelete && (
                 <DeleteConfirmationModal
                    isOpen={!!reminderToDelete}
                    onClose={() => setReminderToDelete(null)}
                    onConfirm={handleConfirmDelete}
                    isDeleting={isDeleting}
                    title={t('deleteReminder')}
                    confirmMessage={t('deleteReminderConfirm')}
                    itemDescription={getReminderDescription()}
                />
            )}

        </div>
    );
};