import { Context } from "https://deno.land/x/grammy@v1.8.3/mod.ts";
import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { BotConfig } from "../config/botConfig.ts";
import {
  deleteAnalysisByMessage,
  isFoodMessage,
} from "../db/analysisRecords.ts";
import { getUserMessageId } from "../db/messageRelationships.ts";
import { logEvent } from "../utils/analytics.ts";
import { I18n } from "../utils/i18n.ts";
import {
  analysisKeyboard,
  buildAnalysisReply,
  DELETE,
} from "./buildAnalysisReply.ts";

const DELETE_CONFIRM = "analysis_delete_confirm";
const DELETE_CANCEL = "analysis_delete_cancel";

/** Обновляет ответ бота после правки сообщения пользователем. */
export async function editAnalysisReply(
  ctx: Context,
  chatId: number,
  botMessageId: number,
  reply: Awaited<ReturnType<typeof buildAnalysisReply>>,
): Promise<void> {
  try {
    await ctx.api.editMessageText(
      chatId,
      botMessageId,
      reply.text,
      reply.options,
    );
  } catch (error) {
    // Новый анализ совпал с прежним: менять в сообщении нечего
    if (!String(error).includes("message is not modified")) throw error;
  }
}

/** Кнопка «Удалить» под анализом. Возвращает false, если нажата другая кнопка. */
export async function handleAnalysisDelete(
  ctx: Context,
  config: BotConfig,
  supabase: SupabaseClient,
  i18n: I18n,
): Promise<boolean> {
  const query = ctx.callbackQuery;
  const action = query?.data;
  if (
    !query || !action ||
    ![DELETE, DELETE_CONFIRM, DELETE_CANCEL].includes(action)
  ) {
    return false;
  }

  if (!query.message) {
    await ctx.answerCallbackQuery(i18n.t("error"));
    return true;
  }

  if (action === DELETE) {
    await ctx.editMessageReplyMarkup({
      reply_markup: {
        inline_keyboard: [[
          {
            text: i18n.t("analysis_delete_confirm"),
            callback_data: DELETE_CONFIRM,
          },
          {
            text: i18n.t("analysis_delete_cancel"),
            callback_data: DELETE_CANCEL,
          },
        ]],
      },
    });
    await ctx.answerCallbackQuery();
    return true;
  }

  const chatId = query.message.chat.id;
  const userMessageId = await getUserMessageId(
    supabase,
    query.message.message_id,
    chatId,
    config.id,
  );
  const key = userMessageId === null ? null : {
    user_id: query.from.id,
    message_id: userMessageId,
    chat_id: chatId,
    bot_id: config.id,
  };

  if (action === DELETE_CANCEL) {
    const isFood = key !== null && await isFoodMessage(supabase, key);
    await ctx.editMessageReplyMarkup({
      reply_markup: analysisKeyboard(i18n, isFood ? userMessageId : null),
    });
    await ctx.answerCallbackQuery();
    return true;
  }

  const deleted = key !== null && await deleteAnalysisByMessage(supabase, key);

  if (!deleted) {
    await ctx.answerCallbackQuery(i18n.t("analysis_delete_error"));
    return true;
  }

  await ctx.editMessageText(i18n.t("analysis_deleted"));
  await ctx.answerCallbackQuery();
  await logEvent(query.from.id, "telegram", "analysis_deleted");
  return true;
}
