create table if not exists public.business_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entry_group_id uuid not null default gen_random_uuid(),
  type text not null check (type in ('income', 'expense')),
  entry_kind text not null default 'sale' check (entry_kind in ('sale', 'expense', 'customer_credit', 'cash_count', 'momo_fee', 'personal_transfer')),
  category text not null check (length(trim(category)) between 1 and 80),
  description text not null check (length(trim(description)) between 1 and 180),
  amount numeric(14,2) not null check (amount > 0),
  transaction_date date not null default current_date,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  confidence numeric(4,3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  source_type text not null default 'manual' check (source_type in ('voice', 'text', 'receipt', 'momo_sms', 'manual')),
  source_text text check (source_text is null or length(source_text) <= 4000),
  taxable text check (taxable is null or taxable in ('taxable', 'not_taxable', 'unsure')),
  tax_reason text check (tax_reason is null or length(tax_reason) <= 300),
  payment_status text not null default 'cash' check (payment_status in ('cash', 'credit', 'mixed', 'unknown')),
  supplier_tpin text check (supplier_tpin is null or length(supplier_tpin) <= 30),
  smart_invoice_ref text check (smart_invoice_ref is null or length(smart_invoice_ref) <= 80),
  smart_invoice_status text not null default 'unknown' check (smart_invoice_status in ('unknown', 'detected', 'needs_review', 'not_detected')),
  standard_rated boolean not null default false,
  input_vat_eligible boolean not null default false,
  synthetic boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create index if not exists business_entries_user_date_idx
  on public.business_entries (user_id, transaction_date desc);
create index if not exists business_entries_user_status_idx
  on public.business_entries (user_id, status);
create index if not exists business_entries_group_idx
  on public.business_entries (user_id, entry_group_id);

alter table public.business_entries enable row level security;
revoke all on public.business_entries from anon, public;
grant select, insert, update, delete on public.business_entries to authenticated;

create policy "business owners read their own entries"
  on public.business_entries for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "business owners add their own entries"
  on public.business_entries for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "business owners update their own entries"
  on public.business_entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "business owners delete their own entries"
  on public.business_entries for delete to authenticated
  using ((select auth.uid()) = user_id);
