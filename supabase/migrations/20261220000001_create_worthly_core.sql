create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  currency text not null default 'TRY' check (char_length(currency) = 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  category text check (category is null or char_length(category) <= 80),
  price numeric(12,2) not null check (price > 0),
  currency text not null default 'TRY' check (char_length(currency) = 3),
  image_url text,
  estimated_uses_per_month integer not null check (estimated_uses_per_month > 0 and estimated_uses_per_month <= 10000),
  estimated_lifespan_months integer not null check (estimated_lifespan_months > 0 and estimated_lifespan_months <= 1200),
  ai_verdict text check (ai_verdict in ('worth_it', 'reasonable', 'rethink')),
  ai_reasoning text,
  cost_per_use_estimate numeric(12,2),
  status text not null default 'considering' check (status in ('considering', 'owned', 'skipped', 'deferred')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  used_at date not null default (now() at time zone 'UTC')::date,
  created_at timestamptz not null default now(),
  unique(product_id, used_at)
);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.usage_logs enable row level security;

create policy profiles_select_own on public.profiles for select using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles for insert with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy profiles_delete_own on public.profiles for delete using ((select auth.uid()) = id);

create policy products_select_own on public.products for select using ((select auth.uid()) = user_id);
create policy products_insert_own on public.products for insert with check ((select auth.uid()) = user_id);
create policy products_update_own on public.products for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy products_delete_own on public.products for delete using ((select auth.uid()) = user_id);

create policy usage_select_own on public.usage_logs for select using ((select auth.uid()) = user_id);
create policy usage_insert_own on public.usage_logs for insert with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.products p
    where p.id = product_id and p.user_id = (select auth.uid())
  )
);
create policy usage_delete_own on public.usage_logs for delete using ((select auth.uid()) = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles(id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'))
  on conflict (id) do update set full_name = excluded.full_name;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create index products_user_created_idx on public.products(user_id, created_at desc);
create index usage_logs_product_used_idx on public.usage_logs(product_id, used_at desc);
