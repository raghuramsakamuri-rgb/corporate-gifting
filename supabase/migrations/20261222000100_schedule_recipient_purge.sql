-- Delete recipient personal data automatically once its retention date has passed.
-- Runs every day at 02:15 UTC (07:45 IST). Re-running this file is safe: the job is replaced, not duplicated.
create extension if not exists pg_cron with schema pg_catalog;

select cron.unschedule(jobid) from cron.job where jobname = 'purge-recipients';
select cron.schedule('purge-recipients', '15 2 * * *', $$select public.purge_expired_recipient_data()$$);
