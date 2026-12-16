import React, { useContext } from 'react';
import { IconButton, Placeholder, Progress, SegmentedControl, Spinner } from '@telegram-apps/telegram-ui';
import { GroupBy } from '../types';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { haptic } from '../services/telegram';
import { ChevronIcon } from './icons';

export const Loader: React.FC = () => (
    <div className="center"><Spinner size="m" /></div>
);

export const ErrorMessage: React.FC<{ message: string }> = ({ message }) => {
    const { t } = useContext(LocalizationContext);
    return <div role="alert"><Placeholder header={t('error')} description={message} /></div>;
};

export const GroupByControl: React.FC<{ value: GroupBy; onChange: (value: GroupBy) => void }> = ({ value, onChange }) => {
    const { t } = useContext(LocalizationContext);
    return (
        <SegmentedControl>
            {Object.values(GroupBy).map(group => (
                <SegmentedControl.Item
                    key={group}
                    selected={group === value}
                    aria-pressed={group === value}
                    onClick={() => {
                        haptic('selection');
                        onChange(group);
                    }}
                >
                    {t(group)}
                </SegmentedControl.Item>
            ))}
        </SegmentedControl>
    );
};

interface PeriodPagerProps {
    title: string;
    goOlder?: () => void;
    goNewer?: () => void;
}

export const PeriodPager: React.FC<PeriodPagerProps> = ({ title, goOlder, goNewer }) => {
    const { t } = useContext(LocalizationContext);
    return (
        <div className="pager">
            <IconButton mode="plain" size="l" aria-label={t('older')} disabled={!goOlder} onClick={goOlder}>
                <ChevronIcon direction="left" />
            </IconButton>
            <h1 aria-live="polite">{title}</h1>
            <IconButton mode="plain" size="l" aria-label={t('newer')} disabled={!goNewer} onClick={goNewer}>
                <ChevronIcon direction="right" />
            </IconButton>
        </div>
    );
};

/** Крупное число с целью и полосой прогресса. */
export const GoalHeader: React.FC<{ value: string; goal: string; percent: number }> = ({ value, goal, percent }) => (
    <>
        <p className="goal"><strong>{value}</strong> {goal}</p>
        <Progress value={Math.min(percent, 100)} />
    </>
);
