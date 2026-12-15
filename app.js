// NQN Tunes – Login über Supabase Auth.
(async () => {
  const $ = (id) => document.getElementById(id);
  const { SUPABASE_URL, SUPABASE_KEY } = window.NQN_CONFIG || {};

  function showStatus(text) {
    $("status").textContent = text;
    $("status").hidden = !text;
  }

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    showStatus("Supabase ist noch nicht verbunden. Bitte URL und Key in config.js eintragen.");
    return;
  }
  if (!window.supabase || !window.supabase.createClient) {
    showStatus("Die Login-Bibliothek konnte nicht geladen werden. Bitte Seite neu laden.");
    return;
  }

  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  window.nqnDb = db; // für spätere Funktionen (Noten usw.)

  function render(session) {
    const loggedIn = Boolean(session);
    $("login").hidden = loggedIn;
    $("app").hidden = !loggedIn;
    $("user-bar").hidden = !loggedIn;
    $("user-email").textContent = loggedIn ? session.user.email : "";
  }

  $("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button");
    $("login-error").textContent = "";
    button.disabled = true;
    const { error } = await db.auth.signInWithPassword({
      email: form.email.value.trim(),
      password: form.password.value,
    });
    button.disabled = false;
    if (error) {
      $("login-error").textContent = "Anmeldung fehlgeschlagen. E-Mail oder Passwort stimmt nicht.";
    } else {
      form.reset();
    }
  });

  $("logout").addEventListener("click", () => db.auth.signOut());

  db.auth.onAuthStateChange((_event, session) => render(session));
  const { data } = await db.auth.getSession();
  render(data.session);
})();
