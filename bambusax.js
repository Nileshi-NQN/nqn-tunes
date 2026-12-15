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

function grifftabelleSVG(gedreht) {
  const oben = tabelle(BAMBUSAX.tief, true);
  const unten = tabelle(BAMBUSAX.hoch, false);
  const W = Math.max(oben.W, unten.W), lueck = 26;
  // Block mit beiden Tabellen + Hinweisen, in Lese-Richtung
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
  const bH = yU + 100;

  const font = `"Comic Sans MS", "Comic Neue", "Chalkboard SE", "Comic Sans", cursive, sans-serif`;
  const rand = 40, titelH = 120, fussH = 80;
  // Wie auf dem Blatt: Tabellenblock 90° gegen den Uhrzeigersinn gedreht
  const innenW = gedreht ? W : bH, innenH = gedreht ? bH : W;
  const PW = innenW + 2 * rand, PH = titelH + innenH + fussH;
  block.setAttribute("transform", gedreht
    ? `translate(${rand} ${titelH})`
    : `translate(${rand} ${titelH + W}) rotate(-90)`);

  const root = svg("svg", { viewBox: `0 0 ${PW} ${PH}`, class: "griff-svg", role: "img",
    "aria-label": "Grifftabelle für Mini-Sax in C", "font-family": font });
  root.append(svg("rect", { x: 0, y: 0, width: PW, height: PH, fill: "#fbfbf8", rx: 6 }));
  root.append(svg("text", { x: rand + 10, y: 58, "font-size": 34, "font-weight": 700, fill: INK }, "GRIFFTABELLE für"));
  root.append(svg("text", { x: rand + 10, y: 100, "font-size": 34, "font-weight": 700, fill: INK }, "Mini-Sax,  in C"));
  root.append(block);
  root.append(svg("text", { x: PW / 2, y: PH - 30, "text-anchor": "middle", "font-size": 30, fill: INK }, "www.bamboosaxophone.com"));
  return root;
}

/* ---------- Tab-Inhalt ---------- */

function renderBambusax() {
  const s = renderBambusax;
  if (s.gedreht === undefined) s.gedreht = localStorage.getItem("nqn-bambusax-gedreht") === "1";
  const blatt = el("div", { class: "griff-blatt" });
  const zeichne = () => blatt.replaceChildren(grifftabelleSVG(s.gedreht));
  const seg = (txt, wert) => el("button", { class: "seg" + (s.gedreht === wert ? " active" : ""),
    onclick: () => { s.gedreht = wert; localStorage.setItem("nqn-bambusax-gedreht", wert ? "1" : "0"); renderBambusax(); } }, txt);
  zeichne();
  main().replaceChildren(el("div", { class: "wrap wrap-wide" },
    el("h1", {}, "Bambusax"),
    el("div", { class: "muted" }, "Grifftabelle für Mini-Sax in C: alle Töne, beide Register."),
    el("div", { class: "variant-switch" }, seg("Wie auf dem Blatt", false), seg("Zum Lesen gedreht", true)),
    blatt,
    el("h2", {}, "Meine Melodien"),
    el("div", { class: "block-list" }, el("div", { class: "block-item static" },
      el("div", { class: "block-title" }, "Melodien aus dem Melody Maker",
        el("div", { class: "muted small" }, "Hier kannst du später ein gespeichertes Projekt wählen und für Bambusax anzeigen.")),
      el("div", { class: "soon" }, "kommt bald")))));
}
