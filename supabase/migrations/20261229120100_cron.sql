-- Runs the two background jobs. Kept apart because pg_cron exists only on the hosted project.
create extension if not exists pg_cron;
select cron.schedule('saathi-expire-requests', '20 seconds', 'select public.expire_requests()');
select cron.schedule('saathi-day5', '* * * * *', 'select public.ask_due_followups()');
select cron.schedule('saathi-tidy', '15 21 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '2 days';
    delete from public.rate_limits where window_start < now() - interval '1 day'$$);
