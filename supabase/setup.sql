-- NQN Tunes: Datenbank einrichten
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und auf "Run" klicken.
-- Kann gefahrlos mehrmals ausgeführt werden.

-- 1) Tabelle für Noten (Stücke)
create table if not exists public.noten (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titel       text not null,
  komponist   text,
  tonart      text,
  notizen     text,
  datei_pfad  text,          -- Pfad zur Datei im Speicher-Bucket "noten"
  erstellt_am timestamptz not null default now()
);

-- 2) Row Level Security: Man sieht nur die eigenen Einträge.
--    Da Registrierungen ausgeschaltet sind, gibt es nur Nils' Konto.
alter table public.noten enable row level security;

-- Nur angemeldete Benutzer dürfen die Tabelle über die API ansprechen
-- (welche Zeilen genau, regeln die Policies unten).
revoke all on public.noten from anon;
grant select, insert, update, delete on public.noten to authenticated;

drop policy if exists "noten: nur eigene lesen"   on public.noten;
drop policy if exists "noten: nur eigene anlegen" on public.noten;
drop policy if exists "noten: nur eigene ändern"  on public.noten;
drop policy if exists "noten: nur eigene löschen" on public.noten;

create policy "noten: nur eigene lesen"   on public.noten for select to authenticated using ((select auth.uid()) = user_id);
create policy "noten: nur eigene anlegen" on public.noten for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "noten: nur eigene ändern"  on public.noten for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "noten: nur eigene löschen" on public.noten for delete to authenticated using ((select auth.uid()) = user_id);

-- 3) Privater Speicher für Noten-Dateien (PDF, Bilder).
--    Dateien liegen im Ordner <user-id>/..., nur der Besitzer kommt ran.
insert into storage.buckets (id, name, public)
values ('noten', 'noten', false)
on conflict (id) do nothing;

drop policy if exists "noten-dateien: nur eigene" on storage.objects;
create policy "noten-dateien: nur eigene" on storage.objects for all to authenticated
  using (bucket_id = 'noten' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'noten' and (storage.foldername(name))[1] = (select auth.uid())::text);
