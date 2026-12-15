'use strict';
// Dungeon-Lauf in der Spielwelt (0.99.36): Eingang am Startdorf, HUD, Raetsel,
// Raumwechsel, Belohnungen, Bossraum, Rueckkehr und Speicherstand.
// Rechnet mit SW.Dungeons (reine Logik) und nutzt die vorhandene UI. Kein neues
// Rendering und keine zweite Engine: die Welt steht still, das Panel fuehrt den Lauf.
SW.DungeonRun = (function () {
  const R = { open: false, hintOn: false, msg: '', msgT: 0 };
  const de = () => (SW.lang === 'de');
  const T = (en, ger) => (de() ? ger : en);
  let root = null, box = null, hintEl = null;
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const D = () => SW.Dungeons;

  function ensure() {
    if (root) return;
    root = mk('div'); root.id = 'dg';
    box = mk('div', 'dg-box');
    root.appendChild(box);
    document.body.appendChild(root);
    box.addEventListener('click', e => {
      const b = e.target.closest ? e.target.closest('button[data-act]') : null;
      if (b) act(b.dataset);
    });
    hintEl = mk('button', 'dg-hint'); hintEl.type = 'button';
    hintEl.textContent = T('Dungeon entrance', 'Dungeon-Eingang');
    hintEl.addEventListener('click', () => openList());
    document.body.appendChild(hintEl);
  }

  function gate() { const W = SW.World; return (W && W.dungeonGate) || null; }
  function dist() { const g = gate(), p = SW.Player; return (g && p) ? Math.hypot(p.x - g.x, p.y - g.y) : 99; }
  function near() { return dist() <= 2.6; }
  function busy() { return !!(SW.Combat && SW.Combat.active) || !!(SW.Trials && SW.Trials.active) || SW.paused; }
  function pause(on) { if (SW.Engine) { if (on && SW.Engine.pause) SW.Engine.pause('dungeon'); else if (!on && SW.Engine.resume) SW.Engine.resume('dungeon'); } }

  function show() { ensure(); root.classList.add('open'); R.open = true; pause(true); render(); }
  function hide() { if (root) root.classList.remove('open'); R.open = false; pause(false); }

  function btn(label, act_, data, primary) {
    const b = mk('button', 'btn' + (primary ? ' pri' : ''), label);
    b.type = 'button'; b.dataset.act = act_;
    if (data) for (const k in data) b.dataset[k] = data[k];
    return b;
  }
  function row() { const d = mk('div', 'dg-row'); for (const a of arguments) if (a) d.appendChild(a); return d; }

  function run() { return D() && D().active ? D().state() : null; }

  function openList() { show(); }                       // laufender Lauf wird fortgesetzt, sonst Liste

  function list() {
    const l = (D() && D().list()) ? D().list() : [];
    box.innerHTML = '';
    box.appendChild(mk('div', 'dg-title', T('Dungeons', 'Dungeons')));
    box.appendChild(mk('div', 'dg-sub', T('Choose an entrance. Progress is saved.', 'Waehle einen Eingang. Der Fortschritt wird gespeichert.')));
    if (!l.length) box.appendChild(mk('div', 'dg-note', T('No dungeon data loaded.', 'Keine Dungeondaten geladen.')));
    for (const d of l) {
      const b = btn(d.cleared ? T('Replay (no reward)', 'Nochmal (ohne Belohnung)') : T('Enter', 'Betreten'), 'enter', { id: d.id }, true);
      const info = mk('div', 'dg-item');
      info.appendChild(mk('b', null, d.name));
      info.appendChild(mk('span', 'dg-meta', ' · ' + d.rooms + ' ' + T('rooms', 'Raeume') + ' · ' + d.puzzles + ' ' + T('puzzles', 'Raetsel') + (d.cleared ? ' · ' + T('cleared', 'geschafft') : '')));
      box.appendChild(row(info, b));
    }
    box.appendChild(row(btn(T('Close', 'Schliessen'), 'close')));
  }

  function render() {
    ensure();
    const st = run();
    if (!st) { list(); return; }
    root.classList.add('open'); R.open = true;
    box.innerHTML = '';
    const hud = D().hud() || {};
    box.appendChild(mk('div', 'dg-title', st.name || T('Dungeon', 'Dungeon')));
    box.appendChild(mk('div', 'dg-sub', T('Room', 'Raum') + ' ' + (st.index + 1) + '/' + st.total + ' · ' + (hud.room || '')));
    // Fortschritt als Punkte
    const bar = mk('div', 'dg-prog');
    for (const r of st.rooms) {
      const dot = mk('i', 'dg-dot ' + r.type + (r.cleared ? ' done' : '') + (r.id === (st.room && st.room.id) ? ' cur' : ''));
      dot.title = r.name + (r.cleared ? '' : ' · ' + T('locked', 'gesperrt'));
      bar.appendChild(dot);
    }
    box.appendChild(bar);
    const room = st.room || {};
    box.appendChild(mk('div', 'dg-obj', hud.objective || ''));
    if (room.type === 'boss') {
      const f = room.bossMax ? room.bossHp / room.bossMax : 0;
      const bd = D().boss(room.boss);
      box.appendChild(mk('div', 'dg-hp', ((bd && bd.name) || room.boss || 'Boss') + ': ' + room.bossHp + '/' + room.bossMax));
      const hb = mk('div', 'dg-bar'); const hi = mk('i'); hi.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; hb.appendChild(hi); box.appendChild(hb);
      box.appendChild(mk('div', 'dg-note', T('Phase', 'Phase') + ' ' + (D().bossPhase(room.boss, f) + 1)));
      box.appendChild(row(btn(T('Attack', 'Angreifen'), 'boss', null, true)));
    } else if (room.type === 'combat') {
      box.appendChild(mk('div', 'dg-note', T('Enemies', 'Gegner') + ': ' + room.enemiesLeft));
      box.appendChild(row(btn(T('Fight', 'Kaempfen'), 'fight', null, true)));
    } else if (room.type === 'secret' && !room.cleared) {
      box.appendChild(row(btn(T('Search', 'Durchsuchen'), 'search', null, true)));
    } else if (room.type === 'reward' && !room.cleared) {
      box.appendChild(row(btn(T('Open', 'Oeffnen'), 'take', null, true)));
    }
    if (st.puzzle) {
      const p = D().currentPuzzle ? D().currentPuzzle() : null;
      box.appendChild(mk('div', 'dg-puzzle', T('Puzzle', 'Raetsel') + ': ' + st.puzzle.kind + ' · ' + st.puzzle.progress + (st.puzzle.failed ? ' · ' + T('failed', 'fehlgeschlagen') : '')));
      if (p && !st.puzzle.solved) puzzleButtons(p);
    }
    if (R.msg) box.appendChild(mk('div', 'dg-note', R.msg));
    const last = st.index >= st.total - 1;
    const next = btn(last ? T('Finish dungeon', 'Dungeon abschliessen') : T('Next room', 'Naechster Raum'), last ? 'finish' : 'next', null, true);
    next.disabled = !room.cleared;
    box.appendChild(row(next, btn(T('Leave', 'Verlassen'), 'leave')));
  }

  function puzzleButtons(p) {
    const add = (label, data) => { const b = btn(label, 'pz', data); box.appendChild(b); return b; };
    if (p.kind === 'plates') {
      const n = Math.max(1, (p.order || []).length);
      for (let i = 0; i < n; i++) add(T('Plate', 'Platte') + ' ' + (i + 1), { kind: 'plate', i: i });
    } else if (p.kind === 'mirrors') {
      (p.mirrors || []).forEach((m, i) => add(T('Mirror', 'Spiegel') + ' ' + (i + 1), { kind: 'rotate', i: i }));
    } else if (p.kind === 'timed') {
      const seen = {};
      (p.sequence || []).forEach(id => { if (!seen[id]) { seen[id] = 1; add(id, { kind: 'switch', id: id }); } });
    } else if (p.kind === 'blocks') {
      (p.blocks || []).forEach(b => {
        const id = b.id;
        add(id + ' ↑', { kind: 'push', id: id, dx: 0, dy: -1 });
        add(id + ' ↓', { kind: 'push', id: id, dx: 0, dy: 1 });
        add(id + ' ←', { kind: 'push', id: id, dx: -1, dy: 0 });
        add(id + ' →', { kind: 'push', id: id, dx: 1, dy: 0 });
      });
    } else if (p.kind === 'combo') {
      const s = (p.stages || []).find(x => x && !x.solved);
      if (s) puzzleButtons(s);
    }
  }

  function give(rew) {
    if (!rew) return;
    try {
      if (rew.coins && SW.Inv && SW.Inv.addCoins) SW.Inv.addCoins(rew.coins);
      if (rew.xp && SW.Char && SW.Char.addXp) SW.Char.addXp(rew.xp);
      if (rew.item && SW.Inv && SW.Inv.add) SW.Inv.add(rew.item, 1);
    } catch (e) { /* Belohnung darf den Lauf nicht stoppen */ }
  }
  function say(t) { R.msg = t; R.msgT = 2.5; }

  function act(d) {
    const st = run();
    const a = d.act;
    if (a === 'close') { hide(); return; }
    if (a === 'enter') {
      if (!D() || !D().start(d.id)) { say(T('Dungeon not available.', 'Dungeon nicht verfuegbar.')); render(); return; }
      if (SW.Save && SW.Save.touch) SW.Save.touch();
      render(); return;
    }
    if (!st) { hide(); return; }
    if (a === 'pz') {
      const r = D().interact({ kind: d.kind, i: +d.i, id: d.id, dx: +d.dx, dy: +d.dy });
      if (r && r.solved) say(T('Puzzle solved.', 'Raetsel geloest.'));
      else if (r && r.failed) say(T('Wrong order — try again.', 'Falsche Reihenfolge — nochmal.'));
    } else if (a === 'fight') {
      D().hit(1);
    } else if (a === 'boss') {
      const ps = SW.Combat && SW.Combat.playerStats ? SW.Combat.playerStats() : { atk: 1 };
      D().hitBoss(Math.max(6, Math.round((ps.atk || 1) * 14)));
      if (SW.UI && SW.UI.banner) SW.UI.banner(T('Hit!', 'Treffer!'));
    } else if (a === 'search') {
      const r = D().search(); if (r) { give(r); say(T('You found something.', 'Du hast etwas gefunden.')); }
    } else if (a === 'take') {
      const r = D().take(); if (r) { give(r); say(T('Cache opened.', 'Truhe geoeffnet.')); }
    } else if (a === 'next') {
      const r = D().next();
      if (!r.ok) say(T('The door is locked.', 'Die Tuer ist verschlossen.'));
      else R.msg = '';
    } else if (a === 'finish') {
      const s2 = run();
      if (s2 && s2.room && s2.room.cleared) {
        const rew = D().grantReward();
        if (rew) { give(rew); if (SW.UI && SW.UI.banner) SW.UI.banner(T('Dungeon cleared!', 'Dungeon geschafft!')); }
        say(T('You leave the dungeon.', 'Du verlaesst das Dungeon.'));
        if (SW.Save && SW.Save.touch) SW.Save.touch();
        exitRun(); return;
      }
      say(T('The last room is not cleared.', 'Der letzte Raum ist nicht geschafft.'));
    } else if (a === 'leave') {
      exitRun(); return;
    }
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    render();
  }

  function exitRun() {
    const g = gate();
    D().stop();
    if (g && SW.Player) {
      SW.Player.x = g.x; SW.Player.y = g.y + 1.4; SW.Player.z = null;
      if (SW.cam) { SW.cam.x = SW.Player.x; SW.cam.y = SW.Player.y; }
    }
    R.msg = '';
    hide();
    if (SW.Save && SW.Save.save) SW.Save.save();
  }

  // Wird jeden Frame aus js/main.js gerufen.
  R.update = function (dt) {
    ensure();
    if (R.msgT > 0) { R.msgT -= Math.max(0, dt || 0); if (R.msgT <= 0) { R.msg = ''; if (R.open) render(); } }
    const st = run();
    // Zeitraetsel laufen nur in der Welt oder im offenen Dungeon-Panel. Nicht
    // waehrend Titel, Ladebildschirm, Kampf oder einem anderen Pausenmenue.
    const world = !SW.Scenes || SW.Scenes.is('world');
    const title = document.body.classList.contains('title-open');
    if (st && !title && (R.open || (world && !SW.paused))) D().tick(dt);
    if (st && world && !title && !R.open && !(SW.UI && SW.UI.isOpen && SW.UI.isOpen())) show();  // Lauf aus dem Spielstand
    const showHint = !R.open && !busy() && near() && !st;
    if (showHint !== R.hintOn) { R.hintOn = showHint; hintEl.classList.toggle('on', showHint); }
  };
  R.near = near;
  R.openList = openList;
  R.run = run;

  if (typeof document !== 'undefined' && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure);
  return R;
})();
