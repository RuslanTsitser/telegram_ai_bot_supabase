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
      ...Object.fromEntries(NUTRIENTS.map((key) => [key, { type: "number" }])),
    },
    required: ["name", "mass", ...NUTRIENTS],
    additionalProperties: false,
  },
};

export const INGREDIENT_FIELDS = `Поля каждого продукта в ingredients:
- name: короткое название, без веса
- mass: вес в граммах (для напитков — миллилитры)
- calories, protein, fats, saturated_fats, carbs, sugar, fiber: значения НА 100 Г продукта, а не на порцию
- состояние продукта (сухой, варёный, жареный) должно совпадать для веса и пищевой ценности`;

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
  return sanitizeIngredients(answer.ingredients);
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
