// Личная база продуктов: одинаковый продукт всегда считается по одним значениям.

import { Ingredient, NUTRIENTS } from "./ingredients.ts";

/** Продукт из базы. Значения указаны на 100 г готового продукта. */
export interface UserProduct extends Omit<Ingredient, "mass" | "raw_ratio"> {
  id: string;
  raw_ratio: number | null;
  verified: boolean;
}

/** Продукт из ответа ИИ с номером в списке пользователя. 0 — в списке нет. */
export interface RecognizedIngredient extends Ingredient {
  product: number;
}

// Больше названий замедлят анализ, а редкие продукты найдутся по названию
export const MAX_PROMPT_PRODUCTS = 100;

/** Название без регистра, «ё», знаков и лишних пробелов. */
export const productKey = (name: string): string =>
  name.toLowerCase().replaceAll("ё", "е")
    .replace(/[^\p{L}\p{N}%]+/gu, " ").trim();

/** Список продуктов для запроса к ИИ. */
export function formatProductList(products: UserProduct[]): string {
  return products.slice(0, MAX_PROMPT_PRODUCTS)
    .map(({ name }, index) => `${index + 1}. ${name.replace(/\s+/g, " ")}`)
    .join("\n");
}

/** Похожий продукт не бывает вдвое калорийнее: тогда ИИ ошибся номером. */
function isPlausible(item: Ingredient, product: UserProduct): boolean {
  const known = Number(product.calories);
  const difference = Math.abs(item.calories - known);
  return difference <= 50 ||
    Math.max(item.calories, known) <= Math.min(item.calories, known) * 2;
}

/** Заменяет оценку ИИ значениями из базы. Вес остаётся тот, что определил ИИ. */
export function applyUserProducts(
  ingredients: RecognizedIngredient[],
  products: UserProduct[],
): Ingredient[] {
  const byKey = new Map(products.map((item) => [productKey(item.name), item]));

  return ingredients.map(({ product: number, ...item }) => {
    const listed = number <= MAX_PROMPT_PRODUCTS
      ? products[number - 1]
      : undefined;
    const known = listed && isPlausible(item, listed)
      ? listed
      : byKey.get(productKey(item.name));
    if (!known) return item;

    const { raw_ratio, ...ready } = item;
    const knownRatio = Number(known.raw_ratio) || undefined;
    // Вес до готовки всегда переводим одинаково
    const ratio = raw_ratio && knownRatio ? knownRatio : raw_ratio;
    return {
      ...ready,
      name: known.name,
      mass: raw_ratio && ratio
        ? Math.round(item.mass * raw_ratio / ratio * 10) / 10
        : item.mass,
      ...Object.fromEntries(
        NUTRIENTS.map((key) => [key, Number(known[key])]),
      ) as Record<typeof NUTRIENTS[number], number>,
      ...(ratio ? { raw_ratio: ratio } : {}),
      ...(known.verified ? { verified: true } : {}),
    };
  });
}
