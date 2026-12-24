-- ============================================================================
-- ROTASYNC v2 — SCHEMA MULTIEMPRESA + TELEMETRIA LGPD + RLS ESTRITA
-- Projeto Supabase: mcnbkpvxqpsrfkozfyjg
-- ============================================================================

create schema if not exists private;

-- 1. Empresas (Base de saída/retorno configurável por estabelecimento)
create table if not exists public.companies (
  id text primary key,
  name text not null,
  business_type text not null default 'Pizzaria',
  invite_code text unique not null,
  base_address_raw text not null,
  base_lat double precision not null,
  base_lng double precision not null,
  default_city text not null default '',
  default_state text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Perfis de Usuários (Administrador e Entregador com aprovação + LGPD)
create table if not exists public.courier_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  company_id text references public.companies(id) on delete set null,
  username text unique not null,
  email text unique not null,
  role text not null default 'COURIER' check (role in ('ADMIN', 'COURIER')),
  status text not null default 'PENDING_APPROVAL' check (status in ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED')),
  theme_preference text not null default 'dark' check (theme_preference in ('dark', 'light')),
  preferred_gps text not null default 'google_maps' check (preferred_gps in ('google_maps', 'waze')),
  biometric_enabled boolean not null default false,
  lgpd_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Upgrade seguro caso a tabela já exista da v1
alter table public.courier_profiles add column if not exists company_id text references public.companies(id) on delete set null;
alter table public.courier_profiles add column if not exists role text not null default 'COURIER';
alter table public.courier_profiles add column if not exists status text not null default 'APPROVED';
alter table public.courier_profiles add column if not exists lgpd_accepted_at timestamptz;

create index if not exists idx_courier_profiles_company_id on public.courier_profiles(company_id);

-- Funções auxiliares privadas (schema não exposto) para evitar recursão de RLS
create or replace function private.get_my_company_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select company_id from public.courier_profiles where id = (select auth.uid()) limit 1;
$$;

create or replace function private.is_my_company_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.courier_profiles
    where id = (select auth.uid())
      and role = 'ADMIN'
      and status = 'APPROVED'
  );
$$;

revoke all on function private.get_my_company_id() from public, anon;
revoke all on function private.is_my_company_admin() from public, anon;
grant execute on function private.get_my_company_id() to authenticated;
grant execute on function private.is_my_company_admin() to authenticated;

-- Lookup seguro de empresa por código de convite (retorna apenas dados não sensíveis)
create or replace function public.lookup_company_by_invite_code(p_invite_code text)
returns table (
  id text,
  name text,
  business_type text,
  invite_code text,
  base_address_raw text,
  base_lat double precision,
  base_lng double precision,
  default_city text,
  default_state text
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.business_type, c.invite_code, c.base_address_raw, c.base_lat, c.base_lng, c.default_city, c.default_state
  from public.companies c
  where upper(c.invite_code) = upper(trim(p_invite_code))
  limit 1;
$$;

grant execute on function public.lookup_company_by_invite_code(text) to anon, authenticated;

-- RLS: public.companies
alter table public.companies enable row level security;
grant select, insert, update on table public.companies to authenticated;

drop policy if exists "membros_leem_propria_empresa" on public.companies;
create policy "membros_leem_propria_empresa" on public.companies
  for select to authenticated
  using ( id = (select private.get_my_company_id()) );

drop policy if exists "autenticado_cria_empresa_onboarding" on public.companies;
create policy "autenticado_cria_empresa_onboarding" on public.companies
  for insert to authenticated
  with check ( true );

drop policy if exists "admin_atualiza_propria_empresa" on public.companies;
create policy "admin_atualiza_propria_empresa" on public.companies
  for update to authenticated
  using ( id = (select private.get_my_company_id()) and (select private.is_my_company_admin()) )
  with check ( id = (select private.get_my_company_id()) and (select private.is_my_company_admin()) );

-- RLS: public.courier_profiles
alter table public.courier_profiles enable row level security;
grant select, insert, update, delete on table public.courier_profiles to authenticated;

drop policy if exists "ler_proprio_perfil" on public.courier_profiles;
create policy "ler_proprio_perfil" on public.courier_profiles
  for select to authenticated
  using (
    (select auth.uid()) = id
    or (
      company_id = (select private.get_my_company_id())
      and (select private.is_my_company_admin())
    )
  );

drop policy if exists "criar_proprio_perfil" on public.courier_profiles;
create policy "criar_proprio_perfil" on public.courier_profiles
  for insert to authenticated
  with check ( (select auth.uid()) = id );

drop policy if exists "atualizar_proprio_perfil" on public.courier_profiles;
create policy "atualizar_proprio_perfil" on public.courier_profiles
  for update to authenticated
  using (
    (select auth.uid()) = id
    or (
      company_id = (select private.get_my_company_id())
      and (select private.is_my_company_admin())
    )
  )
  with check (
    (select auth.uid()) = id
    or (
      company_id = (select private.get_my_company_id())
      and (select private.is_my_company_admin())
    )
  );

drop policy if exists "remover_proprio_perfil_ou_admin" on public.courier_profiles;
create policy "remover_proprio_perfil_ou_admin" on public.courier_profiles
  for delete to authenticated
  using (
    (select auth.uid()) = id
    or (
      company_id = (select private.get_my_company_id())
      and (select private.is_my_company_admin())
      and role = 'COURIER'
    )
  );

-- Trigger de criação automática de perfil a partir do Auth
create or replace function public.handle_new_courier_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.courier_profiles (
    id, company_id, username, email, role, status, lgpd_accepted_at
  )
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data->>'company_id'), ''),
    coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(new.email, '@', 1) || '_' || substr(new.id::text, 1, 4)),
    new.email,
    case when new.raw_user_meta_data->>'role' = 'ADMIN' then 'ADMIN' else 'COURIER' end,
    case
      when new.raw_user_meta_data->>'role' = 'ADMIN' then 'APPROVED'
      when new.raw_user_meta_data->>'status' = 'APPROVED' then 'APPROVED'
      else 'PENDING_APPROVAL'
    end,
    now()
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

-- 3. Lotes / Expedições de Entregas (visíveis ao Motoboy dono e ao ADM da empresa)
create table if not exists public.delivery_batches (
  id text primary key,
  company_id text references public.companies(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  courier_name text not null default '',
  status text not null check (status in ('DRAFT', 'IN_PROGRESS', 'COMPLETED')),
  total_distance_km numeric(8, 2) not null default 0,
  total_duration_min numeric(8, 2) not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.delivery_batches add column if not exists company_id text references public.companies(id) on delete cascade;
alter table public.delivery_batches add column if not exists courier_name text not null default '';

create index if not exists idx_delivery_batches_user_id on public.delivery_batches(user_id);
create index if not exists idx_delivery_batches_company_id on public.delivery_batches(company_id);
alter table public.delivery_batches enable row level security;
grant select, insert, update, delete on table public.delivery_batches to authenticated;

drop policy if exists "ler_proprios_lotes" on public.delivery_batches;
create policy "ler_proprios_lotes" on public.delivery_batches
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or (
      company_id = (select private.get_my_company_id())
      and (select private.is_my_company_admin())
    )
  );

drop policy if exists "criar_proprios_lotes" on public.delivery_batches;
create policy "criar_proprios_lotes" on public.delivery_batches
  for insert to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "atualizar_proprios_lotes" on public.delivery_batches;
create policy "atualizar_proprios_lotes" on public.delivery_batches
  for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

drop policy if exists "remover_proprios_lotes" on public.delivery_batches;
create policy "remover_proprios_lotes" on public.delivery_batches
  for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- 4. Paradas de Entrega
create table if not exists public.delivery_stops (
  id text primary key,
  batch_id text not null references public.delivery_batches(id) on delete cascade,
  company_id text references public.companies(id) on delete cascade,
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

alter table public.delivery_stops add column if not exists company_id text references public.companies(id) on delete cascade;

create index if not exists idx_delivery_stops_user_id on public.delivery_stops(user_id);
create index if not exists idx_delivery_stops_batch_id on public.delivery_stops(batch_id);
create index if not exists idx_delivery_stops_company_id on public.delivery_stops(company_id);
alter table public.delivery_stops enable row level security;
grant select, insert, update, delete on table public.delivery_stops to authenticated;

drop policy if exists "ler_proprias_paradas" on public.delivery_stops;
create policy "ler_proprias_paradas" on public.delivery_stops
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or (
      company_id = (select private.get_my_company_id())
      and (select private.is_my_company_admin())
    )
  );

drop policy if exists "criar_proprias_paradas" on public.delivery_stops;
create policy "criar_proprias_paradas" on public.delivery_stops
  for insert to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "atualizar_proprias_paradas" on public.delivery_stops;
create policy "atualizar_proprias_paradas" on public.delivery_stops
  for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

drop policy if exists "remover_proprias_paradas" on public.delivery_stops;
create policy "remover_proprias_paradas" on public.delivery_stops
  for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- 5. Telemetria Ao Vivo (LGPD: registro efêmero, mantido SOMENTE durante rota ativa)
create table if not exists public.courier_live_locations (
  courier_id uuid primary key references auth.users(id) on delete cascade,
  company_id text not null references public.companies(id) on delete cascade,
  username text not null,
  is_on_route boolean not null default false,
  latitude double precision,
  longitude double precision,
  active_batch_id text,
  active_progress_label text not null default '',
  current_destination_address text not null default '',
  completed_stops_in_batch integer not null default 0,
  total_stops_in_batch integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_live_locations_company on public.courier_live_locations(company_id, is_on_route);
alter table public.courier_live_locations enable row level security;
grant select, insert, update, delete on table public.courier_live_locations to authenticated;

drop policy if exists "admin_e_dono_leem_telemetria_ativa" on public.courier_live_locations;
create policy "admin_e_dono_leem_telemetria_ativa" on public.courier_live_locations
  for select to authenticated
  using (
    (select auth.uid()) = courier_id
    or (
      company_id = (select private.get_my_company_id())
      and (select private.is_my_company_admin())
      and is_on_route = true
    )
  );

drop policy if exists "motoboy_publica_propria_telemetria" on public.courier_live_locations;
create policy "motoboy_publica_propria_telemetria" on public.courier_live_locations
  for insert to authenticated
  with check ( (select auth.uid()) = courier_id );

drop policy if exists "motoboy_atualiza_propria_telemetria" on public.courier_live_locations;
create policy "motoboy_atualiza_propria_telemetria" on public.courier_live_locations
  for update to authenticated
  using ( (select auth.uid()) = courier_id )
  with check ( (select auth.uid()) = courier_id );

drop policy if exists "motoboy_limpa_propria_telemetria" on public.courier_live_locations;
create policy "motoboy_limpa_propria_telemetria" on public.courier_live_locations
  for delete to authenticated
  using ( (select auth.uid()) = courier_id );
