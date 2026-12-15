-- NQN Tunes: Tabelle für Melodien (Melody Maker)
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und auf "Run" klicken.
-- Kann gefahrlos mehrmals ausgeführt werden.

create table if not exists public.melodien (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titel        text not null,
  taktart      text not null default '4/4',   -- "4/4", "3/4", "2/4", "6/8"
  tempo        int  not null default 100,     -- Schläge pro Minute
  takte        int  not null default 1,       -- Anzahl Takte
  noten        jsonb not null default '[]',   -- [{ "p": 60, "s": 0, "d": 4 }]  p = Tonhöhe (60 = C4), s = Start, d = Dauer (in 16teln)
  erstellt_am  timestamptz not null default now(),
  geaendert_am timestamptz not null default now()
);

-- Row Level Security: Man sieht und ändert nur die eigenen Melodien.
alter table public.melodien enable row level security;

revoke all on public.melodien from anon;
grant select, insert, update, delete on public.melodien to authenticated;

drop policy if exists "melodien: nur eigene lesen"   on public.melodien;
drop policy if exists "melodien: nur eigene anlegen" on public.melodien;
drop policy if exists "melodien: nur eigene ändern"  on public.melodien;
drop policy if exists "melodien: nur eigene löschen" on public.melodien;

create policy "melodien: nur eigene lesen"   on public.melodien for select to authenticated using ((select auth.uid()) = user_id);
create policy "melodien: nur eigene anlegen" on public.melodien for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "melodien: nur eigene ändern"  on public.melodien for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "melodien: nur eigene löschen" on public.melodien for delete to authenticated using ((select auth.uid()) = user_id);
