-- Bound Gemini usage for the public demo even when a caller creates multiple
-- accounts. The table is not exposed to API roles; only the quota RPC writes it.
create table if not exists public.receipt_ai_global_usage (
  usage_date date primary key,
  request_count integer not null default 0
    check (request_count between 0 and 100)
);

alter table public.receipt_ai_global_usage enable row level security;
revoke all on public.receipt_ai_global_usage from public, anon, authenticated;

-- The account limit remains five per local Zambia day. A transaction-scoped
-- advisory lock serializes quota checks so concurrent users cannot exceed the
-- 100-request global daily ceiling.
create or replace function public.consume_receipt_ai_quota()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  caller_id uuid := auth.uid();
  today date := timezone('Africa/Lusaka', now())::date;
  global_count integer;
  user_count integer;
  global_daily_limit constant integer := 100;
  user_daily_limit constant integer := 5;
begin
  if caller_id is null then
    return false;
  end if;

  perform pg_advisory_xact_lock(
    hashtext('zedbiz:receipt-ai-global'),
    hashtext(today::text)
  );

  select request_count into global_count
  from public.receipt_ai_global_usage
  where usage_date = today
  for update;

  if coalesce(global_count, 0) >= global_daily_limit then
    return false;
  end if;

  select request_count into user_count
  from public.receipt_ai_usage
  where user_id = caller_id and usage_date = today
  for update;

  if coalesce(user_count, 0) >= user_daily_limit then
    return false;
  end if;

  insert into public.receipt_ai_global_usage (usage_date, request_count)
  values (today, 1)
  on conflict (usage_date) do update
    set request_count = public.receipt_ai_global_usage.request_count + 1;

  insert into public.receipt_ai_usage (user_id, usage_date, request_count)
  values (caller_id, today, 1)
  on conflict (user_id, usage_date) do update
    set request_count = public.receipt_ai_usage.request_count + 1;

  return true;
end;
$$;

revoke all on function public.consume_receipt_ai_quota() from public, anon;
grant execute on function public.consume_receipt_ai_quota() to authenticated;
