import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Cell, List, Placeholder, Section } from '@telegram-apps/telegram-ui';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { confirmAction, haptic, useBackButton } from '../services/telegram';
import { FeedPage, usePeriodFeed } from '../services/usePeriodFeed';
import { GroupBy } from '../types';
import { formatNumber, formatPeriod, formatTime } from '../utils/format';
import { getScroll, scrollToY } from '../utils/scroll';
import { ErrorMessage, GroupByControl, Loader, PeriodPager } from './common';
import { Photo } from './Photo';
import { useAnalytics } from '../analytics/AnalyticsContext';

export interface RecordItem {
    id: string;
    description: string;
    calories: number;
    recommendation: string;
    has_image: boolean;
    created_at: string;
}

export interface DetailsActions<T> {
    onSaved: (item: T) => void;
    onChanged: (isChanged: boolean) => void;
}

interface RecordsProps<T extends RecordItem> {
    type: 'food' | 'activity';
    active: boolean;
    timezone?: string;
    load: (groupBy: GroupBy, page: number) => Promise<FeedPage<T>>;
    remove: (id: string) => Promise<unknown>;
    onRemoved: (id: string) => void;
    listTitle: string;
    emptyTitle: string;
    emptyHint: string;
    renderSummary: (items: T[], groupBy: GroupBy) => React.ReactNode;
    /** Заменяет строку с калориями на экране записи. */
    renderDetails?: (item: T, actions: DetailsActions<T>) => React.ReactNode;
    /** Запись, которую нужно открыть сразу. */
    initialItem?: T | null;
}

/** Записи по периодам: сводка, список и экран записи. Общий для еды и активностей. */
export const Records = <T extends RecordItem>({
    type, active, timezone, load, remove, onRemoved, listTitle, emptyTitle, emptyHint, renderSummary, renderDetails, initialItem,
}: RecordsProps<T>) => {
    const { t, language } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();
    const feed = usePeriodFeed(load, `${type}-feed`);
    const [selected, setSelected] = useState<T | null>(initialItem ?? null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const listScroll = useRef(0);

    const open = (item: T) => {
        listScroll.current = getScroll();
        setDeleteError(null);
        setSelected(item);
        requestAnimationFrame(() => scrollToY(0));
    };
    const { updateItem } = feed;
    const hasChanges = useRef(false);
    const onChanged = useCallback((isChanged: boolean) => { hasChanges.current = isChanged; }, []);
    const onSaved = useCallback((item: T) => {
        setSelected(item);
        updateItem(item);
    }, [updateItem]);

    // Открыли запись из прошлого запуска, а с сервера пришла новая версия
    const [detailsVersion, setDetailsVersion] = useState(0);
    useEffect(() => {
        if (!selected || hasChanges.current) return;
        const fresh = feed.current?.items.find(item => item.id === selected.id);
        const isSame = !fresh || (Object.keys(fresh) as (keyof T)[])
            .every(key => JSON.stringify(fresh[key]) === JSON.stringify(selected[key]));
        if (isSame) return;
        setSelected(fresh);
        setDetailsVersion(version => version + 1);
    }, [feed.current, selected]);

    const close = () => {
        hasChanges.current = false;
        setSelected(null);
        requestAnimationFrame(() => scrollToY(listScroll.current));
    };
    useBackButton(active && selected !== null, async () => {
        if (hasChanges.current && !await confirmAction(t('discardConfirm'))) return;
        close();
    });

    const handleDelete = async (item: T) => {
        if (!await confirmAction(`${t('deleteConfirm')}\n${item.description}`)) return;
        setIsDeleting(true);
        setDeleteError(null);
        try {
            await remove(item.id);
            haptic('success');
            onRemoved(item.id);
            feed.removeItem(item.id);
            close();
        } catch (err) {
            haptic('error');
            setDeleteError(err instanceof Error ? err.message : t('unknownError'));
        } finally {
            setIsDeleting(false);
        }
    };

    const calories = (item: T) => `${formatNumber(Number(item.calories), language)} ${t('kcal')}`;
    const time = (item: T) => formatTime(item.created_at, language, timezone);

    if (selected) {
        return (
            <List>
                <Section>
                    {selected.has_image && <Photo id={selected.id} type={type} alt="" className="photo" />}
                    <Cell multiline subtitle={time(selected)}>{selected.description}</Cell>
                    {!renderDetails && <Cell after={calories(selected)}>{t('calories')}</Cell>}
                </Section>
                <React.Fragment key={detailsVersion}>{renderDetails?.(selected, { onSaved, onChanged })}</React.Fragment>
                {selected.recommendation && (
                    <Section header={t('recommendation')}>
                        <p className="text">{selected.recommendation}</p>
                    </Section>
                )}
                <Section footer={deleteError}>
                    <Cell
                        Component="button" className="button-cell destructive"
                        disabled={isDeleting} onClick={() => handleDelete(selected)}
                    >
                        {t('delete')}
                    </Cell>
                </Section>
            </List>
        );
    }

    const { current, groupBy } = feed;

    const renderContent = () => {
        if (feed.loading) return <Loader />;
        if (!current) {
            return feed.error
                ? <ErrorMessage message={feed.error} />
                : <Placeholder header={emptyTitle} description={emptyHint} />;
        }
        return (
            <>
                <PeriodPager
                    title={formatPeriod(groupBy, current.items[0].created_at, language, timezone)}
                    goOlder={feed.goOlder}
                    goNewer={feed.goNewer}
                />
                {feed.error && <ErrorMessage message={feed.error} />}
                {renderSummary(current.items, groupBy)}
                <Section header={listTitle}>
                    {current.items.map(item => (
                        <Cell
                            key={item.id}
                            Component="button"
                            className="button-cell"
                            multiline
                            before={item.has_image
                                ? <Photo id={item.id} type={type} alt="" className="thumbnail" />
                                : undefined}
                            subtitle={groupBy === GroupBy.Day
                                ? time(item)
                                : `${formatPeriod(GroupBy.Day, item.created_at, language, timezone)}, ${time(item)}`}
                            after={<span className="value">{calories(item)}</span>}
                            onClick={() => open(item)}
                        >
                            {item.description}
                        </Cell>
                    ))}
                </Section>
            </>
        );
    };

    return (
        <List>
            <GroupByControl
                value={groupBy}
                onChange={value => {
                    feed.setGroupBy(value);
                    logEvent('group_by_changed', { group_by: value });
                }}
            />
            {renderContent()}
        </List>
    );
};
