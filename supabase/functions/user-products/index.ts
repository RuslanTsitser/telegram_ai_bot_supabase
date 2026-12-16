import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withTelegramAuth } from "../_shared/auth.ts";
import {
  loadUserProducts,
  PRODUCT_FIELDS,
} from "../deepseek-bot/src/db/userProducts.ts";
import { sanitizeIngredients } from "../deepseek-bot/src/utils/ingredients.ts";
import { productKey } from "../deepseek-bot/src/utils/userProducts.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

const fail = (status: number, error: string) =>
  json({ success: false, error }, status);

// Личная база продуктов: список, правка и удаление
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

    if (req.method === "GET") {
      return json({
        success: true,
        data: await loadUserProducts(supabase, userId),
      });
    }

    const id = url.searchParams.get("id");
    if (!id) return fail(400, "id is required");

    if (req.method === "PUT") {
      // Вес у продукта в базе не хранится, он нужен только для проверки
      const [product] = sanitizeIngredients([
        { ...await req.json(), mass: 100 },
      ]);
      const name_key = product ? productKey(product.name) : "";
      if (!name_key) return fail(400, "name is required");

      const { mass: _mass, raw_ratio: _ratio, ...values } = product;
      const { data, error } = await supabase
        .from("user_products")
        .update({ ...values, name_key, verified: true })
        .eq("id", id)
        .eq("user_id", userId)
        .select(PRODUCT_FIELDS)
        .maybeSingle();
      if (error?.code === "23505") {
        return fail(409, "Продукт с таким названием уже есть");
      }
      if (error) throw error;
      return data ? json({ success: true, data }) : fail(404, "Not found");
    }

    if (req.method === "DELETE") {
      const { error } = await supabase
        .from("user_products")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw error;
      return json({ success: true });
    }

    return fail(405, "Method not allowed");
  } catch (error) {
    console.error("Error in user-products:", error);
    return fail(500, "Internal server error");
  }
}, { required: true }));
