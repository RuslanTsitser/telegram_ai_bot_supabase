import { Context } from "https://deno.land/x/grammy@v1.8.3/mod.ts";
import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { BotConfig } from "../config/botConfig.ts";
import { getFoodByMessage, saveClarifiedFood } from "../db/analysisRecords.ts";
import { getUserMessageId } from "../db/messageRelationships.ts";
import { getUserProfile } from "../db/userProfile.ts";
import {
  deleteUnverifiedProduct,
  saveUserProducts,
} from "../db/userProducts.ts";
import { logEvent } from "../utils/analytics.ts";
import { applyClarification } from "../utils/clarification.ts";
import { I18n } from "../utils/i18n.ts";
import { productKey } from "../utils/userProducts.ts";
import { editAnalysisReply } from "./analysisReply.ts";
import { buildAnalysisReply, CLARIFY } from "./buildAnalysisReply.ts";

/** Ответ на уточняющий вопрос. Возвращает false, если нажата другая кнопка. */
export async function handleClarificationAnswer(
  ctx: Context,
  config: BotConfig,
  supabase: SupabaseClient,
  i18n: I18n,
  language: string,
): Promise<boolean> {
  const query = ctx.callbackQuery;
  if (!query?.data?.startsWith(CLARIFY)) return false;

  const fail = async () => {
    await ctx.answerCallbackQuery(i18n.t("clarify_error"));
    return true;
  };
  if (!query.message) return await fail();

  const userId = query.from.id;
  const chatId = query.message.chat.id;
  const messageId = await getUserMessageId(
    supabase,
    query.message.message_id,
    chatId,
    config.id,
  );
  if (messageId === null) return await fail();

  const key = {
    user_id: userId,
    message_id: messageId,
    chat_id: chatId,
    bot_id: config.id,
  };
  const record = await getFoodByMessage(supabase, key);
  if (!record?.clarification) return await fail();

  const { clarification } = record;
  const index = Number(query.data.slice(CLARIFY.length));
  const ingredients = applyClarification(
    record.ingredients ?? [],
    clarification,
    index,
  );
  const previousKey = productKey(
    record.ingredients?.[clarification.target]?.name ?? "",
  );
  // Второе нажатие на кнопку запись уже не изменит
  const saved = ingredients &&
    await saveClarifiedFood(supabase, key, ingredients);
  if (!saved) return await fail();

  // Ответ о самом продукте запоминаем и больше об этом не спрашиваем
  const answer = clarification.options[index].ingredient;
  if (clarification.kind === "type" && answer) {
    const answerKey = productKey(answer.name);
    await saveUserProducts(supabase, userId, [answer], new Set([answerKey]));
    if (previousKey !== answerKey) {
      await deleteUnverifiedProduct(supabase, userId, previousKey);
    }
  }

  const reply = await buildAnalysisReply({
    supabase,
    response: { ...saved, content_type: "food" },
    language,
    profile: await getUserProfile(supabase, userId),
    message: {
      message_id: messageId,
      date: new Date(saved.created_at).getTime() / 1000,
      chat: { id: chatId },
    },
    userId,
    isEdit: true,
  });
  await editAnalysisReply(ctx, chatId, query.message.message_id, reply);
  await ctx.answerCallbackQuery();
  await logEvent(userId, "telegram", "clarification_answered", {
    kind: clarification.kind,
    delta: clarification.options[index].delta,
  });
  return true;
}
