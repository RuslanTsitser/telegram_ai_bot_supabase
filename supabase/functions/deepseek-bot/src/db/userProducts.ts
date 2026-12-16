import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Ingredient, NUTRIENTS } from "../utils/ingredients.ts";
import { productKey, UserProduct } from "../utils/userProducts.ts";

export const PRODUCT_FIELDS = `id, name, ${
  NUTRIENTS.join(", ")
}, raw_ratio, verified`;

/** Продукты пользователя: сначала проверенные им, затем самые частые. */
export async function loadUserProducts(
  supabase: SupabaseClient,
  userId: number,
): Promise<UserProduct[]> {
  const { data, error } = await supabase
    .from("user_products")
    .select(PRODUCT_FIELDS)
    .eq("user_id", userId)
    .order("verified", { ascending: false })
    .order("uses", { ascending: false })
    .order("last_used_at", { ascending: false })
    .order("id");
  if (error) throw error;
  return (data ?? []) as unknown as UserProduct[];
}

/** То же для анализа: он работает и без базы, поэтому при сбое список пуст. */
export const getUserProducts = (supabase: SupabaseClient, userId: number) =>
  loadUserProducts(supabase, userId).catch((error): UserProduct[] => {
    console.error("Error loading user products:", error);
    return [];
  });

/** Убирает оценку ИИ, вместо которой пользователь выбрал точный продукт. */
export async function deleteUnverifiedProduct(
  supabase: SupabaseClient,
  userId: number,
  nameKey: string,
): Promise<void> {
  const { error } = await supabase
    .from("user_products")
    .delete()
    .eq("user_id", userId)
    .eq("name_key", nameKey)
    .eq("verified", false);
  if (error) console.error("Error deleting user product:", error);
}

/** Запоминает продукты блюда. `edited` — названия, значения которых исправил пользователь. */
export async function saveUserProducts(
  supabase: SupabaseClient,
  userId: number,
  ingredients: Ingredient[],
  edited: ReadonlySet<string> = new Set(),
): Promise<void> {
  // Один продукт может встретиться в блюде дважды
  const products = new Map(ingredients.map((item) => {
    const name_key = productKey(item.name);
    const { mass: _mass, verified: _verified, ...product } = item;
    return [name_key, { ...product, name_key, edited: edited.has(name_key) }];
  }));
  products.delete("");
  if (products.size === 0) return;

  const { error } = await supabase.rpc("save_user_products", {
    p_user_id: userId,
    p_products: [...products.values()],
  });
  if (error) console.error("Error saving user products:", error);
}
