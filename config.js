// Supabase-Verbindung für NQN Tunes.
// Diese zwei Werte findest du im Supabase-Dashboard unter
// Project Settings → API Keys (und Data API → Project URL).
// Der "publishable"/"anon" Key darf öffentlich sein: Die Daten schützt
// die Row Level Security in der Datenbank, nicht der Key.
window.NQN_CONFIG = {
  SUPABASE_URL: "https://sqhwldspszotaerozarv.supabase.co", // z.B. "https://abcdefgh.supabase.co"
  SUPABASE_KEY: "sb_publishable_5WPSlZXxU-FXB5QpA1Ia6A_n9uxtiOZ", // z.B. "sb_publishable_..." oder der alte "anon"-Key
};
