'use strict';
// Dungeon-Lauf in der Spielwelt (0.99.36, Bosskampf 0.99.50): Eingang am verfallenen
// Heiligtum noerdlich des Startdorfs (0.99.55),
// HUD, Raetsel, Raumwechsel, Belohnungen, Bossraum, Rueckkehr und Speicherstand.
// Rechnet mit SW.Dungeons (reine Logik) und nutzt die vorhandene UI. Der Bossraum
// startet den echten Arenakampf (SW.Arena/SW.Combat); kein zweites Kampfsystem.
// Verlassen pausiert den Lauf und behaelt den Fortschritt. Abbrechen ist getrennt.
SW.DungeonRun = (function () {
  const R = { open: false, hintOn: false, msg: '', msgT: 0, confirmAbandon: null, timerTxt: null, timerBar: null, leaveT: 0, leaveUntil: 0 };
  const nowMs = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  const de = () => (SW.lang === 'de');
  const T = (en, ger) => (de() ? ger : en);
  let root = null, box = null, head = null, body = null, foot = null, hintEl = null;
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const D = () => SW.Dungeons;
  const GLYPH = { entrance: 'E', combat: 'K', puzzle: '?', secret: 'S', reward: 'R', boss: 'B' };
  const ROOM_LABEL = {
    en: { entrance: 'Entrance', combat: 'Combat room', puzzle: 'Puzzle room', secret: 'Secret room', reward: 'Reward room', boss: 'Boss room' },
    de: { entrance: 'Eingang', combat: 'Kampfraum', puzzle: 'Raetselraum', secret: 'Geheimraum', reward: 'Belohnungsraum', boss: 'Bossraum' }
  };
  const PUZZLE_LABEL = {
    en: { plates: 'Pressure plates', mirrors: 'Mirrors', timed: 'Switches', blocks: 'Push blocks', combo: 'Combination' },
    de: { plates: 'Platten', mirrors: 'Spiegel', timed: 'Schalter', blocks: 'Bloecke', combo: 'Kombination' }
  };

  function ensure() {
    if (root) return;
    root = mk('div'); root.id = 'dg';
    box = mk('div', 'dg-box');
    head = mk('div', 'dg-head');
    body = mk('div', 'dg-body');
    foot = mk('div', 'dg-foot');
    box.appendChild(head); box.appendChild(body); box.appendChild(foot);
    root.appendChild(box);
    document.body.appendChild(root);
    box.addEventListener('click', e => {
      const b = e.target.closest ? e.target.closest('button[data-act]') : null;
      if (b) act(b.dataset);
    });
    hintEl = mk('button', 'dg-hint'); hintEl.type = 'button';
    hintEl.textContent = T('Forgotten shrine', 'Vergessenes Heiligtum');
    hintEl.addEventListener('click', () => openList());
    document.body.appendChild(hintEl);
  }

  function gate() { const W = SW.World; return (W && W.dungeonGate) || null; }
  function dist() { const g = gate(), p = SW.Player; return (g && p) ? Math.hypot(p.x - g.x, p.y - g.y) : 99; }
  function near() { return dist() <= 2.6; }
  function combatBusy() { return !!(SW.Combat && SW.Combat.active) || !!(SW.Trials && SW.Trials.active) || !!(SW.Arena && SW.Arena.active); }
  function busy() { return combatBusy() || SW.paused; }
  function pause(on) { if (SW.Engine) { if (on && SW.Engine.pause) SW.Engine.pause('dungeon'); else if (!on && SW.Engine.resume) SW.Engine.resume('dungeon'); } }
  function overlayOpen() {
    if (document.body.classList.contains('title-open') || document.body.classList.contains('dead')) return true;
    if (document.querySelector('#shop.open, #dlg.open, #menu.open, #title.open, #death-screen.open')) return true;
    if (SW.UI && SW.UI.isOpen && SW.UI.isOpen()) return true;
    return false;
  }

  function show() { ensure(); root.classList.add('open'); R.open = true; pause(true); render(); }
  function hide() { if (root) root.classList.remove('open'); R.open = false; R.timerTxt = null; R.timerBar = null; pause(false); }

  function btn(label, act_, data, primary) {
    const b = mk('button', 'btn' + (primary ? ' pri' : ''), label);
    b.type = 'button'; b.dataset.act = act_;
    if (data) for (const k in data) b.dataset[k] = data[k];
    return b;
  }
  function row() { const d = mk('div', 'dg-row'); for (const a of arguments) if (a) d.appendChild(a); return d; }
  function roomLabel(t) { const m = (ROOM_LABEL[de() ? 'de' : 'en'])[t] || t; return m; }
  function puzzleLabel(k) { const m = (PUZZLE_LABEL[de() ? 'de' : 'en'])[k] || k; return m; }

  function run() { return D() && D().active ? D().state() : null; }

  function openList() { ensure(); if (overlayOpen() && !R.open) return; show(); } // laufender Lauf wird fortgesetzt, sonst Liste

  function setHead(title, sub, badge) {
    head.innerHTML = '';
    head.appendChild(mk('div', 'dg-title', title));
    const line = mk('div', 'dg-sub');
    line.appendChild(mk('span', null, sub));
    if (badge) line.appendChild(mk('span', 'dg-badge dg-badge-' + badge.type, badge.label));
    head.appendChild(line);
  }

  function list() {
    const l = (D() && D().list()) ? D().list() : [];
    setHead(T('Dungeons', 'Dungeons'), T('Choose an entrance. Progress is saved.', 'Waehle einen Eingang. Der Fortschritt wird gespeichert.'));
    body.innerHTML = ''; foot.innerHTML = '';
    if (!l.length) body.appendChild(mk('div', 'dg-note', T('No dungeon data loaded.', 'Keine Dungeondaten geladen.')));
    for (const d of l) {
      const info = mk('div', 'dg-item');
      info.appendChild(mk('b', null, d.name));
      let status = '';
      if (d.claimable) status = ' · ' + T('cleared, reward open', 'geschafft, Belohnung offen');
      else if (d.cleared) status = ' · ' + T('cleared', 'geschafft');
      else if (d.inProgress) status = ' · ' + T('in progress', 'laeuft');
      info.appendChild(mk('span', 'dg-meta', ' · ' + d.rooms + ' ' + T('rooms', 'Raeume') + ' · ' + d.puzzles + ' ' + T('puzzles', 'Raetsel') + status));
      let label, data = { id: d.id };
      if (d.claimable) label = T('Claim reward', 'Abschluss abholen');
      else if (d.cleared) label = T('Replay (no reward)', 'Nochmal (ohne Belohnung)');
      else if (d.inProgress) label = T('Continue', 'Fortsetzen');
      else label = T('Enter', 'Betreten');
      const b = btn(label, 'enter', data, true);
      const acts = [b];
      // 0.99.56: Der begehbare Dungeon ist der eigentliche Spielweg; das Panel
      // bleibt Liste, Status und Fortschrittsanzeige.
      acts.push(btn(T('Explore in world', 'In der Welt erkunden'), 'explore', { id: d.id }));
      if (d.inProgress) {
        const conf = R.confirmAbandon === d.id;
        const ab = btn(conf ? T('Really abandon?', 'Wirklich abbrechen?') : T('Abandon', 'Abbrechen'), 'abandon', { id: d.id });
        if (conf) ab.classList.add('danger');
        acts.push(ab);
      }
      body.appendChild(row(info, row.apply(null, acts)));
    }
    if (R.msg) body.appendChild(mk('div', 'dg-note', R.msg));
    foot.appendChild(row(btn(T('Close', 'Schliessen'), 'close')));
  }

  function objective(room) {
    if (room.cleared) return T('Room cleared. The door is open.', 'Raum geschafft. Die Tuer ist offen.');
    switch (room.type) {
      case 'combat': return T('Defeat the enemies.', 'Besiege die Gegner.');
      case 'puzzle': return T('Solve the puzzle.', 'Loese das Raetsel.');
      case 'secret': return T('Search the room.', 'Durchsuche den Raum.');
      case 'reward': return T('Open the cache.', 'Oeffne die Truhe.');
      case 'boss': return T('Defeat the boss in a real fight.', 'Besiege den Boss im echten Kampf.');
      default: return T('Go on.', 'Gehe weiter.');
    }
  }

  function render() {
    ensure();
    const st = run();
    if (!st) { list(); return; }
    root.classList.add('open'); R.open = true;
    const room = st.room || {};
    R.timerTxt = null; R.timerBar = null;
    setHead(st.name || T('Dungeon', 'Dungeon'),
      T('Room', 'Raum') + ' ' + (st.index + 1) + '/' + st.total + ' · ' + (room.name || ''),
      { type: room.type || 'x', label: roomLabel(room.type) + (room.cleared ? ' ✓' : '') });
    body.innerHTML = ''; foot.innerHTML = '';
    // Fortschritt als Punkte mit kennzeichnendem Buchstaben (Boss = B).
    const bar = mk('div', 'dg-prog');
    for (const r of st.rooms) {
      const dot = mk('i', 'dg-dot ' + r.type + (r.cleared ? ' done' : '') + (r.id === (room.id) ? ' cur' : ''));
      dot.textContent = GLYPH[r.type] || '·';
      dot.title = r.name + ' · ' + roomLabel(r.type) + (r.cleared ? ' · ' + T('cleared', 'geschafft') : ' · ' + T('open', 'offen'));
      dot.setAttribute('aria-label', dot.title);
      bar.appendChild(dot);
    }
    body.appendChild(bar);
    body.appendChild(mk('div', 'dg-obj', objective(room)));
    if (room.type === 'boss') {
      const info = D().bossInfo ? D().bossInfo(room.boss) : null;
      const name = (info && info.name) || room.bossName || room.boss || 'Boss';
      const f = room.bossMax ? room.bossHp / room.bossMax : 0;
      const phases = (info && info.phases) ? info.phases.length : 0;
      const ph = D().bossPhaseAt ? D().bossPhaseAt(room.boss, f) + 1 : 0;
      const hpLine = mk('div', 'dg-hp');
      hpLine.appendChild(mk('b', null, name));
      hpLine.appendChild(mk('span', 'dg-hp-num', ' ' + room.bossHp + '/' + room.bossMax + (phases ? ' · ' + T('Phase', 'Phase') + ' ' + Math.min(ph, phases) + '/' + phases : '')));
      body.appendChild(hpLine);
      const hb = mk('div', 'dg-bar dg-bossbar'); const hi = mk('i'); hi.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; hb.appendChild(hi); body.appendChild(hb);
      if (room.cleared) body.appendChild(mk('div', 'dg-note dg-ok', T('Boss defeated.', 'Boss besiegt.')));
      else {
        body.appendChild(mk('div', 'dg-note', T('The fight uses the normal combat controls: attack, block, dodge, skills.', 'Der Kampf nutzt die normalen Kampf-Knoepfe: Angriff, Block, Ausweichen, Faehigkeiten.')));
        body.appendChild(row(btn(T('Fight boss', 'Boss herausfordern'), 'boss', null, true)));
      }
    } else if (room.type === 'combat') {
      body.appendChild(mk('div', 'dg-note', T('Enemies', 'Gegner') + ': ' + room.enemiesLeft));
      if (!room.cleared) body.appendChild(row(btn(T('Fight', 'Kaempfen'), 'fight', null, true)));
    } else if (room.type === 'secret' && !room.cleared) {
      body.appendChild(row(btn(T('Search', 'Durchsuchen'), 'search', null, true)));
    } else if (room.type === 'reward' && !room.cleared) {
      body.appendChild(row(btn(T('Open', 'Oeffnen'), 'take', null, true)));
    }
    if (st.puzzle) {
      const p = st.puzzle;
      const line = mk('div', 'dg-puzzle', T('Puzzle', 'Raetsel') + ': ' + puzzleLabel(p.kind) + ' · ' + p.progress + (p.failed ? ' · ' + T('failed', 'fehlgeschlagen') : ''));
      body.appendChild(line);
      if (!p.solved && p.left != null && p.limit) {
        const trow = mk('div', 'dg-timer-row');
        R.timerTxt = mk('span', 'dg-timer', '');
        const tb = mk('div', 'dg-tbar'); R.timerBar = mk('i'); tb.appendChild(R.timerBar);
        trow.appendChild(R.timerTxt); trow.appendChild(tb);
        body.appendChild(trow);
      }
      const cp = D().currentPuzzle ? D().currentPuzzle() : null;
      if (cp && !p.solved) puzzleButtons(cp);
    }
    if (R.msg) body.appendChild(mk('div', 'dg-note dg-msg', R.msg));
    const last = st.index >= st.total - 1;
    const next = btn(last ? T('Finish dungeon', 'Dungeon abschliessen') : T('Next room', 'Naechster Raum'), last ? 'finish' : 'next', null, true);
    next.disabled = !room.cleared;
    next.id = 'dg-next';
    const leave = btn(T('Leave dungeon', 'Dungeon verlassen'), 'leave');
    leave.id = 'dg-leave';
    const explore = btn(T('Explore in world', 'In der Welt erkunden'), 'explore', { id: st.id });
    explore.id = 'dg-explore';
    foot.appendChild(row(next, explore, leave));
    foot.appendChild(mk('div', 'dg-note dg-keep', T('Leaving keeps your progress. Claimed rewards are not paid twice.', 'Verlassen behaelt den Fortschritt. Belohnungen gibt es nicht doppelt.')));
    if (R.timerTxt) updateTimer(st);
  }

  function puzzleButtons(p) {
    const add = (label, data) => { const b = btn(label, 'pz', data); body.appendChild(b); return b; };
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

  function updateTimer(st) {
    if (!R.timerTxt || !R.timerBar) return;
    const pz = st && st.puzzle;
    if (!pz || pz.solved || pz.left == null || !pz.limit) { R.timerTxt.textContent = ''; R.timerBar.style.width = '0%'; return; }
    const left = Math.max(0, pz.left), lim = Math.max(.1, pz.limit);
    R.timerTxt.textContent = T('Time', 'Zeit') + ': ' + left.toFixed(1) + ' / ' + lim.toFixed(1) + ' s';
    R.timerBar.style.width = Math.round(Math.max(0, Math.min(1, left / lim)) * 100) + '%';
    R.timerBar.classList.toggle('low', left < lim * .34);
  }

  function give(rew) {
    if (!rew) return;
    try {
      if (rew.coins && SW.Inv && SW.Inv.addCoins) SW.Inv.addCoins(rew.coins);
      if (rew.xp && SW.Char && SW.Char.addXp) SW.Char.addXp(rew.xp);
      if (rew.item) {
        // 0.99.58: Waffen/Ruestung liegen sichtbar am Boden, alles andere automatisch.
        if (SW.Loot && SW.Loot.isGear && SW.Loot.isGear(rew.item)) SW.Loot.spawnForVictory(rew.item, null, { boss: false });
        else if (SW.Inv && SW.Inv.add) SW.Inv.add(rew.item, 1);
      }
    } catch (e) { /* Belohnung darf den Lauf nicht stoppen */ }
  }
  function say(t) { R.msg = t; R.msgT = 2.5; }

  function act(d) {
    const st = run();
    const a = d.act;
    if (a === 'close') { R.confirmAbandon = null; hide(); return; }
    if (a === 'explore') {
      if (combatBusy()) return;
      if (!SW.DungeonWorld || !SW.DungeonWorld.enter) { say(T('Walkable dungeon not available.', 'Begehbarer Dungeon nicht verfuegbar.')); render(); return; }
      R.confirmAbandon = null; R.msg = '';
      hide();
      SW.DungeonWorld.enter(d.id);
      return;
    }
    if (a === 'enter') {
      if (combatBusy()) return;
      R.confirmAbandon = null; R.msg = '';
      if (!D() || !D().start(d.id)) { say(T('Dungeon not available.', 'Dungeon nicht verfuegbar.')); render(); return; }
      if (SW.Save && SW.Save.touch) SW.Save.touch();
      render(); return;
    }
    if (a === 'abandon') {
      if (R.confirmAbandon === d.id) {
        D().abandon(d.id);
        R.confirmAbandon = null;
        R.msg = T('Run abandoned.', 'Lauf abgebrochen.');
        if (SW.Save && SW.Save.touch) SW.Save.touch();
        render(); return;
      }
      R.confirmAbandon = d.id;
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
      startBossFight();
      return;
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
        else if (SW.UI && SW.UI.banner) SW.UI.banner(T('Dungeon cleared!', 'Dungeon geschafft!'));
        exitRun(); return;
      }
      say(T('The last room is not cleared.', 'Der letzte Raum ist nicht geschafft.'));
    } else if (a === 'leave') {
      exitRun(); return;
    }
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    render();
  }

  // Echter Bosskampf ueber die vorhandene Arena (SW.Arena/SW.Combat). Kein
  // Panel-Klick besiegt den Boss; doppeltes Starten wird abgefangen.
  function startBossFight() {
    const st = run();
    if (!st || !st.room || st.room.type !== 'boss' || st.room.cleared) return false;
    if (combatBusy()) return false;
    if (!SW.Arena || typeof SW.Arena.start !== 'function') { say(T('Boss fight not available.', 'Bosskampf nicht verfuegbar.')); render(); return false; }
    const info = (D().bossInfo && D().bossInfo(st.room.boss)) || {};
    const enemy = info.enemy || st.room.boss;
    if (!SW.Data || !SW.Data.enemies || !SW.Data.enemies[enemy]) { say(T('Boss data missing.', 'Bossdaten fehlen.')); render(); return false; }
    const spot = {
      id: 'dg:' + st.id + ':' + st.room.id, type: enemy, title: info.name || st.room.boss,
      arena: info.arena || undefined, dungeon: true, dungeonId: st.id, roomId: st.room.id, hp: st.room.bossMax
    };
    R.msg = ''; R.msgT = 0; R.confirmAbandon = null;
    R.timerTxt = null; R.timerBar = null;
    if (root) root.classList.remove('open');
    R.open = false;
    pause(false);
    SW.Arena.start(spot);
    return true;
  }

  // Bruecke fuer den Arenakampf: Sieg -> Bossraum geschafft, Bossbelohnung genau
  // einmal, Fortschritt sofort gespeichert. Rueckgabe sind Anzeigedaten der Arena.
  function emptyReward() { return { xp: 0, lv: [], coins: 0, items: [], ground: [], ess: [], karma: 0, secret: null, yy: { yin: 0, yang: 0 } }; }
  R.bossWon = function (spot, stats) {
    const out = emptyReward();
    if (!spot || !spot.dungeon) return out;
    const Dm = D(); if (!Dm || !Dm.active) return out;
    const st = Dm.state();
    if (!st || st.id !== spot.dungeonId || !st.room || st.room.id !== spot.roomId) return out;
    if (st.room.cleared) return out; // doppelter Aufruf: nichts erneut vergeben
    const rew = Dm.bossReward(st.room.boss);
    if (rew) {
      if (rew.xp) {
        out.xp = rew.xp;
        try { if (SW.Char && SW.Char.addXp) { const lv = SW.Char.addXp(rew.xp); if (Array.isArray(lv)) out.lv = lv; } } catch (e) { /* egal */ }
      }
      if (rew.coins) {
        out.coins = rew.coins;
        try { if (SW.Inv && SW.Inv.addCoins) SW.Inv.addCoins(rew.coins); } catch (e) { /* egal */ }
      }
      if (rew.item) {
        try {
          if (SW.Loot && SW.Loot.isGear && SW.Loot.isGear(rew.item)) {
            const drop = SW.Loot.spawnForVictory(rew.item, spot, { boss: true });
            if (drop) { const name = SW.Loot.label(rew.item); out.ground.push(name); out.items.push(SW.t('drop_ground', name)); }
          } else if (SW.Inv && SW.Inv.add && SW.Inv.add(rew.item, 1)) out.items.push(SW.t('drop_got', SW.t('it_' + rew.item)));
        } catch (e) { /* egal */ }
      }
    }
    Dm.bossDefeated(spot.dungeonId, spot.roomId);
    if (SW.Save) { if (SW.Save.touch) SW.Save.touch(); if (SW.Save.save) SW.Save.save(); }
    return out;
  };
  // Bruecke fuer den Arenakampf: Niederlage -> Lauf pausiert (Fortschritt bleibt),
  // der Boss gilt nicht als besiegt. Spieler atmet ausserhalb weiter.
  R.bossLost = function (spot) {
    if (spot && spot.dungeon) {
      const Dm = D();
      if (Dm && Dm.active) {
        const st = Dm.state();
        if (st && st.id === spot.dungeonId) Dm.stop();
      }
    }
    R.open = false; R.msg = ''; R.msgT = 0; R.confirmAbandon = null;
    R.timerTxt = null; R.timerBar = null;
    if (root) root.classList.remove('open');
    pause(false);
  };
  // Tod in der Welt mit aktivem Dungeonlauf (Sicherheitsnetz): Lauf pausieren.
  R.onDeath = function () {
    const Dm = D();
    if (Dm && Dm.active) Dm.stop();
    if (R.open) { R.open = false; R.msg = ''; R.msgT = 0; if (root) root.classList.remove('open'); pause(false); }
  };

  function safeSpot(x, y) {
    const W = SW.World; if (!W) return false;
    if (W.WIDTH && (x < 2 || y < 2 || x >= W.WIDTH - 2 || y >= W.HEIGHT - 2)) return false;
    if (W.t) { const t = W.t(Math.floor(x), Math.floor(y)); if (t === W.T.WATER || t === W.T.DEEP || t === W.T.SEA || t === W.T.LAVA) return false; }
    if (W.solidAt) {
      for (const o of [[0, 0], [-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) if (W.solidAt(x + o[0], y + o[1])) return false;
      return true;
    }
    if (W.solid) {
      for (const o of [[0, 0], [-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) if (W.solid(Math.floor(x + o[0]), Math.floor(y + o[1]))) return false;
    }
    return true;
  }
  function placeAtGate() {
    const g = gate(), W = SW.World, P = SW.Player; if (!P) return;
    let pos = null;
    if (g) {
      const cands = [[0, 1.4], [0, 2.2], [0, 0], [1.6, 1.4], [-1.6, 1.4], [0, -1.8], [2.4, 1.4], [-2.4, 1.4], [0, 3.2]];
      for (const c of cands) { const x = g.x + c[0], y = g.y + c[1]; if (safeSpot(x, y)) { pos = { x: x, y: y }; break; } }
    }
    if (!pos && W && W.spawn) pos = { x: W.spawn.x, y: W.spawn.y };
    if (!pos) return;
    P.x = pos.x; P.y = pos.y; P.z = null;
    if (SW.cam) { SW.cam.x = P.x; SW.cam.y = P.y; }
  }
  function exitRun() {
    D().stop(); // speichert den Lauf in D.runs; Fortschritt bleibt erhalten
    R.msg = ''; R.msgT = 0; R.confirmAbandon = null;
    R.timerTxt = null; R.timerBar = null;
    if (root) root.classList.remove('open');
    R.open = false;
    pause(false);
    R.leaveT = 1.5; // Eingangshinweis kurz aus: nach dem Verlassen ist keine Dungeon-UI zu sehen
    R.leaveUntil = nowMs() + 1500; // echte Zeit, damit die Sperre auch bei niedriger Bildrate 1,5 s bleibt
    placeAtGate();
    if (SW.Input && SW.Input.reset) SW.Input.reset();
    if (SW.Save) { if (SW.Save.touch) SW.Save.touch(); if (SW.Save.save) SW.Save.save(); }
  }

  // Wird jeden Frame aus js/main.js gerufen.
  R.update = function (dt) {
    ensure();
    if (R.leaveT > 0) R.leaveT = Math.max(0, (R.leaveUntil - nowMs()) / 1000);
    if (R.msgT > 0) { R.msgT -= Math.max(0, dt || 0); if (R.msgT <= 0) { R.msg = ''; if (R.open) render(); } }
    const st = run();
    const worldActive = !!(SW.DungeonWorld && SW.DungeonWorld.active && SW.DungeonWorld.active());
    // Zeitraetsel laufen nur in der Welt oder im offenen Dungeon-Panel. Nicht
    // waehrend Titel, Kampf/Arena, anderem Pausenmenue oder Ladebildschirm.
    const world = !SW.Scenes || SW.Scenes.is('world');
    const title = document.body.classList.contains('title-open');
    const fighting = combatBusy();
    if (st && !worldActive && !title && !fighting && (R.open || (world && !SW.paused))) D().tick(dt);
    if (R.open && st) updateTimer(st);
    if (st && world && !worldActive && !title && !R.open && !fighting && !overlayOpen()) show();  // Lauf aus dem Spielstand oder nach dem Bosskampf
    const showHint = !R.open && !st && !worldActive && !busy() && near() && !overlayOpen() && R.leaveT <= 0;
    if (showHint !== R.hintOn) { R.hintOn = showHint; if (hintEl) hintEl.classList.toggle('on', showHint); }
  };
  R.near = near;
  R.openList = openList;
  R.run = run;
  R.startBossFight = startBossFight;
  R.close = hide;
  R.timerState = function () { return R.timerTxt ? R.timerTxt.textContent : ''; };

  if (typeof document !== 'undefined' && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure);
  return R;
})();
