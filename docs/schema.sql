create table if not exists public.trips (
  owner uuid not null,
  city text not null,
  country text not null,
  region text not null default '',
  code text not null,
  lat double precision not null,
  lon double precision not null,
  created_at timestamptz not null default now(),
  primary key(owner,lat,lon)
);
alter table public.trips enable row level security;
revoke all on public.trips from anon, authenticated;
grant select, insert, update, delete on public.trips to service_role;
