-- Tharcian's Garage: tábla és képtár a Projektkövetővel közös Supabase projektben.
-- Csak garage_ nevű dolgokat hoz létre, a Projektkövető tábláihoz nem nyúl. Többször is lefuttatható.
begin;

create table if not exists public.garage_cars (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 200),
  brand       text not null default '',
  year        int check (year between 1900 and 2100),
  series      text not null default '',
  series_no   text not null default '',
  code        text not null default '',
  color       text not null default '',
  rarity      text not null default 'normal' check (rarity in ('normal', 'th', 'sth', 'premium', 'other')),
  condition   text check (condition in ('sealed', 'opened', 'played', 'damaged')),
  quantity    int not null default 1 check (quantity between 1 and 999),
  location    text not null default '',
  bought_on   date,
  price       int check (price >= 0),
  note        text not null default '',
  photos      uuid[] not null default '{}' check (cardinality(photos) <= 4),
  created_at  timestamptz not null default now()
);
-- Kívánságlista (2026-12-29-től): a keresett, még meg nem vett autók.
alter table public.garage_cars add column if not exists wanted boolean not null default false;
create index if not exists garage_cars_user_idx on public.garage_cars(user_id);

-- Mindenki csak a saját autóit látja és módosíthatja; belépés nélkül semmi nem érhető el.
alter table public.garage_cars enable row level security;
drop policy if exists "own garage cars" on public.garage_cars;
create policy "own garage cars" on public.garage_cars for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.garage_cars from anon;
grant select, insert, update, delete on public.garage_cars to authenticated;

-- Képtár: nem nyilvános, csak JPEG, képenként legfeljebb 2 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('garage', 'garage', false, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- A fájl útvonala: felhasználó azonosítója / kép azonosítója / full.jpg vagy thumb.jpg
drop policy if exists "own garage photos" on storage.objects;
create policy "own garage photos" on storage.objects for all to authenticated
  using (bucket_id = 'garage' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'garage' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
