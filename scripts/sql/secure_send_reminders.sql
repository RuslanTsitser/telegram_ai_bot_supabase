-- Передаёт функции send-reminders секрет из Vault.
-- До запуска создайте секрет и задайте функции то же значение в CRON_SECRET:
--   select vault.create_secret('<секрет>', 'cron_secret');

select cron.alter_job(
  job_id := (
    select jobid from cron.job
    where jobname = 'send-reminders-every-15-minutes'
  ),
  command := $job$
  select net.http_post(
    url := 'https://cmztehabpooymgggejgg.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Cron-Secret', (
        select decrypted_secret from vault.decrypted_secrets
        where name = 'cron_secret'
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) as request_id;
  $job$
);
