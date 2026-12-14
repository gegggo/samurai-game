'use strict';
// Dungeons (Phase 8): datagetriebene Runs aus Raumtypen entrance, combat, puzzle,
// secret, reward und boss. Reine Logik ohne DOM/Three.js: tick(dt) treibt Zeiträtsel,
// interact() nimmt Aktionen an, draw2d() zeichnet nur die Raumkarte.
// Türen sind zu, bis der aktuelle Raum geschafft ist. Belohnungen gibt es genau einmal.
// Speicherstand: dump()/load() sind absichtlich nachsichtig und werfen nie.
SW.Dungeons = (function () {
  const D = { active: false, version: 1, done: {}, granted: {} };
  const S = { id: '', def: null, rooms: [], index: 0, puzzles: {}, rewarded: false, complete: false, msg: '', t: 0 };

  // ---- Daten -------------------------------------------------------------
  function defs() {
    const d = SW.Data && SW.Data.dungeons;
    if (!d) return [];
    return Array.isArray(d) ? d : (Array.isArray(d.dungeons) ? d.dungeons : []);
  }
  function bossDefs() {
    const b = SW.Data && SW.Data.bosses;
    if (!b) return [];
    return Array.isArray(b) ? b : (Array.isArray(b.bosses) ? b.bosses : []);
  }
  function def(id) { return defs().find(d => d && d.id === id) || null; }
  D.list = function () {
    return defs().map(d => ({
      id: d.id, name: d.name || d.id, region: d.region,
      rooms: (d.rooms || []).length,
      puzzles: (d.rooms || []).filter(r => r.type === 'puzzle').length,
      cleared: !!D.done[d.id]
    }));
  };
  D.get = def;
  D.bosses = bossDefs;

  // ---- Rätsel ------------------------------------------------------------
  // Jedes Rätsel ist ein kleiner Zustandsautomat: apply(action), tick(dt), reset().
  // Erfolg und Fehlschlag sind eindeutig. Zufall gibt es nicht.
  function resetFlags(p) { p.solved = false; p.failed = false; }
  function base(kind, defn) {
    const p = { kind, def: defn || {}, solved: false, failed: false };
    p.res = function (ok) {
      return { ok: ok !== false, kind, solved: p.solved, failed: p.failed, progress: p.progress() };
    };
    p.progress = () => (p.solved ? 'done' : '0');
    p.tick = function () { /* statisch */ };
    p.reset = function () { p.solved = false; p.failed = false; };
    p.apply = function () { return p.res(false); };
    return p;
  }
  const num = v => Number.isFinite(+v) ? Math.floor(+v) : 0;

  function platesPuzzle(defn) {
    const order = Array.isArray(defn.order) && defn.order.length ? defn.order.map(num) : [0, 1, 2];
    const st = { progress: 0, failT: 0 };
    const p = base('plates', defn);
    p.apply = function (a) {
      if (p.solved) return p.res();
      if (!a || a.kind !== 'plate') return p.res(false);
      if (num(a.i) === order[st.progress]) st.progress++;
      else { p.failed = true; st.progress = 0; st.failT = 0; }
      if (st.progress >= order.length) { p.solved = true; p.failed = false; }
      return p.res();
    };
    p.tick = function (dt) {
      if (!p.failed) return;
      st.failT += Math.max(0, Number(dt) || 0);
      if (st.failT > 1.2) { p.failed = false; st.failT = 0; }
    };
    p.progress = () => p.solved ? 'done' : st.progress + '/' + order.length;
    p.reset = function () { resetFlags(p); st.progress = 0; st.failT = 0; };
    p.snapshot = () => ({ progress: st.progress, failed: p.failed });
    p.restore = function (d) {
      if (!d) return;
      st.progress = Math.max(0, Math.min(order.length, num(d.progress)));
      p.failed = !!d.failed; p.solved = st.progress >= order.length;
    };
    p.order = order;
    return p;
  }

  function mirrorsPuzzle(defn) {
    const list = (Array.isArray(defn.mirrors) ? defn.mirrors : []).map(m => ({
      start: ((num(m.start) % 4) + 4) % 4,
      target: ((num(m.target) % 4) + 4) % 4,
      angle: ((num(m.start) % 4) + 4) % 4
    }));
    const p = base('mirrors', defn);
    p.apply = function (a) {
      if (p.solved) return p.res();
      if (!a || a.kind !== 'rotate') return p.res(false);
      const i = num(a.i);
      if (!list[i]) return p.res(false);
      list[i].angle = (list[i].angle + 1) % 4;
      p.solved = list.every(m => m.angle === m.target);
      return p.res();
    };
    p.progress = () => p.solved ? 'done' : list.filter(m => m.angle === m.target).length + '/' + list.length;
    p.beam = function () {
      if (!p.solved) return null;
      return { source: defn.source || null, target: defn.target || null, aligned: true };
    };
    p.snapshot = () => ({ angles: list.map(m => m.angle), solved: p.solved });
    p.restore = function (d) {
      if (!d || !Array.isArray(d.angles)) return;
      for (let i = 0; i < list.length; i++) if (Number.isFinite(d.angles[i])) list[i].angle = ((num(d.angles[i]) % 4) + 4) % 4;
      p.solved = list.every(m => m.angle === m.target);
    };
    p.mirrors = list;
    return p;
  }

  function timedPuzzle(defn) {
    const seq = Array.isArray(defn.sequence) ? defn.sequence.map(String) : [];
    const win = Math.max(.5, Number(defn.window) || 4);
    const st = { i: 0, t: 0, failT: 0 };
    const p = base('timed', defn);
    p.apply = function (a) {
      if (p.solved) return p.res();
      if (!a || a.kind !== 'switch') return p.res(false);
      if (String(a.id) === seq[st.i]) { st.i++; st.t = 0; }
      else { p.failed = true; st.failT = 0; st.i = 0; st.t = 0; }
      if (st.i >= seq.length) { p.solved = true; p.failed = false; }
      return p.res();
    };
    p.tick = function (dt) {
      const d = Math.max(0, Number(dt) || 0);
      if (!p.solved && !p.failed) {
        st.t += d;
        if (st.t > win) { p.failed = true; st.failT = 0; st.i = 0; st.t = 0; return; }
      }
      if (p.failed) {
        st.failT += d;
        if (st.failT > 1.5) { p.failed = false; st.failT = 0; }
      }
    };
    p.progress = () => p.solved ? 'done' : st.i + '/' + seq.length;
    p.reset = function () { resetFlags(p); st.i = 0; st.t = 0; st.failT = 0; };
    p.snapshot = () => ({ i: st.i, t: st.t, failed: p.failed });
    p.restore = function (d) {
      if (!d) return;
      st.i = Math.max(0, Math.min(seq.length, num(d.i)));
      st.t = Math.max(0, Number(d.t) || 0);
      p.failed = !!d.failed;
      p.solved = st.i >= seq.length;
    };
    p.sequence = seq; p.window = win;
    return p;
  }

  function blocksPuzzle(defn) {
    const w = Math.max(2, num(defn.w) || 5), h = Math.max(2, num(defn.h) || 5);
    const wallSet = new Set((Array.isArray(defn.walls) ? defn.walls : []).map(p => num(p[0]) + ',' + num(p[1])));
    const targets = {};
    const tg = defn.targets || {};
    Object.keys(tg).forEach(k => { const t = tg[k]; if (Array.isArray(t)) targets[k] = [num(t[0]), num(t[1])]; });
    const st = { blocks: (Array.isArray(defn.blocks) ? defn.blocks : []).map(b => ({ id: String(b.id), x: num(b.x), y: num(b.y) })) };
    const p = base('blocks', defn);
    function occupied(x, y, skip) {
      return st.blocks.some(b => b !== skip && b.x === x && b.y === y);
    }
    function solvedNow() {
      return Object.keys(targets).length > 0 && Object.keys(targets).every(k => {
        const b = st.blocks.find(q => q.id === k), t = targets[k];
        return !!b && b.x === t[0] && b.y === t[1];
      });
    }
    p.apply = function (a) {
      if (p.solved) return p.res();
      if (!a || a.kind !== 'push') return p.res(false);
      const b = st.blocks.find(q => q.id === String(a.id));
      const dx = num(a.dx), dy = num(a.dy);
      if (!b || Math.abs(dx) + Math.abs(dy) !== 1) return p.res(false);
      const nx = b.x + dx, ny = b.y + dy, key = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || wallSet.has(key) || occupied(nx, ny, b)) return p.res(false);
      b.x = nx; b.y = ny;
      p.solved = solvedNow();
      return p.res();
    };
    p.progress = () => p.solved ? 'done' : st.blocks.filter(b => {
      const t = targets[b.id];
      return t && b.x === t[0] && b.y === t[1];
    }).length + '/' + Object.keys(targets).length;
    p.snapshot = () => ({ blocks: st.blocks.map(b => ({ id: b.id, x: b.x, y: b.y })), solved: p.solved });
    p.restore = function (d) {
      if (!d || !Array.isArray(d.blocks)) return;
      for (const b of st.blocks) {
        const q = d.blocks.find(x => x && String(x.id) === b.id);
        if (q) { b.x = Math.max(0, Math.min(w - 1, num(q.x))); b.y = Math.max(0, Math.min(h - 1, num(q.y))); }
      }
      p.solved = solvedNow();
    };
    p.w = w; p.h = h; p.walls = wallSet; p.targets = targets; p.blocks = st.blocks;
    return p;
  }

  function comboPuzzle(defn) {
    const stages = (Array.isArray(defn.stages) ? defn.stages : []).map(s => makePuzzle(s));
    const p = base('combo', defn);
    const current = () => stages.find(s => !s.solved) || null;
    p.apply = function (a) {
      if (p.solved) return p.res();
      const st = current();
      if (!st) return p.res(false);
      const r = st.apply(a);
      if (st.solved) p.solved = stages.every(x => x.solved);
      if (st.failed) p.failed = true;
      return { ok: r.ok, kind: p.kind, solved: p.solved, failed: p.failed, progress: p.progress() };
    };
    p.tick = function (dt) {
      for (const s of stages) if (!s.solved && s.tick) s.tick(dt);
      p.solved = stages.length > 0 && stages.every(x => x.solved);
      p.failed = stages.some(x => x.failed);
    };
    p.progress = () => stages.filter(s => s.solved).length + '/' + stages.length;
    p.reset = function () { stages.forEach(s => s.reset && s.reset()); p.solved = false; p.failed = false; };
    p.snapshot = () => ({ stages: stages.map(s => s.snapshot ? s.snapshot() : null), solved: p.solved });
    p.restore = function (d) {
      if (!d || !Array.isArray(d.stages)) return;
      stages.forEach((s, i) => { if (s.restore) s.restore(d.stages[i]); });
      p.solved = stages.length > 0 && stages.every(x => x.solved);
    };
    p.stages = stages;
    return p;
  }

  function makePuzzle(defn) {
    if (!defn || typeof defn !== 'object') return null;
    switch (defn.kind) {
      case 'plates': return platesPuzzle(defn);
      case 'mirrors': return mirrorsPuzzle(defn);
      case 'timed': return timedPuzzle(defn);
      case 'blocks': return blocksPuzzle(defn);
      case 'combo': return comboPuzzle(defn);
      default: return null;
    }
  }
  D.makePuzzle = makePuzzle;
  D.PUZZLE_KINDS = ['plates', 'mirrors', 'timed', 'blocks', 'combo'];

  // Dokumentierte Lösung je Rätsel: Reihenfolge der Aktionen aus den Daten.
  function solutionActions(defn) {
    if (!defn) return [];
    if (Array.isArray(defn.solution)) return defn.solution.map(a => Object.assign({}, a));
    if (defn.kind === 'plates') return (defn.order || [0, 1, 2]).map(i => ({ kind: 'plate', i: num(i) }));
    if (defn.kind === 'mirrors') return (defn.mirrors || []).reduce((out, m, i) => {
      const turns = ((((num(m.target) - num(m.start)) % 4) + 4) % 4);
      for (let k = 0; k < turns; k++) out.push({ kind: 'rotate', i });
      return out;
    }, []);
    if (defn.kind === 'timed') return (defn.sequence || []).map(id => ({ kind: 'switch', id }));
    if (defn.kind === 'blocks') return [];
    if (defn.kind === 'combo') return (defn.stages || []).reduce((out, s) => out.concat(solutionActions(s)), []);
    return [];
  }

  // ---- Run ---------------------------------------------------------------
  function roomOf(i) { return S.rooms[i] || null; }
  function curRoom() { return roomOf(S.index); }
  function curPuzzle() { const r = curRoom(); return r ? S.puzzles[r.id] || null : null; }
  function puzzleOf(id) { return S.puzzles[id] || null; }
  function bombCount(list) {
    return (Array.isArray(list) ? list : []).reduce((n, e) => n + Math.max(1, num(e && e.n) || 1), 0);
  }
  function makeRooms(defn) {
    return (defn.rooms || []).map((r, i) => {
      const room = {
        id: r.id || ('r' + i), type: r.type || 'combat', name: r.name || r.id || ('Room ' + (i + 1)),
        w: Math.max(3, num(r.w) || 7), h: Math.max(3, num(r.h) || 5),
        def: r, cleared: false, searched: false, taken: false,
        enemiesLeft: r.type === 'combat' ? bombCount(r.enemies) : 0,
        enemies: bombCount(r.enemies),
        boss: r.boss || null, bossMax: Math.max(1, num(r.hp) || 100), bossHp: Math.max(1, num(r.hp) || 100)
      };
      if (r.type === 'entrance') room.cleared = true;
      return room;
    });
  }
  function sync() {
    const r = curRoom();
    if (!r) return;
    if (!r.cleared) {
      let clear = false;
      if (r.type === 'entrance') clear = true;
      else if (r.type === 'combat') clear = r.enemiesLeft <= 0;
      else if (r.type === 'puzzle') { const p = puzzleOf(r.id); clear = !!(p && p.solved); }
      else if (r.type === 'secret') clear = !!r.searched;
      else if (r.type === 'reward') clear = !!r.taken;
      else if (r.type === 'boss') clear = r.bossHp <= 0;
      if (clear) { r.cleared = true; S.msg = 'room_cleared'; }
    }
    const last = S.rooms.length - 1;
    if (last >= 0 && S.rooms[last].cleared && !S.complete) {
      S.complete = true;
      if (S.id) D.done[S.id] = true;
      S.msg = 'dungeon_cleared';
    }
  }
  D.start = function (id) {
    const defn = def(id);
    if (!defn) return false;
    S.id = id; S.def = defn; S.rooms = makeRooms(defn); S.index = 0;
    S.puzzles = {}; S.rewarded = false; S.complete = false; S.msg = ''; S.t = 0;
    for (const r of S.rooms) if (r.type === 'puzzle' && r.def.puzzle) {
      const p = makePuzzle(r.def.puzzle);
      if (p) S.puzzles[r.id] = p;
    }
    D.active = true;
    sync();
    return true;
  };
  D.stop = function () { D.active = false; S.def = null; S.rooms = []; S.puzzles = {}; S.id = ''; S.index = 0; };
  D.tick = function (dt) {
    if (!D.active) return;
    S.t += Math.max(0, Number(dt) || 0);
    const p = curPuzzle();
    if (p && !p.solved && p.tick) p.tick(dt);
    sync();
  };
  D.hit = function (n) {
    const r = curRoom();
    if (!r || r.type !== 'combat') return false;
    r.enemiesLeft = Math.max(0, r.enemiesLeft - Math.max(1, num(n) || 1));
    sync();
    return true;
  };
  D.hitBoss = function (n) {
    const r = curRoom();
    if (!r || r.type !== 'boss') return false;
    r.bossHp = Math.max(0, r.bossHp - Math.max(0, Number(n) || 0));
    sync();
    return true;
  };
  D.search = function () {
    const r = curRoom();
    if (!r || r.type !== 'secret' || r.searched) return null;
    r.searched = true; sync();
    const rew = Object.assign({}, r.def.reward || {});
    return rew;
  };
  D.take = function () {
    const r = curRoom();
    if (!r || r.type !== 'reward' || r.taken) return null;
    r.taken = true; sync();
    return Object.assign({}, r.def.reward || {});
  };
  D.grantReward = function () {
    if (!S.complete || S.rewarded || !S.def) return null;
    // Die Abschlussbelohnung gibt es je Dungeon genau einmal, auch nach einem
    // Replay oder nach Speichern/Laden. Raumbeute bleibt Teil des jeweiligen Laufs.
    if (D.granted[S.id]) return null;
    D.granted[S.id] = true;
    S.rewarded = true;
    return Object.assign({}, S.def.reward || {});
  };
  D.interact = function (action) {
    if (!D.active) return { ok: false, reason: 'inactive' };
    const p = curPuzzle();
    if (!p) return { ok: false, reason: 'no_puzzle' };
    const r = p.apply(action);
    sync();
    return Object.assign({}, r, { room: curRoom() ? curRoom().id : null });
  };
  D.solvePuzzle = function (roomId) {
    if (!D.active) return { ok: false, reason: 'inactive' };
    const r = roomId ? S.rooms.find(x => x.id === roomId) : curRoom();
    if (!r || r.type !== 'puzzle') return { ok: false, reason: 'no_puzzle' };
    const p = puzzleOf(r.id), defn = p && p.def;
    const acts = solutionActions(defn);
    if (!p || !acts.length) return { ok: false, reason: 'no_solution' };
    for (const a of acts) { if (p.solved) break; p.apply(a); }
    sync();
    return { ok: p.solved, solved: p.solved, room: r.id };
  };
  D.next = function () {
    if (!D.active) return { ok: false, reason: 'inactive' };
    const r = curRoom();
    if (!r) return { ok: false, reason: 'no_room' };
    if (!r.cleared) { S.msg = 'door_locked'; return { ok: false, reason: 'door_locked', room: r.id }; }
    if (S.index >= S.rooms.length - 1) {
      S.complete = true;
      return { ok: true, done: true, room: r.id };
    }
    S.index++;
    const n = curRoom();
    S.msg = '';
    return { ok: true, room: n.id, type: n.type };
  };
  D.state = function () {
    const r = curRoom(), p = curPuzzle();
    return {
      active: D.active, id: S.id, name: S.def ? (S.def.name || S.id) : '',
      index: S.index, total: S.rooms.length, complete: S.complete, rewarded: S.rewarded, msg: S.msg,
      rooms: S.rooms.map(x => ({ id: x.id, type: x.type, name: x.name, cleared: !!x.cleared, locked: !x.cleared })),
      cleared: S.rooms.filter(x => x.cleared).length,
      room: r ? { id: r.id, type: r.type, name: r.name, cleared: r.cleared, enemiesLeft: r.enemiesLeft, bossHp: r.bossHp, bossMax: r.bossMax, boss: r.boss } : null,
      puzzle: p ? { kind: p.kind, solved: p.solved, failed: p.failed, progress: p.progress() } : null
    };
  };
  // Eingabedaten des aktuellen Raetsels fuer die Anzeige (Steuerung im Panel).
  D.currentPuzzle = function () {
    const p = curPuzzle();
    if (!p) return null;
    return {
      kind: p.kind, order: p.order, mirrors: p.mirrors, sequence: p.sequence, window: p.window,
      w: p.w, h: p.h, walls: p.walls ? Array.from(p.walls) : [], targets: p.targets,
      blocks: p.blocks ? p.blocks.map(b => ({ id: b.id, x: b.x, y: b.y })) : null,
      stages: p.stages ? p.stages.map(s => ({ kind: s.kind, order: s.order, mirrors: s.mirrors, sequence: s.sequence, solved: !!s.solved })) : null
    };
  };
  D.hud = function () {
    const st = D.state();
    if (!st.room) return null;
    const objective = !st.room.cleared ? (st.room.type === 'combat' ? 'Defeat the enemies' :
      st.room.type === 'puzzle' ? 'Solve the puzzle' : st.room.type === 'secret' ? 'Search the room' :
      st.room.type === 'reward' ? 'Open the cache' : st.room.type === 'boss' ? 'Defeat the boss' : 'Go on') : 'Door open';
    return { title: st.name, room: st.room.name, objective, progress: { cleared: st.cleared, total: st.total }, puzzle: st.puzzle };
  };

  // ---- Bosse -------------------------------------------------------------
  D.boss = id => bossDefs().find(b => b && b.id === id) || null;
  D.bossPhase = function (id, frac) {
    const b = D.boss(id);
    if (!b || !Array.isArray(b.phases) || !b.phases.length) return 0;
    const f = Math.max(0, Math.min(1, Number(frac)));
    const ph = b.phases.slice().sort((a, c) => (Number(c.at) || 0) - (Number(a.at) || 0));
    let idx = 0;
    for (let i = 0; i < ph.length; i++) if (f <= (Number(ph[i].at) || 0) + 1e-9) idx = i;
    return idx;
  };

  // ---- 2D-Karte (nur Anzeige, keine Spiellogik) --------------------------
  D.draw2d = function (ctx, cam, scale) {
    if (!ctx || typeof ctx.fillRect !== 'function') return;
    const s = Math.max(10, Number(scale) || 26), gap = 6;
    const ox = (cam && Number.isFinite(cam.x)) ? cam.x : 24, oy = (cam && Number.isFinite(cam.y)) ? cam.y : 24;
    for (let i = 0; i < S.rooms.length; i++) {
      const r = S.rooms[i], x = ox + i * (s + gap), y = oy;
      ctx.fillStyle = i === S.index ? '#f2c14e' : (r.cleared ? '#6b8f5a' : '#3a3a44');
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#101014';
      ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
      ctx.fillStyle = i === S.index ? '#f2c14e' : (r.cleared ? '#6b8f5a' : '#5a5a66');
      ctx.fillRect(x + 5, y + 5, s - 10, s - 10);
      if (typeof ctx.fillText === 'function') {
        ctx.fillStyle = '#f4ecd8';
        ctx.font = Math.max(8, Math.round(s * .45)) + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(r.type.slice(0, 1).toUpperCase(), x + s / 2, y + s * .62);
      }
    }
  };

  // ---- Speichern ---------------------------------------------------------
  D.dump = function () {
    const puz = {};
    for (const id in S.puzzles) {
      const p = S.puzzles[id];
      puz[id] = { solved: !!p.solved, failed: !!p.failed, data: p.snapshot ? p.snapshot() : null };
    }
    return {
      v: 1, id: S.id, index: S.index, complete: S.complete, rewarded: S.rewarded,
      rooms: S.rooms.map(r => ({ id: r.id, cleared: !!r.cleared, searched: !!r.searched, taken: !!r.taken, enemiesLeft: r.enemiesLeft, bossHp: r.bossHp })),
      puzzles: puz, done: Object.assign({}, D.done), granted: Object.assign({}, D.granted)
    };
  };
  D.load = function (d) {
    try {
      if (!d || typeof d !== 'object') return false;
      // 0.99.36: geschaffte Dungeons laden auch ohne laufenden Run.
      if (d.done && typeof d.done === 'object') D.done = Object.assign({}, D.done, d.done);
      if (d.granted && typeof d.granted === 'object') D.granted = Object.assign({}, D.granted, d.granted);
      if (!d.id || !def(d.id)) { D.active = false; return false; }
      D.start(d.id);
      // Alte Staende ohne granted-Feld: eine bereits ausgezahlte Belohnung bleibt aus.
      if (d.rewarded) D.granted[d.id] = true;
      if (Number.isFinite(d.index)) S.index = Math.max(0, Math.min(S.rooms.length - 1, num(d.index)));
      if (Array.isArray(d.rooms)) for (const q of d.rooms) {
        const r = S.rooms.find(x => q && x.id === q.id);
        if (!r) continue;
        r.cleared = !!q.cleared; r.searched = !!q.searched; r.taken = !!q.taken;
        if (Number.isFinite(q.enemiesLeft)) r.enemiesLeft = Math.max(0, Math.min(r.enemies, num(q.enemiesLeft)));
        if (Number.isFinite(q.bossHp)) r.bossHp = Math.max(0, Math.min(r.bossMax, Number(q.bossHp)));
      }
      if (d.puzzles && typeof d.puzzles === 'object') for (const id in d.puzzles) {
        const p = S.puzzles[id], src = d.puzzles[id];
        if (!p || !src) continue;
        if (p.restore) p.restore(src.data);
        p.solved = !!src.solved || !!p.solved;
        p.failed = !!src.failed;
      }
      S.complete = !!d.complete; S.rewarded = !!d.rewarded;
      D.active = true;
      sync();
      return true;
    } catch (e) {
      return false;
    }
  };
  D.resetProgress = function () { D.done = {}; D.granted = {}; D.stop(); };
  return D;
})();
