
/** Продукт блюда. Всё, кроме веса, указано на 100 г. */
export interface Ingredient {
  name: string;
  mass: number;
  /** Доля веса до готовки. Есть, если пользователь назвал вес сухого или сырого продукта. */
  raw_ratio?: number;
  /** Пищевую ценность задал сам пользователь, а не ИИ. */
  verified?: boolean;
  /** Значения исправлены сейчас: сервер запомнит их в базе продуктов. */
  edited?: boolean;
  calories: number;
  protein: number;
  fats: number;
  saturated_fats: number;
  carbs: number;
  sugar: number;
  fiber: number;
}

/** Продукт из личной базы. Значения указаны на 100 г готового продукта. */
export interface UserProduct extends Omit<Ingredient, 'mass' | 'raw_ratio' | 'edited'> {
  id: string;
  raw_ratio: number | null;
}

export interface Analysis {
  id: string;
  description: string;
  mass: number;
  calories: number;
  protein: number;
  carbs: number;
  sugar: number | null;
  fats: number;
  saturated_fats: number | null;
  fiber: number | null;
  ingredients: Ingredient[] | null;
  recommendation: string;
  has_image: boolean;
  created_at: string;
}

export interface WaterIntake {
  id: string;
  telegram_user_id: number;
  amount: 'sips' | 'glass';
  created_at: string;
}


export interface GroupSummary {
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFats: number;
  averageNutritionScore: number;
  count: number;
}

export interface GroupedData {
  period: string;
  analyses: Analysis[];
  summary: GroupSummary;
}


export interface FoodAnalysesResponse {
  success: boolean;
  count: number;
  limit: number;
  offset: number;
  total_count: number;
  total_pages: number;
  current_page: number;
  group_by: GroupBy;
  grouped_data: GroupedData[];
}

export interface PhysicalActivity {
  id: string;
  description: string;
  calories: number;
  recommendation: string;
  has_image: boolean;
  created_at: string;
}

export interface ActivityGroupSummary {
  totalCalories: number;
  count: number;
}

export interface GroupedActivityData {
  period: string;
  activities: PhysicalActivity[];
  summary: ActivityGroupSummary;
}

export interface PhysicalActivitiesResponse {
  success: boolean;
  count: number;
  limit: number;
  offset: number;
  total_count: number;
  total_pages: number;
  current_page: number;
  group_by: GroupBy;
  grouped_data: GroupedActivityData[];
}


export interface ApiError {
  error: string;
  details?: string;
}

export enum GroupBy {
    Day = 'day',
    Week = 'week',
    Month = 'month',
}

export interface FetchParams {
    telegram_user_id: string;
    page?: number;
    limit?: number;
    group_by?: GroupBy;
    start_date?: string;
    end_date?: string;
    timezone?: string;
}

export enum Gender {
    Male = 0,
    Female = 1,
}

export enum ActivityLevel {
    Sedentary = 0,
    Light = 1,
    Moderate = 2,
    High = 3,
    VeryHigh = 4,
}

export interface UserProfile {
    telegram_user_id: number;
    height_cm: number | null;
    weight_kg: number | null;
    target_weight_kg: number | null;
    gender: Gender | null;
    birth_year: number | null;
    activity_level: ActivityLevel | null;
    timezone: string | null;
}

export interface Goals {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    waterGoal: number;
}

export interface UserStats {
  user_id: number;
  total_analyses: number;
  analyses_with_images: number;
  avg_calories: number | null;
  avg_protein: number | null;
  avg_carbs: number | null;
  avg_fats: number | null;
  /** Калории по дням, в которых есть записи. */
  daily_calories: Record<string, number>;
  avg_daily_calories: number | null;
  avg_daily_protein: number | null;
  avg_daily_carbs: number | null;
  avg_daily_fats: number | null;
  active_days: number;
  total_water_intake: number;
  total_water_ml: number;
  avg_daily_water: number | null;
  current_streak: number;
  longest_streak: number;
}

export enum ReminderType {
    Meal = 'meal',
    Water = 'water',
}

export interface Reminder {
    id: string;
    telegram_user_id: number;
    reminder_type: ReminderType;
    is_enabled: boolean;
    reminder_time: string | null; // "HH:MM" for meal
    interval_minutes: number | null; // for water
    timezone: string;
    created_at: string;
    updated_at: string;
}


// Используемая часть Telegram WebApp API
interface TelegramWebApp {
    initData?: string;
    initDataUnsafe?: {
        user?: {
            id: number;
            language_code?: string;
        };
    };
    colorScheme: 'light' | 'dark';
    onEvent: (event: 'themeChanged' | 'activated', callback: () => void) => void;
    offEvent: (event: 'themeChanged' | 'activated', callback: () => void) => void;
    ready: () => void;
    expand: () => void;
    isVersionAtLeast: (version: string) => boolean;
    setHeaderColor: (color: string) => void;
    setBackgroundColor: (color: string) => void;
    setBottomBarColor: (color: string) => void;
    disableVerticalSwipes: () => void;
    showConfirm: (message: string, callback: (confirmed: boolean) => void) => void;
    BackButton: {
        show: () => void;
        hide: () => void;
        onClick: (callback: () => void) => void;
        offClick: (callback: () => void) => void;
    };
    HapticFeedback: {
        notificationOccurred: (type: 'success' | 'error') => void;
        selectionChanged: () => void;
    };
}

declare global {
    interface Window {
        Telegram?: {
            WebApp?: TelegramWebApp;
        };
    }
}
