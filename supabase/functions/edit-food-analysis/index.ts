import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";
import { withTelegramAuth } from "../_shared/auth.ts";
import {
  estimateIngredients,
  reviewIngredients,
} from "../deepseek-bot/src/ai/ingredients.ts";
import { buildAnalysisReply } from "../deepseek-bot/src/bot/buildAnalysisReply.ts";
import { getBotConfig } from "../deepseek-bot/src/config/botConfig.ts";
import { getBotMessageId } from "../deepseek-bot/src/db/messageRelationships.ts";
import {
  getUserProducts,
  saveUserProducts,
} from "../deepseek-bot/src/db/userProducts.ts";
import { getUserProfile } from "../deepseek-bot/src/db/userProfile.ts";
import {
  sanitizeIngredients,
  sumIngredients,
} from "../deepseek-bot/src/utils/ingredients.ts";
import { productKey } from "../deepseek-bot/src/utils/userProducts.ts";

const FIELDS =
  "id, description, mass, calories, protein, carbs, sugar, fats, saturated_fats, fiber, nutrition_score, recommendation, ingredients, has_image, created_at";
const MAX_TEXT_LENGTH = 200;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

const fail = (status: number, error: string) =>
  json({ success: false, error }, status);

async function getLanguage(
  supabase: SupabaseClient,
  userId: number,
): Promise<string> {
  const { data } = await supabase
    .from("users")
    .select("language")
    .eq("telegram_user_id", userId)
    .maybeSingle();
  return data?.language || "ru";
}

/** Продукты, которым пользователь сейчас задал пищевую ценность. */
function getEditedProducts(value: unknown): Set<string> {
  if (!Array.isArray(value)) return new Set();
  return new Set(
    value.filter((item) => item?.edited === true)
      .map((item) => productKey(String(item.name ?? ""))),
  );
}

/** Переписывает ответ бота в чате. Запись к этому моменту уже сохранена. */
async function updateBotMessage(
  supabase: SupabaseClient,
  userId: number,
  language: string,
  // deno-lint-ignore no-explicit-any
  record: any,
): Promise<void> {
  const bot = getBotConfig(record.bot_id);
  const { data: link } = await getBotMessageId(
    supabase,
    record.message_id,
    record.chat_id,
    record.bot_id,
  );
  if (!bot?.token || !link?.bot_message_id) return;

  const reply = await buildAnalysisReply({
    supabase,
    response: {
      ...record,
      content_type: "food",
      ingredients: record.ingredients ?? [],
    },
    language,
    profile: await getUserProfile(supabase, userId),
    message: {
      message_id: Number(record.message_id),
      date: new Date(record.created_at).getTime() / 1000,
      chat: { id: Number(record.chat_id) },
    },
    userId,
    isEdit: true,
  });

  const response = await fetch(
    `https://api.telegram.org/bot${bot.token}/editMessageText`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: record.chat_id,
        message_id: link.bot_message_id,
        text: reply.text,
        ...reply.options,
      }),
    },
  );
  if (!response.ok) {
    console.error("Error updating bot message:", await response.text());
  }
}

Deno.serve(withTelegramAuth(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS });
  }

  try {
    const url = new URL(req.url);
    const userId = Number(url.searchParams.get("telegram_user_id"));
    if (!userId) return fail(400, "telegram_user_id is required");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    // Запись по сообщению: её открывает кнопка «Исправить» в чате
    if (req.method === "GET") {
      const messageId = Number(url.searchParams.get("message_id"));
      if (!messageId) return fail(400, "message_id is required");

      const { data, error } = await supabase
        .from("food_analysis")
        .select(FIELDS)
        .eq("user_id", userId)
        .eq("message_id", messageId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? json({ success: true, data }) : fail(404, "Not found");
    }

    const body = await req.json();
    const language = await getLanguage(supabase, userId);

    // Пищевая ценность продуктов, которые пользователь дописал
    if (req.method === "POST") {
      const text = String(body.text ?? "").trim().slice(0, MAX_TEXT_LENGTH);
      if (!text) return fail(400, "text is required");
      return json({
        success: true,
        data: await estimateIngredients(
          text,
          language,
          await getUserProducts(supabase, userId),
        ),
      });
    }

    if (req.method === "PUT") {
      const ingredients = sanitizeIngredients(body.ingredients);
      const description = String(body.description ?? "").trim().slice(0, 300);
      if (!body.analysis_id || !description || ingredients.length === 0) {
        return fail(
          400,
          "analysis_id, description and ingredients are required",
        );
      }

      // Прежние оценка и совет относятся к старому составу
      const review = await reviewIngredients(description, ingredients, language)
        .catch((error) => {
          console.error("Error reviewing ingredients:", error);
          return { recommendation: "" };
        });

      const { data, error } = await supabase
        .from("food_analysis")
        .update({
          description,
          ingredients,
          ...sumIngredients(ingredients),
          ...review,
          // Вопрос относился к прежнему составу
          clarification: null,
        })
        .eq("id", body.analysis_id)
        .eq("user_id", userId)
        .select(`${FIELDS}, message_id, chat_id, bot_id`)
        .maybeSingle();
      if (error) throw error;
      if (!data) return fail(404, "Not found");

      const edited = getEditedProducts(body.ingredients);
      // Старая запись без состава — одно блюдо целиком, продуктом его не считаем
      const isWholeDish = ingredients.length === 1 &&
        ingredients[0].name === description;
      if (edited.size > 0 || !isWholeDish) {
        await saveUserProducts(supabase, userId, ingredients, edited);
      }

      // Запись уже изменена, поэтому сбой Telegram не делает запрос неудачным
      await updateBotMessage(supabase, userId, language, data)
        .catch((error) => console.error("Error updating bot message:", error));

      const { message_id: _m, chat_id: _c, bot_id: _b, ...record } = data;
      return json({ success: true, data: record });
    }

    return fail(405, "Method not allowed");
  } catch (error) {
    console.error("Error in edit-food-analysis:", error);
    return fail(500, "Internal server error");
  }
}, { required: true }));
