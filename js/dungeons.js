'use strict';
// Dungeons (Phase 8): datagetriebene Runs aus Raumtypen entrance, combat, puzzle,
// secret, reward und boss. Reine Logik ohne DOM/Three.js: tick(dt) treibt Zeiträtsel,
// interact() nimmt Aktionen an, draw2d() zeichnet nur die Raumkarte.
// Türen sind zu, bis der aktuelle Raum geschafft ist. Belohnungen gibt es genau einmal.
// Speicherstand: dump()/load() sind absichtlich nachsichtig und werfen nie.
SW.Dungeons = (function () {
  // 0.99.50: Fortschritt je Dungeon bleibt erhalten (runs). Verlassen bricht den
  // Lauf nicht mehr ab; nur D.abandon(id) verwirft ihn. Alte Staende (v1) laden weiter.
  const D = { active: false, version: 2, done: {}, granted: {}, runs: {} };
  const S = { id: '', def: null, rooms: [], index: 0, puzzles: {}, rewarded: false, complete: false, msg: '', t: 0 };
  const clone = o => JSON.parse(JSON.stringify(o || {}));
  function enemyDef(type) {
    const e = SW.Data && (SW.Data.enemies || (SW.Data.combat && SW.Data.combat.enemies));
    return e ? (e[type] || null) : null;
  }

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
    return defs().map(d => {
      const done = !!D.done[d.id], granted = !!D.granted[d.id];
      const run = D.runs[d.id];
      return {
        id: d.id, name: d.name || d.id, region: d.region,
        rooms: (d.rooms || []).length,
        puzzles: (d.rooms || []).filter(r => r.type === 'puzzle').length,
        cleared: done, rewarded: granted,
        inProgress: !!(run && !done),
        claimable: !!(done && !granted),
        resumable: !!(run && !(done && granted)) || !!(done && !granted)
      };
    });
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
    p.timeLeft = () => (p.solved ? 0 : Math.max(0, win - st.t));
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
    p.timeLeft = function () { const st = current(); return st && st.timeLeft ? st.timeLeft() : null; };
    p.timeLimit = function () { const st = current(); return st && typeof st.window === 'number' ? st.window : null; };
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
  function buildPuzzles(defn, rooms) {
    const out = {};
    for (const r of rooms) if (r.type === 'puzzle' && r.def.puzzle) {
      const p = makePuzzle(r.def.puzzle);
      if (p) out[r.id] = p;
    }
    return out;
  }
  function resetState(defn, id) {
    S.id = id; S.def = defn; S.rooms = makeRooms(defn); S.index = 0;
    S.puzzles = buildPuzzles(defn, S.rooms); S.rewarded = false; S.complete = false; S.msg = ''; S.t = 0;
  }
  function clearState() {
    S.def = null; S.rooms = []; S.puzzles = {}; S.id = ''; S.index = 0; S.complete = false; S.rewarded = false; S.msg = ''; S.t = 0;
  }
  function snapshot() {
    const puz = {};
    for (const id in S.puzzles) {
      const p = S.puzzles[id];
      puz[id] = { solved: !!p.solved, failed: !!p.failed, data: p.snapshot ? p.snapshot() : null };
    }
    return {
      index: S.index, complete: S.complete, rewarded: S.rewarded,
      rooms: S.rooms.map(r => ({ id: r.id, cleared: !!r.cleared, searched: !!r.searched, taken: !!r.taken, enemiesLeft: r.enemiesLeft, bossHp: r.bossHp })),
      puzzles: puz
    };
  }
  function applyRun(data) {
    if (!data || typeof data !== 'object') return;
    if (Number.isFinite(data.index)) S.index = Math.max(0, Math.min(S.rooms.length - 1, num(data.index)));
    if (Array.isArray(data.rooms)) for (const q of data.rooms) {
      const r = S.rooms.find(x => q && x.id === q.id);
      if (!r) continue;
      r.cleared = !!q.cleared; r.searched = !!q.searched; r.taken = !!q.taken;
      if (Number.isFinite(q.enemiesLeft)) r.enemiesLeft = Math.max(0, Math.min(r.enemies, num(q.enemiesLeft)));
      if (Number.isFinite(q.bossHp)) r.bossHp = Math.max(0, Math.min(r.bossMax, Number(q.bossHp)));
      if (r.type === 'entrance') r.cleared = true;
      if (r.type === 'boss' && r.cleared) r.bossHp = 0;
      if (r.type === 'combat' && r.cleared) r.enemiesLeft = 0;
      if (r.type === 'secret' && r.cleared) r.searched = true;
      if (r.type === 'reward' && r.cleared) r.taken = true;
    }
    if (data.puzzles && typeof data.puzzles === 'object') for (const id in data.puzzles) {
      const p = S.puzzles[id], src = data.puzzles[id];
      if (!p || !src || typeof src !== 'object') continue;
      if (p.restore) { try { p.restore(src.data); } catch (e) { /* kaputte Raetseldaten ignorieren */ } }
      p.solved = !!src.solved || !!p.solved;
      p.failed = p.solved ? false : !!src.failed;
    }
    S.complete = !!data.complete; S.rewarded = !!data.rewarded;
  }
  function saveRun() { if (D.active && S.id && S.def) { try { D.runs[S.id] = snapshot(); } catch (e) { /* Speicherstand darf nie werfen */ } } }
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
  D.start = function (id, opts) {
    const defn = def(id);
    if (!defn) return false;
    opts = opts || {};
    const saved = (!opts.fresh && D.runs[id] && typeof D.runs[id] === 'object') ? D.runs[id] : null;
    const replay = !!(D.done[id] && D.granted[id]);
    resetState(defn, id);
    D.active = true;
    if (saved && !opts.fresh && !replay) {
      applyRun(saved);
    } else if (D.done[id] && !D.granted[id] && !saved) {
      // Abgeschlossen, aber die Abschlussbelohnung wurde nie abgeholt (alter Stand).
      for (const r of S.rooms) {
        r.cleared = true; r.searched = true; r.taken = true; r.enemiesLeft = 0;
        if (r.type === 'boss') r.bossHp = 0;
      }
      for (const pid in S.puzzles) {
        const p = S.puzzles[pid];
        if (!p || p.solved) continue;
        const acts = solutionActions(p.def);
        for (const a of acts) { if (p.solved) break; p.apply(a); }
      }
      S.index = S.rooms.length - 1;
    } else if (!saved) {
      delete D.runs[id];
    }
    sync();
    saveRun();
    return true;
  };
  // Lauf pausieren/verlassen: Fortschritt bleibt in D.runs erhalten.
  D.stop = function () { if (D.active) saveRun(); D.active = false; clearState(); };
  D.abandon = function (id) {
    if (!id) return false;
    if (D.active && S.id === id) { D.active = false; clearState(); }
    delete D.runs[id];
    return true;
  };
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
    sync(); saveRun();
    return true;
  };
  D.hitBoss = function (n) {
    const r = curRoom();
    if (!r || r.type !== 'boss') return false;
    r.bossHp = Math.max(0, r.bossHp - Math.max(0, Number(n) || 0));
    sync(); saveRun();
    return true;
  };
  // Boss besiegt (aus dem echten Arenakampf): Raum gilt als geschafft.
  D.bossDefeated = function (id, roomId) {
    if (!D.active || !S.def) return false;
    if (id && S.id !== id) return false;
    const r = roomId ? S.rooms.find(x => x.id === roomId) : curRoom();
    if (!r || r.type !== 'boss') return false;
    r.bossHp = 0;
    sync(); saveRun();
    return true;
  };
  // Bossbelohnung aus data/bosses.json: genau einmal je Boss, auch bei Replay.
  D.bossReward = function (bossId) {
    if (!bossId) return null;
    const b = D.boss(bossId);
    if (!b) return null;
    const key = 'boss:' + bossId;
    if (D.granted[key]) return null;
    D.granted[key] = true;
    return Object.assign({ xp: 0, coins: 0 }, b.rewards || {});
  };
  D.search = function () {
    const r = curRoom();
    if (!r || r.type !== 'secret' || r.searched) return null;
    r.searched = true; sync(); saveRun();
    const rew = Object.assign({}, r.def.reward || {});
    return rew;
  };
  D.take = function () {
    const r = curRoom();
    if (!r || r.type !== 'reward' || r.taken) return null;
    r.taken = true; sync(); saveRun();
    return Object.assign({}, r.def.reward || {});
  };
  D.grantReward = function () {
    if (!S.complete || S.rewarded || !S.def) return null;
    // Die Abschlussbelohnung gibt es je Dungeon genau einmal, auch nach einem
    // Replay oder nach Speichern/Laden. Raumbeute bleibt Teil des jeweiligen Laufs.
    if (D.granted[S.id]) return null;
    D.granted[S.id] = true;
    S.rewarded = true;
    saveRun();
    return Object.assign({}, S.def.reward || {});
  };
  D.interact = function (action) {
    if (!D.active) return { ok: false, reason: 'inactive' };
    const p = curPuzzle();
    if (!p) return { ok: false, reason: 'no_puzzle' };
    const r = p.apply(action);
    sync(); saveRun();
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
    sync(); saveRun();
    return { ok: p.solved, solved: p.solved, room: r.id };
  };
  // 0.99.56: Raumwechsel fuer den begehbaren Dungeon. Der Welt-Dungeon nutzt
  // denselben Fortschritt wie das Panel, aber mit einem Raumgraphen statt einer
  // festen Reihenfolge. goto() setzt nur den aktuellen Raum; Tueren und
  // Raumzustände bleiben in Dungeons.js.
  D.goto = function (i) {
    if (!D.active) return { ok: false, reason: 'inactive' };
    const n = Math.max(0, Math.min(S.rooms.length - 1, num(i)));
    if (!S.rooms[n]) return { ok: false, reason: 'no_room' };
    S.index = n; S.msg = ''; saveRun();
    return { ok: true, room: S.rooms[n].id, type: S.rooms[n].type };
  };
  D.roomDef = function (i) {
    const r = S.rooms[Math.max(0, Math.min(S.rooms.length - 1, num(i)))];
    return r ? r.def : null;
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
    saveRun();
    return { ok: true, room: n.id, type: n.type };
  };
  D.state = function () {
    const r = curRoom(), p = curPuzzle();
    return {
      active: D.active, id: S.id, name: S.def ? (S.def.name || S.id) : '',
      index: S.index, total: S.rooms.length, complete: S.complete, rewarded: S.rewarded, msg: S.msg,
      rooms: S.rooms.map(x => ({ id: x.id, type: x.type, name: x.name, cleared: !!x.cleared, locked: !x.cleared })),
      cleared: S.rooms.filter(x => x.cleared).length,
      room: r ? (() => {
        const bd = r.type === 'boss' ? D.boss(r.boss) : null;
        return { id: r.id, type: r.type, name: r.name, cleared: r.cleared, enemiesLeft: r.enemiesLeft, bossHp: r.bossHp, bossMax: r.bossMax, boss: r.boss, bossName: bd ? (bd.name || r.boss) : r.boss };
      })() : null,
      puzzle: p ? { kind: p.kind, solved: p.solved, failed: p.failed, progress: p.progress(),
        left: p.timeLeft ? p.timeLeft() : null,
        limit: typeof p.window === 'number' ? p.window : (p.timeLimit ? p.timeLimit() : null) } : null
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
  // Boss-Info fuer Dungeon-UI und Arenakampf: Werte aus combat.json, Name/Arena/
  // Belohnung aus bosses.json. Die Phasen des Gegners sind die echten Kampfphasen.
  D.bossInfo = function (id) {
    const b = D.boss(id);
    if (!b) return null;
    const enemy = b.enemy || id, ed = enemyDef(enemy);
    return {
      id: b.id, name: b.name || id, enemy: enemy,
      arena: b.arena || (ed && ed.arena) || null,
      rewards: Object.assign({}, b.rewards || {}),
      phases: (ed && Array.isArray(ed.phases) && ed.phases.length) ? ed.phases : (Array.isArray(b.phases) ? b.phases : []),
      hp: ed ? ed.hp : 0
    };
  };
  D.bossPhaseAt = function (id, frac) {
    const info = D.bossInfo(id);
    if (!info || !info.phases.length) return 0;
    const f = Math.max(0, Math.min(1, Number(frac) || 0));
    let idx = 0;
    for (let i = 0; i < info.phases.length; i++) if (f <= (Number(info.phases[i].at) || 0) + 1e-9) idx = i;
    return idx;
  };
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
    const base = (D.active && S.def) ? snapshot() : { index: 0, complete: false, rewarded: false, rooms: [], puzzles: {} };
    const runs = clone(D.runs);
    if (D.active && S.id) runs[S.id] = snapshot();
    return {
      v: 2, id: D.active ? S.id : '', index: base.index, complete: base.complete, rewarded: base.rewarded,
      rooms: base.rooms, puzzles: base.puzzles, done: Object.assign({}, D.done), granted: Object.assign({}, D.granted), runs: runs
    };
  };
  D.load = function (d) {
    try {
      if (!d || typeof d !== 'object') return false;
      // 0.99.36: geschaffte Dungeons laden auch ohne laufenden Run.
      let restored = false;
      if (d.done && typeof d.done === 'object' && !Array.isArray(d.done)) { D.done = Object.assign({}, D.done, d.done); if (Object.keys(d.done).length) restored = true; }
      if (d.granted && typeof d.granted === 'object' && !Array.isArray(d.granted)) { D.granted = Object.assign({}, D.granted, d.granted); if (Object.keys(d.granted).length) restored = true; }
      if (d.runs && typeof d.runs === 'object' && !Array.isArray(d.runs)) {
        for (const rid in d.runs) {
          const run = d.runs[rid];
          if (!def(rid) || !run || typeof run !== 'object' || Array.isArray(run)) continue;
          D.runs[rid] = clone(run); restored = true;
        }
      }
      D.active = false;
      clearState();
      if (!d.id || !def(d.id)) return restored;
      D.start(d.id, { fresh: true });
      applyRun(d);
      // Alte Staende ohne granted-Feld: eine bereits ausgezahlte Belohnung bleibt aus.
      if (d.rewarded) D.granted[d.id] = true;
      D.active = true;
      sync();
      saveRun();
      return true;
    } catch (e) {
      return false;
    }
  };
  D.resetProgress = function () { D.done = {}; D.granted = {}; D.runs = {}; D.active = false; clearState(); };
  return D;
})();
