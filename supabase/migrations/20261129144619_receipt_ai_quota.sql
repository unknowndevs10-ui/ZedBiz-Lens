-- Keep receipt vision costs bounded per authenticated owner. The client cannot
-- read or modify this table; the RPC derives the owner from auth.uid().
create table if not exists public.receipt_ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default (now() at time zone 'utc')::date,
  request_count integer not null default 0 check (request_count between 0 and 5),
  primary key (user_id, usage_date)
);

alter table public.receipt_ai_usage enable row level security;
revoke all on public.receipt_ai_usage from public, anon, authenticated;

-- SECURITY DEFINER is intentional: this narrowly scoped RPC is needed for an
-- atomic quota update while the usage table remains inaccessible to clients.
-- It accepts no user-supplied IDs and always derives ownership from auth.uid().
create or replace function public.consume_receipt_ai_quota()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  consumed boolean := false;
begin
  if caller_id is null then
    return false;
  end if;

  insert into public.receipt_ai_usage (user_id, usage_date, request_count)
  values (caller_id, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, usage_date) do update
    set request_count = public.receipt_ai_usage.request_count + 1
    where public.receipt_ai_usage.request_count < 5
  returning true into consumed;

  return coalesce(consumed, false);
end;
$$;

revoke all on function public.consume_receipt_ai_quota() from public, anon;
grant execute on function public.consume_receipt_ai_quota() to authenticated;
