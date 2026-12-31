-- Already applied to the "tally" Supabase project through the connector
-- (migration 20261018204604 reminders_log); kept here so the database can be rebuilt from the repo.

-- Logs each WhatsApp reminder a trader opens, so the success metric can be counted.
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  customer_id uuid not null,
  amount_pence integer not null,
  created_at timestamptz not null default now(),
  foreign key (customer_id, user_id) references public.customers (id, user_id) on delete cascade
);
alter table public.reminders enable row level security;
create policy "Traders manage only their own reminders" on public.reminders
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
