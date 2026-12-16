-- Уточняющий вопрос к анализу еды: варианты ответа с готовым пересчётом.
-- Выполнить до выкладки deepseek-bot и edit-food-analysis.
alter table public.food_analysis add column if not exists clarification jsonb;
