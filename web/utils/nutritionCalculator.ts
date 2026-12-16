import { UserProfile, Goals, Gender, ActivityLevel } from '../types';
import { calculateWaterGoal } from './waterCalculator';

// Рекомендация ВОЗ для взрослых, граммов в день
export const FIBER_GOAL = 25;

const GOAL_TOLERANCE = 0.1;

/** Дни, когда калории попали в норму ±10%. Сегодняшний день не закончен и не считается. */
export const countDaysInGoal = (dailyCalories: Record<string, number>, goal: number, today: string) => {
    const days = Object.entries(dailyCalories).filter(([day]) => day !== today);
    return {
        total: days.length,
        inGoal: days.filter(([, calories]) => Math.abs(calories - goal) <= goal * GOAL_TOLERANCE).length,
    };
};

// Пока профиль не заполнен
export const DEFAULT_GOALS: Goals = {
    calories: 2000,
    protein: 120,
    carbs: 250,
    fats: 65,
    waterGoal: 2500,
};

export const calculateGoals = (profile: UserProfile): Goals | null => {
    const {
        birth_year,
        height_cm,
        weight_kg,
        target_weight_kg,
        gender,
        activity_level,
    } = profile;

    if (
        birth_year === null ||
        height_cm === null ||
        weight_kg === null ||
        target_weight_kg === null ||
        gender === null ||
        activity_level === null
    ) {
        return null;
    }

    const age = new Date().getFullYear() - birth_year;
    
    // Per instructions, BMR calculation is based on target weight
    const weightForBmr = target_weight_kg;

    let bmr: number;
    if (gender === Gender.Male) {
        bmr = 10 * weightForBmr + 6.25 * height_cm - 5 * age + 5;
    } else { // Gender.Female
        bmr = 10 * weightForBmr + 6.25 * height_cm - 5 * age - 161;
    }

    let activityMultiplier: number;
    switch (activity_level) {
        case ActivityLevel.Sedentary:
            activityMultiplier = 1.2;
            break;
        case ActivityLevel.Light:
            activityMultiplier = 1.375;
            break;
        case ActivityLevel.Moderate:
            activityMultiplier = 1.55;
            break;
        case ActivityLevel.High:
            activityMultiplier = 1.725;
            break;
        case ActivityLevel.VeryHigh:
            activityMultiplier = 1.9;
            break;
        default:
            activityMultiplier = 1.2;
    }
    
    const tdee = bmr * activityMultiplier;

    let targetCalories: number;
    if (target_weight_kg < weight_kg) { // Weight loss
        targetCalories = tdee * 0.85;
    } else if (target_weight_kg > weight_kg) { // Weight gain
        targetCalories = tdee * 1.10;
    } else { // Maintenance
        targetCalories = tdee;
    }

    const targetProtein = 1.8 * target_weight_kg;
    const targetFats = 0.9 * target_weight_kg;

    const proteinCalories = targetProtein * 4;
    const fatCalories = targetFats * 9;
    
    const remainingCalories = targetCalories - proteinCalories - fatCalories;
    
    // Ensure carbs are not negative if goals are aggressive
    const targetCarbs = Math.max(0, remainingCalories / 4);
    
    const waterGoal = calculateWaterGoal(profile);

    return {
        calories: Math.round(targetCalories),
        protein: Math.round(targetProtein),
        carbs: Math.round(targetCarbs),
        fats: Math.round(targetFats),
        waterGoal: waterGoal,
    };
};
