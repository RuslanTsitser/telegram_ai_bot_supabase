import { GroupBy } from '../types';

/** Дата YYYY-MM-DD в часовом поясе пользователя. */
export const dayKey = (date: string | Date, timezone?: string): string =>
    new Date(date).toLocaleDateString('en-CA', { timeZone: timezone });

export const formatTime = (date: string, language: string, timezone?: string): string =>
    new Date(date).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit', timeZone: timezone });

export const formatNumber = (value: number, language: string, digits = 0): string =>
    value.toLocaleString(language, { maximumFractionDigits: digits });

const shiftDay = (key: string, days: number): Date => {
    const date = new Date(`${key}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date;
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const withYear = (key: string, today: string): Intl.DateTimeFormatOptions =>
    key.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' };

export const formatDay = (key: string, language: string, timezone?: string): string => {
    const today = dayKey(new Date(), timezone);
    const diff = Math.round((shiftDay(key, 0).getTime() - shiftDay(today, 0).getTime()) / 86400000);
    if (diff === 0 || diff === -1) {
        return capitalize(new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(diff, 'day'));
    }
    return shiftDay(key, 0).toLocaleDateString(language, {
        day: 'numeric', month: 'long', timeZone: 'UTC', ...withYear(key, today),
    });
};

/** Название периода. Неделя и месяц считаются по дате любой записи внутри него. */
export const formatPeriod = (groupBy: GroupBy, recordDate: string, language: string, timezone?: string): string => {
    const key = dayKey(recordDate, timezone);
    if (groupBy === GroupBy.Day) return formatDay(key, language, timezone);

    const year = withYear(key, dayKey(new Date(), timezone));
    if (groupBy === GroupBy.Month) {
        return capitalize(shiftDay(key, 0).toLocaleDateString(language, { month: 'long', timeZone: 'UTC', ...year }));
    }
    const weekday = (shiftDay(key, 0).getUTCDay() + 6) % 7;
    return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', timeZone: 'UTC', ...year })
        .formatRange(shiftDay(key, -weekday), shiftDay(key, 6 - weekday));
};
