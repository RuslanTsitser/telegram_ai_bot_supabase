import { UserProfile, ActivityLevel } from '../types';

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
