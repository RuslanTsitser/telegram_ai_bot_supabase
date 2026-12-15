-- Переход на Telegram Stars. Выполнить ДО деплоя deepseek-bot.
-- Уникальность payments.yookassa_payment_id (хранит telegram_payment_charge_id)
-- в базе уже есть, она защищает от повторной обработки платежа.

-- Цена в звёздах (целое число). NULL у платного тарифа = бот его не показывает.
alter table public.subscription_plans
  add column if not exists price_stars integer
  check (price_stars > 0);

-- Задать цены платным тарифам (подставить цену и id):
-- update public.subscription_plans set price_stars = <ЦЕНА> where id = '<ID>';
