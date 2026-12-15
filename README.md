# NQN Tunes

Persönliche Musik-App von Nils: Noten sammeln, transponieren und Musiktheorie üben.

## Aufbau

- **Webseite:** statische Seite, gehostet über GitHub Pages (Ordner `docs/` oder Root, Branch `main`).
- **Daten & Login:** eigenes Supabase-Projekt (Free Plan) mit Supabase Auth.
  - Registrierung ist deaktiviert, nur Nils hat ein Konto.
  - Row Level Security (RLS) erlaubt Zugriff nur für Nils' Benutzer.
- Getrennt von der App „NQN Quiz“.

## Supabase verbinden

1. Supabase-URL und Key in `config.js` eintragen.
2. `supabase/setup.sql` im SQL Editor von Supabase ausführen (Tabelle `noten`, RLS, privater Bucket `noten`).
3. In Supabase: Registrierung ausschalten, Nils' Konto unter Authentication → Users anlegen.

## Aussehen

Layout, Farben und Logos sind von NQN-Quiz übernommen (`style.css` ist eine Kopie, Tunes-eigene Regeln stehen am Ende).
Links die Tabs NOTEN, TRANSP, THEORIE, unten Abmelden und das NQN-Logo (Startseite). Als App installierbar (`manifest.webmanifest`, `sw.js`).

## Status

Login (E-Mail + Passwort) ist eingebaut. Funktionen folgen.

## Melody Maker

Tab "MELODY" (grün): Klavier mit Maus oder Tastatur spielen, Töne auf die Timeline ziehen, als Projekt speichern.
Einmalig nötig: `supabase/melodien.sql` im Supabase SQL Editor ausführen.
Andere Tabs holen Melodien mit `await nqnMelodien.liste()` und `await nqnMelodien.laden(id)`.
Format der Noten: `[{ p: 60, s: 0, d: 4 }]` (p = MIDI-Tonhöhe, 60 = C4; s = Start und d = Dauer in 16teln).
