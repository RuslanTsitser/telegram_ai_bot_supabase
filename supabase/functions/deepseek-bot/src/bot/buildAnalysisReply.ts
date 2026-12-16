import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { WEB_APP_URL } from "../config/botConfig.ts";
import {
  countUserRecords,
  getOtherCaloriesToday,
} from "../db/analysisRecords.ts";
import { getUserCalculations } from "../db/userProfile.ts";
import { UserProfile } from "../interfaces/Database.ts";
import { FoodAnalysis } from "../interfaces/FoodAnalysis.ts";
import { formatFoodAnalysisMessage } from "../utils/formatFoodAnalysisMessage.ts";
import { Clarification } from "../utils/clarification.ts";
import { createI18n, I18n } from "../utils/i18n.ts";

export const DELETE = "analysis_delete";
export const CLARIFY = "clarify_";

// Сколько первых записей сопровождать подсказкой про исправление
const EDIT_HINT_RECORDS = 3;

interface AnalysisReplyParams {
  supabase: SupabaseClient;
  response: FoodAnalysis;
  language: string;
  profile: UserProfile | null;
  /** Сообщение пользователя, которое анализировали. */
  message: { message_id: number; date: number; chat: { id: number } };
  userId: number;
  isEdit: boolean;
}

const MAX_SHORT_BUTTON = 14;

/** Варианты ответа с разницей в калориях. Короткие стоят в один ряд. */
function clarificationRows(i18n: I18n, { options }: Clarification) {
  const buttons = options.map(({ label, delta }, index) => ({
    text: delta === 0
      ? `✓ ${label || i18n.t("clarify_keep")}`
      : `${label} ${delta > 0 ? "+" : "−"}${Math.abs(delta)}`,
    callback_data: `${CLARIFY}${index}`,
  }));
  const isShort = buttons.length <= 3 &&
    buttons.every(({ text }) => text.length <= MAX_SHORT_BUTTON);
  return isShort ? [buttons] : buttons.map((button) => [button]);
}

/** editMessageId — сообщение с едой, состав которой можно исправить. */
export function analysisKeyboard(
  i18n: I18n,
  editMessageId: number | null,
  clarification?: Clarification | null,
) {
  const open = { text: i18n.t("open_diary"), web_app: { url: WEB_APP_URL } };
  const remove = { text: i18n.t("analysis_delete"), callback_data: DELETE };
  if (editMessageId === null) return { inline_keyboard: [[remove, open]] };

  const edit = {
    text: i18n.t("analysis_edit"),
    web_app: { url: `${WEB_APP_URL}/?message=${editMessageId}` },
  };
  return {
    inline_keyboard: [
      ...(clarification ? clarificationRows(i18n, clarification) : []),
      [edit, remove],
      [open],
    ],
  };
}

/** Собирает текст и кнопки ответа. Запись к этому моменту может быть не сохранена. */
export async function buildAnalysisReply({
  supabase,
  response,
  language,
  profile,
  message,
  userId,
  isEdit,
}: AnalysisReplyParams) {
  if (response.error) {
    return {
      text: formatFoodAnalysisMessage(response, language),
      options: { parse_mode: "HTML" as const },
    };
  }

  const isFood = response.content_type !== "activity";
  const [otherCalories, calculations, recordsCount] = await Promise.all([
    isFood
      ? getOtherCaloriesToday(supabase, userId, message, profile?.timezone)
      : null,
    isFood && profile ? getUserCalculations(supabase, userId) : null,
    isEdit ? null : countUserRecords(supabase, userId),
  ]);

  return {
    text: formatFoodAnalysisMessage(response, language, {
      dayCalories: otherCalories === null
        ? null
        : otherCalories + (Number(response.calories) || 0),
      targetCalories: calculations?.target_calories,
      showEditHint: recordsCount !== null && recordsCount < EDIT_HINT_RECORDS,
    }),
    options: {
      parse_mode: "HTML" as const,
      reply_markup: analysisKeyboard(
        createI18n(language),
        isFood ? message.message_id : null,
        response.clarification,
      ),
    },
  };
}
