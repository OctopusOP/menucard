-- MenuCard: menu items shown on / and /orders.
-- Columns match what the app reads: id, item_name, item_price, item_type.

create table if not exists public."MenuCard" (
  id          bigint generated always as identity primary key,
  item_name   text           not null,
  item_price  numeric(10, 2) not null check (item_price >= 0),
  item_type   text           not null,   -- category, e.g. 'Starters'
  created_at  timestamptz    not null default now()
);

-- RLS on with no policies: only the server (secret / service_role key)
-- can read or write. The app reads this table from server code only.
alter table public."MenuCard" enable row level security;

-- This project doesn't grant new tables to the API roles automatically,
-- so give the server role explicit access. anon/authenticated get nothing.
grant select, insert, update, delete on public."MenuCard" to service_role;

-- Sample rows (taken from components/menu.jsx) so the pages show something.
-- Delete this block if you'll add your own items.
insert into public."MenuCard" (item_name, item_price, item_type) values
  ('Chicken Lollipop',     180, 'Starters'),
  ('Paneer Butter Masala', 220, 'Main Course'),
  ('Chicken Biryani',      260, 'Main Course'),
  ('Cold Coffee',           90, 'Beverages'),
  ('Fresh Lime Soda',       70, 'Beverages');
