-- Run the recipient-data purge every day at 02:15 UTC (07:45 IST).
-- Skipped where pg_cron isn't available (e.g. the local test database);
-- Supabase provides it.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.unschedule(jobid) from cron.job where jobname = 'purge-recipients';
    perform cron.schedule('purge-recipients', '15 2 * * *', 'select public.purge_expired_recipient_data()');
  end if;
end
$$;
