import {
  Ingredient,
  NUTRIENTS,
  sanitizeIngredients,
} from "../utils/ingredients.ts";
import { askModel } from "./askModel.ts";

export const INGREDIENTS_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      name: { type: "string" },
      mass: { type: "number" },
      cooked_mass: { type: "number" },
      ...Object.fromEntries(NUTRIENTS.map((key) => [key, { type: "number" }])),
    },
    required: ["name", "mass", "cooked_mass", ...NUTRIENTS],
    additionalProperties: false,
  },
};

export const INGREDIENT_FIELDS = `Поля каждого продукта в ingredients:
- name: короткое название готового продукта, без веса и без слов «сухой» и «сырой», например "Макароны варёные"
- mass: вес в граммах (для напитков — миллилитры). Если пользователь назвал вес сухого или сырого продукта, запиши его без изменений. Если он не уточнил состояние, считай, что это вес готового
- calories, protein, fats, saturated_fats, carbs, sugar, fiber: значения НА 100 Г продукта, а не на порцию, в том же состоянии, что и mass: для сухого веса — сухого продукта, для готового — готового
- cooked_mass: вес этого же продукта в готовом блюде. Отличается от mass, только если mass — вес сухого или сырого. Из 100 г сухого получается: макароны 220 г, рис 280 г, гречка и бобовые 250 г. Из 100 г сырого мяса, птицы или рыбы — 75 г. В остальных случаях равен mass`;

/**
 * Разбирает продукты из ответа модели. Вес сухих и сырых продуктов переводит
 * в готовый так, чтобы калории и БЖУ порции не изменились.
 */
export function parseIngredients(value: unknown): Ingredient[] {
  if (!Array.isArray(value)) return [];

  return sanitizeIngredients(value.map((item) => {
    const ratio = Number(item?.mass) / Number(item?.cooked_mass);
    // Малая разница и невозможные значения — не готовка, а ошибка модели
    if (!(ratio > 0.2 && ratio < 2) || Math.abs(ratio - 1) < 0.05) return item;

    return {
      ...item,
      mass: item.cooked_mass,
      raw_ratio: ratio,
      ...Object.fromEntries(
        NUTRIENTS.map((key) => [key, Number(item[key]) * ratio]),
      ),
    };
  }));
}

/** Находит пищевую ценность продуктов, которые пользователь дописал сам. */
export async function estimateIngredients(
  text: string,
  languageCode: string,
): Promise<Ingredient[]> {
  const answer = await askModel(
    `Ты нутрициолог. Пользователь добавляет в блюдо продукты. Перечисли только то, что он назвал.
Если вес не указан, возьми обычную порцию. Если в тексте нет еды или напитков, верни пустой список.

${INGREDIENT_FIELDS}

Верни JSON: {"ingredients": [...]}. Названия пиши на языке с кодом ${languageCode}.`,
    text,
    {
      type: "object",
      properties: { ingredients: INGREDIENTS_SCHEMA },
      required: ["ingredients"],
      additionalProperties: false,
    },
  );
  return parseIngredients(answer.ingredients);
}

/** Обновляет оценку и совет после правки состава. */
export async function reviewIngredients(
  description: string,
  ingredients: Ingredient[],
  languageCode: string,
): Promise<{ nutrition_score: number; recommendation: string }> {
  const answer = await askModel(
    `Ты нутрициолог. Оцени блюдо по составу.
Верни JSON:
- nutrition_score: целое число от 1 до 10, насколько блюдо питательно и сбалансировано
- recommendation: одно короткое предложение с самым полезным советом, до 100 символов, на языке с кодом ${languageCode}`,
    JSON.stringify({
      description,
      ingredients: ingredients.map(({ name, mass }) => ({ name, mass })),
    }),
    {
      type: "object",
      properties: {
        nutrition_score: { type: "integer" },
        recommendation: { type: "string" },
      },
      required: ["nutrition_score", "recommendation"],
      additionalProperties: false,
    },
  );
  return {
    nutrition_score: normalizeScore(answer.nutrition_score),
    recommendation: String(answer.recommendation ?? ""),
  };
}

export function normalizeScore(value: unknown): number {
  return Math.min(Math.max(Math.round(Number(value) || 0), 0), 10);
}
