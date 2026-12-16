import { CONFIDENCE_LEVELS, FoodAnalysis } from "../interfaces/FoodAnalysis.ts";
import { getFoodImagePrompt } from "../prompts/foodImagePrompt.ts";
import { getImageUrlFromTelegram } from "../telegram/getImageUrlFromTelegram.ts";
import { createI18n } from "../utils/i18n.ts";
import { buildClarification } from "../utils/clarification.ts";
import { NUTRIENTS, sumIngredients } from "../utils/ingredients.ts";
import { UserProduct } from "../utils/userProducts.ts";
import { askModel } from "./askModel.ts";
import {
  INGREDIENTS_SCHEMA,
  normalizeScore,
  parseIngredients,
} from "./ingredients.ts";

const CLARIFICATION_SCHEMA = {
  type: "object",
  properties: {
    kind: { type: "string", enum: ["none", "mass", "type"] },
    question: { type: "string" },
    ingredient: { type: "integer" },
    current_label: { type: "string" },
    options: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          name: { type: "string" },
          mass: { type: "number" },
          ...Object.fromEntries(
            NUTRIENTS.map((key) => [key, { type: "number" }]),
          ),
        },
        required: ["label", "name", "mass", ...NUTRIENTS],
        additionalProperties: false,
      },
    },
  },
  required: ["kind", "question", "ingredient", "current_label", "options"],
  additionalProperties: false,
};

const ANALYSIS_SCHEMA = {
  type: "object",
  properties: {
    content_type: { type: "string", enum: ["food", "activity"] },
    description: { type: "string" },
    ingredients: INGREDIENTS_SCHEMA,
    burned_calories: { type: "number" },
    nutrition_score: { type: "integer" },
    recommendation: { type: "string" },
    confidence: { type: "string", enum: CONFIDENCE_LEVELS },
    accuracy_tip: { type: "string" },
    clarification: CLARIFICATION_SCHEMA,
  },
  required: [
    "content_type",
    "description",
    "ingredients",
    "burned_calories",
    "nutrition_score",
    "recommendation",
    "confidence",
    "accuracy_tip",
    "clarification",
  ],
  additionalProperties: false,
};

function failedAnalysis(error: string): FoodAnalysis {
  return {
    description: "",
    ...sumIngredients([]),
    nutrition_score: 0,
    recommendation: "",
    ingredients: [],
    error,
  };
}

export async function handleFoodImage(
  fileId: string | null,
  userText: string | null,
  botToken: string,
  languageCode: string = "ru",
  userProfile?: {
    height_cm: number | null;
    weight_kg: number | null;
    gender: number | null;
    birth_year: number | null;
  } | null,
  products: UserProduct[] = [],
): Promise<FoodAnalysis> {
  const i18n = createI18n(languageCode);

  try {
    const imageUrl = fileId
      ? await getImageUrlFromTelegram(fileId, botToken)
      : null;
    if (fileId && !imageUrl) {
      return failedAnalysis(i18n.t("image_get_error"));
    }

    const answer = await askModel(
      getFoodImagePrompt(languageCode, userProfile, products),
      [
        { type: "text", text: userText || i18n.t("image_default_prompt") },
        ...(imageUrl
          ? [{ type: "image_url" as const, image_url: { url: imageUrl } }]
          : []),
      ],
      ANALYSIS_SCHEMA,
    );
    const description = String(answer.description ?? "").trim();

    if (answer.content_type === "activity") {
      return {
        content_type: "activity",
        description,
        ...sumIngredients([]),
        calories: Math.max(Math.round(Number(answer.burned_calories) || 0), 0),
        nutrition_score: 0,
        recommendation: "",
        ingredients: [],
      };
    }

    const ingredients = parseIngredients(answer.ingredients, products);
    if (ingredients.length === 0) {
      return failedAnalysis(i18n.t("food_not_found"));
    }

    return {
      content_type: "food",
      description: description || ingredients.map((i) => i.name).join(", "),
      ...sumIngredients(ingredients),
      nutrition_score: normalizeScore(answer.nutrition_score),
      recommendation: String(answer.recommendation ?? ""),
      confidence: CONFIDENCE_LEVELS.find((level) =>
        level === answer.confidence
      ),
      accuracy_tip: String(answer.accuracy_tip ?? "").trim(),
      ingredients,
      // Если часть продуктов отсеялась, номер в вопросе указывает не туда
      clarification: ingredients.length === answer.ingredients.length
        ? buildClarification(
          answer.clarification,
          ingredients,
          answer.confidence === "high",
        )
        : null,
    };
  } catch (error) {
    console.error("Error processing food image:", error);
    return failedAnalysis(i18n.t("response_processing_error"));
  }
}
