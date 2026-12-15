-- Закрывает прямой доступ к данным по публичному (anon) ключу.
-- Edge Functions работают с service_role, который обходит RLS,
-- поэтому бот, приложение и напоминания от этих политик не зависят.

begin;

drop policy if exists "Enable delete access for all users" on public.food_analysis;
drop policy if exists "Enable read access for all users" on public.food_analysis;

drop policy if exists "Users can delete their own physical activities" on public.physical_activities;
drop policy if exists "Users can insert their own physical activities" on public.physical_activities;
drop policy if exists "Users can update their own physical activities" on public.physical_activities;
drop policy if exists "Users can view their own physical activities" on public.physical_activities;

drop policy if exists "Allow delete without auth" on public.user_profiles;
drop policy if exists "Allow insert without auth" on public.user_profiles;
drop policy if exists "Allow select without auth" on public.user_profiles;
drop policy if exists "Allow update without auth" on public.user_profiles;

drop policy if exists "Enable read access for all users" on public.message_relationships;
drop policy if exists "Allow all operations from authenticated requests" on public.message_relationships;

drop policy if exists "Users can insert their own events" on public.events;

drop policy if exists "Service role can insert reminder history" on public.reminder_history;
drop policy if exists "Service role can update reminder history" on public.reminder_history;

drop policy if exists "Service role can delete support threads" on public.support_threads;
drop policy if exists "Service role can insert support threads" on public.support_threads;
drop policy if exists "Service role can update support threads" on public.support_threads;
drop policy if exists "Users can read their own support threads" on public.support_threads;

drop policy if exists "Service role can read all reminders" on public.user_reminders;
drop policy if exists "Service role can update all reminders" on public.user_reminders;

-- Функции с правами владельца тоже обходят RLS
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

commit;
