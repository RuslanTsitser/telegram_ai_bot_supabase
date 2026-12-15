import { UserProfile, WaterIntake, GroupBy, GroupedWaterData, ActivityLevel } from '../types';

export const WATER_AMOUNTS = {
    sips: 50,
    glass: 250,
};

export const calculateWaterGoal = (profile: UserProfile | null): number => {
    if (!profile || profile.weight_kg === null || profile.activity_level === null) {
        return 2500; // Default goal
    }

    const { weight_kg, activity_level } = profile;
    let baseIntake = weight_kg * 35; // Standard formula: 35ml per kg

    // Adjust for activity level
    switch (activity_level) {
        case ActivityLevel.Light:
            baseIntake += 250;
            break;
        case ActivityLevel.Moderate:
            baseIntake += 500;
            break;
        case ActivityLevel.High:
            baseIntake += 750;
            break;
        case ActivityLevel.VeryHigh:
            baseIntake += 1000;
            break;
        case ActivityLevel.Sedentary:
        default:
            // No adjustment
            break;
    }

    // Round to nearest 50ml
    return Math.round(baseIntake / 50) * 50;
};

const getPeriodKey = (date: Date, groupBy: GroupBy): string => {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const day = date.getUTCDate();

    switch (groupBy) {
        case GroupBy.Month:
            return new Date(Date.UTC(year, month, 1)).toISOString().split('T')[0];
        case GroupBy.Week:
            const firstDayOfWeek = new Date(date);
            const dayOfWeek = firstDayOfWeek.getUTCDay();
            const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // Adjust for Sunday (0) vs Monday (1) start
            firstDayOfWeek.setUTCDate(day - dayOfWeek + (dayOfWeek === 0 ? -6 : 1)); // Set to Monday of the week
            return firstDayOfWeek.toISOString().split('T')[0];
        case GroupBy.Day:
        default:
            return new Date(Date.UTC(year, month, day)).toISOString().split('T')[0];
    }
};


export const groupWaterIntakes = (intakes: WaterIntake[], groupBy: GroupBy): GroupedWaterData[] => {
    const grouped: { [key: string]: { intakes: WaterIntake[], summary: { totalMl: number, count: number } } } = {};

    for (const intake of intakes) {
        const date = new Date(intake.created_at);
        const periodKey = getPeriodKey(date, groupBy);

        if (!grouped[periodKey]) {
            grouped[periodKey] = {
                intakes: [],
                summary: { totalMl: 0, count: 0 },
            };
        }

        grouped[periodKey].intakes.push(intake);
        grouped[periodKey].summary.totalMl += WATER_AMOUNTS[intake.amount];
        grouped[periodKey].summary.count += 1;
    }

    return Object.keys(grouped)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime()) // Sort by most recent period first
        .map(period => ({
            period,
            intakes: grouped[period].intakes.sort((a,b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
            summary: grouped[period].summary,
        }));
};