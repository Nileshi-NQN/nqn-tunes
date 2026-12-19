/* NQN-Tunes – Bambusax: digitale Kopie der "Grifftabelle für Mini-Sax, in C".
 * Reine Übersicht ("dumm"): alle Töne beider Register mit Griff, Note und Name.
 * Griffe: Loch 1 (Daumen) bis 9, 1 = zu, 0 = offen, h = halb zu. */
"use strict";

const BAMBUSAX = {
  // 1. Register (tief): C4 bis B4
  tief: [
    { name: "C",       noten: ["C4"],          griff: "111111111" },
    { name: "C# / Db", noten: ["C#4", "Db4"],  griff: "11111111h" },
    { name: "D",       noten: ["D4"],          griff: "111111110" },
    { name: "D# / Eb", noten: ["D#4", "Eb4"],  griff: "111111101" },
    { name: "E",       noten: ["E4"],          griff: "111111100" },
    { name: "F",       noten: ["F4"],          griff: "111111000" },
    { name: "F# / Gb", noten: ["F#4", "Gb4"],  griff: "111110110" },
    { name: "G",       noten: ["G4"],          griff: "111110001", stern: 9 },
    { name: "G# / Ab", noten: ["G#4", "Ab4"],  griff: "111101100" },
    { name: "A",       noten: ["A4"],          griff: "111100001" },
    { name: "A# / Bb", noten: ["A#4", "Bb4"],  griff: "111000001" },
    { name: "B",       noten: ["B4"],          griff: "110110001" },
  ],
  // 2. Register (hoch): C5 bis C6
  hoch: [
    { name: "C",       noten: ["C5"],          griff: "110000001" },
    { name: "C# / Db", noten: ["C#5", "Db5"],  griff: "101100001" },
    { name: "D",       noten: ["D5"],          griff: "100000001" },
    { name: "D# / Eb", noten: ["D#5", "Eb5"],  griff: "011100000" },
    { name: "E",       noten: ["E5"],          griff: "010000001" },
    { name: "F",       noten: ["F5"],          griff: "000000001" },
    { name: "F# / Gb", noten: ["F#5", "Gb5"],  griff: "011111111" },
    { name: "G",       noten: ["G5"],          griff: "011111111" },
    { name: "G# / Ab", noten: ["G#5", "Ab5"],  griff: "011111110" },
    { name: "A",       noten: ["A5"],          griff: "111111101" },
    { name: "A# / Bb", noten: ["A#5", "Bb5"],  griff: "111111100" },
    { name: "B",       noten: ["B5"],          griff: "111111000" },
    { name: "C",       noten: ["C6"],          griff: "111110000" },
  ],
};

/* ---------- SVG-Zeichnung ---------- */

const SVGNS = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const c of kids) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}

// Masse der Tabelle in Lese-Richtung (Spalten = Töne, Daumenloch oben)
const BX = {
  cw: 54,              // Spaltenbreite
  r: 11.5,             // Lochradius
  lochY: [30, 66, 98, 130, 162, 208, 240, 272, 304], // Loch 1..9
  daumenDx: -9,        // Daumenloch etwas nach links versetzt
  s: 9,                // Abstand Notenlinien
  linieUnten: 400,     // unterste Notenlinie (E4)
  labelY: 440, h: 462, // Namenzeile, Gesamthöhe einer Tabelle
};
const INK = "#1a1a1a";

// Schritt über E4 (unterste Linie): E4=0, F4=1 … C6=12, C4=-2
function notenSchritt(n) {
  const order = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
  const okt = +n.slice(-1);
  return okt * 7 + order[n[0]] - (4 * 7 + 2);
}
const ny = step => BX.linieUnten - step * BX.s / 2;

function loch(x, y, zustand, nummer) {
  const g = svg("g");
  if (zustand === "h") {
    // halb gedeckt: obere Hälfte schwarz, Mitte mit Strich
    g.append(svg("circle", { cx: x, cy: y, r: BX.r, fill: "#fff", stroke: INK, "stroke-width": 2.4 }));
    g.append(svg("path", { d: `M${x - BX.r} ${y} A${BX.r} ${BX.r} 0 0 1 ${x + BX.r} ${y} Z`, fill: INK }));
    g.append(svg("line", { x1: x - BX.r, y1: y, x2: x + BX.r, y2: y, stroke: INK, "stroke-width": 1.5 }));
  } else {
    g.append(svg("circle", { cx: x, cy: y, r: zustand === "1" ? BX.r + 1.2 : BX.r,
      fill: zustand === "1" ? INK : "#fff", stroke: INK, "stroke-width": zustand === "1" ? 0 : 2.4 }));
  }
  if (nummer) g.append(svg("text", { x, y: y + 5.5, "text-anchor": "middle", "font-size": 15, fill: INK }, nummer));
  return g;
}

function note(g, x, n) {
  const st = notenSchritt(n), y = ny(st);
  // Hilfslinien unter/über dem System
  for (let l = -2; l >= st; l -= 2) g.append(svg("line", { x1: x - 10, x2: x + 10, y1: ny(l), y2: ny(l), stroke: INK, "stroke-width": 1.4 }));
  for (let l = 10; l <= st; l += 2) g.append(svg("line", { x1: x - 10, x2: x + 10, y1: ny(l), y2: ny(l), stroke: INK, "stroke-width": 1.4 }));
  g.append(svg("ellipse", { cx: x, cy: y, rx: 5.2, ry: 4, transform: `rotate(-20 ${x} ${y})`, fill: INK }));
  const hoch = st >= 4; // ab B4 Hals nach unten
  g.append(hoch
    ? svg("line", { x1: x - 4.8, x2: x - 4.8, y1: y + 1, y2: y + 26, stroke: INK, "stroke-width": 1.3 })
    : svg("line", { x1: x + 4.8, x2: x + 4.8, y1: y - 1, y2: y - 26, stroke: INK, "stroke-width": 1.3 }));
  if (n[1] === "#" || n[1] === "b")
    g.append(svg("text", { x: x - 9, y: y + 4, "text-anchor": "end", "font-size": n[1] === "#" ? 12 : 15,
      "font-family": "serif", fill: INK }, n[1] === "#" ? "♯" : "♭"));
}

function tabelle(reihe, mitNummern, sternText) {
  const spalten = (mitNummern ? 1 : 0) + reihe.length;
  const W = spalten * BX.cw, g = svg("g");
  const line = (x1, y1, x2, y2, w = 2) => g.append(svg("line", { x1, y1, x2, y2, stroke: INK, "stroke-width": w }));
  g.append(svg("rect", { x: 0, y: 0, width: W, height: BX.h, fill: "#fff", stroke: INK, "stroke-width": 2.4 }));
  for (let i = 1; i < spalten; i++) line(i * BX.cw, 0, i * BX.cw, BX.h, 2);
  line(0, BX.labelY - 20, W, BX.labelY - 20, 2);
  for (let i = 0; i < 5; i++) line(0, ny(i * 2), W, ny(i * 2), 1.2);

  let col = 0;
  if (mitNummern) {
    const cx = BX.cw / 2;
    BX.lochY.forEach((y, i) => g.append(loch(cx + (i === 0 ? BX.daumenDx : 0), y, "0", i + 1)));
    col = 1;
  }
  for (const t of reihe) {
    const cx = col * BX.cw + BX.cw / 2;
    [...t.griff].forEach((z, i) => g.append(loch(cx + (i === 0 ? BX.daumenDx : 0), BX.lochY[i], z)));
    if (t.stern) g.append(svg("text", { x: cx + 15, y: BX.lochY[t.stern - 1] - 6, "font-size": 16, fill: INK }, "*"));
    if (t.noten.length === 1) note(g, cx + 4, t.noten[0]);
    else { note(g, cx - 3, t.noten[0]); note(g, cx + 15, t.noten[1]); }
    g.append(svg("text", { x: cx, y: BX.labelY + 7, "text-anchor": "middle", "font-size": t.name.length > 2 ? 13.5 : 17, fill: INK }, t.name));
    col++;
  }
  return { g, W };
}

function grifftabelleSVG() {
  const oben = tabelle(BAMBUSAX.tief, true);
  const unten = tabelle(BAMBUSAX.hoch, false);
  const W = Math.max(oben.W, unten.W), lueck = 26;
  // Beide Tabellen in Lese-Richtung (Töne nebeneinander, Daumenloch oben)
  const block = svg("g");
  block.append(oben.g);
  unten.g.setAttribute("transform", `translate(0 ${BX.h + lueck})`);
  block.append(unten.g);
  const yU = 2 * BX.h + lueck;
  // Pfeil "zweites Register" unter F# bis C (letzte 7 Spalten)
  const xA = 6 * BX.cw, xB = 13 * BX.cw;
  block.append(svg("text", { x: (xA + xB) / 2, y: yU + 22, "text-anchor": "middle", "font-size": 15, fill: INK },
    "<< - - - - - - zweites Register durch Überblasen - - - - - - >>"));
  ["* Rechter kleiner Finger wird nur benutzt um das", "Instrument zu halten wenn die anderen Löcher der", "rechten Hand offen sind."]
    .forEach((t, i) => block.append(svg("text", { x: i ? 12 : 0, y: yU + 50 + i * 19, "font-size": 15, fill: INK }, t)));
  const bH = yU + 92;

  const font = `"Comic Sans MS", "Comic Neue", "Chalkboard SE", "Comic Sans", cursive, sans-serif`;
  const rand = 30;
  const PW = W + 2 * rand, PH = bH + 2 * rand;
  block.setAttribute("transform", `translate(${rand} ${rand})`);
  const root = svg("svg", { viewBox: `0 0 ${PW} ${PH}`, class: "griff-svg", role: "img",
    "aria-label": "Grifftabelle für Mini-Sax in C", "font-family": font });
  root.append(svg("rect", { x: 0, y: 0, width: PW, height: PH, fill: "#fbfbf8", rx: 6 }));
  root.append(block);
  return root;
}

/* ---------- Griffe pro Tonhöhe (MIDI, 60 = C4) ---------- */

// Liste der Griffe je Ton. Ein Ton kann mehrere Griffe haben: dann einfach
// in BAMBUSAX_ALT ergänzen, z.B. 79: ["011111110"]. Die Pfeile erscheinen von selbst.
const BAMBUSAX_ALT = {};
function bxGriffe(midi) {
  const t = midi >= 60 && midi < 72 ? BAMBUSAX.tief[midi - 60] : midi >= 72 && midi <= 84 ? BAMBUSAX.hoch[midi - 72] : null;
  return t ? [t.griff, ...(BAMBUSAX_ALT[midi] || [])] : [];
}
const BX_TIEF = 60, BX_HOCH = 84;

/* Griff-Wahl pro Ton: bleibt gespeichert (Browser + Benutzerkonto, auch nach Abmelden) */
const BX_WAHL_KEY = "nqn-bx-griffwahl";
function bxWahl() {
  const meta = window.nqnUser && window.nqnUser.user_metadata && window.nqnUser.user_metadata.bambusax_griffe;
  if (meta) return { ...meta };
  try { return JSON.parse(localStorage.getItem(BX_WAHL_KEY) || "{}"); } catch (e) { return {}; }
}
function bxWahlSetzen(midi, idx) {
  const w = bxWahl();
  w[midi] = idx;
  try { localStorage.setItem(BX_WAHL_KEY, JSON.stringify(w)); } catch (e) { /* voll */ }
  if (window.nqnUser) window.nqnUser.user_metadata = { ...(window.nqnUser.user_metadata || {}), bambusax_griffe: w };
  try { window.nqnDb.auth.updateUser({ data: { bambusax_griffe: w } }).catch(() => {}); } catch (e) { /* offline */ }
}

/* Oktav-Wahl pro Note: Klick auf eine Note zeigt dieselbe Note in den anderen spielbaren Oktaven.
 * Gespeichert je Melodie und Note ("Start:Tonhöhe" -> gespielte Tonhöhe), wie die Griffwahl. */
const BX_OKT_KEY = "nqn-bx-oktaven";
function bxOktaven() {
  const meta = window.nqnUser && window.nqnUser.user_metadata && window.nqnUser.user_metadata.bambusax_oktaven;
  if (meta) return { ...meta };
  try { return JSON.parse(localStorage.getItem(BX_OKT_KEY) || "{}"); } catch (e) { return {}; }
}
function bxOktavenSetzen(melId, aenderungen) {
  const alle = bxOktaven(), w = { ...(alle[melId] || {}) };
  for (const [k, v] of Object.entries(aenderungen)) { if (v === null) delete w[k]; else w[k] = v; }
  if (Object.keys(w).length) alle[melId] = w; else delete alle[melId];
  try { localStorage.setItem(BX_OKT_KEY, JSON.stringify(alle)); } catch (e) { /* voll */ }
  if (window.nqnUser) window.nqnUser.user_metadata = { ...(window.nqnUser.user_metadata || {}), bambusax_oktaven: alle };
  try { window.nqnDb.auth.updateUser({ data: { bambusax_oktaven: alle } }).catch(() => {}); } catch (e) { /* offline */ }
}
const bxNotenKey = n => n.s + ":" + n.p;
// Alle spielbaren Oktaven (C4–C6) derselben Note
function bxVarianten(p) {
  const v = [];
  for (let q = BX_TIEF + ((p - BX_TIEF) % 12 + 12) % 12; q <= BX_HOCH; q += 12) v.push(q);
  return v;
}
// Standard: nächste spielbare Oktave
function bxStandard(p) {
  while (p < BX_TIEF) p += 12;
  while (p > BX_HOCH) p -= 12;
  return p;
}
function bxOktHinweis(geschrieben, gespielt) {
  const d = Math.round((gespielt - geschrieben) / 12);
  return d === 1 ? "8va ↑" : d === -1 ? "8vb ↓" : d === 2 ? "15ma ↑" : d === -2 ? "15mb ↓" : d > 0 ? d + " Okt. ↑" : d < 0 ? -d + " Okt. ↓" : "";
}

function griffSVG(griff) {
  const W = BX.cw, H = BX.lochY[8] + BX.r + 10, cx = W / 2;
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "bx-griff" });
  root.append(svg("rect", { x: 0, y: 0, width: W, height: H, fill: "#fbfbf8", rx: 6 }));
  [...griff].forEach((z, i) => root.append(loch(cx + (i === 0 ? BX.daumenDx : 0), BX.lochY[i] - 8, z)));
  return root;
}

/* ---------- Melodie für Bambusax ---------- */

const bx = { liste: null, melodie: null, scroll: null };
const BX_MEL_KEY = "nqn-bx-melodie", BX_SPEED_KEY = "nqn-bx-speed", BX_ZOOM_KEY = "nqn-bx-zoom", BX_GANZ_KEY = "nqn-bx-ganz";
const bxNamen = ["C", "C#/Db", "D", "D#/Eb", "E", "F", "F#/Gb", "G", "G#/Ab", "A", "A#/Bb", "B"];

function bxSpeed() { return +(localStorage.getItem(BX_SPEED_KEY) || 60); }
function bxZoom() { return +(localStorage.getItem(BX_ZOOM_KEY) || 100); }
function bxGanz() { return localStorage.getItem(BX_GANZ_KEY) === "1"; }

function melodiePanel() {
  const sel = el("select", { class: "mm-select bx-sel", onchange: e => { e.target.blur(); selT.value = ""; waehle(e.target.value); } },
    el("option", { value: "" }, "Lade Melodien …"));
  const selT = el("select", { class: "mm-select bx-sel", onchange: e => { e.target.blur(); sel.value = ""; waehle(e.target.value); } },
    el("option", { value: "" }, "– Tonleiter wählen –"));
  const strip = el("div", { class: "bx-strip" }, el("div", { class: "muted bx-leer" }, "Wähle oben eine Melodie aus dem Melody Maker."));
  const speedVal = el("span", { class: "bx-speedval" }, bxSpeed());
  const playBtn = el("button", { class: "btn bx-play", onclick: () => (bx.scroll ? stopScroll() : startScroll()) }, "▶ Autoscroll");
  const speed = el("input", { type: "range", min: 10, max: 300, step: 5, value: bxSpeed(), class: "bx-range", title: "Scroll-Geschwindigkeit",
    oninput: e => { localStorage.setItem(BX_SPEED_KEY, e.target.value); speedVal.textContent = e.target.value; } });
  const fsBtn = el("button", { class: "btn secondary bx-small", title: "Vollbild (Esc beendet)", onclick: () => melodieVollbild() }, "⛶ Vollbild");
  const zoomVal = el("span", { class: "bx-speedval" }, bxZoom() + "%");
  const zoom = el("input", { type: "range", min: 30, max: 200, step: 5, value: bxZoom(), class: "bx-range bx-zoom", title: "Grösse der Noten",
    oninput: e => setzeZoom(+e.target.value) });
  const ganzBtn = el("button", { class: "mm-toggle bx-ganz" + (bxGanz() ? " on" : ""),
    title: "Ganze Melodie auf einmal zeigen (in Zeilen, passend verkleinert)", onclick: () => setzeGanz(!bxGanz()) }, "▦ Ganze Melodie");
  const panel = el("div", { class: "bx-panel" },
    el("div", { class: "bx-bar" },
      el("label", { class: "mm-field" }, "Melodie", sel),
      el("label", { class: "mm-field" }, "Tonleiter", selT),
      el("span", { class: "mm-spacer" }),
      el("button", { class: "btn secondary bx-small", title: "Zum Anfang", onclick: () => { stopScroll(); strip.scrollLeft = strip.scrollTop = 0; } }, "⏮"),
      playBtn,
      el("label", { class: "mm-field" }, "Tempo", speed, speedVal),
      el("label", { class: "mm-field" }, "Grösse", zoom, zoomVal),
      ganzBtn,
      fsBtn),
    strip);
  bx.ui = { sel, strip, playBtn, panel, fsBtn, zoom, zoomVal, ganzBtn };
  strip.addEventListener("scroll", () => { schliesseOktWahl(); }, { passive: true });
  panel.classList.toggle("bx-ganzmodus", bxGanz());
  panel.style.setProperty("--bx-zoom", bxZoom() / 100);

  const ladeListe = async () => {
    const vorlagen = (window.nqnMelodien && window.nqnMelodien.vorlagen) || [];
    let eigene = [], fehler = false;
    try {
      if (!window.nqnMelodien || !window.nqnDb) throw new Error("Keine Verbindung");
      eigene = await window.nqnMelodien.liste();
    } catch (e) { fehler = true; }
    if (!bx.ui || bx.ui.sel !== sel) return;
    bx.liste = [...eigene, ...vorlagen];
    const gemerkt = localStorage.getItem(BX_MEL_KEY) || "";
    const opt = m => el("option", { value: m.id, selected: m.id === gemerkt }, m.titel);
    const gr = g => vorlagen.filter(v => v.gruppe === g);
    sel.replaceChildren(el("option", { value: "" }, "– Melodie wählen –"),
      el("optgroup", { label: fehler ? "Meine Melodien (nicht geladen)" : eigene.length ? "Meine Melodien" : "Meine Melodien (noch keine)" }, eigene.map(opt)),
      el("optgroup", { label: "Pop & EDM" }, gr("pop").map(opt)),
      el("optgroup", { label: "Lieder & Klassik" }, gr("lied").map(opt)));
    selT.replaceChildren(el("option", { value: "" }, "– Tonleiter wählen –"),
      ...gr("tonleiter").map(m => el("option", { value: m.id, selected: m.id === gemerkt }, m.titel.replace(/^Tonleiter /, ""))));
    if (gemerkt && bx.liste.some(m => m.id === gemerkt)) waehle(gemerkt);
  };
  ladeListe();
  return panel;
}

async function waehle(id) {
  stopScroll();
  schliesseOktWahl();
  localStorage.setItem(BX_MEL_KEY, id);
  const strip = bx.ui.strip;
  if (!id) { bx.melodie = null; strip.replaceChildren(el("div", { class: "muted bx-leer" }, "Wähle oben eine Melodie aus dem Melody Maker.")); return; }
  strip.replaceChildren(el("div", { class: "muted bx-leer" }, "Lade …"));
  try { bx.melodie = await window.nqnMelodien.laden(id); }
  catch (e) { strip.replaceChildren(el("div", { class: "login-err bx-leer" }, "Fehler: " + (e.message || e))); return; }
  zeichneMelodie();
}

function zeichneMelodie() {
  const m = bx.melodie, strip = bx.ui.strip;
  if (!m) return;
  schliesseOktWahl();
  const bs = window.nqnMelodien.taktLaenge(m.taktart);
  const noten = [...(m.noten || [])].sort((a, b) => a.s - b.s || b.p - a.p);
  if (!noten.length) { strip.replaceChildren(el("div", { class: "muted bx-leer" }, "Diese Melodie ist leer.")); return; }
  const U = 22, MIN = 64, wahl = bxWahl(), okt = bxOktaven()[m.id] || {};
  // Jeder Takt ist eine eigene Gruppe: so kann "Ganze Melodie" sauber an Taktstrichen umbrechen
  const gruppen = [];
  let items = [el("div", { class: "bx-takt first" }, el("span", {}, "1"))];
  gruppen.push(items);
  let pos = 0, lastBar = 0;
  const taktStrich = start => {
    const bar = Math.floor(start / bs);
    if (bar > lastBar && start > 0) {
      lastBar = bar;
      items = [el("div", { class: "bx-takt" }, el("span", {}, String(bar + 1)))];
      gruppen.push(items);
    }
  };
  for (const n of noten) {
    // Pause bis zur Note (an Taktgrenzen aufgeteilt)
    while (pos < n.s) {
      taktStrich(pos);
      const bis = Math.min(n.s, (Math.floor(pos / bs) + 1) * bs);
      items.push(el("div", { class: "bx-pause", style: `width:${Math.max(26, (bis - pos) * U)}px`, title: "Pause" }, "𝄽"));
      pos = bis;
    }
    taktStrich(n.s);
    items.push(notenKarte(n, U, MIN, wahl, okt[bxNotenKey(n)]));
    pos = Math.max(pos, n.s + n.d);
  }
  items.push(el("div", { class: "bx-takt end" }));
  // Scroll-Position behalten (z.B. nach einer Oktav-Wahl)
  const sl = strip.scrollLeft, st = strip.scrollTop;
  strip.replaceChildren(el("div", { class: "bx-track" }, gruppen.map(g => el("div", { class: "bx-gruppe" }, g))));
  strip.scrollLeft = sl; strip.scrollTop = st;
  if (bxGanz()) requestAnimationFrame(einpassen);
}

function notenKarte(n, U, MIN, wahl, gewaehlt) {
  // Gespielte Oktave: eigene Wahl, sonst die nächste spielbare (C4–C6)
  const varianten = bxVarianten(n.p);
  const p = varianten.includes(gewaehlt) ? gewaehlt : bxStandard(n.p);
  const hinweis = bxOktHinweis(n.p, p);
  const griffe = bxGriffe(p);
  let idx = Math.min(+(wahl[p] || 0), griffe.length - 1);
  const name = bxNamen[n.p % 12], okt = Math.floor(n.p / 12) - 1;
  const bild = el("div", { class: "bx-bild" }, griffSVG(griffe[idx]));
  const zaehler = el("span", { class: "bx-z" }, `${idx + 1}/${griffe.length}`);
  const wechsel = (e, d) => {
    e.stopPropagation();
    idx = (idx + d + griffe.length) % griffe.length;
    bxWahlSetzen(p, idx);
    zeichneMelodie(); // alle gleichen Töne mitziehen
  };
  const karte = el("div", {
    class: "bx-note" + (hinweis ? " okt" : "") + (varianten.length > 1 ? " waehlbar" : ""),
    style: `width:${Math.max(MIN, n.d * U)}px`,
    title: varianten.length > 1 ? "Antippen: andere Oktave wählen" : undefined,
    onclick: () => { if (varianten.length > 1) zeigeOktWahl(karte, n, p, varianten); } },
    el("div", { class: "bx-name" + (name.includes("/") ? " lang" : "") }, name, el("small", {}, okt)),
    bild,
    griffe.length > 1
      ? el("div", { class: "bx-alt" },
          el("button", { class: "bx-pfeil", title: "Anderer Griff", onclick: e => wechsel(e, -1) }, "‹"), zaehler,
          el("button", { class: "bx-pfeil", title: "Anderer Griff", onclick: e => wechsel(e, 1) }, "›"))
      : hinweis ? el("div", { class: "bx-hint" }, hinweis) : null);
  return karte;
}

/* Auswahl-Fenster: dieselbe Note in allen spielbaren Oktaven */
function schliesseOktWahl() {
  if (bx.oktWahl) { bx.oktWahl.zu(); bx.oktWahl = null; }
}
function zeigeOktWahl(karte, n, gespielt, varianten) {
  const offen = bx.oktWahl && bx.oktWahl.karte === karte;
  schliesseOktWahl();
  if (offen) return; // zweites Antippen schliesst wieder
  stopScroll();
  const panel = bx.ui.panel, m = bx.melodie, wahl = bxWahl();
  const nameVon = q => bxNamen[q % 12] + (Math.floor(q / 12) - 1);
  const setze = (q, alle) => {
    const ziel = alle ? m.noten.filter(x => x.p === n.p) : [n];
    const aend = {};
    // Standard-Oktave nicht speichern, nur Abweichungen
    for (const x of ziel) aend[bxNotenKey(x)] = q === bxStandard(x.p) ? null : q;
    bxOktavenSetzen(m.id, aend);
    zeichneMelodie();
  };
  const gleiche = m.noten.filter(x => x.p === n.p).length;
  let fuerAlle = false;
  const nurDiese = el("button", { class: "mm-toggle on", onclick: () => modus(false) }, "Nur diese Note");
  const alleBtn = el("button", { class: "mm-toggle", onclick: () => modus(true) }, `Alle ${gleiche}× ${nameVon(n.p)}`);
  const modus = alle => { fuerAlle = alle; nurDiese.classList.toggle("on", !alle); alleBtn.classList.toggle("on", alle); };
  const box = el("div", { class: "bx-okt-pop", onclick: e => e.stopPropagation() },
    el("div", { class: "bx-okt-titel" }, "Welche Oktave für ", el("b", {}, nameVon(n.p)), "?"),
    gleiche > 1 ? el("div", { class: "bx-okt-modus" }, nurDiese, alleBtn) : null,
    el("div", { class: "bx-okt-liste" }, varianten.map(q => {
      const griffe = bxGriffe(q), g = griffe[Math.min(+(wahl[q] || 0), griffe.length - 1)];
      return el("button", { class: "bx-okt-var" + (q === gespielt ? " on" : ""), title: "So spielen",
        onclick: () => setze(q, fuerAlle) },
        el("div", { class: "bx-okt-name" }, nameVon(q)),
        griffSVG(g),
        el("div", { class: "bx-okt-info" }, q === n.p ? "Notenblatt" : bxOktHinweis(n.p, q)));
    })));
  panel.append(box);
  // Neben der angetippten Note platzieren (rechts, sonst links), im Panel bleiben
  const pr = panel.getBoundingClientRect(), kr = karte.getBoundingClientRect(), br = box.getBoundingClientRect();
  let x = kr.right - pr.left + 8;
  if (x + br.width > pr.width - 8) x = kr.left - pr.left - br.width - 8;
  x = Math.max(8, Math.min(x, pr.width - br.width - 8));
  let y = kr.top - pr.top - 34;
  y = Math.max(4, Math.min(y, pr.height - br.height - 4));
  box.style.left = x + "px";
  box.style.top = y + "px";
  karte.classList.add("aktiv");
  const draussen = e => { if (!box.contains(e.target) && !karte.contains(e.target)) schliesseOktWahl(); };
  const esc = e => { if (e.key === "Escape") schliesseOktWahl(); };
  setTimeout(() => document.addEventListener("pointerdown", draussen), 0);
  document.addEventListener("keydown", esc);
  bx.oktWahl = { karte, zu: () => {
    document.removeEventListener("pointerdown", draussen);
    document.removeEventListener("keydown", esc);
    karte.classList.remove("aktiv");
    box.remove();
  } };
}

/* Grösse der Noten und "Ganze Melodie" (Zeilen statt einer langen Reihe) */
function setzeZoom(z) {
  z = Math.round(Math.min(200, Math.max(30, z)));
  localStorage.setItem(BX_ZOOM_KEY, z);
  if (!bx.ui) return;
  bx.ui.zoom.value = z;
  bx.ui.zoomVal.textContent = z + "%";
  bx.ui.panel.style.setProperty("--bx-zoom", z / 100);
}
function setzeGanz(an) {
  stopScroll();
  localStorage.setItem(BX_GANZ_KEY, an ? "1" : "0");
  if (!bx.ui) return;
  bx.ui.ganzBtn.classList.toggle("on", an);
  bx.ui.panel.classList.toggle("bx-ganzmodus", an);
  bx.ui.strip.scrollLeft = bx.ui.strip.scrollTop = 0;
  if (an) einpassen(); else setzeZoom(100);
}
// Grösse so wählen, dass die ganze Melodie in den sichtbaren Bereich passt
function einpassen() {
  const strip = bx.ui && bx.ui.strip, track = strip && strip.querySelector(".bx-track");
  if (!track || !bxGanz()) return;
  const unten = bx.ui.panel.classList.contains("bx-fs") ? window.innerHeight - 16 : window.innerHeight - 12;
  const platz = Math.max(160, unten - strip.getBoundingClientRect().top - 24);
  let z = 150;
  setzeZoom(z);
  while (z > 30 && track.getBoundingClientRect().height > platz) { z -= 5; setzeZoom(z); }
}
window.addEventListener("resize", () => { if (bxGanz() && bx.ui && document.body.contains(bx.ui.strip)) einpassen(); });

/* Autoscroll: nach rechts, bei "Ganze Melodie" nach unten.
 * Steht die Melodie ganz am Anfang, zählt es zuerst 3 Sekunden herunter (Zeit zum Greifen). */
function startScroll() {
  const strip = bx.ui && bx.ui.strip;
  if (!strip || !bx.melodie) return toast("Zuerst eine Melodie wählen.");
  const senk = bxGanz();
  const max = () => senk ? strip.scrollHeight - strip.clientHeight : strip.scrollWidth - strip.clientWidth;
  const lese = () => senk ? strip.scrollTop : strip.scrollLeft;
  const setze = v => { if (senk) strip.scrollTop = v; else strip.scrollLeft = v; };
  if (senk && max() <= 1) return toast("Die ganze Melodie ist schon sichtbar.");
  if (lese() >= max() - 1) setze(0);
  bx.scroll = { raf: 0, timer: 0, countdown: null };
  bx.ui.playBtn.textContent = "■ Stopp";
  const los = () => {
    if (!bx.scroll) return;
    let last = performance.now(), x = lese();
    const step = t => {
      if (!bx.scroll || !document.body.contains(strip)) return stopScroll();
      x += bxSpeed() * (t - last) / 1000; last = t;
      setze(x);
      if (x >= max()) return stopScroll();
      bx.scroll.raf = requestAnimationFrame(step);
    };
    bx.scroll.raf = requestAnimationFrame(step);
  };
  if (lese() > 1) return los();
  // Countdown 3 – 2 – 1
  let n = 3;
  const zahl = el("div", { class: "bx-countdown-zahl" }, n);
  const cd = el("div", { class: "bx-countdown", title: "Klicken zum Abbrechen", onclick: stopScroll }, zahl, el("div", { class: "bx-countdown-txt" }, "Sax greifen …"));
  bx.ui.panel.append(cd);
  bx.scroll.countdown = cd;
  const tick = () => {
    if (!bx.scroll) return;
    n--;
    if (n <= 0) { cd.remove(); bx.scroll.countdown = null; return los(); }
    zahl.textContent = n;
    zahl.classList.remove("puls"); void zahl.offsetWidth; zahl.classList.add("puls");
    bx.scroll.timer = setTimeout(tick, 1000);
  };
  zahl.classList.add("puls");
  bx.scroll.timer = setTimeout(tick, 1000);
}
function stopScroll() {
  if (bx.scroll) {
    cancelAnimationFrame(bx.scroll.raf);
    clearTimeout(bx.scroll.timer);
    if (bx.scroll.countdown) bx.scroll.countdown.remove();
  }
  bx.scroll = null;
  if (bx.ui) bx.ui.playBtn.textContent = "▶ Autoscroll";
}

/* Vollbild für die Melodie */
function melodieVollbild() {
  const panel = bx.ui && bx.ui.panel;
  if (!panel) return;
  const an = !panel.classList.contains("bx-fs");
  const setze = on => {
    panel.classList.toggle("bx-fs", on);
    bx.ui.fsBtn.textContent = on ? "✕ Vollbild beenden" : "⛶ Vollbild";
    setTimeout(einpassen, 150);
  };
  if (!an) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    return setze(false);
  }
  setze(true);
  const raus = () => { if (!document.fullscreenElement) { setze(false); document.removeEventListener("fullscreenchange", raus); } };
  if (panel.requestFullscreen) panel.requestFullscreen().then(() => document.addEventListener("fullscreenchange", raus)).catch(() => {});
}
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && bx.ui && bx.ui.panel.classList.contains("bx-fs") && !document.fullscreenElement) melodieVollbild();
});

/* Doppelklick: Grifftabelle bildschirmfüllend */
function vollbild() {
  const box = el("div", { class: "bx-full", title: "Klicken oder Esc zum Schliessen" }, grifftabelleSVG());
  const zu = () => {
    document.removeEventListener("keydown", esc);
    document.removeEventListener("fullscreenchange", fs);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    box.remove();
  };
  const esc = e => { if (e.key === "Escape") zu(); };
  const fs = () => { if (!document.fullscreenElement) zu(); };
  box.addEventListener("click", zu);
  document.addEventListener("keydown", esc);
  document.body.append(box);
  if (box.requestFullscreen) box.requestFullscreen().then(() => document.addEventListener("fullscreenchange", fs)).catch(() => {});
}

/* ---------- Spielanleitung (aus der beigelegten Anleitung) ---------- */

function spielanleitung() {
  const p = t => el("p", {}, t);
  const teil = (titel, ...inhalt) => el("details", { class: "bx-anl-teil", open: true }, el("summary", {}, titel), ...inhalt);
  const finger = [
    ["Linker Zeigfinger", "An beiden Gelenken gebogen. Fingerspitze seitlich auf dem Loch."],
    ["Linker Daumen", "Rechter Winkel zum Instrument, flach auf dem Griffloch."],
    ["Linker Mittelfinger", "Nur am Hauptgelenk gebogen, flach zum Instrument abfallend. Fingerspitze auf dem Loch."],
    ["Linker Ringfinger", "Wie der Mittelfinger."],
    ["Linker kleiner Finger", "Vollständig gestreckt, Spitze auf dem Loch."],
    ["Rechter Zeigfinger", "Leicht gebogen."],
    ["Rechter Mittelfinger", "Beinahe gerade."],
    ["Rechter Ringfinger", "Kontakt mit dem Mittelfinger."],
    ["Rechter kleiner Finger", "Gerade."],
  ];
  const fehler = [
    ["Kein Ton", "Wahrscheinlich ist das Instrument nicht genügend im Mund oder der Lippendruck ist zu gross. Es kann auch sein, dass der Luftdruck zu klein ist."],
    ["Unkonstanter Ton", "Unkonstanter Lippendruck oder Luftlöcher bei den Fingern."],
    ["Ton zu tief", "Zu geringer Lippendruck."],
    ["Unklarer Ton", "Das Instrument ist zu weit im Mund drin."],
    ["Kreischen", "Luftlöcher bei den Fingern oder zu viel Druck der Unterlippe."],
  ];
  return el("section", { class: "bx-anl" },
    el("h2", {}, "Spielanleitung Mini-Sax"),
    teil("Das Mini-Sax",
      p("Das Mini-Sax ist ein kleines, handliches Rohrblattinstrument für Amateure und Profis. Erfahrene Spieler finden darin die klangliche Vielfalt und die vibrierende Stärke eines Saxophons. Für Anfänger ist es lustig und einfach und gleichzeitig eine gute Übung für andere Rohrblattinstrumente. Jedes Mini-Sax ist individuell aus sorgfältig ausgelesenem Bambus gemacht."),
      p("Dein Mini-Sax ist auf C-Dur gestimmt (es gibt es auch in B). Es hat neun Grifflöcher: fünf für die linke Hand, die nahe beim Mund gehalten wird, und vier für die rechte Hand, die unter der linken greift. Der rechte Daumen wird nur gebraucht, um das Instrument zu halten.")),
    teil("Ansatz: Mund, Zähne, Lippen",
      el("ul", {},
        el("li", {}, "Nimm das Instrument volle 2 bis 3 cm in den Mund, damit das Blatt frei schwingen kann."),
        el("li", {}, "Beiss nicht ins Blatt. Decke die unteren Zähne mit den Lippen ab, drücke leicht mit dem Unterkiefer und blase dann."),
        el("li", {}, "Die oberen Zähne dürfen direkt auf dem Mundstück aufliegen."),
        el("li", {}, "Der Druck der Lippen beeinflusst die Tonhöhe.")),
      p("Mit den verschiedenen Fingerkombinationen und dem richtigen Lippendruck kannst du eine vollständige chromatische Tonleiter spielen. Töne lassen sich auch leicht verbiegen. Spezielle Klänge gibt es, wenn du gleichzeitig trillerst und verbiegst oder beim Spielen summst. Das klingt bluesig. Das Mini-Sax ist ein neues Instrument, es gibt keine Regeln: Spiel so, dass es dir Spass macht.")),
    teil("Das erste Spielen",
      el("ol", {},
        el("li", {}, "Greif das mittlere C: linker Zeigfinger und Daumen. Der rechte kleine Finger hält das Instrument, wenn die unteren Löcher offen sind."),
        el("li", {}, "Blas tief aus dem Zwerchfell (Diaphragma), mit offener Kehle."),
        el("li", {}, "Drück mit dem Unterkiefer, bis das C kommt. Mach ein kleines Lippenvibrato."),
        el("li", {}, "Sobald der Ton klar ist, spiel langsam die Tonleiter hinunter."),
        el("li", {}, "Wenn bei den gegriffenen Löchern Luft entweicht (nebliger oder schriller Ton), geh zurück zum C und wiederhole, bis du das tiefe C erreichst.")),
      p("Tipp: Fühl mit den Fingern nach den Kreisen der Grifflöcher.")),
    teil("Fingerhaltung",
      el("ol", { class: "bx-anl-finger" }, finger.map(([f, t]) => el("li", {}, el("b", {}, f + ": "), t)))),
    teil("Fehlfunktionen",
      el("ul", {}, fehler.map(([f, t]) => el("li", {}, el("b", {}, f + ": "), t))),
      p("Das Blatt sollte etwa 1 mm vom Ende des Instruments stehen, so dass es den Hohlraum darunter bündig überdeckt.")),
    teil("Blatt",
      p("Das beigelegte Blatt ist ein Tenorsaxblatt, in jedem Musikfachgeschäft erhältlich. Für einfaches Spielen nimm ein dünnes Blatt (Stärke 1 bis 1.5), für mehr Tonstärke ein dickeres (2 bis 2.5).")));
}

/* ---------- Tab-Inhalt ---------- */

function renderBambusax() {
  stopScroll();
  schliesseOktWahl();
  main().replaceChildren(el("div", { class: "wrap wrap-wide" },
    el("div", { class: "bx-oben" },
      el("h1", {}, "Bambusax"),
      melodiePanel(),
      el("div", { class: "bx-runter muted small" }, "↓ Grifftabelle weiter unten")),
    el("h2", { class: "griff-titel" }, "Grifftabelle für Mini-Sax, in C"),
    el("div", { class: "griff-blatt", title: "Doppelklick: ganze Tabelle auf den Bildschirm", ondblclick: vollbild }, grifftabelleSVG()),
    el("p", { class: "griff-quelle muted small" }, "Doppelklick auf die Tabelle zeigt sie bildschirmfüllend · Quelle: ",
      el("a", { href: "https://www.bamboosaxophone.com", target: "_blank", rel: "noopener" }, "www.bamboosaxophone.com")),
    spielanleitung()));
}
