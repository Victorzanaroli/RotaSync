-- ============================================================================
-- ROATSYNC — SCHEMA SUPABASE COM RLS AUDITADO (Projeto: mcnbkpvxqpsrfkozfyjg)
-- Segue estritamente o checklist oficial Supabase Security & RLS
-- ============================================================================

-- 1. Perfil dos Entregadores vinculado ao Supabase Auth
create table if not exists public.courier_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  email text unique not null,
  theme_preference text not null default 'dark' check (theme_preference in ('dark', 'light')),
  preferred_gps text not null default 'google_maps' check (preferred_gps in ('google_maps', 'waze')),
  biometric_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.courier_profiles enable row level security;
grant select, insert, update on table public.courier_profiles to authenticated;

create policy "ler_proprio_perfil" on public.courier_profiles
  for select to authenticated
  using ( (select auth.uid()) = id );

create policy "criar_proprio_perfil" on public.courier_profiles
  for insert to authenticated
  with check ( (select auth.uid()) = id );

create policy "atualizar_proprio_perfil" on public.courier_profiles
  for update to authenticated
  using ( (select auth.uid()) = id )
  with check ( (select auth.uid()) = id );

-- Trigger interna do Postgres (não exposta na API pública) para criar o perfil automaticamente no signUp
create or replace function public.handle_new_courier_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.courier_profiles (id, username, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(new.email, '@', 1) || '_' || substr(new.id::text, 1, 4)),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_courier_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_courier_user();

-- 2. Lotes / Rotas de Entregas
create table if not exists public.delivery_batches (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status text not null check (status in ('DRAFT', 'IN_PROGRESS', 'COMPLETED')),
  total_distance_km numeric(8, 2) not null default 0,
  total_duration_min numeric(8, 2) not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_delivery_batches_user_id on public.delivery_batches(user_id);
alter table public.delivery_batches enable row level security;
grant select, insert, update, delete on table public.delivery_batches to authenticated;

create policy "ler_proprios_lotes" on public.delivery_batches
  for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "criar_proprios_lotes" on public.delivery_batches
  for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "atualizar_proprios_lotes" on public.delivery_batches
  for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "remover_proprios_lotes" on public.delivery_batches
  for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- 3. Paradas de Entrega (nunca salva binário de foto no banco, apenas foto_path!)
create table if not exists public.delivery_stops (
  id text primary key,
  batch_id text not null references public.delivery_batches(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('CUSTOMER_DELIVERY', 'STORE_RETURN')),
  order_number text not null default '',
  customer_name text not null default '',
  address_raw text not null,
  complement text not null default '',
  latitude double precision,
  longitude double precision,
  items_json jsonb not null default '[]'::jsonb,
  notes text not null default '',
  is_paid boolean not null default false,
  payment_method text not null default 'OTHER',
  amount_cents integer,
  change_for_cents integer,
  foto_path text,
  sequence_order integer not null default 0,
  status text not null default 'PENDING',
  completed_at timestamptz
);

create index if not exists idx_delivery_stops_user_id on public.delivery_stops(user_id);
create index if not exists idx_delivery_stops_batch_id on public.delivery_stops(batch_id);
alter table public.delivery_stops enable row level security;
grant select, insert, update, delete on table public.delivery_stops to authenticated;

create policy "ler_proprias_paradas" on public.delivery_stops
  for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "criar_proprias_paradas" on public.delivery_stops
  for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "atualizar_proprias_paradas" on public.delivery_stops
  for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "remover_proprias_paradas" on public.delivery_stops
  for delete to authenticated
  using ( (select auth.uid()) = user_id );
