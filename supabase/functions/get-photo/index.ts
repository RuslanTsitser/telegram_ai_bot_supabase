import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getBotTokens, withTelegramAuth } from "../_shared/auth.ts";

// Отдаёт фото из анализа его владельцу. Ссылка Telegram содержит токен бота,
// поэтому наружу уходит только само изображение.
// GET /get-photo?type=food|activity&id=<uuid>

const TABLES: Record<string, string> = {
  food: "food_analysis",
  activity: "physical_activities",
};

const cors = { "Access-Control-Allow-Origin": "*" };

function fail(status: number, error: string): Response {
  return new Response(JSON.stringify({ success: false, error }), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

async function downloadFromTelegram(
  fileId: string,
  token: string,
): Promise<Response | null> {
  try {
    const info = await fetch(
      `https://api.telegram.org/bot${token}/getFile?file_id=${
        encodeURIComponent(fileId)
      }`,
    ).then((r) => r.json());
    if (!info.ok) return null;

    const file = await fetch(
      `https://api.telegram.org/file/bot${token}/${info.result.file_path}`,
    );
    return file.ok ? file : null;
  } catch {
    // Текст ошибки не логируем: в нём может быть URL с токеном
    console.error("Failed to download photo from Telegram");
    return null;
  }
}

Deno.serve(withTelegramAuth(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: { ...cors, "Access-Control-Allow-Methods": "GET, OPTIONS" },
    });
  }
  if (req.method !== "GET") return fail(405, "Method not allowed");

  const params = new URL(req.url).searchParams;
  const table = TABLES[params.get("type") ?? "food"];
  const id = params.get("id");
  const userId = params.get("telegram_user_id");
  if (!table || !id || !userId) return fail(400, "Invalid parameters");

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const { data, error } = await supabase
    .from(table)
    .select("image_file_id, bot_id")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("Error loading photo record:", error);
    return fail(500, "Internal server error");
  }
  if (!data?.image_file_id) return fail(404, "Photo not found");

  // file_id действует только для своего бота; у старых записей бот неизвестен
  const tokens = getBotTokens();
  const candidates = tokens[data.bot_id]
    ? [tokens[data.bot_id]]
    : Object.values(tokens);

  for (const token of candidates) {
    const file = await downloadFromTelegram(data.image_file_id, token);
    if (file) {
      return new Response(file.body, {
        status: 200,
        headers: {
          ...cors,
          "Content-Type": "image/jpeg",
          "Cache-Control": "private, max-age=86400",
        },
      });
    }
  }
  return fail(404, "Photo not found");
}, { required: true }));
