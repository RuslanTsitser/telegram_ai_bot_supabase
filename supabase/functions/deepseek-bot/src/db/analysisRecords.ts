import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Clarification } from "../utils/clarification.ts";
import { Ingredient, sumIngredients } from "../utils/ingredients.ts";

const TABLES = ["food_analysis", "physical_activities"] as const;

interface MessageKey {
  user_id: number;
  message_id: number;
  chat_id: number;
  bot_id: string;
}

const localDay = (date: Date, timezone: string): string =>
  date.toLocaleDateString("en-CA", { timeZone: timezone });

/**
 * Калории за сегодня без записи по этому сообщению.
 * null — сообщение не сегодняшнее или данные не загрузились.
 */
export async function getOtherCaloriesToday(
  supabase: SupabaseClient,
  userId: number,
  message: { message_id: number; date: number; chat: { id: number } },
  timezone?: string | null,
): Promise<number | null> {
  // Дневник в приложении тоже считает день по UTC, пока пояс не задан
  const zone = timezone || "UTC";
  const today = localDay(new Date(), zone);
  if (localDay(new Date(message.date * 1000), zone) !== today) return null;

  // Сутки с запасом на перевод часов, точный день отбираем ниже
  const since = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("food_analysis")
    .select("calories, created_at, message_id, chat_id")
    .eq("user_id", userId)
    .gte("created_at", since);

  if (error) {
    console.error("Error loading today's calories:", error);
    return null;
  }

  return data
    .filter((row) =>
      localDay(new Date(row.created_at), zone) === today &&
      !(Number(row.message_id) === message.message_id &&
        Number(row.chat_id) === message.chat.id)
    )
    .reduce((sum, row) => sum + (Number(row.calories) || 0), 0);
}

/** Сколько всего записей у пользователя. null — не удалось посчитать. */
export async function countUserRecords(
  supabase: SupabaseClient,
  userId: number,
): Promise<number | null> {
  const results = await Promise.all(
    TABLES.map((table) =>
      supabase
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq("user_id", userId)
    ),
  );

  const failed = results.find((result) => result.error);
  if (failed) {
    console.error("Error counting user records:", failed.error);
    return null;
  }
  return results.reduce((sum, result) => sum + (result.count ?? 0), 0);
}

/** Удаляет запись о еде или активности, созданную по сообщению пользователя. */
export async function deleteAnalysisByMessage(
  supabase: SupabaseClient,
  key: MessageKey,
): Promise<boolean> {
  const results = await Promise.all(
    TABLES.map((table) => supabase.from(table).delete().match(key)),
  );

  const failed = results.find((result) => result.error);
  if (failed) console.error("Error deleting analysis:", failed.error);
  return !failed;
}

/** Запись о еде по этому сообщению. null — её нет. */
export async function getFoodByMessage(
  supabase: SupabaseClient,
  key: MessageKey,
) {
  const { data, error } = await supabase
    .from("food_analysis")
    .select("ingredients, clarification")
    .match(key)
    .maybeSingle();

  if (error) console.error("Error loading food analysis:", error);
  return data as {
    ingredients: Ingredient[];
    clarification: Clarification | null;
  } | null;
}

/** Сохраняет состав после ответа на вопрос. null — на него уже ответили. */
export async function saveClarifiedFood(
  supabase: SupabaseClient,
  key: MessageKey,
  ingredients: Ingredient[],
) {
  const { data, error } = await supabase
    .from("food_analysis")
    .update({
      ingredients,
      ...sumIngredients(ingredients),
      clarification: null,
    })
    .match(key)
    .not("clarification", "is", null)
    .select()
    .maybeSingle();

  if (error) console.error("Error saving clarified food:", error);
  return data;
}
