import { Context } from "https://deno.land/x/grammy@v1.8.3/mod.ts";
import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleFoodImage } from "../ai/handleFoodImage.ts";
import { BotConfig } from "../config/botConfig.ts";
import { insertFoodAnalysis, updateUserStreaks } from "../db/foodAnalysis.ts";
import {
  claimMessageProcessing,
  releaseMessageClaim,
  updateMessageRelationshipBotMessageId,
} from "../db/messageRelationships.ts";
import { insertPhysicalActivity } from "../db/physicalActivity.ts";
import { createReminderIfNeeded } from "../db/reminders.ts";
import { getSubscriptionPlanByPromoCode } from "../db/subscriptions.ts";
import {
  activateTrialByPromoCode,
  getUserByTelegramId,
  tryActivateTrialIfAvailable,
  updateUserPromo,
} from "../db/upsertUser.ts";
import { checkUserLimits } from "../db/userLimits.ts";
import { getUserProducts, saveUserProducts } from "../db/userProducts.ts";
import { getUserProfile } from "../db/userProfile.ts";
import {
  FoodAnalysisData,
  PhysicalActivityData,
} from "../interfaces/Database.ts";
import { replyWithAvailableSubscriptions } from "../telegram/subscriptionHandlers.ts";
import { logEvent } from "../utils/analytics.ts";
import { I18n } from "../utils/i18n.ts";
import {
  removeProgress,
  sendAnalysisReply,
  sendProgress,
} from "./analysisReply.ts";
import { buildAnalysisReply } from "./buildAnalysisReply.ts";

export async function handleFoodTextAnalysis(
  ctx: Context,
  config: BotConfig,
  supabase: SupabaseClient,
  i18n: I18n,
  userLanguage: string,
  chatType: string,
): Promise<boolean> {
  // Проверка наличия сообщения, текста, пользователя и чата
  if (!ctx.message || !ctx.message.text || !ctx.from || !ctx.chat) {
    return false;
  }

  // Проверяем лимиты пользователя
  const userLimits = await checkUserLimits(ctx.from.id, supabase);

  // Проверяем, является ли текст - промокодом
  const plans = await getSubscriptionPlanByPromoCode(
    supabase,
    ctx.message.text,
  );

  if (plans && plans.length > 0) {
    // Проверяем, не использован ли промокод уже
    const user = await getUserByTelegramId(supabase, ctx.from.id);
    const usedPromo = user?.used_promo || [];

    if (usedPromo.includes(ctx.message.text)) {
      await ctx.reply(i18n.t("subscription_trial_already_used"));
      return true;
    }

    // Обновляем промокод пользователя
    const success = await updateUserPromo(
      supabase,
      ctx.from.id,
      ctx.message.text,
    );

    if (success) {
      await ctx.reply(
        i18n.t("promo_code_updated", { code: ctx.message.text }),
      );
    } else {
      await ctx.reply(i18n.t("promo_code_update_error"));
      return true;
    }

    // Активируем триал по промокоду
    const trialActivated = await activateTrialByPromoCode(
      supabase,
      ctx.from.id,
      ctx.message.text,
    );

    if (trialActivated) {
      // Логируем активацию триала по промокоду
      await logEvent(ctx.from.id, "telegram", "trial_activated", {
        promo_code: ctx.message.text,
      });

      // Получаем обновленную дату окончания премиума
      const updatedUser = await getUserByTelegramId(supabase, ctx.from.id);
      if (updatedUser?.premium_expires_at) {
        const trialEndDate = new Date(updatedUser.premium_expires_at);
        await ctx.reply(
          i18n.t("subscription_trial_activated_reply") + "\n\n" +
            i18n.t("subscription_expires", {
              date: trialEndDate.toLocaleDateString(
                userLanguage === "en" ? "en-US" : "ru-RU",
              ),
            }),
        );
      } else {
        await ctx.reply(i18n.t("subscription_trial_activated_reply"));
      }
    }
    return true;
  }

  if (!userLimits.canAnalyzeText) {
    // Логируем достижение лимита
    await logEvent(ctx.from.id, "telegram", "limit_reached", {
      limit_type: "text",
      is_premium: userLimits.isPremium,
    });

    if (!userLimits.isPremium) {
      // Пытаемся автоматически активировать триал, если доступен
      const trialActivated = await tryActivateTrialIfAvailable(
        supabase,
        ctx.from.id,
      );

      if (trialActivated) {
        // Логируем автоматическую активацию триала
        await logEvent(ctx.from.id, "telegram", "trial_activated", {
          auto_activated: true,
        });

        // Получаем обновленную дату окончания премиума для уведомления
        const updatedUser = await getUserByTelegramId(supabase, ctx.from.id);
        if (updatedUser?.premium_expires_at) {
          const trialEndDate = new Date(updatedUser.premium_expires_at);
          await ctx.reply(
            i18n.t("subscription_trial_auto_activated") + "\n\n" +
              i18n.t("subscription_expires", {
                date: trialEndDate.toLocaleDateString(
                  userLanguage === "en" ? "en-US" : "ru-RU",
                ),
              }),
          );
        } else {
          await ctx.reply(i18n.t("subscription_trial_auto_activated"));
        }

        // Повторно проверяем лимиты (теперь пользователь премиум)
        const updatedLimits = await checkUserLimits(ctx.from.id, supabase);
        if (updatedLimits.canAnalyzeText) {
          // Продолжаем анализ, если теперь есть доступ
          // (код продолжит выполнение после этого блока)
        } else {
          // Если все еще нет доступа - показываем сообщение
          await ctx.reply(i18n.t("text_analysis_limit_reached"));
          const ok = await replyWithAvailableSubscriptions(
            ctx,
            supabase,
            i18n,
          );
          if (!ok) {
            await ctx.reply(i18n.t("text_analysis_subscribe"));
          }
          return true;
        }
      } else {
        // Триал недоступен - показываем сообщение о подписке
        await ctx.reply(i18n.t("text_analysis_limit_reached"));
        const ok = await replyWithAvailableSubscriptions(
          ctx,
          supabase,
          i18n,
        );
        if (!ok) {
          await ctx.reply(i18n.t("text_analysis_subscribe"));
        }
        return true;
      }
    } else {
      await ctx.reply(i18n.t("access_check_error"));
      return true;
    }
  }

  // Блокируем повторный анализ на ретраях Telegram webhook (~60с)
  const claimed = await claimMessageProcessing(
    supabase,
    ctx.message.message_id,
    ctx.chat.id,
    config.id,
  );
  if (!claimed) {
    return true;
  }

  console.log("received food text for analysis", chatType);

  const progressId = chatType === "private"
    ? await sendProgress(ctx, i18n)
    : null;
  let sentMessage;

  try {
    // Получаем профиль пользователя для расчета калорий при активности
    const [userProfile, products] = await Promise.all([
      getUserProfile(supabase, ctx.from.id),
      getUserProducts(supabase, ctx.from.id),
    ]);

    const response = await handleFoodImage(
      null,
      ctx.message.text,
      config.token,
      userLanguage,
      userProfile
        ? {
          height_cm: userProfile.height_cm,
          weight_kg: userProfile.weight_kg,
          gender: userProfile.gender,
          birth_year: userProfile.birth_year,
        }
        : null,
      products,
    );

    if (chatType === "private") {
      const reply = await buildAnalysisReply({
        supabase,
        response,
        language: userLanguage,
        profile: userProfile,
        message: ctx.message,
        userId: ctx.from.id,
        isEdit: false,
      });
      sentMessage = await sendAnalysisReply(ctx, progressId, reply);
    }

    console.log("sentMessage food text", sentMessage);

    // Store the relationship in Supabase
    if (sentMessage) {
      const { data, error } = await updateMessageRelationshipBotMessageId(
        supabase,
        ctx.message.message_id,
        ctx.chat.id,
        config.id,
        sentMessage.message_id,
      );

      console.log(
        "message_relationships food text",
        data,
        error,
      );

      // Store analysis data (food or activity)
      if (!response.error) {
        if (response.content_type === "activity") {
          // Сохраняем физическую активность
          const activityData: PhysicalActivityData = {
            chat_id: ctx.chat.id,
            user_id: ctx.from.id,
            message_id: ctx.message.message_id,
            bot_id: config.id,
            description: response.description,
            calories: response.calories,
            recommendation: response.recommendation,
            has_image: false,
            user_text: ctx.message.text,
          };
          await insertPhysicalActivity(supabase, activityData);

          // Логируем успешный анализ активности
          await logEvent(ctx.from.id, "telegram", "physical_activity_text", {
            has_error: false,
            calories: response.calories,
          });
        } else {
          // Сохраняем анализ еды
          const foodAnalysisData: FoodAnalysisData = {
            chat_id: ctx.chat.id,
            user_id: ctx.from.id,
            message_id: ctx.message.message_id,
            bot_id: config.id,
            description: response.description,
            mass: response.mass,
            calories: response.calories,
            protein: response.protein,
            carbs: response.carbs,
            sugar: response.sugar,
            fats: response.fats,
            saturated_fats: response.saturated_fats,
            fiber: response.fiber,
            nutrition_score: response.nutrition_score,
            recommendation: response.recommendation,
            ingredients: response.ingredients,
            clarification: response.clarification ?? null,
            has_image: false,
            user_text: ctx.message.text,
          };
          await insertFoodAnalysis(supabase, foodAnalysisData);
          await saveUserProducts(supabase, ctx.from.id, response.ingredients);

          // Обновляем стрики пользователя
          await updateUserStreaks(supabase, ctx.from.id);

          // Логируем успешный анализ текста
          await logEvent(ctx.from.id, "telegram", "food_analysis_text", {
            has_error: false,
            calories: response.calories,
            nutrition_score: response.nutrition_score,
          });

          // Создаем напоминание о еде, если у пользователя его еще нет
          await createReminderIfNeeded(supabase, ctx.from.id);
        }
      } else {
        // Логируем ошибку анализа
        await logEvent(ctx.from.id, "telegram", "food_analysis_text", {
          has_error: true,
          error: response.error,
        });
      }
    } else {
      // Не удалось отправить ответ — снимаем claim для возможного ретрая
      await releaseMessageClaim(
        supabase,
        ctx.message.message_id,
        ctx.chat.id,
        config.id,
      );
    }
  } catch (error) {
    console.error("Error in handleFoodTextAnalysis:", error);
    if (!sentMessage) await removeProgress(ctx, progressId);
    await releaseMessageClaim(
      supabase,
      ctx.message.message_id,
      ctx.chat.id,
      config.id,
    );
    throw error;
  }

  return true;
}
