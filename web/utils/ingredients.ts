import { Analysis, Ingredient } from '../types';
import { formatNumber } from './format';

export const NUTRIENTS = ['calories', 'protein', 'fats', 'saturated_fats', 'carbs', 'sugar', 'fiber'] as const;

/** Состав записи. У старых записей продуктов нет, поэтому всё блюдо считаем одним продуктом. */
export const getIngredients = (item: Analysis): Ingredient[] => {
    if (item.ingredients?.length) return item.ingredients;

    const mass = Number(item.mass) || 100;
    const per100 = Object.fromEntries(
        NUTRIENTS.map(key => [key, Number(item[key] ?? 0) / mass * 100]),
    ) as Record<typeof NUTRIENTS[number], number>;
    return [{ name: item.description, mass, ...per100 }];
};

/** Белки, жиры и углеводы порции одной строкой. */
export const formatMacros = (
    item: Pick<Ingredient, 'protein' | 'fats' | 'carbs'>, mass: number, template: string, language: string,
) => template.replace(/{(protein|fats|carbs)}/g, (_, key: 'protein' | 'fats' | 'carbs') =>
    formatNumber(item[key] * mass / 100, language, 1));

/** Итоги для показа до сохранения. Сохранённые значения считает сервер. */
export const sumIngredients = (ingredients: Ingredient[]) => {
    const total = (key: typeof NUTRIENTS[number]) =>
        ingredients.reduce((sum, item) => sum + item[key] * item.mass / 100, 0);
    return {
        mass: ingredients.reduce((sum, item) => sum + item.mass, 0),
        ...Object.fromEntries(NUTRIENTS.map(key => [key, total(key)])) as Record<typeof NUTRIENTS[number], number>,
    };
};
