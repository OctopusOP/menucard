-- =====================================================================
-- Cafe production schema
--
-- Security model
--   * Browsers never talk to Supabase. Every read/write goes through the
--     Next.js server using the service_role (secret) key.
--   * Every table has RLS enabled with NO policies, and anon/authenticated
--     have no grants, so the public API key can read or change nothing.
--   * Orders are created only through place_order(), which re-prices every
--     line from menu_items and validates everything in one transaction.
--
-- Run once in Supabase Dashboard -> SQL Editor. Safe to re-run.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Menu items (renames the original "MenuCard" table, keeping its rows)
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('public."MenuCard"') is not null
     and to_regclass('public.menu_items') is null then
    alter table public."MenuCard" rename to menu_items;
  end if;
end $$;

create table if not exists public.menu_items (
  id          bigint generated always as identity primary key,
  item_name   text           not null,
  item_price  numeric(10, 2) not null check (item_price >= 0),
  item_type   text           not null,
  created_at  timestamptz    not null default now()
);

alter table public.menu_items
  add column if not exists description  text,
  add column if not exists is_available boolean     not null default true,
  add column if not exists sort_order   integer     not null default 0,
  add column if not exists updated_at   timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'menu_items_name_len') then
    alter table public.menu_items
      add constraint menu_items_name_len  check (char_length(item_name) between 1 and 120),
      add constraint menu_items_type_len  check (char_length(item_type) between 1 and 60),
      add constraint menu_items_desc_len  check (description is null or char_length(description) <= 500),
      add constraint menu_items_price_max check (item_price <= 100000);
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Cafe settings (single row)
-- ---------------------------------------------------------------------
create table if not exists public.cafe_settings (
  id               smallint primary key default 1 check (id = 1),
  cafe_name        text    not null default 'Our Cafe' check (char_length(cafe_name) between 1 and 80),
  accepting_orders boolean not null default true,
  updated_at       timestamptz not null default now()
);
insert into public.cafe_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Tables (each has an unguessable token printed in its QR code)
-- ---------------------------------------------------------------------
create table if not exists public.cafe_tables (
  id         bigint generated always as identity primary key,
  label      text        not null unique check (char_length(label) between 1 and 40),
  token      text        not null unique check (char_length(token) >= 22),
  is_active  boolean     not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Staff accounts and sessions
-- ---------------------------------------------------------------------
create table if not exists public.staff (
  id            uuid primary key default gen_random_uuid(),
  username      text        not null check (username ~ '^[a-z0-9._-]{3,32}$'),
  display_name  text        not null check (char_length(display_name) between 1 and 60),
  password_hash text        not null,
  role          text        not null check (role in ('admin', 'staff')),
  is_active     boolean     not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index if not exists staff_username_key on public.staff (lower(username));

create table if not exists public.staff_sessions (
  id           uuid primary key default gen_random_uuid(),
  staff_id     uuid        not null references public.staff (id) on delete cascade,
  token_hash   text        not null unique,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  last_seen_at timestamptz not null default now(),
  ip           text,
  user_agent   text
);
create index if not exists staff_sessions_staff_idx on public.staff_sessions (staff_id);
create index if not exists staff_sessions_expiry_idx on public.staff_sessions (expires_at);

create table if not exists public.login_attempts (
  id           bigint generated always as identity primary key,
  username     text        not null,
  ip           text,
  success      boolean     not null,
  attempted_at timestamptz not null default now()
);
create index if not exists login_attempts_user_idx on public.login_attempts (username, attempted_at desc);
create index if not exists login_attempts_ip_idx   on public.login_attempts (ip, attempted_at desc);

-- ---------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id           bigint generated always as identity primary key,
  table_id     bigint         not null references public.cafe_tables (id),
  guest_ref    text           not null,           -- sha256 of the guest's device cookie
  status       text           not null default 'pending'
               check (status in ('pending','accepted','preparing','ready','served','cancelled')),
  note         text           check (note is null or char_length(note) <= 300),
  total        numeric(12, 2) not null check (total >= 0),
  created_at   timestamptz    not null default now(),
  updated_at   timestamptz    not null default now(),
  updated_by   uuid           references public.staff (id) on delete set null
);
create index if not exists orders_status_idx on public.orders (status, created_at desc);
create index if not exists orders_guest_idx  on public.orders (table_id, guest_ref, created_at desc);

create table if not exists public.order_items (
  id           bigint generated always as identity primary key,
  order_id     bigint         not null references public.orders (id) on delete cascade,
  menu_item_id bigint         references public.menu_items (id) on delete set null,
  item_name    text           not null,           -- snapshot at order time
  unit_price   numeric(10, 2) not null,           -- snapshot at order time
  qty          integer        not null check (qty between 1 and 20)
);
create index if not exists order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------------
-- Audit log of staff/admin actions
-- ---------------------------------------------------------------------
create table if not exists public.audit_log (
  id         bigint generated always as identity primary key,
  staff_id   uuid        references public.staff (id) on delete set null,
  action     text        not null,
  details    jsonb       not null default '{}'::jsonb,
  ip         text,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

-- ---------------------------------------------------------------------
-- place_order: the ONLY way an order is created.
-- Prices come from menu_items, never from the client.
-- ---------------------------------------------------------------------
create or replace function public.place_order(
  p_table_token text,
  p_guest_ref   text,
  p_items       jsonb,
  p_note        text
) returns bigint
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_table_id  bigint;
  v_accepting boolean;
  v_order_id  bigint;
  v_total     numeric(12, 2) := 0;
  v_lines     int;
  v_recent    int;
  v_missing   int;
begin
  select accepting_orders into v_accepting from cafe_settings where id = 1;
  if not coalesce(v_accepting, false) then
    raise exception 'NOT_ACCEPTING' using errcode = 'P0001';
  end if;

  select id into v_table_id from cafe_tables where token = p_table_token and is_active;
  if v_table_id is null then
    raise exception 'INVALID_TABLE' using errcode = 'P0001';
  end if;

  if p_guest_ref is null or char_length(p_guest_ref) <> 64 then
    raise exception 'INVALID_GUEST' using errcode = 'P0001';
  end if;

  if p_note is not null and char_length(p_note) > 300 then
    raise exception 'INVALID_NOTE' using errcode = 'P0001';
  end if;

  if jsonb_typeof(p_items) <> 'array' then
    raise exception 'INVALID_ITEMS' using errcode = 'P0001';
  end if;
  v_lines := jsonb_array_length(p_items);
  if v_lines < 1 or v_lines > 30 then
    raise exception 'INVALID_ITEMS' using errcode = 'P0001';
  end if;

  -- Flood control: at most 5 orders per guest device per table in 10 minutes.
  select count(*) into v_recent from orders
   where table_id = v_table_id and guest_ref = p_guest_ref
     and created_at > now() - interval '10 minutes';
  if v_recent >= 5 then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  -- Every line must be {"id": <digits>, "qty": <1-2 digits>}. coalesce() makes
  -- non-objects / missing keys (which yield NULL) count as invalid.
  if exists (
    select 1 from jsonb_array_elements(p_items) e
     where not coalesce(jsonb_typeof(e) = 'object'
                        and (e->>'id')  ~ '^[0-9]{1,18}$'
                        and (e->>'qty') ~ '^[0-9]{1,2}$', false)
  ) then
    raise exception 'INVALID_ITEMS' using errcode = 'P0001';
  end if;

  -- Merge duplicate ids, then check quantities and availability.
  with lines as (
    select (e->>'id')::bigint as menu_item_id, sum((e->>'qty')::int) as qty
      from jsonb_array_elements(p_items) e group by 1
  )
  select count(*) filter (where l.qty < 1 or l.qty > 20),
         count(*) filter (where m.id is null),
         coalesce(sum(m.item_price * l.qty), 0)
    into v_lines, v_missing, v_total
    from lines l
    left join menu_items m on m.id = l.menu_item_id and m.is_available;

  if v_lines > 0 then
    raise exception 'INVALID_ITEMS' using errcode = 'P0001';
  end if;
  if v_missing > 0 then
    raise exception 'ITEM_UNAVAILABLE' using errcode = 'P0001';
  end if;

  insert into orders (table_id, guest_ref, note, total)
  values (v_table_id, p_guest_ref, nullif(btrim(p_note), ''), 0)
  returning id into v_order_id;

  -- Snapshot names/prices, then set the total from exactly those snapshots.
  insert into order_items (order_id, menu_item_id, item_name, unit_price, qty)
  select v_order_id, m.id, m.item_name, m.item_price, l.qty
    from (select (e->>'id')::bigint as menu_item_id, sum((e->>'qty')::int) as qty
            from jsonb_array_elements(p_items) e group by 1) l
    join menu_items m on m.id = l.menu_item_id and m.is_available;

  update orders
     set total = (select coalesce(sum(unit_price * qty), 0) from order_items where order_id = v_order_id)
   where id = v_order_id;

  return v_order_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Lock everything down: RLS on, no policies, no public grants.
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['menu_items','cafe_settings','cafe_tables','staff',
                           'staff_sessions','login_attempts','orders','order_items','audit_log']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, authenticated, public', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

grant usage, select on all sequences in schema public to service_role;
revoke all on function public.place_order(text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.place_order(text, text, jsonb, text) to service_role;

commit;
