-- Core schema. Already applied to the "tally" Supabase project through the connector
-- (migration 20261018204515 tally_core); kept here so the database can be rebuilt from the repo.

-- One row per trader: their business name.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  business_name text not null check (char_length(business_name) between 1 and 80),
  created_at timestamptz not null default now()
);

-- A trader's customers. First name plus optional mobile, nothing else.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  mobile text check (mobile is null or char_length(mobile) <= 20),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index customers_user_name_idx on public.customers (user_id, lower(name));

-- Sales and payments. Money stored in pence to avoid rounding errors.
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  customer_id uuid not null,
  kind text not null check (kind in ('sale', 'payment')),
  item text check (item is null or char_length(item) <= 80),
  quantity integer check (quantity is null or quantity > 0),
  amount_pence integer not null check (amount_pence > 0),
  paid boolean not null default false,
  due_date date,
  source_text text check (source_text is null or char_length(source_text) <= 500),
  created_at timestamptz not null default now(),
  -- the customer must belong to the same trader
  foreign key (customer_id, user_id) references public.customers (id, user_id) on delete cascade
);
create index entries_user_customer_idx on public.entries (user_id, customer_id);

alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.entries enable row level security;

create policy "Traders manage only their own profile" on public.profiles
  for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Traders manage only their own customers" on public.customers
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Traders manage only their own entries" on public.entries
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Balance per customer: unpaid sales minus payments. security_invoker makes the view obey RLS.
create view public.customer_balances with (security_invoker = true) as
select
  c.id,
  c.user_id,
  c.name,
  c.mobile,
  coalesce(sum(case when e.kind = 'sale' and not e.paid then e.amount_pence
                    when e.kind = 'payment' then -e.amount_pence
                    else 0 end), 0)::integer as balance_pence,
  min(e.due_date) filter (where e.kind = 'sale' and not e.paid) as next_due,
  max(e.created_at) as last_activity
from public.customers c
left join public.entries e on e.customer_id = c.id
group by c.id;

grant select on public.customer_balances to authenticated;
revoke all on public.customer_balances from anon;
