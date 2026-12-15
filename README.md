# NQN Tunes

Persönliche Musik-App von Nils: Noten sammeln, transponieren und Musiktheorie üben.

## Aufbau

- **Webseite:** statische Seite, gehostet über GitHub Pages (Ordner `docs/` oder Root, Branch `main`).
- **Daten & Login:** eigenes Supabase-Projekt (Free Plan) mit Supabase Auth.
  - Registrierung ist deaktiviert, nur Nils hat ein Konto.
  - Row Level Security (RLS) erlaubt Zugriff nur für Nils' Benutzer.
- Getrennt von der App „NQN Quiz“.

## Status

Erstes Grundgerüst. Funktionen folgen.
