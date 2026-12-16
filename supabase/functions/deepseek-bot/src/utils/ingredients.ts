// Продукты блюда. Пищевая ценность хранится на 100 г, итоги считает код.

export const NUTRIENTS = [
  "calories",
  "protein",
  "fats",
  "saturated_fats",
  "carbs",
  "sugar",
  "fiber",
] as const;

type Nutrients = Record<typeof NUTRIENTS[number], number>;

export interface Ingredient extends Nutrients {
  name: string;
  /** Вес в граммах. Остальные числа указаны на 100 г. */
  mass: number;
  /** Доля веса до готовки: 80 г сухих макарон в 176 г варёных — 0,4545. */
  raw_ratio?: number;
  /** Пищевую ценность задал сам пользователь, а не ИИ. */
  verified?: boolean;
}

export interface FoodTotals extends Nutrients {
  mass: number;
}

const MAX_INGREDIENTS = 30;
const MAX_NAME_LENGTH = 100;
const MAX_MASS = 10000;
// Чистый жир: больше калорий в 100 г еды не бывает
const MAX_CALORIES = 900;

const clamp = (value: unknown, max: number): number => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(Math.max(number, 0), max) : 0;
};

const round = (value: number): number => Math.round(value * 10) / 10;

/** Приводит список от ИИ или приложения к допустимым значениям. */
export function sanitizeIngredients(value: unknown): Ingredient[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      name: String(item.name ?? "").trim().slice(0, MAX_NAME_LENGTH),
      mass: round(clamp(item.mass, MAX_MASS)),
      ...Object.fromEntries(
        NUTRIENTS.map((key) => [
          key,
          round(clamp(item[key], key === "calories" ? MAX_CALORIES : 100)),
        ]),
      ) as Nutrients,
      ...(item.raw_ratio > 0
        ? { raw_ratio: Math.round(clamp(item.raw_ratio, 10) * 1e4) / 1e4 }
        : {}),
      ...(item.verified === true ? { verified: true } : {}),
    }))
    .filter((item) => item.name && item.mass > 0)
    .slice(0, MAX_INGREDIENTS);
}

export function sumIngredients(ingredients: Ingredient[]): FoodTotals {
  const sum = (pick: (item: Ingredient) => number) =>
    round(ingredients.reduce((total, item) => total + pick(item), 0));

  return {
    mass: sum((item) => item.mass),
    ...Object.fromEntries(
      NUTRIENTS.map((
        key,
      ) => [key, sum((item) => item[key] * item.mass / 100)]),
    ) as Nutrients,
  };
}
