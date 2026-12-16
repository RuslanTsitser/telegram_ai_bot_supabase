import { FoodAnalysis } from "../interfaces/FoodAnalysis.ts";
import { createI18n, formatNumber } from "./i18n.ts";

export interface AnalysisMessageOptions {
  /** Калории за сегодня вместе с этой записью. Без поля строка не выводится. */
  dayCalories?: number | null;
  /** Норма на день. Есть, только если заполнен профиль. */
  targetCalories?: number | null;
  /** Подсказать, что анализ можно исправить. */
  showEditHint?: boolean;
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/** Текст ответа с анализом в разметке HTML. */
export function formatFoodAnalysisMessage(
  response: FoodAnalysis,
  languageCode: string,
  options: AnalysisMessageOptions = {},
): string {
  if (response.error) {
    return escapeHtml(response.error);
  }

  const i18n = createI18n(languageCode);
  const number = (value: number) =>
    formatNumber(Math.round(Number(value) || 0), languageCode);
  const calories = `${number(response.calories)} ${i18n.t("kcal")}`;
  const description = escapeHtml(response.description ?? "");
  const isActivity = response.content_type === "activity";
  const hint = options.showEditHint
    ? i18n.t(isActivity ? "analysis_edit_hint" : "food_edit_hint")
    : "";

  const blocks = isActivity
    ? [
      `🏃 ${description}`,
      `<b>${i18n.t("calories_burned", { calories })}</b>`,
      hint,
    ]
    : [
      [
        `🍽 ${description}`,
        // Один продукт повторил бы название блюда
        ...(response.ingredients.length > 1 ||
            response.ingredients.some((item) => item.raw_ratio)
          ? response.ingredients.map((item) => {
            const raw = item.raw_ratio
              ? ` (${
                i18n.t("raw_mass", {
                  mass: number(item.mass * item.raw_ratio),
                })
              })`
              : "";
            return `• ${escapeHtml(item.name)}, ${number(item.mass)} ${
              i18n.t("g")
            }${raw}`;
          })
          : []),
      ].join("\n"),
      `<b>${calories}</b>, ${
        i18n.t("portion", { mass: number(response.mass) })
      }\n` +
      i18n.t("macros", {
        protein: number(response.protein),
        fats: number(response.fats),
        carbs: number(response.carbs),
      }),
      formatDayCalories(i18n, number, options),
      response.recommendation
        ? `💡 ${escapeHtml(response.recommendation)}`
        : "",
      formatConfidence(i18n, response),
      response.clarification
        ? `❓ ${escapeHtml(response.clarification.question)}`
        : "",
      hint,
    ];

  return blocks.filter(Boolean).join("\n\n");
}

function formatConfidence(
  i18n: ReturnType<typeof createI18n>,
  { confidence, accuracy_tip, clarification }: FoodAnalysis,
): string {
  if (!confidence) return "";
  const level = i18n.t(`confidence_${confidence}`);
  // Вопрос с кнопками заменяет совет, что уточнить
  return accuracy_tip && confidence !== "high" && !clarification
    ? `🎯 ${level}. ${escapeHtml(accuracy_tip)}`
    : `🎯 ${level}`;
}

function formatDayCalories(
  i18n: ReturnType<typeof createI18n>,
  number: (value: number) => string,
  { dayCalories, targetCalories }: AnalysisMessageOptions,
): string {
  if (dayCalories === null || dayCalories === undefined) return "";
  return targetCalories
    ? i18n.t("day_calories_of_goal", {
      calories: number(dayCalories),
      goal: number(targetCalories),
    })
    : i18n.t("day_calories", { calories: number(dayCalories) });
}
