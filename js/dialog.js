'use strict';
// Dialogsystem (Phase 0.69): Textbox unten mit Porträt, Schreibmaschine + Sprechtöne, Kamera-Zoom auf den NPC, Antwortwahl mit Karma-/Beziehungsfolgen.
// Daten: data/dialogs.json (Format siehe STORY_BRIEFING.md). Auslöser: '<questId>:accept', '<questId>:done' (aus quests.js) oder trigger.type 'talk' (Dialog.find beim Ansprechen eines Quest-NPCs).
// Nur gesehene Szenen werden gespeichert (dump/load); Szenen laufen einmalig, außer "once": false.
SW.Dialog = (function () {
  const D = { seen: {}, active: false }, S = () => (SW.Data && SW.Data.dialogs) || {};
  const KIND = { elder: 'elder', sage: 'monk', hermit: 'monk', master: 'monk', watch: 'armored', weapon: 'merchant', armor: 'merchant', general: 'merchant', herb: 'merchant', prisoner: 'ronin', fisher: 'ronin' };
  let box, pic, nameEl, txt, chEl, hint, sc, idx, npc, cb, full, shown, timer, typeT0 = 0, zoomRaf = 0, closing = false;
  const el = (t, id) => { const e = document.createElement(t); if (id) e.id = id; return e; };
  const L = o => (o && (o[SW.lang] || o.en || o.de)) || '';
  function ensure() {
    if (box) return;
    box = el('div', 'dbox'); pic = el('canvas'); pic.width = 80; pic.height = 96; pic.id = 'dpic';
    const col = el('div'); col.id = 'dcol'; nameEl = el('b'); txt = el('div'); txt.id = 'dtxt'; chEl = el('div'); chEl.id = 'dch'; hint = el('span'); hint.id = 'dhint'; hint.textContent = '▶';
    const skip = el('button'); skip.id = 'dskip'; skip.textContent = '»'; skip.onclick = e => { e.stopPropagation(); finish(); };
    col.append(nameEl, txt, chEl); box.append(pic, col, hint, skip); document.body.appendChild(box);
    box.addEventListener('pointerdown', () => { if (!chEl.children.length) next(); });
    addEventListener('keydown', e => { if (D.active && (e.key === ' ' || e.key === 'Enter') && !chEl.children.length) { e.preventDefault(); next(); } });
  }
  function portrait(who) {
    const c = pic.getContext('2d'); c.clearRect(0, 0, 80, 96);
    const role = who === 'player' ? 'samurai' : (npc && npc.id === who ? KIND[npc.role] || 'ronin' : KIND[String(who).replace(/^n_/, '')] || 'ronin');
    try { SW.Render.drawActor(c, 40, 94, 70, role, 0, 1, 1); } catch (e) { /* Porträt optional */ }
  }
  function zoom() { // Zoom/Kamera zum Gesprächspartner (SW.zoom wird in render.js ausgewertet); läuft nach Ende weiter, bis 1 erreicht ist
    if (zoomRaf) return;
    const f = () => {
      const P = SW.Player, z = D.active ? 1.35 : 1; SW.zoom = (SW.zoom || 1) + (z - (SW.zoom || 1)) * .12;
      if (D.active && npc && P) { const tx = (P.x + npc.x) / 2, ty = (P.y + npc.y) / 2 - .3; SW.cam.x += (tx - SW.cam.x) * .1; SW.cam.y += (ty - SW.cam.y) * .1; }
      if (!D.active && Math.abs(SW.zoom - 1) < .004) { SW.zoom = 1; zoomRaf = 0; return; }
      zoomRaf = requestAnimationFrame(f);
    };
    zoomRaf = requestAnimationFrame(f);
  }
  function show() {
    const ln = sc.lines[idx]; if (!ln) return end();
    const who = ln.who || (npc && npc.id) || 'player';
    nameEl.textContent = ln.name ? L(ln.name) : who === 'player' ? 'Wanderer' : (npc && npc.id === who ? SW.t('npc_' + npc.role) : SW.t('npc_' + String(who).replace(/^n_/, '')));
    portrait(who); chEl.innerHTML = ''; hint.style.visibility = 'hidden';
    full = L(ln); shown = 0; clearInterval(timer); typeT0 = performance.now();
    // 0.99.0: Zeichen aus der verstrichenen Zeit, nicht aus der Zahl der Timer-Ticks.
    // Bei niedriger Bildrate (Pixel-Stil im Software-Renderer) wurden Timer gedrosselt,
    // dann brauchte eine Zeile ueber 15 s. Jetzt ist der Text nach ~32 ms je Zeichen fertig.
    timer = setInterval(() => {
      const want = Math.min(full.length, Math.floor((performance.now() - typeT0) / 32));
      if (want > shown) {
        shown = want; txt.textContent = full.slice(0, shown);
        if (shown % 2 === 0 && SW.Audio) SW.Audio.play('talk');
      }
      if (shown >= full.length) finish();
    }, 16);
    txt.textContent = '';
  }
  function finish() { // Text sofort ganz zeigen, dann Antworten oder Weiter-Hinweis
    clearInterval(timer); txt.textContent = full; const ln = sc.lines[idx];
    if (ln.ch && !chEl.children.length) ln.ch.forEach((c, i) => { const b = el('button'); b.textContent = L(c); b.onclick = e => { e.stopPropagation(); choose(ln, c, i); }; chEl.appendChild(b); });
    else hint.style.visibility = 'visible';
    shown = full.length;
  }
  function next() { if (!D.active || !sc.lines[idx]) return; if (shown < full.length) { finish(); return; } const ln = sc.lines[idx]; if (ln.ch) return; idx = ln.to === undefined ? idx + 1 : ln.to; if (idx < 0) return end(); show(); }
  function choose(ln, c, i) {
    if (c.karma && SW.Karma) SW.Karma.add('dlg_' + sc.id + '_' + idx + '_' + i, c.karma);
    if (c.rel && SW.Relations && npc) SW.Relations.add(npc.id, c.rel);
    idx = c.to === undefined ? idx + 1 : c.to; if (idx < 0) return end(); show();
  }
  function end() {
    clearInterval(timer); closing = false; D.active = false; box.classList.remove('open');
    if (SW.Engine && SW.Engine.resume) SW.Engine.resume('dialog'); SW.Input.reset(); if (SW.Save) SW.Save.touch(); const f = cb; cb = null; if (f) f();
  }
  D.has = id => !!S()[id] && (S()[id].once === false || !D.seen[id]);
  const karmaOk = r => !r || (SW.Karma && SW.Karma.v >= (r[0] === null || r[0] === undefined ? -100 : r[0]) && SW.Karma.v <= (r[1] === null || r[1] === undefined ? 100 : r[1])); // when.karma: [min, max] (null = offen)
  D.find = n => { // passende Talk-Szenen: erst ungesehene einmalige (Reihenfolge der Datei), sonst die zuletzt definierte wiederholbare
    const m = Object.keys(S()).filter(k => { const s = S()[k], t = s.trigger || {}, w = s.when || {}, Q = SW.Quests;
      return t.type === 'talk' && (t.npc === n.id || (t.role && t.role === n.role && !n.q)) && D.has(k) && karmaOk(w.karma) && (!w.done || (Q && Q.status(w.done) === 'done')) && (!w.active || (Q && Q.status(w.active) === 'active')) && (!w.ready || (Q && Q.status(w.ready) === 'ready')) && (!w.choice || (Q && Q.ch[w.choice.split(':')[0]] === w.choice.split(':')[1])); });
    return m.find(k => S()[k].once !== false) || m[m.length - 1] || null; };
  D.play = function (id, n, done) {
    if (!D.has(id) || D.active || SW.paused || (SW.Combat && SW.Combat.active)) { if (done) done(); return false; }
    ensure(); sc = Object.assign({ id }, S()[id]); idx = 0; npc = n || null; cb = done || null; D.seen[id] = 1; D.active = true;
    if (SW.Engine && SW.Engine.pause) SW.Engine.pause('dialog'); SW.Input.reset(); box.classList.add('open'); zoom(); show(); return true;
  };
  D.journal = () => Object.keys(D.seen).filter(k => S()[k]).map(k => { // Tagebuch: bereits gesehene Szenen als Textprotokoll (ohne Folgen)
    const sc = S()[k], t = sc.trigger || {}, role = t.role || (t.npc || '').replace(/^n_/, '');
    const lines = (sc.lines || []).map(ln => { const who = ln.who || t.npc || (t.role ? 'n_' + t.role : 'player'), w = String(who).replace(/^n_/, '');
      return { name: ln.name ? L(ln.name) : who === 'player' ? SW.t('journal_you') : SW.t('npc_' + w), text: L(ln), ch: (ln.ch || []).map(L), me: who === 'player' }; });
    return { id: k, role, lines };
  });
  D.dump = () => Object.keys(D.seen);
  D.load = d => { D.seen = {}; (Array.isArray(d) ? d : []).forEach(k => { if (typeof k === 'string') D.seen[k] = 1; }); };
  return D;
})();
