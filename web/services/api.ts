
import { FoodAnalysesResponse, ApiError, FetchParams, UserProfile, UserStats, Analysis, Ingredient, UserProduct, GroupBy, Reminder, WaterIntake, PhysicalActivitiesResponse, PhysicalActivity } from '../types';

const API_BASE_URL = 'https://cmztehabpooymgggejgg.supabase.co/functions/v1';

// Подписанные Telegram данные: по ним сервер узнаёт пользователя
const apiFetch = (url: string, init: RequestInit = {}): Promise<Response> => {
    const headers = new Headers(init.headers);
    headers.set('X-Telegram-Init-Data', window.Telegram?.WebApp?.initData ?? '');
    return fetch(url, { ...init, headers });
};

export const fetchPhoto = async (id: string, type: 'food' | 'activity'): Promise<Blob> => {
    const query = new URLSearchParams({ id, type });
    const response = await apiFetch(`${API_BASE_URL}/get-photo?${query.toString()}`);
    if (!response.ok) {
        throw new Error('Failed to load photo.');
    }
    return response.blob();
};

export const fetchFoodAnalyses = async (params: FetchParams): Promise<FoodAnalysesResponse> => {
    if (!params.telegram_user_id) {
        throw new Error("Telegram User ID is required.");
    }

    const query = new URLSearchParams({
        telegram_user_id: params.telegram_user_id,
        page: params.page?.toString() || '1',
        limit: params.limit?.toString() || '5',
        group_by: params.group_by || 'day',
    });

    if (params.timezone) {
        query.append('timezone', params.timezone);
    }
    if (params.start_date) {
        query.append('start_date', params.start_date);
    }
    if (params.end_date) {
        query.append('end_date', params.end_date);
    }

    const response = await apiFetch(`${API_BASE_URL}/get-food-analyses?${query.toString()}`);

    if (response.status === 204 || response.headers.get('content-length') === '0') {
        return {
            success: true,
            count: 0,
            limit: params.limit || 5,
            offset: ((params.page || 1) - 1) * (params.limit || 5),
            total_count: 0,
            total_pages: 0,
            current_page: params.page || 1,
            group_by: params.group_by || GroupBy.Day,
            grouped_data: [],
        };
    }

    const data = await response.json();

    if (!response.ok || data.error) {
        const errorData: ApiError = data;
        throw new Error(errorData.error || 'An unknown API error occurred.');
    }

    return data as FoodAnalysesResponse;
};


export const fetchPhysicalActivities = async (params: FetchParams): Promise<PhysicalActivitiesResponse> => {
    if (!params.telegram_user_id) {
        throw new Error("Telegram User ID is required.");
    }

    const query = new URLSearchParams({
        telegram_user_id: params.telegram_user_id,
        page: params.page?.toString() || '1',
        limit: params.limit?.toString() || '5',
        group_by: params.group_by || 'day',
    });
    
    if (params.timezone) {
        query.append('timezone', params.timezone);
    }
    if (params.start_date) {
        query.append('start_date', params.start_date);
    }
    if (params.end_date) {
        query.append('end_date', params.end_date);
    }

    const response = await apiFetch(`${API_BASE_URL}/get-physical-activities?${query.toString()}`);
    
    if (response.status === 204 || response.headers.get('content-length') === '0') {
        return {
            success: true,
            count: 0,
            limit: params.limit || 5,
            offset: ((params.page || 1) - 1) * (params.limit || 5),
            total_count: 0,
            total_pages: 0,
            current_page: params.page || 1,
            group_by: params.group_by || GroupBy.Day,
            grouped_data: [],
        };
    }

    const data = await response.json();

    if (!response.ok || data.error) {
        const errorData: ApiError = data;
        throw new Error(errorData.error || 'An unknown API error occurred.');
    }
    
    return data as PhysicalActivitiesResponse;
};


export const fetchWaterIntakes = async (telegram_user_id: string): Promise<WaterIntake[]> => {
    if (!telegram_user_id) {
        return [];
    }

    const query = new URLSearchParams({
        telegram_user_id: telegram_user_id,
        limit: '10000', // Fetch a large number of recent records
        sort_by: 'created_at',
        sort_order: 'desc',
    });

    const response = await apiFetch(`${API_BASE_URL}/load-water-intakes?${query.toString()}`);

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to fetch water intakes.');
    }

    return data.data as WaterIntake[];
};


export const deleteFoodAnalysis = async (analysis_id: string, telegram_user_id: string): Promise<{ success: boolean, message: string, deleted_analysis: Partial<Analysis> }> => {
    const response = await apiFetch(`${API_BASE_URL}/delete-food-analysis`, {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            analysis_id: analysis_id,
            telegram_user_id: Number(telegram_user_id),
        }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.error || data.details || 'Failed to delete analysis.');
    }

    return data;
};


const editFoodAnalysis = async (query: string, init?: RequestInit) => {
    const response = await apiFetch(`${API_BASE_URL}/edit-food-analysis${query}`, init && {
        ...init,
        headers: { 'Content-Type': 'application/json' },
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to edit analysis.');
    }
    return data.data;
};

/** Запись, созданная по сообщению пользователя в чате с ботом. */
export const fetchAnalysisByMessage = (message_id: string): Promise<Analysis> =>
    editFoodAnalysis(`?${new URLSearchParams({ message_id })}`);

/** Пищевая ценность продуктов по тексту: «масло 10 г». */
export const estimateIngredients = (text: string): Promise<Ingredient[]> =>
    editFoodAnalysis('', { method: 'POST', body: JSON.stringify({ text }) });

/** Сохраняет состав и обновляет сообщение бота в чате. */
export const saveIngredients = (analysis_id: string, description: string, ingredients: Ingredient[]): Promise<Analysis> =>
    editFoodAnalysis('', { method: 'PUT', body: JSON.stringify({ analysis_id, description, ingredients }) });


const userProducts = async (query = '', init?: RequestInit) => {
    const response = await apiFetch(`${API_BASE_URL}/user-products${query}`, init);
    const data = await response.json();
    if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to load products.');
    }
    return data.data;
};

export const fetchUserProducts = (): Promise<UserProduct[]> => userProducts();

export const updateUserProduct = ({ id, ...product }: UserProduct): Promise<UserProduct> =>
    userProducts(`?${new URLSearchParams({ id })}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
    });

export const deleteUserProduct = (id: string): Promise<void> =>
    userProducts(`?${new URLSearchParams({ id })}`, { method: 'DELETE' });


export const deletePhysicalActivity = async (activity_id: string, telegram_user_id: string): Promise<{ success: boolean, message: string, deleted_activity: Partial<PhysicalActivity> }> => {
    const response = await apiFetch(`${API_BASE_URL}/delete-physical-activity`, {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            activity_id: activity_id,
            telegram_user_id: Number(telegram_user_id),
        }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.error || data.details || 'Failed to delete activity.');
    }

    return data;
};


export const fetchUserProfile = async (telegram_user_id: string): Promise<UserProfile | null> => {
    if (!telegram_user_id) {
        throw new Error("Telegram User ID is required.");
    }

    const response = await apiFetch(`${API_BASE_URL}/user-profiles-crud?telegram_user_id=${telegram_user_id}`);

    const data = await response.json();

    if (response.status === 404) {
        return null; // No profile found, which is not an error
    }

    if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to fetch user profile.');
    }
    
    return data.data as UserProfile;
};

export const saveUserProfile = async (profile: UserProfile): Promise<UserProfile> => {
    const response = await apiFetch(`${API_BASE_URL}/user-profiles-crud`, {
        method: 'PUT', // Using PUT for upsert functionality
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(profile),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to save user profile.');
    }

    return data.data as UserProfile;
};

export const fetchUserStats = async (user_id: string): Promise<UserStats> => {
    if (!user_id) {
        throw new Error("User ID is required.");
    }

    const response = await apiFetch(`${API_BASE_URL}/load-user-stats`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ user_id: Number(user_id) }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to fetch user stats.');
    }

    return data.data as UserStats;
};

export const createWaterIntake = async (telegram_user_id: string, amount: 'sips' | 'glass'): Promise<{ success: boolean, data: WaterIntake }> => {
    const response = await apiFetch(`${API_BASE_URL}/water-intake-crud`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            telegram_user_id: Number(telegram_user_id),
            amount,
        }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
        throw new Error(data.error || data.details || 'Failed to create water intake.');
    }
    return data;
};

export const deleteWaterIntake = async (intake_id: string, telegram_user_id: string): Promise<{ success: boolean, deleted_water_intake: WaterIntake }> => {
    const response = await apiFetch(`${API_BASE_URL}/water-intake-crud?id=${intake_id}&telegram_user_id=${telegram_user_id}`, {
        method: 'DELETE',
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
        throw new Error(data.error || data.details || 'Failed to delete water intake.');
    }
    return data;
};


// Reminders API
export const fetchReminders = async (telegram_user_id: string): Promise<Reminder[]> => {
    const response = await apiFetch(`${API_BASE_URL}/reminders-crud?telegram_user_id=${telegram_user_id}`);
    const data = await response.json();
    if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to fetch reminders.');
    }
    return data.data as Reminder[];
};

export const createReminder = async (telegram_user_id: string, reminder: Partial<Reminder>): Promise<Reminder> => {
    const response = await apiFetch(`${API_BASE_URL}/reminders-crud?telegram_user_id=${telegram_user_id}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(reminder),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to create reminder.');
    }
    return data.data as Reminder;
};

export const updateReminder = async (id: string, telegram_user_id: string, reminderUpdate: Partial<Reminder>): Promise<Reminder> => {
    const response = await apiFetch(`${API_BASE_URL}/reminders-crud/${id}?telegram_user_id=${telegram_user_id}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(reminderUpdate),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to update reminder.');
    }
    return data.data as Reminder;
};


export const deleteReminder = async (id: string, telegram_user_id: string): Promise<void> => {
    const response = await apiFetch(`${API_BASE_URL}/reminders-crud/${id}?telegram_user_id=${telegram_user_id}`, {
        method: 'DELETE',
    });
    const data = await response.json();
     if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to delete reminder.');
    }
};

// Analytics API
export const logAnalyticsEvent = async (user_id: string, event_type: string, properties?: Record<string, any>): Promise<{ success: boolean, event_id: string }> => {
    const response = await apiFetch(`${API_BASE_URL}/log-event`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            user_id: Number(user_id),
            platform: 'web',
            event_type,
            properties,
        }),
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to log event.');
    }
    return data;
};
