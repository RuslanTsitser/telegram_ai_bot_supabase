import { Clarification } from "../utils/clarification.ts";
import { Ingredient } from "../utils/ingredients.ts";

export const CONFIDENCE_LEVELS = ["high", "medium", "low"] as const;

export interface FoodAnalysis {
  content_type?: "food" | "activity";
  description: string;
  mass: number;
  calories: number;
  protein: number;
  carbs: number;
  sugar: number;
  fats: number;
  saturated_fats: number;
  fiber: number;
  nutrition_score: number;
  recommendation: string;
  ingredients: Ingredient[];
  /** Уверенность ИИ в оценке. Не сохраняется: после правки состава не нужна. */
  confidence?: typeof CONFIDENCE_LEVELS[number];
  /** Что уточнить, чтобы оценка стала точнее. */
  accuracy_tip?: string;
  /** Вопрос с вариантами ответа. null — уточнять нечего. */
  clarification?: Clarification | null;
  error?: string;
}
