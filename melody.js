/* NQN-Tunes – Melody Maker
 * Eingebautes Klavier (Maus, Touch, Computer-Tastatur, mit Ton), Töne per Drag and Drop
 * auf eine Timeline ziehen, Takte durchblättern, Melodien als Projekt in Supabase speichern.
 *
 * Datenformat einer Melodie (Tabelle public.melodien, siehe supabase/melodien.sql):
 *   titel, taktart ("4/4", "3/4", "2/4", "6/8"), tempo (BPM),
 *   noten: [{ p: MIDI-Tonhöhe (60 = C4), s: Start in 16teln ab Anfang, d: Dauer in 16teln }]
 * Instrumenten-Tabs holen Melodien über window.nqnMelodien (unten). */
"use strict";
(function () {
  /* ---------------- Musik-Grundlagen ---------------- */
  // Schreibweise wie auf der Grifftabelle: # und b, B = H
  const NAMES = ["C", "C#/Db", "D", "D#/Eb", "E", "F", "F#/Gb", "G", "G#/Ab", "A", "A#/Bb", "B"];
  const isBlack = m => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
  const noteName = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  const LENGTHS = [[16, "Ganze"], [8, "Halbe"], [4, "Viertel"], [2, "Achtel"], [1, "16tel"]];
  const TAKTARTEN = { "4/4": 16, "3/4": 12, "2/4": 8, "6/8": 12 };
  // Tasten wie bei einem Klavier: untere Reihe weiss, obere Reihe schwarz (physische Position)
  const KEYS = ["KeyA", "KeyW", "KeyS", "KeyE", "KeyD", "KeyF", "KeyT", "KeyG", "KeyY", "KeyH", "KeyU", "KeyJ",
    "KeyK", "KeyO", "KeyL", "KeyP", "Semicolon", "Quote"];
  const LABEL = { KeyY: "Z", Semicolon: "Ö", Quote: "Ä" }; // Schweizer Tastatur
  for (const k of KEYS) if (!LABEL[k]) LABEL[k] = k.slice(3);
  if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
    navigator.keyboard.getLayoutMap().then(map => {
      for (const k of KEYS) { const v = map.get(k); if (v) LABEL[k] = v.toUpperCase(); }
      if (ui) drawPiano();
    }).catch(() => {});
  }
  const ROWH = 14;
  const DRAFT = "nqn-mm-entwurf";

  /* ---------------- Zustand ---------------- */
  const mm = {
    id: null, titel: "", taktart: "4/4", tempo: 100, noten: [],
    sicht: 4, start: 0, laenge: 4, oktave: 4, marke: 0, schreiben: false, sel: null, dirty: false, letzter: null,
  };
  let undo = [];
  const held = new Map(); // Taste/Zeiger -> Tonhöhe (für Anzeige)
  let ui = null;
  let play = null;

  const barSteps = () => TAKTARTEN[mm.taktart] || 16;
  const base = () => (mm.oktave + 1) * 12;
  const snapGrid = () => Math.min(mm.laenge, 4);
  const songEnd = () => mm.noten.reduce((a, n) => Math.max(a, n.s + n.d), 0);
  const songBars = () => Math.max(1, Math.ceil(songEnd() / barSteps()));

  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) || "null");
    if (d && Array.isArray(d.noten)) Object.assign(mm, { id: d.id || null, titel: d.titel || "", taktart: d.taktart || "4/4", tempo: d.tempo || 100, noten: d.noten, dirty: !!d.dirty });
  } catch (e) { /* kein Entwurf */ }

  function saveDraft() {
    try { localStorage.setItem(DRAFT, JSON.stringify({ id: mm.id, titel: mm.titel, taktart: mm.taktart, tempo: mm.tempo, noten: mm.noten, dirty: mm.dirty })); } catch (e) { /* voll */ }
  }

  function change(fn) {
    undo.push(JSON.stringify(mm.noten));
    if (undo.length > 100) undo.shift();
    fn();
    mm.dirty = true;
    saveDraft();
    draw();
  }

  function doUndo() {
    if (!undo.length) return toast("Nichts zum Rückgängig machen.");
    mm.noten = JSON.parse(undo.pop());
    mm.sel = null; mm.dirty = true; saveDraft(); draw();
  }

  /* ---------------- Ton (Web Audio) ---------------- */
  let ac = null, out = null;
  function audio() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createBiquadFilter(); out.type = "lowpass"; out.frequency.value = 3500;
      const master = ac.createGain(); master.gain.value = .8;
      out.connect(master).connect(ac.destination);
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  // iPad/iPhone: Safari gibt den Ton oft erst nach einem "touchend" frei
  const tonFrei = () => { if (ac && ac.state !== "running") ac.resume().catch(() => {}); };
  document.addEventListener("touchend", tonFrei, { passive: true });
  document.addEventListener("pointerup", tonFrei);

  function voice(m, t) {
    const c = audio(), f = 440 * 2 ** ((m - 69) / 12);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.32, t + .008);
    g.gain.exponentialRampToValueAtTime(.12, t + .5);
    const o1 = c.createOscillator(); o1.type = "triangle"; o1.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = "sine"; o2.frequency.value = f * 2;
    const g2 = c.createGain(); g2.gain.value = .18;
    o1.connect(g); o2.connect(g2).connect(g); g.connect(out);
    o1.start(t); o2.start(t);
    return { g, os: [o1, o2] };
  }

  function release(v, t, tau = .08) {
    const p = v.g.gain;
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); }
    p.setTargetAtTime(0, t, tau);
    for (const o of v.os) { try { o.stop(t + tau * 6); } catch (e) { /* schon gestoppt */ } }
  }

  const live = new Map();
  function noteOn(m, id) {
    noteOff(id);
    const c = audio();
    live.set(id, voice(m, c.currentTime));
    held.set(id, m);
    if (rec) recOn(m, id, c.currentTime);
    drawPianoState();
  }
  function noteOff(id) {
    if (rec) recOff(id, ac.currentTime);
    const v = live.get(id);
    if (v) { release(v, ac.currentTime); live.delete(id); }
    if (held.delete(id)) drawPianoState();
  }
  function allOff() { for (const id of [...live.keys()]) noteOff(id); }

  function tone(m, t, dur) {
    const v = voice(m, t);
    const end = t + Math.max(.05, dur - .02);
    v.g.gain.setTargetAtTime(0, end, .05);
    for (const o of v.os) o.stop(end + .4);
    return v;
  }

  /* ---------------- Abspielen ---------------- */
  function startPlay() {
    if (rec) return;
    stopPlay();
    const c = audio(), sps = 60 / mm.tempo / 4, from = mm.start * barSteps();
    const notes = mm.noten.filter(n => n.s >= from);
    if (!notes.length) return toast("Ab hier gibt es keine Noten.");
    const end = Math.max(...notes.map(n => n.s + n.d));
    const t0 = c.currentTime + .08;
    const voices = notes.map(n => tone(n.p, t0 + (n.s - from) * sps, n.d * sps));
    play = { t0, sps, from, end, voices, raf: 0 };
    drawControls();
    tick();
  }

  function tick() {
    if (!play) return;
    if (!ui || !document.body.contains(ui.root)) return stopPlay();
    const step = play.from + (ac.currentTime - play.t0) / play.sps;
    if (step >= play.end) return stopPlay();
    const bs = barSteps();
    if (step >= (mm.start + mm.sicht) * bs) { mm.start += mm.sicht; drawTimeline(); drawControls(); }
    placeHead(step);
    play.raf = requestAnimationFrame(tick);
  }

  function stopPlay() {
    if (!play) return;
    cancelAnimationFrame(play.raf);
    const t = ac.currentTime;
    for (const v of play.voices) release(v, t, .03);
    play = null;
    placeHead(null);
    drawControls();
  }

  /* ---------------- Live-Aufnahme ---------------- */
  // Spielen auf Tastatur/Klavier wird im Tempo aufgenommen und auf das Raster
  // (gewählte Notenlänge, max. Viertel) gesetzt. Vorher wird 1 Takt eingezählt.
  let rec = null;
  mm.metronom = localStorage.getItem("nqn-mm-metronom") !== "0";

  function klick(t, betont) {
    const c = audio(), o = c.createOscillator(), g = c.createGain();
    o.type = "square"; o.frequency.value = betont ? 1500 : 1000;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(betont ? .14 : .08, t + .002);
    g.gain.exponentialRampToValueAtTime(.0001, t + .05);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + .06);
  }

  function startRec() {
    stopPlay();
    if (rec) return stopRec();
    const c = audio(), bs = barSteps(), sps = 60 / mm.tempo / 4;
    const beat = mm.taktart === "6/8" ? 2 : 4;
    const start = Math.floor(mm.marke / bs) * bs;
    const t0 = c.currentTime + .15 + bs * sps; // nach 1 Takt Einzählen
    undo.push(JSON.stringify(mm.noten));
    rec = { t0, sps, start, bs, beat, alt: mm.noten, neu: [], offen: new Map(), naechsterKlick: Math.floor(-bs / beat), raf: 0 };
    mm.sel = null; mm.bereich = null;
    follow(start);
    draw();
    toast(`Aufnahme ab Takt ${start / bs + 1}: 1 Takt einzählen, dann spielen. Stopp mit Leertaste.`, 4000);
    recTick();
  }

  const recStep = t => rec.start + (t - rec.t0) / rec.sps;

  function recOn(m, id, t) {
    if (t < rec.t0 - rec.sps * 2) return; // zu früh im Einzählen
    rec.offen.set(id, { p: m, t: Math.max(t, rec.t0) });
  }

  function recOff(id, t) {
    const o = rec.offen.get(id);
    if (!o) return;
    rec.offen.delete(id);
    const g = snapGrid();
    const s = rec.start + Math.round((o.t - rec.t0) / rec.sps / g) * g;
    const d = Math.max(g, Math.round((t - o.t) / rec.sps / g) * g);
    rec.neu = rec.neu.filter(n => !(n.s === s && n.p === o.p));
    rec.neu.push({ p: o.p, s, d });
    zeigeRec();
  }

  function zeigeRec() {
    // Alte Noten ab Aufnahmestart werden ersetzt
    mm.noten = rec.alt.filter(n => n.s < rec.start).concat(rec.neu).sort((a, b) => a.s - b.s || a.p - b.p);
    drawTimeline();
  }

  function recTick() {
    if (!rec) return;
    if (!ui || !document.body.contains(ui.root)) return stopRec();
    const c = ac, jetzt = c.currentTime;
    // Metronom: Schläge bis kurz voraus planen
    while (true) {
      const tk = rec.t0 + rec.naechsterKlick * rec.beat * rec.sps;
      if (tk > jetzt + .12) break;
      if (tk >= jetzt - .02 && (mm.metronom || rec.naechsterKlick < 0)) klick(tk, (rec.naechsterKlick * rec.beat) % rec.bs === 0);
      rec.naechsterKlick++;
    }
    const step = recStep(jetzt);
    const bs = barSteps();
    if (step >= (mm.start + mm.sicht) * bs) { mm.start += mm.sicht; drawTimeline(); drawControls(); }
    placeHead(step >= rec.start ? step : null);
    if (ui.rec) ui.rec.textContent = step < rec.start ? `● ${Math.ceil((rec.start - step) / (rec.beat))}…` : "■ Stopp";
    rec.raf = requestAnimationFrame(recTick);
  }

  function stopRec() {
    if (!rec) return;
    cancelAnimationFrame(rec.raf);
    const t = ac.currentTime;
    for (const id of [...rec.offen.keys()]) recOff(id, t);
    const ende = rec.neu.reduce((a, n) => Math.max(a, n.s + n.d), rec.start);
    const r = rec;
    rec = null;
    if (!r.neu.length) {
      mm.noten = r.alt; undo.pop();
      toast("Nichts aufgenommen.");
    } else {
      // Alte Noten nach dem aufgenommenen Stück bleiben erhalten
      mm.noten = r.alt.filter(n => n.s < r.start || n.s >= ende).concat(r.neu).sort((a, b) => a.s - b.s || a.p - b.p);
      mm.marke = ende; mm.dirty = true; saveDraft();
      toast(`${r.neu.length} Noten aufgenommen. Strg+Z macht es rückgängig.`);
    }
    placeHead(null);
    draw();
  }

  /* ---------------- Noten bearbeiten ---------------- */
  function follow(step) {
    const bs = barSteps();
    if (step < mm.start * bs || step >= (mm.start + mm.sicht) * bs) mm.start = Math.max(0, Math.floor(step / bs) - (step >= (mm.start + mm.sicht) * bs ? mm.sicht - 1 : 0));
  }

  function addNote(p, s) {
    const n = { p, s, d: mm.laenge };
    change(() => {
      mm.noten = mm.noten.filter(x => !(x.s === s && x.p === p));
      mm.noten.push(n);
      mm.noten.sort((a, b) => a.s - b.s || a.p - b.p);
      mm.sel = n;
      mm.marke = s + n.d;
      follow(Math.max(0, mm.marke - 1));
    });
  }

  function removeNote(n) {
    change(() => { mm.noten = mm.noten.filter(x => x !== n); if (mm.sel === n) mm.sel = null; });
  }

  function backspace() {
    if (mm.sel) return removeNote(mm.sel);
    const before = mm.noten.filter(n => n.s < mm.marke);
    if (!before.length) return;
    const last = before.reduce((a, n) => (n.s > a.s ? n : a));
    mm.marke = last.s;
    follow(mm.marke);
    removeNote(last);
  }

  function setLast(m) {
    mm.letzter = m;
    if (ui) { ui.chip.textContent = noteName(m); ui.chip.classList.remove("leer"); }
  }

  function nav(d) { mm.start = Math.max(0, mm.start + d); drawTimeline(); drawControls(); }
  function octave(d) {
    const o = Math.min(6, Math.max(1, mm.oktave + d));
    if (o === mm.oktave) return;
    allOff(); mm.oktave = o; drawPiano(); drawTimeline(); drawControls();
  }

  /* Position auf der Timeline -> Schritt (oder null, wenn ausserhalb) */
  function hit(x, y) {
    if (!ui) return null;
    const r = ui.grid.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top - 20 || y > r.bottom + 20) return null;
    const vis = mm.sicht * barSteps(), g = snapGrid();
    const raw = mm.start * barSteps() + Math.floor((x - r.left) / r.width * vis);
    return { step: Math.floor(raw / g) * g };
  }

  /* Ton vom Klavier (oder "letzter Ton") auf die Timeline ziehen */
  function dragTone(ev, m, sound, schreibbar) {
    ev.preventDefault();
    if (sound) noteOn(m, "ptr");
    setLast(m);
    const sx = ev.clientX, sy = ev.clientY;
    let ghost = null;
    const schwelle = ev.pointerType === "touch" ? 14 : 6; // Finger wackeln mehr als die Maus
    const move = e => {
      if (!ghost && Math.hypot(e.clientX - sx, e.clientY - sy) > schwelle) {
        ghost = el("div", { class: "mm-ghost" }, noteName(m));
        document.body.append(ghost);
        noteOff("ptr");
      }
      if (ghost) {
        ghost.style.left = e.clientX + "px"; ghost.style.top = e.clientY + "px";
        const h = hit(e.clientX, e.clientY);
        showPreview(h && { p: m, s: h.step, d: mm.laenge });
      }
    };
    const up = e => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      noteOff("ptr");
      // Nur angetippt (nicht gezogen): bei "Direkt schreiben" an der Marke einfügen.
      // Wichtig fürs iPad, dort gibt es keine Computertastatur.
      if (!ghost) { if (schreibbar && mm.schreiben && !rec && e.type === "pointerup") addNote(m, mm.marke); return; }
      ghost.remove(); showPreview(null);
      const h = e.type === "pointerup" && hit(e.clientX, e.clientY);
      if (h) addNote(m, h.step);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  /* Note auf der Timeline verschieben oder (am rechten Rand) verlängern */
  /* Markierte Gruppe (Bereich) verschieben: Maus oder Pfeiltasten */
  function gruppeOk(noten, ds, dp) {
    return noten.every(n => n.s + ds >= 0 && n.p + dp >= 21 && n.p + dp <= 108) && mm.bereich.a + ds >= 0;
  }

  function gruppeSchieben(ds, dp) {
    const noten = imBereich();
    if (!noten.length) return toast("Im Bereich sind keine Noten.");
    if (!gruppeOk(noten, ds, dp)) return;
    change(() => {
      for (const n of noten) { n.s += ds; n.p += dp; }
      mm.bereich = { a: mm.bereich.a + ds, b: mm.bereich.b + ds };
      mm.noten.sort((a, b) => a.s - b.s || a.p - b.p);
      follow(ds < 0 ? mm.bereich.a : Math.max(mm.bereich.a, mm.bereich.b - 1));
    });
    if (dp) { noteOn(noten[0].p, "grp"); setTimeout(() => noteOff("grp"), 180); }
  }

  function dragGruppe(ev, griff) {
    ev.preventDefault(); ev.stopPropagation();
    const noten = imBereich(), orig = noten.map(n => ({ s: n.s, p: n.p })), b0 = { ...mm.bereich };
    const before = JSON.stringify(mm.noten);
    const sx = ev.clientX, sy = ev.clientY, g = snapGrid();
    const stepPx = ui.grid.getBoundingClientRect().width / (mm.sicht * barSteps());
    let lastP = griff.p, ds = 0, dp = 0;
    noteOn(griff.p, "ptr");
    const move = e => {
      let nds = Math.round((e.clientX - sx) / stepPx / g) * g, ndp = -Math.round((e.clientY - sy) / ROWH);
      const test = orig.map(o => ({ s: o.s, p: o.p }));
      if (!test.every(o => o.s + nds >= 0) || b0.a + nds < 0) nds = ds;
      if (!test.every(o => o.p + ndp >= 21 && o.p + ndp <= 108)) ndp = dp;
      ds = nds; dp = ndp;
      noten.forEach((n, i) => { n.s = orig[i].s + ds; n.p = orig[i].p + dp; });
      mm.bereich = { a: b0.a + ds, b: b0.b + ds };
      if (griff.p !== lastP) { lastP = griff.p; noteOn(griff.p, "ptr"); }
      drawTimeline();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      noteOff("ptr");
      if (ds || dp) {
        undo.push(before);
        mm.noten.sort((a, b) => a.s - b.s || a.p - b.p);
        mm.dirty = true; saveDraft();
      }
      draw();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  function dragNote(ev, n, noteEl) {
    ev.preventDefault(); ev.stopPropagation();
    mm.sel = n;
    const resize = ev.clientX > noteEl.getBoundingClientRect().right - 9;
    const orig = { ...n }, before = JSON.stringify(mm.noten);
    const sx = ev.clientX, sy = ev.clientY;
    const stepPx = ui.grid.getBoundingClientRect().width / (mm.sicht * barSteps());
    const g = snapGrid();
    let lastP = n.p;
    if (!resize) { noteOn(n.p, "ptr"); setLast(n.p); }
    drawTimeline();
    const move = e => {
      const ds = Math.round((e.clientX - sx) / stepPx / g) * g;
      if (resize) n.d = Math.max(1, orig.d + ds);
      else {
        n.s = Math.max(0, orig.s + ds);
        n.p = Math.min(108, Math.max(21, orig.p - Math.round((e.clientY - sy) / ROWH)));
        if (n.p !== lastP) { lastP = n.p; noteOn(n.p, "ptr"); setLast(n.p); }
      }
      drawTimeline();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      noteOff("ptr");
      if (n.s !== orig.s || n.p !== orig.p || n.d !== orig.d) {
        undo.push(before);
        mm.noten.sort((a, b) => a.s - b.s || a.p - b.p);
        mm.dirty = true; saveDraft();
      }
      draw();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  /* ---------------- Speichern / Laden (Supabase) ---------------- */
  function dbErr(error) {
    const m = (error && error.message) || String(error);
    if (/melodien|does not exist|schema cache/i.test(m)) return "Die Tabelle für Melodien fehlt noch. Bitte das SQL aus supabase/melodien.sql in Supabase ausführen.";
    return "Fehler: " + m;
  }

  async function save() {
    const db = window.nqnDb;
    if (!db) return toast("Keine Verbindung zu Supabase.");
    if (!mm.noten.length) return toast("Die Melodie ist noch leer.");
    if (!mm.titel.trim()) {
      mm.titel = "Melodie " + new Date().toLocaleDateString("de-CH");
      if (ui) ui.titel.value = mm.titel;
    }
    const row = { titel: mm.titel.trim(), taktart: mm.taktart, tempo: mm.tempo, takte: songBars(), noten: mm.noten, geaendert_am: new Date().toISOString() };
    setStatus("Speichere …");
    const res = mm.id
      ? await db.from("melodien").update(row).eq("id", mm.id).select("id")
      : await db.from("melodien").insert(row).select("id");
    if (res.error) { drawControls(); return toast(dbErr(res.error), 6000); }
    if (!res.data || !res.data.length) {
      // Projekt wurde inzwischen gelöscht: beim nächsten Speichern neu anlegen
      mm.id = null; drawControls();
      return toast("Projekt nicht gefunden (gelöscht?). Nochmals speichern legt es neu an.", 6000);
    }
    mm.id = res.data[0].id;
    mm.dirty = false; saveDraft(); drawControls();
    toast("Gespeichert: " + mm.titel);
  }

  function load(row) {
    stopPlay();
    Object.assign(mm, {
      id: row.vorlage ? null : row.id, titel: row.titel || "", taktart: TAKTARTEN[row.taktart] ? row.taktart : "4/4", tempo: row.tempo || 100,
      noten: Array.isArray(row.noten) ? JSON.parse(JSON.stringify(row.noten)) : [], start: 0, marke: 0, sel: null, dirty: false,
    });
    const ps = mm.noten.map(n => n.p);
    if (ps.length) mm.oktave = Math.min(6, Math.max(1, Math.floor(Math.min(...ps) / 12) - 1));
    undo = []; saveDraft(); renderMelody();
  }

  function newProject() {
    if (mm.dirty && mm.noten.length && !confirm("Die aktuelle Melodie ist nicht gespeichert. Trotzdem neu anfangen?")) return;
    stopPlay();
    Object.assign(mm, { id: null, titel: "", noten: [], start: 0, marke: 0, sel: null, dirty: false });
    undo = []; saveDraft(); renderMelody();
  }

  function frage(r) {
    return !(mm.dirty && mm.noten.length && mm.id !== r.id && !confirm("Die aktuelle Melodie ist nicht gespeichert. Trotzdem öffnen?"));
  }

  /* ---------------- Tonart erkennen (Krumhansl-Profile) ---------------- */
  const DUR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const MOLL = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  const DUR_N = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const MOLL_N = ["c", "c#", "d", "eb", "e", "f", "f#", "g", "g#", "a", "bb", "b"];
  function tonart(noten) {
    if (!noten || !noten.length) return "–";
    const h = new Array(12).fill(0);
    for (const n of noten) h[((n.p % 12) + 12) % 12] += n.d;
    const sorted = [...noten].sort((x, y) => x.s - y.s);
    const erst = sorted[0].p % 12, letzt = sorted[sorted.length - 1].p % 12;
    const korr = (x, y) => {
      const mx = x.reduce((a, b) => a + b) / 12, my = y.reduce((a, b) => a + b) / 12;
      let num = 0, dx = 0, dy = 0;
      for (let i = 0; i < 12; i++) { num += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
      return dx && dy ? num / Math.sqrt(dx * dy) : 0;
    };
    let best = null;
    for (let t = 0; t < 12; t++) for (const [prof, namen, moll] of [[DUR, DUR_N, false], [MOLL, MOLL_N, true]]) {
      const rot = prof.map((_, i) => prof[(i - t + 12) % 12]);
      // kleiner Bonus, wenn die Melodie auf dem Grundton endet oder beginnt
      const r = korr(h, rot) + (letzt === t ? .12 : 0) + (erst === t ? .04 : 0);
      if (!best || r > best.r) best = { r, name: namen[t] + (moll ? "-Moll" : "-Dur") };
    }
    return best.name;
  }

  /* ---------------- Dateien (Tabelle) ---------------- */
  function frage(r) {
    return !(mm.dirty && mm.noten.length && mm.id !== r.id && !confirm("Die aktuelle Melodie ist nicht gespeichert. Trotzdem öffnen?"));
  }

  const dateiSort = { key: "geaendert_am", ab: true };
  async function openList() {
    const db = window.nqnDb;
    const body = el("tbody", {}, el("tr", {}, el("td", { colspan: 8, class: "muted" }, "Lade …")));
    const kopf = el("tr");
    const modal = el("div", { class: "fc-modal", onclick: e => { if (e.target === modal) modal.remove(); } },
      el("div", { class: "fc-modal-box mm-files" },
        el("h2", { style: "margin-top:0" }, "Dateien"),
        el("div", { class: "mm-tablewrap" }, el("table", { class: "mm-table" }, el("thead", {}, kopf), body)),
        el("div", { class: "btn-row" }, el("button", { class: "btn secondary", onclick: () => modal.remove() }, "Schliessen"))));
    document.body.append(modal);
    let eigene = [], fehler = "";
    if (!db) fehler = "Keine Verbindung zu Supabase.";
    else {
      const { data, error } = await db.from("melodien").select("id,titel,taktart,tempo,takte,noten,geaendert_am").order("geaendert_am", { ascending: false });
      if (error) fehler = dbErr(error); else eigene = data;
    }
    const zeilen = [...eigene, ...VORLAGEN].map(r => ({ ...r, ton: tonart(r.noten), anz: (r.noten || []).length }));
    const spalten = [["titel", "Name"], ["ton", "Tonart"], ["takte", "Takte"], ["taktart", "Takt"], ["tempo", "Tempo"], ["anz", "Noten"], ["geaendert_am", "Geändert"], [null, ""]];
    const zeichne = () => {
      kopf.replaceChildren(...spalten.map(([k, l]) => el("th", { class: k ? "sort" + (dateiSort.key === k ? " on" : "") : "",
        onclick: () => { if (!k) return; dateiSort.ab = dateiSort.key === k ? !dateiSort.ab : k === "geaendert_am"; dateiSort.key = k; zeichne(); } },
        l, dateiSort.key === k ? (dateiSort.ab ? " ▼" : " ▲") : "")));
      const k = dateiSort.key, f = dateiSort.ab ? -1 : 1;
      const liste = [...zeilen].sort((x, y) => {
        if (!!x.vorlage !== !!y.vorlage) return x.vorlage ? 1 : -1; // eigene zuerst
        const a = x[k] ?? "", b = y[k] ?? "";
        return (typeof a === "number" ? a - b : String(a).localeCompare(String(b), "de")) * f;
      });
      const rows = liste.map(r => {
        const oeffnen = () => { if (frage(r)) { modal.remove(); load(r); } };
        let del = null;
        if (!r.vorlage) {
          del = el("button", { class: "btn ghost", title: "Löschen" }, "Löschen");
          del.addEventListener("click", async e => {
            e.stopPropagation();
            if (!del.classList.contains("sure")) { del.classList.add("sure"); del.textContent = "Wirklich?"; return; }
            const { error: err } = await db.from("melodien").delete().eq("id", r.id);
            if (err) return toast(dbErr(err));
            if (mm.id === r.id) { mm.id = null; mm.dirty = true; saveDraft(); drawControls(); }
            zeilen.splice(zeilen.indexOf(r), 1);
            zeichne();
            toast("Gelöscht: " + r.titel);
          });
        }
        return el("tr", { class: (r.vorlage ? "vorlage" : "") + (mm.id && mm.id === r.id ? " aktiv" : ""), ondblclick: oeffnen, title: "Doppelklick zum Öffnen" },
          el("td", { class: "name" }, r.titel, r.vorlage ? el("span", { class: "mm-tag" }, { pop: "Pop & EDM", tonleiter: "Tonleiter", lied: "Lied" }[r.gruppe] || "Vorlage") : null),
          el("td", {}, r.ton), el("td", {}, r.takte || "?"), el("td", {}, r.taktart), el("td", {}, r.tempo),
          el("td", {}, r.anz),
          el("td", {}, r.geaendert_am ? new Date(r.geaendert_am).toLocaleDateString("de-CH") : "–"),
          el("td", { class: "akt" }, el("button", { class: "btn mm-blue mm-open", onclick: oeffnen }, "Öffnen"), del));
      });
      if (fehler) rows.unshift(el("tr", {}, el("td", { colspan: 8, class: "login-err" }, fehler)));
      else if (!eigene.length) rows.unshift(el("tr", {}, el("td", { colspan: 8, class: "muted" }, "Noch keine eigenen Melodien gespeichert.")));
      body.replaceChildren(...rows);
    };
    zeichne();
  }

  /* ---------------- Vorlagen (fest eingebaut) ---------------- */
  // Schreibweise: [Tonhöhe, Dauer in 16teln]; Tonhöhe 0 = Pause
  const T = { C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, B4: 70, H4: 71, C5: 72, D5: 74 };
  function folge(liste) {
    let s = 0; const noten = [];
    for (const [p, d] of liste) { if (p) noten.push({ p, s, d }); s += d; }
    return noten;
  }
  const q = p => [p, 4], h = p => [p, 8], w = p => [p, 16], e = p => [p, 2];
  const { C4, D4, E4, F4, G4, A4, B4, H4, C5, D5 } = T;
  const wdh = (n, arr) => Array.from({ length: n }, () => arr).flat();
  // Tonhöhen für die Pop-Riffs (MIDI)
  const M = { C4: 60, Db4: 61, D4: 62, Eb4: 63, E4: 64, F4: 65, Fs4: 66, G4: 67, Ab4: 68, A4: 69, Bb4: 70, B4: 71,
    C5: 72, Db5: 73, D5: 74, Eb5: 75, E5: 76, F5: 77, Fs5: 78, G5: 79, Ab5: 80, A5: 81, B5: 83 };

  const LIEDER = [
    { titel: "Alle meine Entchen", tempo: 100, folge: [q(C4), q(D4), q(E4), q(F4), h(G4), h(G4), q(A4), q(A4), q(A4), q(A4), w(G4),
      q(A4), q(A4), q(A4), q(A4), w(G4), q(F4), q(F4), q(F4), q(F4), h(E4), h(E4), q(D4), q(D4), q(D4), q(D4), w(C4)] },
    { titel: "Hänschen klein", tempo: 110, folge: [q(G4), q(E4), h(E4), q(F4), q(D4), h(D4), q(C4), q(D4), q(E4), q(F4), q(G4), q(G4), h(G4),
      q(G4), q(E4), h(E4), q(F4), q(D4), h(D4), q(C4), q(E4), q(G4), q(G4), w(C4),
      q(D4), q(D4), q(D4), q(D4), q(D4), q(E4), h(F4), q(E4), q(E4), q(E4), q(E4), q(E4), q(F4), h(G4),
      q(G4), q(E4), h(E4), q(F4), q(D4), h(D4), q(C4), q(E4), q(G4), q(G4), w(C4)] },
    { titel: "Bruder Jakob (in F)", tempo: 100, folge: [q(F4), q(G4), q(A4), q(F4), q(F4), q(G4), q(A4), q(F4), q(A4), q(B4), h(C5), q(A4), q(B4), h(C5),
      e(C5), e(D5), e(C5), e(B4), q(A4), q(F4), e(C5), e(D5), e(C5), e(B4), q(A4), q(F4), q(F4), q(C4), h(F4), q(F4), q(C4), h(F4)] },
    { titel: "Ode an die Freude", tempo: 100, folge: [q(E4), q(E4), q(F4), q(G4), q(G4), q(F4), q(E4), q(D4), q(C4), q(C4), q(D4), q(E4), [E4, 6], e(D4), h(D4),
      q(E4), q(E4), q(F4), q(G4), q(G4), q(F4), q(E4), q(D4), q(C4), q(C4), q(D4), q(E4), [D4, 6], e(C4), h(C4)] },
  ].map(v => ({ ...v, gruppe: "lied" }));

  // Pop/EDM: nur der kurze bekannte Riff, nach Gehör, in den Tonumfang C4–C6 gesetzt
  const { Db4, Eb4, Fs4, Ab4, Bb4, Db5, Eb5, E5, F5, Fs5, G5, Ab5, A5, B5 } = M;
  const POP = [
    { titel: "Axel F (Harold Faltermeyer)", tempo: 118, folge: [
      [F4, 4], [Ab4, 3], [F4, 2], [F4, 1], [Bb4, 2], [F4, 2], [Eb4, 2],
      [F4, 4], [C5, 3], [F4, 2], [F4, 1], [Db5, 2], [C5, 2], [Ab4, 2],
      [F4, 2], [C5, 2], [F5, 2], [F4, 1], [Eb4, 2], [Eb4, 1], [C4, 2], [G4, 2], [0, 2], [F4, 8]] },
    { titel: "Take On Me (a-ha)", tempo: 160, folge: [
      e(Fs5), e(Fs5), e(D5), e(H4), e(0), e(H4), e(0), e(E5),
      e(0), e(E5), e(0), e(E5), e(Ab5), e(Ab5), e(A5), e(B5),
      e(A5), e(A5), e(A5), e(E5), e(0), e(D5), e(0), e(Fs5),
      e(0), e(Fs5), e(0), e(Fs5), e(E5), e(E5), e(Fs5), e(E5)] },
    { titel: "Sandstorm (Darude)", tempo: 136, folge: wdh(2, [
      ...wdh(4, [[H4, 1]]), e(H4), ...wdh(4, [[H4, 1]]), e(H4), [H4, 1], [H4, 1], e(H4),
      ...wdh(4, [[E5, 1]]), e(E5), ...wdh(4, [[E5, 1]]), e(E5), [D5, 1], [D5, 1], e(D5)]) },
    { titel: "Popcorn (Hot Butter)", tempo: 130, folge: [
      e(E5), e(D5), e(E5), e(H4), e(G4), e(H4), q(E4),
      e(E5), e(D5), e(E5), e(H4), e(G4), e(H4), q(E4),
      e(E5), e(Fs5), e(G5), e(Fs5), e(G5), e(E5), e(Fs5), e(E5),
      e(Fs5), e(D5), e(E5), e(D5), e(E5), e(C5), q(E5)] },
    { titel: "Clocks (Coldplay)", tempo: 130, folge: [
      ...wdh(2, [e(Eb5), e(Bb4), e(G4), e(Eb5), e(Bb4), e(G4), e(Eb5), e(Bb4)]),
      ...wdh(2, [e(Db5), e(Bb4), e(F4), e(Db5), e(Bb4), e(F4), e(Db5), e(Bb4)]),
      ...wdh(2, [e(C5), e(Ab4), e(F4), e(C5), e(Ab4), e(F4), e(C5), e(Ab4)])] },
    { titel: "Shape of You (Ed Sheeran)", tempo: 96, folge: wdh(2, [
      [Db5, 3], [E5, 3], [Db5, 2], [Db5, 3], [E5, 3], [Db5, 2],
      [Db5, 3], [E5, 3], [Db5, 2], [Eb5, 3], [Db5, 3], [H4, 2]]) },
    { titel: "Never Gonna Give You Up (Rick Astley)", tempo: 113, folge: [
      [G4, 1], [A4, 1], [C5, 1], [A4, 1], [E5, 3], [E5, 3], [D5, 6],
      [G4, 1], [A4, 1], [C5, 1], [A4, 1], [D5, 3], [D5, 3], [C5, 3], [H4, 1], [A4, 2],
      [G4, 1], [A4, 1], [C5, 1], [A4, 1], [C5, 4], [D5, 2], [H4, 3], [A4, 1], [G4, 2],
      [G4, 4], [D5, 4], [C5, 8]] },
    { titel: "Seven Nation Army (The White Stripes)", tempo: 124, folge: wdh(2, [
      [A4, 6], [A4, 2], [C5, 3], [A4, 3], [G4, 2], [F4, 8], [E4, 8]]) },
    { titel: "Sweet Child O' Mine (Guns N' Roses)", tempo: 125, folge: [
      ...wdh(2, [e(D4), e(D5), e(A4), e(G4), e(G5), e(A4), e(Fs5), e(A4)]),
      ...wdh(2, [e(E4), e(D5), e(A4), e(G4), e(G5), e(A4), e(Fs5), e(A4)]),
      ...wdh(2, [e(G4), e(D5), e(A4), e(G4), e(G5), e(A4), e(Fs5), e(A4)]),
      ...wdh(2, [e(D4), e(D5), e(A4), e(G4), e(G5), e(A4), e(Fs5), e(A4)])] },
    { titel: "Smoke on the Water (Deep Purple)", tempo: 112, folge: [
      q(G4), q(Bb4), h(C5), e(0), q(G4), e(Bb4), e(Db5), [C5, 6],
      q(G4), q(Bb4), [C5, 6], e(Bb4), [G4, 12], q(0)] },
  ].map(v => ({ ...v, gruppe: "pop" }));

  // Alle 12 Dur-Tonleitern, eine Oktave hoch und wieder runter (Grundton zwischen C4 und B4)
  const DUR_NAMEN = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const SCHRITTE = [0, 2, 4, 5, 7, 9, 11, 12];
  const TONLEITERN = DUR_NAMEN.map((name, i) => {
    const hoch = SCHRITTE.map(x => 60 + i + x);
    const runter = hoch.slice(0, -1).reverse();
    return { titel: `Tonleiter ${name}-Dur`, tempo: 90, gruppe: "tonleiter",
      folge: hoch.map(q).concat(runter.slice(0, -1).map(q), [h(runter[runter.length - 1])]) };
  });

  const slug = t => t.toLowerCase().replace(/[äöü]/g, c => ({ ä: "ae", ö: "oe", ü: "ue" }[c])).replace(/[^a-z0-9#]+/g, "-").replace(/#/g, "is").replace(/^-|-$/g, "");
  const VORLAGEN = [...LIEDER, ...POP, ...TONLEITERN].map(v => {
    const noten = folge(v.folge);
    const end = noten.reduce((a, n) => Math.max(a, n.s + n.d), 0);
    return { id: "vorlage-" + slug(v.titel), vorlage: true, gruppe: v.gruppe, titel: v.titel, taktart: "4/4", tempo: v.tempo, takte: Math.ceil(end / 16), noten };
  });

  /* Für die Instrumenten-Tabs: Melodien auflisten und laden */
  window.nqnMelodien = {
    async liste() {
      const { data, error } = await window.nqnDb.from("melodien").select("id,titel,taktart,tempo,takte,geaendert_am").order("geaendert_am", { ascending: false });
      if (error) throw error;
      return data;
    },
    vorlagen: VORLAGEN,
    async laden(id) {
      const v = VORLAGEN.find(x => x.id === id);
      if (v) return JSON.parse(JSON.stringify(v));
      const { data, error } = await window.nqnDb.from("melodien").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
    notenName: noteName,
    tonart,
    taktLaenge: t => TAKTARTEN[t] || 16,
  };

  /* ---------------- Oberfläche ---------------- */
  function renderMelody() {
    allOff();
    const sel = (opts, val, onchange, title) => {
      const s = el("select", { class: "mm-select", title, onchange: e => { onchange(e.target.value); e.target.blur(); } },
        opts.map(([v, l]) => el("option", { value: v, selected: String(v) === String(val) }, l)));
      return s;
    };
    ui = {};
    ui.titel = el("input", { type: "text", class: "mm-titel", placeholder: "Name der Melodie", value: mm.titel,
      oninput: e => { mm.titel = e.target.value; mm.dirty = true; saveDraft(); drawControls(); } });
    ui.status = el("span", { class: "mm-status" });
    ui.key = el("span", { class: "mm-key-info", title: "Aus den Tönen erkannte Tonart" });
    ui.save = el("button", { class: "btn mm-blue", title: "Speichern (Strg+S)", onclick: save }, "Speichern");
    ui.lens = el("div", { class: "mm-lens" }, LENGTHS.map(([st, lab], i) =>
      el("button", { class: "mm-len", "data-st": st, title: `${lab} (Taste ${i + 1})`, onclick: () => { mm.laenge = st; drawControls(); } }, lab)));
    ui.write = el("button", { class: "mm-toggle", title: "Direkt schreiben: jede gespielte oder angetippte Klaviertaste wird an der grünen Marke eingefügt",
      onclick: () => { mm.schreiben = !mm.schreiben; drawControls(); } }, "Direkt schreiben");
    ui.rec = el("button", { class: "btn mm-rec", title: "Live aufnehmen ab dem Takt mit der grünen Marke (R)", onclick: () => (rec ? stopRec() : startRec()) }, "● Aufnehmen");
    ui.metro = el("button", { class: "mm-toggle" + (mm.metronom ? " on" : ""), title: "Metronom während der Aufnahme",
      onclick: () => { mm.metronom = !mm.metronom; localStorage.setItem("nqn-mm-metronom", mm.metronom ? "1" : "0"); ui.metro.classList.toggle("on", mm.metronom); } }, "Metronom");
    ui.play = el("button", { class: "btn mm-blue mm-play", title: "Abspielen ab dem ersten sichtbaren Takt (Leertaste)", onclick: () => (play ? stopPlay() : startPlay()) }, "▶ Abspielen");
    ui.tempo = el("input", { type: "number", class: "mm-num-in", min: 30, max: 260, value: mm.tempo, title: "Tempo (Schläge pro Minute)",
      onchange: e => { mm.tempo = Math.min(260, Math.max(30, +e.target.value || 100)); e.target.value = mm.tempo; mm.dirty = true; saveDraft(); drawControls(); } });
    ui.range = el("div", { class: "mm-range" });
    ui.head = el("div", { class: "mm-bars" });
    ui.labels = el("div", { class: "mm-labels" });
    ui.grid = el("div", { class: "mm-grid", onpointerdown: gridDown, ondblclick: e => e.preventDefault() });
    ui.oct = el("span", { class: "mm-oct" });
    ui.piano = el("div", { class: "mm-piano" });
    ui.chip = el("div", { class: "mm-chip" + (mm.letzter == null ? " leer" : ""), title: "Zuletzt gespielter Ton – auf die Timeline ziehen",
      onpointerdown: e => { if (mm.letzter != null) dragTone(e, mm.letzter, true); } }, mm.letzter == null ? "–" : noteName(mm.letzter));
    ui.del = el("button", { class: "btn ghost mm-del", title: "Löschen (Entf)", onclick: () => (mm.bereich ? bereichLoeschen() : mm.sel && removeNote(mm.sel)) }, "Note löschen");
    ui.dup = el("button", { class: "btn ghost mm-del", title: "Duplizieren (Strg+D)", onclick: duplizieren }, "Duplizieren");

    const arrow = (txt, d, title) => el("button", { class: "mm-arrow", title, onclick: () => nav(d) }, txt);
    ui.root = el("div", { class: "mm" },
      el("div", { class: "mm-top" },
        el("h1", {}, "Melody Maker"),
        el("div", { class: "mm-proj" }, ui.titel, ui.key, ui.status,
          el("button", { class: "btn secondary", onclick: newProject }, "Neu"),
          el("button", { class: "btn secondary", onclick: openList }, "📁 Dateien"),
          ui.save)),
      el("div", { class: "mm-tools" },
        el("label", { class: "mm-field" }, "Takt", sel(Object.keys(TAKTARTEN).map(k => [k, k]), mm.taktart, v => { mm.taktart = v; mm.dirty = true; saveDraft(); draw(); }, "Taktart")),
        el("label", { class: "mm-field" }, "Tempo", ui.tempo),
        el("label", { class: "mm-field" }, "Anzeigen", sel([[1, "1 Takt"], [2, "2 Takte"], [4, "4 Takte"], [8, "8 Takte"]], mm.sicht, v => { mm.sicht = +v; draw(); }, "Wie viele Takte auf einmal")),
        ui.lens, ui.write, ui.metro, ui.rec, ui.play),
      el("div", { class: "mm-nav" },
        arrow("◀", -1, "Einen Takt zurück (Pfeil links)"), ui.range, arrow("▶", 1, "Einen Takt weiter (Pfeil rechts)"),
        el("span", { class: "mm-spacer" }), ui.dup, ui.del),
      el("div", { class: "mm-tl" },
        el("div", { class: "mm-corner" }), ui.head,
        ui.labels, el("div", { class: "mm-gridwrap" }, ui.grid)),
      el("div", { class: "mm-pianobar" },
        el("button", { class: "mm-arrow", title: "Oktave tiefer (Pfeil runter)", onclick: () => octave(-1) }, "−"), ui.oct,
        el("button", { class: "mm-arrow", title: "Oktave höher (Pfeil hoch)", onclick: () => octave(1) }, "+"),
        el("span", { class: "mm-spacer" }),
        el("span", { class: "muted small" }, "Letzter Ton:"), ui.chip),
      ui.piano,
      el("p", { class: "muted small mm-help" },
        "Klavier: Tasten ", el("b", {}, KEYS.map(k => LABEL[k]).join(" ")),
        " · Ton auf die Timeline ziehen · ↑ ↓ Oktave · ← → Takte · Leertaste abspielen · R aufnehmen · 1–5 Notenlänge · Entf löschen · Bereich ziehen, dann Noten ziehen oder Pfeile = verschieben, Strg+D duplizieren · Strg+Z rückgängig · Strg+S speichern · Note am rechten Rand ziehen = länger/kürzer, Doppelklick = löschen"));
    main().replaceChildren(ui.root);
    drawPiano();
    draw();
  }

  /* Klick = Einfügemarke setzen, Ziehen = Bereich auswählen */
  function gridDown(e) {
    if (e.target.closest(".mm-note")) return;
    const h = hit(e.clientX, e.clientY);
    if (!h) return;
    e.preventDefault();
    const sx = e.clientX, g = snapGrid();
    const r = ui.grid.getBoundingClientRect(), vis = mm.sicht * barSteps(), v0 = mm.start * barSteps();
    const roh = x => v0 + (x - r.left) / r.width * vis;
    const a0 = roh(sx);
    let ziehen = false;
    const move = ev => {
      if (!ziehen && Math.abs(ev.clientX - sx) < 6) return;
      ziehen = true;
      const b0 = roh(ev.clientX);
      const a = Math.max(0, Math.floor(Math.min(a0, b0) / g) * g), b = Math.ceil(Math.max(a0, b0) / g) * g;
      mm.bereich = b > a ? { a, b } : null;
      mm.sel = null;
      drawTimeline(); drawControls();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (!ziehen) { mm.marke = h.step; mm.sel = null; mm.bereich = null; draw(); }
      else if (mm.bereich) toast("Bereich gewählt: Noten ziehen oder Pfeiltasten verschieben, Strg+D dupliziert, Entf löscht, Esc hebt auf.", 4000);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  const imBereich = () => mm.bereich ? mm.noten.filter(n => n.s >= mm.bereich.a && n.s < mm.bereich.b) : [];

  function duplizieren() {
    let kopien, neu = null;
    if (mm.bereich) {
      const { a, b } = mm.bereich, len = b - a;
      kopien = imBereich().map(n => ({ p: n.p, s: n.s + len, d: n.d }));
      neu = { a: a + len, b: b + len };
    } else if (mm.sel) {
      kopien = [{ p: mm.sel.p, s: mm.sel.s + mm.sel.d, d: mm.sel.d }];
    } else return toast("Zuerst einen Bereich ziehen oder eine Note wählen.");
    if (!kopien.length) return toast("Im Bereich sind keine Noten.");
    change(() => {
      const key = n => n.p + ":" + n.s;
      const neuK = new Set(kopien.map(key));
      // Ziel-Bereich wird überschrieben (eine Melodie soll sich nicht stapeln)
      mm.noten = mm.noten.filter(n => !neuK.has(key(n)) && !(neu && n.s >= neu.a && n.s < neu.b)).concat(kopien);
      mm.noten.sort((x, y) => x.s - y.s || x.p - y.p);
      if (neu) { mm.bereich = neu; follow(neu.b - 1); }
      else { mm.sel = kopien[0]; follow(kopien[0].s); }
    });
  }

  function bereichLoeschen() {
    const weg = new Set(imBereich());
    if (!weg.size) { mm.bereich = null; return draw(); }
    change(() => { mm.noten = mm.noten.filter(n => !weg.has(n)); });
  }

  function draw() { drawControls(); drawTimeline(); }

  function setStatus(t) { if (ui) ui.status.textContent = t; }

  function drawControls() {
    if (!ui) return;
    ui.range.textContent = mm.sicht === 1 ? `Takt ${mm.start + 1}` : `Takte ${mm.start + 1}–${mm.start + mm.sicht}`;
    ui.range.title = `Die Melodie hat ${songBars()} Takt(e)`;
    for (const b of ui.lens.children) b.classList.toggle("on", +b.dataset.st === mm.laenge);
    ui.write.classList.toggle("on", mm.schreiben);
    ui.play.textContent = play ? "■ Stopp" : "▶ Abspielen";
    if (!rec) ui.rec.textContent = "● Aufnehmen";
    ui.rec.classList.toggle("on", !!rec);
    ui.oct.textContent = `Oktave ${mm.oktave}`;
    ui.key.textContent = mm.noten.length ? "Tonart: " + tonart(mm.noten) : "";
    ui.del.style.visibility = ui.dup.style.visibility = mm.sel || mm.bereich ? "visible" : "hidden";
    ui.del.textContent = mm.bereich ? "Bereich löschen" : "Note löschen";
    setStatus(mm.dirty ? (mm.noten.length ? "nicht gespeichert" : "") : (mm.id ? "gespeichert" : ""));
    ui.status.classList.toggle("warn", mm.dirty && mm.noten.length > 0);
  }

  function range() {
    const bs = barSteps(), v0 = mm.start * bs, v1 = v0 + mm.sicht * bs;
    let lo = base(), hi = base() + 24;
    for (const n of mm.noten) if (n.s < v1 && n.s + n.d > v0) { lo = Math.min(lo, n.p); hi = Math.max(hi, n.p); }
    return { lo, hi, v0, v1, vis: v1 - v0 };
  }

  function drawTimeline() {
    if (!ui) return;
    const { lo, hi, v0, vis } = range(), bs = barSteps();
    const pct = s => ((s - v0) / vis * 100) + "%";
    const rows = hi - lo + 1;
    ui.grid.style.height = ui.labels.style.height = rows * ROWH + "px";
    ui.head.replaceChildren(...Array.from({ length: mm.sicht }, (_, i) =>
      el("div", { class: "mm-barno", style: `left:${i / mm.sicht * 100}%;width:${100 / mm.sicht}%` }, String(mm.start + i + 1))));
    const parts = [];
    const labels = [];
    for (let p = hi; p >= lo; p--) {
      const top = (hi - p) * ROWH;
      parts.push(el("div", { class: "mm-row" + (isBlack(p) ? " blk" : "") + (p % 12 === 0 ? " c" : ""), style: `top:${top}px` }));
      labels.push(el("div", { class: "mm-lab" + (isBlack(p) ? " blk" : "") + (p % 12 === 0 ? " c" : ""), style: `top:${top}px` }, noteName(p)));
    }
    const beat = mm.taktart === "6/8" ? 6 : 4;
    for (let s = v0; s <= v0 + vis; s++) {
      const cls = (s % bs === 0) ? "bar" : (s % bs) % beat === 0 ? "beat" : vis <= 32 ? "sub" : null;
      if (cls) parts.push(el("div", { class: "mm-vl " + cls, style: `left:${pct(s)}` }));
    }
    for (const n of mm.noten) {
      if (n.s + n.d <= v0 || n.s >= v0 + vis || n.p < lo || n.p > hi) continue;
      const ne = el("div", { class: "mm-note" + (n === mm.sel ? " sel" : ""), title: `${noteName(n.p)} – ${durName(n.d)}`,
        style: `left:${pct(n.s)};width:calc(${n.d / vis * 100}% - 2px);top:${(hi - n.p) * ROWH + 1}px` }, noteName(n.p));
      ne.__n = n;
      ne.addEventListener("pointerdown", e => {
        if (mm.bereich && imBereich().includes(n)) return dragGruppe(e, n);
        mm.bereich = null; dragNote(e, n, ne);
      });
      ne.addEventListener("dblclick", e => { e.stopPropagation(); removeNote(n); });
      parts.push(ne);
    }
    ui.preview = el("div", { class: "mm-note preview hidden" });
    if (mm.bereich) {
      const { a, b } = mm.bereich, a1 = Math.max(a, v0), b1 = Math.min(b, v0 + vis);
      if (b1 > a1) parts.push(el("div", { class: "mm-bereich", style: `left:${pct(a1)};width:${(b1 - a1) / vis * 100}%` }));
    }
    const drin = new Set(imBereich());
    for (const ne of parts) if (ne.__n && drin.has(ne.__n)) ne.classList.add("inber");
    ui.mark = el("div", { class: "mm-mark", style: `left:${pct(mm.marke)}`, title: "Einfügemarke" });
    if (mm.marke < v0 || mm.marke > v0 + vis) ui.mark.style.display = "none";
    ui.headLine = el("div", { class: "mm-head hidden" });
    parts.push(ui.preview, ui.mark, ui.headLine);
    ui.grid.replaceChildren(...parts);
    ui.labels.replaceChildren(...labels);
    ui.rangeInfo = { lo, hi, v0, vis };
  }

  function durName(d) {
    const l = LENGTHS.find(([st]) => st === d);
    return l ? l[1] : d + " Sechzehntel";
  }

  function showPreview(n) {
    if (!ui || !ui.preview) return;
    const { lo, hi, v0, vis } = ui.rangeInfo;
    if (!n || n.p < lo || n.p > hi) return ui.preview.classList.add("hidden");
    ui.preview.classList.remove("hidden");
    ui.preview.textContent = noteName(n.p);
    ui.preview.style.cssText = `left:${(n.s - v0) / vis * 100}%;width:calc(${n.d / vis * 100}% - 2px);top:${(hi - n.p) * ROWH + 1}px`;
  }

  function placeHead(step) {
    if (!ui || !ui.headLine) return;
    const { v0, vis } = ui.rangeInfo;
    if (step == null || step < v0 || step > v0 + vis) return ui.headLine.classList.add("hidden");
    ui.headLine.classList.remove("hidden");
    ui.headLine.style.left = ((step - v0) / vis * 100) + "%";
  }

  function drawPiano() {
    if (!ui) return;
    const b = base(), keys = [];
    const whites = [];
    for (let m = b; m <= b + 24; m++) if (!isBlack(m)) whites.push(m);
    const W = 100 / whites.length;
    for (let m = b; m <= b + 24; m++) {
      const off = m - b, code = KEYS[off];
      const blk = isBlack(m);
      const wi = whites.indexOf(blk ? m - 1 : m);
      const style = blk ? `left:calc(${(wi + 1) * W}% - ${W * .3}%);width:${W * .6}%` : `left:${wi * W}%;width:${W}%`;
      keys.push(el("div", { class: "mm-key " + (blk ? "black" : "white"), "data-m": m, style,
        onpointerdown: e => dragTone(e, m, true, true) },
        !blk && el("span", { class: "mm-kname" + (m % 12 === 0 ? " c" : "") }, noteName(m)),
        code && el("span", { class: "mm-kcode" }, LABEL[code])));
    }
    ui.piano.replaceChildren(...keys);
    drawPianoState();
  }

  function drawPianoState() {
    if (!ui) return;
    const on = new Set(held.values());
    for (const k of ui.piano.children) k.classList.toggle("down", on.has(+k.dataset.m));
  }

  /* ---------------- Tastatur ---------------- */
  const pressed = new Map(); // code -> Tonhöhe
  document.addEventListener("keydown", e => {
    if (!ui || !document.body.contains(ui.root) || document.getElementById("login") || document.querySelector(".fc-modal")) return;
    const t = e.target;
    const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyS") { e.preventDefault(); save(); return; }
    if (typing) { if (e.key === "Enter" || e.key === "Escape") t.blur(); return; }
    if (t && t.tagName === "BUTTON") t.blur();
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === "z") { e.preventDefault(); doUndo(); }
      if (e.key.toLowerCase() === "d") { e.preventDefault(); duplizieren(); }
      return;
    }
    if (e.altKey) return;
    const i = KEYS.indexOf(e.code);
    if (i >= 0) {
      e.preventDefault();
      if (e.repeat) return;
      const m = base() + i;
      pressed.set(e.code, m);
      noteOn(m, e.code);
      setLast(m);
      if (mm.schreiben && !rec) addNote(m, mm.marke);
      return;
    }
    const digit = /^Digit([1-5])$/.exec(e.code) || /^Numpad([1-5])$/.exec(e.code);
    if (digit) { mm.laenge = LENGTHS[+digit[1] - 1][0]; drawControls(); return; }
    switch (e.code) {
      // Mit markiertem Bereich verschieben die Pfeile die Noten (Shift = Oktave/Takt)
      case "ArrowLeft": e.preventDefault(); mm.bereich ? gruppeSchieben(-(e.shiftKey ? barSteps() : snapGrid()), 0) : nav(-1); break;
      case "ArrowRight": e.preventDefault(); mm.bereich ? gruppeSchieben(e.shiftKey ? barSteps() : snapGrid(), 0) : nav(1); break;
      case "ArrowUp": e.preventDefault(); mm.bereich ? gruppeSchieben(0, e.shiftKey ? 12 : 1) : octave(1); break;
      case "ArrowDown": e.preventDefault(); mm.bereich ? gruppeSchieben(0, e.shiftKey ? -12 : -1) : octave(-1); break;
      case "Space": e.preventDefault(); if (!e.repeat) (rec ? stopRec() : play ? stopPlay() : startPlay()); break;
      case "KeyR": if (!e.repeat) (rec ? stopRec() : startRec()); break;
      case "Delete": case "Backspace": e.preventDefault(); mm.bereich ? bereichLoeschen() : backspace(); break;
      case "Escape": if (rec) { stopRec(); break; } mm.sel = null; mm.bereich = null; draw(); break;
    }
  });
  document.addEventListener("keyup", e => {
    if (pressed.has(e.code)) { pressed.delete(e.code); noteOff(e.code); }
  });
  window.addEventListener("blur", () => { pressed.clear(); allOff(); });

  /* ---------------- Als Tab anmelden ---------------- */
  SECTIONS.unshift({ id: "melody", kuerzel: "MELODY", titel: "Melody Maker", art: "melody", render: renderMelody });
  if (typeof render === "function" && window.nqnUser) render();
})();
