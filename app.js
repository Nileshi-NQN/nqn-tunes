/* NQN-Tunes – Oberfläche im Stil von NQN-Quiz, Login über Supabase (E-Mail + Passwort).
 * Registrierung ist in Supabase ausgeschaltet, darum gibt es hier nur "Anmelden". */
"use strict";

/* ---------------- Hilfsfunktionen ---------------- */

function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}

const main = () => document.getElementById("main");

function toast(msg, ms = 3500) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add("hidden"), ms);
}

/* ---------------- Bereiche (Tabs links) ---------------- */

const SECTIONS = [
  { id: "noten", kuerzel: "NOTEN", titel: "Meine Noten",
    text: "Hier sammelst du deine Noten (PDF, Fotos) an einem Ort.",
    geplant: [["Noten hochladen", "PDF oder Foto"], ["Ordnen", "nach Stück, Instrument, Stil"], ["Suchen und anschauen", "auch auf dem Handy"]] },
  { id: "transp", kuerzel: "TRANSP", titel: "Transponieren",
    text: "Akkorde und Melodien in eine andere Tonart setzen.",
    geplant: [["Akkorde transponieren", "z.B. von C nach D"], ["Instrument wählen", "Bb, Eb, F, C"], ["Capo-Rechner", "für Gitarre"]] },
  { id: "theorie", kuerzel: "THEORIE", titel: "Theorie üben",
    text: "Musiktheorie spielerisch trainieren.",
    geplant: [["Noten lesen", "Violin- und Bassschlüssel"], ["Intervalle", "hören und benennen"], ["Tonleitern und Akkorde", "Dur, Moll und mehr"]] },
  /* Instrumente: art "instrument" = eigene Tab-Farbe (side-instr). Melody Maker: art "melody" (side-melody). */
  { id: "bambusax", kuerzel: "BAMBUSAX", titel: "Bambusax", art: "instrument", render: () => renderBambusax() },
];

const state = { active: null };

function renderSidebar() {
  document.getElementById("subject-list").replaceChildren(...SECTIONS.map(s =>
    el("button", {
      class: "side-btn" + (s.art ? " side-" + ({ instrument: "instr", melody: "melody" }[s.art] || s.art) : "") + (state.active === s ? " active" : ""),
      title: s.titel,
      onclick: () => { state.active = s; render(); },
    }, s.kuerzel)));
}

function render() {
  renderSidebar();
  if (state.active) return renderSection(state.active);
  renderHome();
}

function goHome() { state.active = null; render(); }

/* ---------------- Startseite ---------------- */

function nqnGreeting() {
  const h = new Date().getHours();
  const g = h < 5 ? "Gute Nacht" : h < 11 ? "Guten Morgen" : h < 17 ? "Guten Tag" : h < 22 ? "Guten Abend" : "Gute Nacht";
  const u = window.nqnUser;
  const vn = u && u.user_metadata && u.user_metadata.vorname;
  if (vn) return `${g}, ${vn}!`;
  const mail = (u && u.email) || "";
  const raw = mail.split("@")[0].split(/[._\-+]/)[0].replace(/\d+/g, "");
  return raw ? `${g}, ${raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()}!` : g + "!";
}

let blinkCount = 0;
function countBlink() {
  blinkCount++;
  if (blinkCount % 10 === 0) confetti();
}

function confetti() {
  const cv = el("canvas", { class: "confetti" });
  cv.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:100";
  document.body.append(cv);
  const ctx = cv.getContext("2d");
  const W = cv.width = window.innerWidth, H = cv.height = window.innerHeight;
  const cols = ["#f78f3f", "#5179bd", "#ffffff", "#d1404f", "#f5c542"];
  const parts = Array.from({ length: 180 }, () => ({
    x: W / 2 + (Math.random() - .5) * 200, y: H * .45,
    vx: (Math.random() - .5) * 18, vy: -Math.random() * 18 - 6,
    w: 6 + Math.random() * 8, h: 4 + Math.random() * 6,
    r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[Math.floor(Math.random() * cols.length)],
  }));
  const t0 = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += .45; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (t - t0 < 3500) requestAnimationFrame(frame); else cv.remove();
  })(t0);
}

function renderHome() {
  const lid = el("img", { class: "cover-lid", src: "cover_lid.png", alt: "" });
  const blink = () => { lid.classList.remove("blink"); void lid.offsetWidth; lid.classList.add("blink"); };
  const cover = el("div", { class: "cover", title: "NQN – Nid Ganz Gwöhlech", onclick: () => { blink(); countBlink(); } },
    el("img", { class: "cover-img", src: "cover.jpg", alt: "NQN" }), lid);
  if (!state._blinked) { state._blinked = true; setTimeout(blink, 900); }
  const open = id => () => { state.active = SECTIONS.find(s => s.id === id); render(); };
  main().replaceChildren(el("div", { class: "home-page" }, el("div", { class: "home-split" },
    el("img", { class: "home-logo", src: "nqn_schrift.png", alt: "NQN" }), el("div", { class: "home-text" },
      el("div", { class: "greet" }, el("h1", {}, nqnGreeting()), el("p", { class: "muted" }, "Willkommen bei NQN-Tunes")),
      el("p", { class: "muted" }, "Wähle links einen Bereich."),
      el("div", { class: "btn-row" },
        el("button", { class: "btn", onclick: open("noten") }, "Meine Noten"),
        el("button", { class: "btn secondary", onclick: open("transp") }, "Transponieren")),
      el("div", { class: "btn-row" },
        el("button", { class: "btn secondary", onclick: open("theorie") }, "Theorie üben")))),
    el("div", { class: "home-cover" }, cover)));
}

/* ---------------- Bereich ---------------- */

function renderSection(s) {
  if (s.render) return s.render();
  main().replaceChildren(el("div", { class: "wrap" },
    el("h1", {}, s.titel),
    el("div", { class: "muted" }, s.text),
    el("h2", {}, "Geplant"),
    el("div", { class: "block-list" }, s.geplant.map(([titel, sub], i) =>
      el("div", { class: "block-item static" },
        el("div", { class: "block-num" }, i + 1),
        el("div", { class: "block-title" }, titel, el("div", { class: "muted small" }, sub)),
        el("div", { class: "soon" }, "kommt bald"))))));
}

/* ---------------- Login (wie NQN-Quiz) ---------------- */

(function () {
  const cfg = window.NQN_CONFIG || {};
  let db = null;

  function screen(html) {
    let box = document.getElementById("login");
    if (!box) { box = document.createElement("div"); box.id = "login"; document.body.append(box); }
    box.innerHTML = `<div class="login-card"><img src="icon.png" alt="" class="login-logo"><h1>NQN-Tunes</h1>${html}</div>`;
    return box;
  }

  function showLogin(msg) {
    const box = screen(`<form>
        <p class="login-sub">Bitte anmelden.</p>
        <input name="email" type="email" placeholder="E-Mail" autocomplete="username" required>
        <input name="pw" type="password" placeholder="Passwort" autocomplete="current-password" required>
        <button class="btn" type="submit">Anmelden</button>
        <p class="login-err"></p>
      </form>`);
    const f = box.querySelector("form"), err = box.querySelector(".login-err"), btn = f.querySelector("button");
    if (msg) err.textContent = msg;
    f.addEventListener("submit", async ev => {
      ev.preventDefault();
      btn.disabled = true;
      err.textContent = "Melde an …";
      const { error } = await db.auth.signInWithPassword({ email: f.email.value.trim().toLowerCase(), password: f.pw.value });
      if (error) {
        err.textContent = /invalid login/i.test(error.message) ? "E-Mail oder Passwort falsch." : error.message;
        btn.disabled = false;
        return;
      }
      afterLogin();
    });
  }

  async function afterLogin() {
    const { data: { session } } = await db.auth.getSession();
    if (!session) return showLogin();
    window.nqnUser = session.user;
    document.getElementById("login")?.remove();
    render();
  }

  window.nqnLogout = async function () {
    if (db) await db.auth.signOut();
    location.reload();
  };

  /* Tabs ein-/ausklappen (Home und Abmelden bleiben) */
  window.nqnToggleTabs = function () { document.body.classList.toggle("tabs-zu"); };

  function boot() {
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_KEY || !window.supabase) {
      screen(`<p class="login-err">Noch nicht eingerichtet: Supabase-Daten fehlen in config.js.</p>`);
      return;
    }
    db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);
    window.nqnDb = db; // für spätere Funktionen (Noten usw.)
    afterLogin().catch(e => showLogin(String(e.message || e)));
  }

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
