-- Личная база продуктов: пищевая ценность на 100 г готового продукта.
-- Выполнить до выкладки deepseek-bot, edit-food-analysis и user-products.
create table if not exists public.user_products (
  id uuid primary key default gen_random_uuid(),
  user_id bigint not null,
  name text not null,
  -- Название без регистра, «ё» и знаков: по нему продукт узнаётся повторно
  name_key text not null,
  calories numeric not null,
  protein numeric not null,
  fats numeric not null,
  saturated_fats numeric not null,
  carbs numeric not null,
  sugar numeric not null,
  fiber numeric not null,
  -- Доля веса до готовки: 80 г сухих макарон в 176 г варёных — 0,4545
  raw_ratio numeric,
  -- true: значения задал пользователь, false: их оценил ИИ
  verified boolean not null default false,
  uses integer not null default 0,
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, name_key)
);

-- Доступ только у функций с сервисным ключом
alter table public.user_products enable row level security;
revoke all on public.user_products from anon, authenticated;

-- Запоминает продукты блюда. Известному продукту увеличивает счётчик, а его
-- значения меняет, только если их исправил пользователь (edited).
create or replace function public.save_user_products(
  p_user_id bigint,
  p_products jsonb
) returns void
language sql
set search_path = ''
as $$
  insert into public.user_products as known (
    user_id, name, name_key, calories, protein, fats, saturated_fats,
    carbs, sugar, fiber, raw_ratio, verified, uses
  )
  select
    p_user_id, p.name, p.name_key, p.calories, p.protein, p.fats,
    p.saturated_fats, p.carbs, p.sugar, p.fiber, p.raw_ratio, p.edited, 1
  from jsonb_to_recordset(p_products) as p(
    name text, name_key text, calories numeric, protein numeric, fats numeric,
    saturated_fats numeric, carbs numeric, sugar numeric, fiber numeric,
    raw_ratio numeric, edited boolean
  )
  on conflict (user_id, name_key) do update set
    name = case when excluded.verified then excluded.name else known.name end,
    calories = case when excluded.verified then excluded.calories else known.calories end,
    protein = case when excluded.verified then excluded.protein else known.protein end,
    fats = case when excluded.verified then excluded.fats else known.fats end,
    saturated_fats = case when excluded.verified then excluded.saturated_fats else known.saturated_fats end,
    carbs = case when excluded.verified then excluded.carbs else known.carbs end,
    sugar = case when excluded.verified then excluded.sugar else known.sugar end,
    fiber = case when excluded.verified then excluded.fiber else known.fiber end,
    raw_ratio = coalesce(known.raw_ratio, excluded.raw_ratio),
    verified = known.verified or excluded.verified,
    uses = known.uses + 1,
    last_used_at = now();
$$;

revoke execute on function public.save_user_products(bigint, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_user_products(bigint, jsonb)
  to service_role;
