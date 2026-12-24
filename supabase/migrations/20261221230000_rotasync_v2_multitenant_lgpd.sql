-- Migration v2 RotaSync: Multiempresa, Endereço Base Configurável, Aprovação ADM, Telemetria LGPD e RLS
-- Aplicar no SQL Editor do Supabase (mcnbkpvxqpsrfkozfyjg) ou via `supabase db push`
-- Conteúdo idêntico a supabase/schema.sql

create schema if not exists private;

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

alter table public.courier_profiles add column if not exists company_id text references public.companies(id) on delete set null;
alter table public.courier_profiles add column if not exists role text not null default 'COURIER';
alter table public.courier_profiles add column if not exists status text not null default 'APPROVED';
alter table public.courier_profiles add column if not exists lgpd_accepted_at timestamptz;
create index if not exists idx_courier_profiles_company_id on public.courier_profiles(company_id);

alter table public.delivery_batches add column if not exists company_id text references public.companies(id) on delete cascade;
alter table public.delivery_batches add column if not exists courier_name text not null default '';
create index if not exists idx_delivery_batches_company_id on public.delivery_batches(company_id);

alter table public.delivery_stops add column if not exists company_id text references public.companies(id) on delete cascade;
create index if not exists idx_delivery_stops_company_id on public.delivery_stops(company_id);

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
