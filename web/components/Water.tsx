import React, { useContext, useMemo, useState } from 'react';
import { WaterIntake, UserProfile, GroupBy, FetchParams } from '../types';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { Loader } from './Loader';
import { ErrorMessage } from './ErrorMessage';
import { useGoals } from '../i18n/GoalsContext';
import { ControlPanel } from './ControlPanel';
import { groupWaterIntakes, WATER_AMOUNTS } from '../utils/waterCalculator';
import { WaterGoalProgress } from './WaterGoalProgress';
import { WaterPeriodGroup } from './WaterPeriodGroup';
import { createWaterIntake, deleteWaterIntake } from '../services/api';
import { DeleteConfirmationModal } from './DeleteConfirmationModal';
import { useAnalytics } from '../analytics/AnalyticsContext';

interface WaterProps {
    onBack: () => void;
    telegramUserId: string;
    allWaterIntakes: WaterIntake[];
    isLoading: boolean;
    error: string | null;
    userProfile: UserProfile | null;
    onWaterIntakeAdded: (intake: WaterIntake) => void;
    onWaterIntakeDeleted: (intakeId: string) => void;
}

export const Water: React.FC<WaterProps> = ({ onBack, telegramUserId, allWaterIntakes, isLoading, error, userProfile, onWaterIntakeAdded, onWaterIntakeDeleted }) => {
    const { t, language } = useContext(LocalizationContext);
    const { goals } = useGoals();
    const { logEvent } = useAnalytics();
    
    const [params, setParams] = useState<FetchParams>({
        telegram_user_id: telegramUserId,
        group_by: GroupBy.Day,
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);
    const [intakeToDelete, setIntakeToDelete] = useState<WaterIntake | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const groupBy = params.group_by || GroupBy.Day;

    const groupedData = useMemo(() => {
        return groupWaterIntakes(allWaterIntakes, groupBy);
    }, [allWaterIntakes, groupBy]);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayIntakes = useMemo(() => {
        return allWaterIntakes.filter(intake => {
            const intakeDate = new Date(intake.created_at);
            intakeDate.setHours(0, 0, 0, 0);
            return intakeDate.getTime() === today.getTime();
        });
    }, [allWaterIntakes]);

    const todayTotalMl = useMemo(() => {
        return todayIntakes.reduce((sum, intake) => sum + WATER_AMOUNTS[intake.amount], 0);
    }, [todayIntakes]);

    const handleAddIntake = async (amount: 'sips' | 'glass') => {
        setIsSubmitting(true);
        setActionError(null);
        try {
            const result = await createWaterIntake(telegramUserId, amount);
            onWaterIntakeAdded(result.data);
            logEvent('water_intake_added', { amount });
        } catch (err) {
            setActionError(err instanceof Error ? err.message : t('addWaterError'));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!intakeToDelete) return;
        setIsDeleting(true);
        setActionError(null);
        try {
            await deleteWaterIntake(intakeToDelete.id, telegramUserId);
            onWaterIntakeDeleted(intakeToDelete.id);
            logEvent('water_intake_deleted', { intake_id: intakeToDelete.id });
            setIntakeToDelete(null);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : t('deleteWaterError'));
        } finally {
            setIsDeleting(false);
        }
    };


    const renderContent = () => {
        if (isLoading) {
            return <Loader />;
        }

        if (error) {
            return <ErrorMessage message={error} />;
        }

        if (groupedData.length === 0) {
            return (
                <div className="text-center py-16 px-4 bg-background rounded-lg border border-gray-700">
                    <p className="text-text-secondary">{t('noWaterData')}</p>
                    <p className="text-sm text-gray-500 mt-2">{t('noWaterDataHint')}</p>
                </div>
            );
        }

        return (
            <div className="space-y-4">
                {groupedData.map(group => (
                    <WaterPeriodGroup key={group.period} group={group} groupBy={groupBy} onDeleteIntake={setIntakeToDelete} />
                ))}
            </div>
        );
    };

    return (
        <div className="bg-surface p-4 sm:p-8 rounded-xl shadow-2xl border border-gray-700 animate-fade-in">
            <div className="flex items-center mb-6">
                <button onClick={onBack} className="hidden mr-4 p-2 rounded-full hover:bg-gray-700 transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                </button>
                <div>
                    <h2 className="text-3xl font-bold text-primary">{t('water')}</h2>
                    <p className="text-text-secondary mt-1">{t('waterHistoryTitle')}</p>
                </div>
            </div>

            <div className="mb-6 grid grid-cols-2 gap-4">
                <button
                    onClick={() => handleAddIntake('glass')}
                    disabled={isSubmitting}
                    className="w-full bg-primary text-background font-bold py-3 px-4 rounded-lg shadow-lg hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M6 21h12l-2-11H8l-2 11z" /></svg>
                    <span>{t('waterGlass')}</span>
                </button>
                <button
                    onClick={() => handleAddIntake('sips')}
                    disabled={isSubmitting}
                    className="w-full bg-secondary text-background font-bold py-3 px-4 rounded-lg shadow-lg hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M10 3.522c-3.324 4.43-6.5 8.163-6.5 10.956C3.5 17.306 6.39 20 10 20s6.5-2.694 6.5-5.522C16.5 11.685 13.324 7.952 10 3.522z" /></svg>
                    <span>{t('waterSips')}</span>
                </button>
            </div>
            
            {actionError && <div className="mb-4"><ErrorMessage message={actionError} /></div>}

            <div className="mb-8">
                 <h4 className="text-xl font-semibold text-accent mb-4">{t('waterGoal')}</h4>
                 <WaterGoalProgress currentAmount={todayTotalMl} goalAmount={goals.waterGoal} />
            </div>

            <ControlPanel params={params} setParams={setParams} />

            <main className="mt-8">
                {renderContent()}
            </main>
            
            {intakeToDelete && (
                <DeleteConfirmationModal
                    isOpen={!!intakeToDelete}
                    onClose={() => setIntakeToDelete(null)}
                    onConfirm={handleConfirmDelete}
                    isDeleting={isDeleting}
                    title={t('deleteWaterIntakeTitle')}
                    confirmMessage={t('deleteWaterIntakeConfirm')}
                    itemDescription={`${t('deleteWaterIntakeItem')} <span class="font-bold text-text-primary">${intakeToDelete.amount === 'glass' ? t('waterGlass') : t('waterSips')}</span> ${t('atTime')} ${new Date(intakeToDelete.created_at).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' })}`}
                />
            )}
        </div>
    );
};