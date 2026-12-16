-- Продукты блюда с весом и пищевой ценностью на 100 г.
-- Выполнить до выкладки deepseek-bot, get-food-analyses и edit-food-analysis.
alter table public.food_analysis add column if not exists ingredients jsonb;
