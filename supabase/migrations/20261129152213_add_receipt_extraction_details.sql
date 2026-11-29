-- Keep structured receipt facts with the reviewed ledger draft. The original
-- image is never stored; row-level security remains the existing owner policy.
alter table public.business_entries
  add column if not exists receipt_data jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'business_entries_receipt_data_shape_check'
      and conrelid = 'public.business_entries'::regclass
  ) then
    alter table public.business_entries
      add constraint business_entries_receipt_data_shape_check
      check (
        receipt_data is null
        or (
          source_type = 'receipt'
          and jsonb_typeof(receipt_data) = 'object'
          and jsonb_typeof(receipt_data -> 'items') = 'array'
          and jsonb_array_length(receipt_data -> 'items') <= 40
          and pg_column_size(receipt_data) <= 16384
        )
      );
  end if;
end;
$$;
