-- RestoOS delivery module: run ONCE in Supabase.
-- Dashboard -> SQL Editor -> New query -> paste everything -> Run.
-- Safe to run again (uses IF NOT EXISTS).

create table if not exists riders (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text not null unique,          -- digits only, e.g. 2507XXXXXXXX
  plate       text not null,
  vehicle     text not null default 'motorbike',
  pin_hash    text not null,
  pin_salt    text not null,
  active      boolean not null default true,
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists deliveries (
  id               uuid primary key default gen_random_uuid(),
  track_token      text not null unique,
  local_order_id   text,
  order_number     integer,
  customer_name    text not null,
  customer_phone   text not null,
  address          text not null,
  dest_lat         double precision not null,
  dest_lng         double precision not null,
  pickup_lat       double precision not null,
  pickup_lng       double precision not null,
  distance_m       integer not null default 0,   -- straight line pickup -> destination
  items            jsonb not null default '[]',
  total            numeric not null default 0,
  delivery_fee     numeric not null default 0,
  prep_minutes     integer not null default 15,
  status           text not null default 'pending',  -- pending | assigned | picked_up | delivered | cancelled
  rider_id         uuid references riders(id) on delete set null,

  created_at       timestamptz not null default now(),
  assigned_at      timestamptz,
  ready_at         timestamptz,
  picked_up_at     timestamptz,
  delivered_at     timestamptz,
  cancelled_at     timestamptz,

  -- latest live state (so one query feeds every screen)
  last_lat         double precision,
  last_lng         double precision,
  last_speed       real,
  last_heading     real,
  last_battery     smallint,
  last_charging    boolean,
  last_ping_at     timestamptz,
  last_interval_s  integer,

  -- ETA
  eta_at           timestamptz,
  eta_remaining_m  integer,
  eta_phase        text,
  eta_promised_at  timestamptz,
  last_snapshot_at timestamptz,

  -- trip metrics (filled while the rider reports)
  battery_start    smallint,
  battery_end      smallint,
  battery_min      smallint,
  ping_count       integer not null default 0,
  bytes_sent       integer not null default 0,
  path_m           integer not null default 0,

  speedup          real not null default 1,      -- >1 only for demo simulation
  simulated        boolean not null default false,
  is_demo          boolean not null default false
);
create index if not exists deliveries_status_idx  on deliveries (status);
create index if not exists deliveries_created_idx on deliveries (created_at desc);
create index if not exists deliveries_rider_idx   on deliveries (rider_id);

create table if not exists delivery_pings (
  id           bigint generated always as identity primary key,
  delivery_id  uuid not null references deliveries(id) on delete cascade,
  rider_id     uuid,
  lat          double precision not null,
  lng          double precision not null,
  accuracy     real,
  speed        real,
  heading      real,
  battery      smallint,
  charging     boolean,
  net          text,
  interval_s   integer,
  sim          boolean not null default false,
  recorded_at  timestamptz not null default now()
);
create index if not exists pings_delivery_idx on delivery_pings (delivery_id, recorded_at);

create table if not exists eta_snapshots (
  id                bigint generated always as identity primary key,
  delivery_id       uuid not null references deliveries(id) on delete cascade,
  computed_at       timestamptz not null default now(),
  predicted_arrival timestamptz not null,
  remaining_m       integer,
  phase             text,
  method            text
);
create index if not exists snapshots_delivery_idx on eta_snapshots (delivery_id);

-- Lock everything: the browser (anon key) can NOT read or write these tables.
-- Only the server routes (service key, kept secret in env variables) can.
alter table riders         enable row level security;
alter table deliveries     enable row level security;
alter table delivery_pings enable row level security;
alter table eta_snapshots  enable row level security;
