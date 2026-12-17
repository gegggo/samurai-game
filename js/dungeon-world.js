'use strict';
// Begehbarer Dungeon-Komplex (0.99.56).
// Der Dungeon ist kein Panel mehr: Der Spieler laeuft durch Raeume, benutzt
// Tueren, sucht Schluessel, loest Raetsel in der Welt und kaempft gegen die
// Gegner im Raum. SW.Dungeons bleibt die einzige Fortschritts- und Speicherquelle;
// dieses Modul baut nur den begehbaren Raumgraphen und die Darstellung darum.
// Keine Three.js-Abhaengigkeit: Lite und Pixel zeichnen direkt auf Canvas.
SW.DungeonWorld = (function () {
  const R = {
    active: false, id: '', room: 0, keys: 0, unlocked: {}, visited: {},
    hp: 100, hpMax: 100, player: { x: 3.5, y: 3.5 }, facing: { x: 0, y: 1 },
    enemies: [], props: [], boss: null, layout: null, msg: '', msgT: 0,
    attackT: 0, hurtT: 0, lastPlate: null, lastSwitch: null, lastMirror: null,
    savePos: null, finished: false, ui: null, btnAttack: null, btnLeave: null,
    t: 0, hitFlash: 0, bossFlash: 0
  };
  const TAU = Math.PI * 2;
  const D = () => SW.Dungeons;
  const de = () => SW.lang === 'de';
  const T = (en, ger) => (de() ? ger : en);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // Regionale Identitaet: Farbe, Material, Dekoration und Raetselton je Dungeon.
  const THEMES = {
    sunken_shrine: {
      region: 'Sun Coast', name: T('Sunken Shrine', 'Versunkener Schrein'),
      floor: '#1d4d50', floor2: '#245b5d', wall: '#123438', wall2: '#1a474b',
      accent: '#79d8c8', dark: '#0b2226', water: '#2f8790', glow: '#a8fff0',
      decor: 'coast', hint: T('Water channels and tide marks cover the old stone.', 'Wasserkanäle und Flutmarken bedecken den alten Stein.')
    },
    bandit_warren: {
      region: 'Abandoned Fortress', name: T('Bandit Warren', 'Banditenlager'),
      floor: '#4a4037', floor2: '#54483d', wall: '#2b241f', wall2: '#3a3028',
      accent: '#d9a45b', dark: '#17120f', water: '#3d4a4a', glow: '#ffd08a',
      decor: 'fortress', hint: T('Old barracks, barred cells and stolen banners.', 'Alte Kasernen, vergitterte Zellen und gestohlene Banner.')
    },
    oni_depths: {
      region: 'Jade Highlands', name: T('Oni Depths', 'Oni-Tiefen'),
      floor: '#3a2b2a', floor2: '#46312e', wall: '#241817', wall2: '#33211e',
      accent: '#e07a4f', dark: '#120b0b', water: '#7a2f22', glow: '#ffb070',
      decor: 'jade', hint: T('Mountain temple stone, jade veins and old ward seals.', 'Bergtempelstein, Jadeadern und alte Siegel.')
    },
    frost_vault: {
      region: 'Mirror Lake', name: T('Frost Vault', 'Frostgruft'),
      floor: '#293f52', floor2: '#314b60', wall: '#172a39', wall2: '#20394b',
      accent: '#a8dcff', dark: '#0b1721', water: '#3b6f8c', glow: '#d8f4ff',
      decor: 'mirror', hint: T('Frozen mirrors, still water and a pale blue light.', 'Gefrorene Spiegel, stilles Wasser und blasses blaues Licht.')
    },
    // 0.99.63 (Phase 5): Cloudsteppe. Himmelssanctuar mit Windmechanik, schwebenden
    // Plattformen, Wolkenbruenden und kuehlen Blautoenen.
    skybound_sanctum: {
      region: 'Cloudsteppe', name: T('Skybound Sanctum', 'Himmelsheiligtum'),
      floor: '#3b6079', floor2: '#456e88', wall: '#213b52', wall2: '#2d4f68',
      accent: '#bfe8ff', dark: '#122333', water: '#6fb4cc', glow: '#e8f8ff',
      decor: 'sky', hint: T('Wind chimes, floating slabs and a temple above the clouds.', 'Windspiele, schwebende Platten und ein Tempel ueber den Wolken.')
    }
  };
  function theme() { return THEMES[R.id] || THEMES.sunken_shrine; }
  function def() { return D() && D().get ? D().get(R.id) : null; }
  function roomDef(i) {
    const d = def(); if (!d || !Array.isArray(d.rooms)) return null;
    return d.rooms[clamp(i == null ? R.room : i, 0, d.rooms.length - 1)] || null;
  }
  function roomState(i) {
    const st = D() && D().state ? D().state() : null;
    if (!st || !Array.isArray(st.rooms)) return null;
    return st.rooms[clamp(i == null ? R.room : i, 0, st.rooms.length - 1)] || null;
  }
  function curRoom() { return roomState(R.room); }
  function curDef() { return roomDef(R.room); }
  function cleared(i) { const r = roomState(i); return !!(r && r.cleared); }
  function objective() {
    const rd = curDef(), st = curRoom(); if (!rd || !st) return '';
    if (st.cleared) {
      if (rd.type === 'boss') return T('Boss defeated. The exit portal is open.', 'Boss besiegt. Das Ausgangsportal ist offen.');
      return T('Room cleared. Find the next door.', 'Raum geschafft. Suche die naechste Tuer.');
    }
    switch (rd.type) {
      case 'combat': return T('Defeat the enemies in this room.', 'Besiege die Gegner in diesem Raum.');
      case 'puzzle': return T('Solve the puzzle in the room.', 'Loese das Raetsel im Raum.');
      case 'secret': return T('Search the pedestal. Tap the attack button.', 'Durchsuche den Sockel. Tippe auf den Angriffsknopf.');
      case 'reward': return T('Open the chest. Tap the attack button.', 'Oeffne die Truhe. Tippe auf den Angriffsknopf.');
      case 'boss': return T('Defeat the boss in this arena.', 'Besiege den Boss in dieser Arena.');
      default: return T('Find the way deeper.', 'Finde den Weg tiefer hinein.');
    }
  }

  // ---- Raumgraph ---------------------------------------------------------
  function buildLayout() {
    const d = def(); if (!d) { R.layout = null; return; }
    const rooms = d.rooms || [], main = [], side = [];
    rooms.forEach((r, i) => {
      if (r.type === 'secret' || r.type === 'reward') side.push(i); else main.push(i);
    });
    main.sort((a, b) => {
      const ba = rooms[a].type === 'boss' ? 1 : 0, bb = rooms[b].type === 'boss' ? 1 : 0;
      return ba - bb || a - b;
    });
    const pos = {};
    main.forEach((idx, k) => { pos[idx] = { x: k, y: 0 }; });
    const anchor = main.find(i => rooms[i].type === 'puzzle') != null
      ? main.find(i => rooms[i].type === 'puzzle')
      : main[Math.min(1, main.length - 1)];
    side.forEach((idx, k) => {
      const y = k % 2 === 0 ? -1 : 1;
      pos[idx] = { x: pos[anchor] ? pos[anchor].x : 0, y: y };
    });
    const links = {};
    rooms.forEach((_, i) => { links[i] = []; });
    function sideOf(a, b) {
      const p = pos[a], q = pos[b];
      if (!p || !q) return 'east';
      if (q.x > p.x) return 'east';
      if (q.x < p.x) return 'west';
      if (q.y > p.y) return 'south';
      return 'north';
    }
    function add(a, b, locked, key) {
      if (a == null || b == null || a === b) return null;
      const s = sideOf(a, b), o = { to: b, side: s, locked: !!locked, key: key || null };
      links[a].push(o);
      links[b].push({ to: a, side: sideOf(b, a), locked: false, key: null });
      return o;
    }
    for (let k = 0; k < main.length - 1; k++) add(main[k], main[k + 1], false, null);
    side.forEach(idx => add(anchor, idx, false, null));
    const boss = main.find(i => rooms[i].type === 'boss');
    const keyRoom = side.find(i => rooms[i].type === 'secret') != null
      ? side.find(i => rooms[i].type === 'secret')
      : (side.find(i => rooms[i].type === 'reward') != null ? side.find(i => rooms[i].type === 'reward') : null);
    if (boss != null && keyRoom != null) {
      const pred = main[main.length - 2];
      const link = (links[pred] || []).find(l => l.to === boss);
      if (link) { link.locked = true; link.key = 'boss'; }
    }
    R.layout = { pos: pos, links: links, main: main, side: side, anchor: anchor, boss: boss, keyRoom: keyRoom };
  }
  function linkFor(room, side) {
    if (!R.layout) return null;
    return (R.layout.links[room] || []).find(l => l.side === side) || null;
  }
  function doorCenter(room, side) {
    const rd = roomDef(room); if (!rd) return { x: 0, y: 0 };
    if (side === 'east') return { x: rd.w, y: rd.h / 2 };
    if (side === 'west') return { x: 0, y: rd.h / 2 };
    if (side === 'north') return { x: rd.w / 2, y: 0 };
    return { x: rd.w / 2, y: rd.h };
  }
  function opposite(side) { return side === 'east' ? 'west' : side === 'west' ? 'east' : side === 'north' ? 'south' : 'north'; }
  function canPass(link) {
    if (!link) return false;
    if (!cleared(R.room)) return false;
    if (link.locked && !R.unlocked[link.key]) return false;
    return true;
  }

  // ---- Raum betreten -----------------------------------------------------
  function spawnAt(i, fromSide) {
    const rd = roomDef(i); if (!rd) return { x: 2, y: 2 };
    if (fromSide === 'west') return { x: 1.25, y: rd.h / 2 };
    if (fromSide === 'east') return { x: rd.w - 1.25, y: rd.h / 2 };
    if (fromSide === 'north') return { x: rd.w / 2, y: 1.25 };
    if (fromSide === 'south') return { x: rd.w / 2, y: rd.h - 1.25 };
    return { x: rd.w / 2, y: rd.h - 1.25 };
  }
  function enterRoom(i, fromSide, silent) {
    if (!R.active || !def()) return false;
    const n = clamp(i, 0, (def().rooms || []).length - 1);
    const r = D().goto(n);
    if (!r || !r.ok) return false;
    R.room = n; R.visited[n] = true;
    R.player = spawnAt(n, fromSide);
    R.enemies = []; R.props = []; R.boss = null;
    R.lastPlate = null; R.lastSwitch = null; R.lastMirror = null;
    R.attackT = 0; R.hurtT = 0;
    const rd = roomDef(n), st = roomState(n);
    if (rd && st && !st.cleared) {
      if (rd.type === 'combat') spawnEnemies(rd);
      if (rd.type === 'boss') spawnBoss(rd);
    }
    buildProps();
    R.msg = silent ? '' : ((rd ? rd.name : '') + ' — ' + objective());
    R.msgT = silent ? 0 : 2.8;
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    return true;
  }

  // ---- Gegner ------------------------------------------------------------
  function enemyData(type) {
    try { return (SW.Data && SW.Data.enemies && SW.Data.enemies[type]) || null; } catch (e) { return null; }
  }
  function spawnEnemies(rd) {
    const list = [];
    (rd.enemies || []).forEach(e => {
      const n = Math.max(1, Math.min(6, Math.floor(Number(e && e.n) || 1)));
      for (let k = 0; k < n; k++) list.push(e && e.type ? e.type : 'bandit');
    });
    const w = rd.w, h = rd.h;
    list.forEach((type, i) => {
      const ed = enemyData(type) || {};
      const hp = Math.max(20, Math.round((Number(ed.hp) || 60) * .55));
      const a = (i / Math.max(1, list.length)) * TAU;
      const x = clamp(w / 2 + Math.cos(a) * Math.min(2.2, w * .22), 1.2, w - 1.2);
      const y = clamp(h / 2 + Math.sin(a) * Math.min(1.6, h * .2), 1.2, h - 1.2);
      R.enemies.push({ type: type, x: x, y: y, hp: hp, max: hp, speed: .75 + (Number(ed.speed) || 1) * .28, cd: .8 + i * .2, dmg: 5 + Math.round((Number(ed.hp) || 60) / 30), dead: false, hitT: 0 });
    });
  }
  function spawnBoss(rd) {
    const info = (D().bossInfo && D().bossInfo(rd.boss)) || {};
    const ed = enemyData(info.enemy || 'boss') || {};
    // Weltkampf-Balance: Der Arenaboss hat deutlich mehr HP als ein normaler
    // Gegner, aber nicht die vollen Arenawerte (die bleiben fuer SW.Arena).
    const max = clamp(Math.round((Number(info.hp) || Number(ed.hp) || 600) / 10), 120, 180);
    R.boss = {
      type: info.enemy || 'boss', name: info.name || rd.boss || 'Boss', x: rd.w / 2, y: rd.h / 2,
      hp: max, max: max, speed: 1.05, cd: 1.2, dmg: 8, phase: 0, dead: false, hitT: 0
    };
  }
  function damagePlayer(n) {
    if (R.hurtT > 0 || !R.active) return;
    R.hp = Math.max(0, R.hp - Math.max(1, Math.round(n)));
    R.hurtT = .65; R.hitFlash = .25;
    if (R.hp <= 0) die();
  }
  function updateEnemies(dt) {
    const rd = curDef(); if (!rd) return;
    for (const e of R.enemies) {
      if (e.dead) continue;
      e.hitT = Math.max(0, e.hitT - dt);
      const dx = R.player.x - e.x, dy = R.player.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (d > .72) {
        const sp = e.speed * dt;
        e.x = clamp(e.x + dx / d * sp, 1.05, rd.w - 1.05);
        e.y = clamp(e.y + dy / d * sp, 1.05, rd.h - 1.05);
      } else {
        e.cd -= dt;
        if (e.cd <= 0) { damagePlayer(e.dmg); e.cd = 1.15; }
      }
    }
  }
  function updateBoss(dt) {
    const b = R.boss, rd = curDef(); if (!b || !rd || b.dead) return;
    b.hitT = Math.max(0, b.hitT - dt);
    const f = b.hp / b.max;
    b.phase = f <= .33 ? 2 : f <= .66 ? 1 : 0;
    const dx = R.player.x - b.x, dy = R.player.y - b.y, d = Math.hypot(dx, dy) || 1;
    if (d > 1.15) {
      const sp = (b.speed + b.phase * .18) * dt;
      b.x = clamp(b.x + dx / d * sp, 1.4, rd.w - 1.4);
      b.y = clamp(b.y + dy / d * sp, 1.4, rd.h - 1.4);
    } else {
      b.cd -= dt;
      if (b.cd <= 0) { damagePlayer(b.dmg + b.phase * 3); b.cd = Math.max(.55, 1.25 - b.phase * .22); }
    }
  }

  // ---- Raetsel in der Welt ----------------------------------------------
  function spread(n, i, w) {
    const left = 2.1, right = w - 2.1;
    return left + (n <= 1 ? (right - left) / 2 : (right - left) * i / (n - 1));
  }
  function buildPuzzleProps(p) {
    if (!p) return;
    if (p.kind === 'combo') {
      const s = (p.stages || []).find(x => x && !x.solved);
      if (s) buildPuzzleProps(s);
      return;
    }
    const rd = curDef(); if (!rd) return;
    const w = rd.w, h = rd.h;
    if (p.kind === 'plates') {
      const order = Array.isArray(p.order) && p.order.length ? p.order : [0, 1, 2];
      order.forEach((_, i) => R.props.push({ kind: 'plate', i: i, x: spread(order.length, i, w), y: h / 2, solid: false }));
    } else if (p.kind === 'timed') {
      const seq = Array.isArray(p.sequence) ? p.sequence : [];
      const ids = [];
      seq.forEach(id => { if (ids.indexOf(id) < 0) ids.push(id); });
      ids.forEach((id, i) => R.props.push({ kind: 'switch', id: id, x: spread(ids.length, i, w), y: h / 2 - .7, solid: false }));
    } else if (p.kind === 'mirrors') {
      const ms = Array.isArray(p.mirrors) ? p.mirrors : [];
      ms.forEach((m, i) => R.props.push({ kind: 'mirror', i: i, x: spread(ms.length, i, w), y: h / 2, angle: m.angle || 0, solid: true }));
    } else if (p.kind === 'blocks') {
      const bs = Array.isArray(p.blocks) ? p.blocks : [];
      bs.forEach(b => R.props.push({ kind: 'block', id: String(b.id), x: clamp(b.x + .5, 1.2, w - 1.2), y: clamp(b.y + .5, 1.2, h - 1.2), solid: true }));
    }
  }
  function buildProps() {
    R.props = [];
    const rd = curDef(), st = curRoom(); if (!rd) return;
    const w = rd.w, h = rd.h, th = theme();
    // Regionale, nicht blockierende Dekoration.
    if (th.decor === 'coast') {
      R.props.push({ kind: 'water', x: 1.2, y: h - 1.2, w: 1.2, h: 1.2, solid: false });
      R.props.push({ kind: 'coral', x: w - 1.4, y: 1.4, solid: false });
    } else if (th.decor === 'fortress') {
      R.props.push({ kind: 'banner', x: 1.4, y: 1.3, solid: false });
      R.props.push({ kind: 'bars', x: w - 1.4, y: 1.3, solid: false });
    } else if (th.decor === 'jade') {
      R.props.push({ kind: 'statue', x: 1.4, y: 1.4, solid: true });
      R.props.push({ kind: 'lava', x: w - 1.4, y: h - 1.4, solid: false });
    } else if (th.decor === 'sky') {
      R.props.push({ kind: 'cloud', x: 1.5, y: h - 1.3, solid: false });
      R.props.push({ kind: 'windchime', x: w - 1.5, y: 1.3, solid: false });
      R.props.push({ kind: 'cloud', x: w - 2.4, y: h - 1.4, solid: false });
    } else if (th.decor === 'mirror') {
      R.props.push({ kind: 'crystal', x: 1.4, y: 1.4, solid: false });
      R.props.push({ kind: 'mirrorpool', x: w - 1.4, y: h - 1.4, solid: false });
    } else {
      R.props.push({ kind: 'crystal', x: 1.4, y: 1.4, solid: false });
      R.props.push({ kind: 'mirrorpool', x: w - 1.4, y: h - 1.4, solid: false });
    }
    // 0.99.63: Architektur in jedem Raum. Hohe Saeulen an der Nordwand und
    // Feuerbecken rahmen den Raum; sie sind reine Darstellung und blockieren nicht.
    if (w >= 6) {
      R.props.push({ kind: 'column', x: 2.1, y: 1.12, solid: false });
      R.props.push({ kind: 'column', x: w - 2.1, y: 1.12, solid: false });
    }
    if (w >= 9) R.props.push({ kind: 'brazier', x: w / 2, y: 1.25, solid: false });
    // Fackeln an den Ecken (nur Darstellung).
    R.props.push({ kind: 'torch', x: 1.1, y: 1.1, solid: false });
    R.props.push({ kind: 'torch', x: w - 1.1, y: 1.1, solid: false });
    if (rd.type === 'entrance') R.props.push({ kind: 'exit', x: w / 2, y: h - .75, solid: false, label: T('Leave dungeon', 'Dungeon verlassen') });
    if (rd.type === 'secret') R.props.push({ kind: 'secret', x: w / 2, y: h / 2, solid: true, searched: !!(st && st.cleared) });
    if (rd.type === 'reward') R.props.push({ kind: 'reward', x: w / 2, y: h / 2, solid: true, taken: !!(st && st.cleared) });
    if (rd.type === 'puzzle') {
      const p = D().currentPuzzle ? D().currentPuzzle() : null;
      buildPuzzleProps(p);
    }
    if (rd.type === 'boss') {
      R.props.push({ kind: 'pillar', x: 2.2, y: 2.2, solid: true });
      R.props.push({ kind: 'pillar', x: w - 2.2, y: 2.2, solid: true });
      R.props.push({ kind: 'pillar', x: 2.2, y: h - 2.2, solid: true });
      R.props.push({ kind: 'pillar', x: w - 2.2, y: h - 2.2, solid: true });
      if (st && st.cleared) R.props.push({ kind: 'exit', x: w - 1.1, y: h / 2, solid: false, label: T('Finish dungeon', 'Dungeon abschliessen') });
    }
  }
  function propNear(kind, rad) {
    return R.props.find(p => p.kind === kind && dist(p, R.player) <= (rad || .85)) || null;
  }
  function afterPuzzle(r) {
    if (!r) return;
    if (r.solved) { R.msg = T('Puzzle solved. The door is open.', 'Raetsel geloest. Die Tuer ist offen.'); R.msgT = 2.5; }
    else if (r.failed) { R.msg = T('Wrong order. Try again.', 'Falsche Reihenfolge. Nochmal.'); R.msgT = 2.2; }
    buildProps();
    if (SW.Save && SW.Save.touch) SW.Save.touch();
  }
  function tryPuzzle() {
    const rd = curDef(); if (!rd || rd.type !== 'puzzle') return;
    const p = D().currentPuzzle ? D().currentPuzzle() : null; if (!p) return;
    const plate = propNear('plate', .55);
    if (plate) {
      if (R.lastPlate === plate.i) return;
      R.lastPlate = plate.i;
      afterPuzzle(D().interact({ kind: 'plate', i: plate.i }));
      return;
    }
    R.lastPlate = null;
    const sw = propNear('switch', .55);
    if (sw) {
      if (R.lastSwitch === sw.id) return;
      R.lastSwitch = sw.id;
      afterPuzzle(D().interact({ kind: 'switch', id: sw.id }));
      return;
    }
    R.lastSwitch = null;
    const mi = propNear('mirror', .55);
    if (mi) {
      if (R.lastMirror === mi.i) return;
      R.lastMirror = mi.i;
      afterPuzzle(D().interact({ kind: 'rotate', i: mi.i }));
      return;
    }
    R.lastMirror = null;
  }

  // ---- Bewegung und Tueren ----------------------------------------------
  function blockAt(x, y) {
    return R.props.find(p => p.kind === 'block' && Math.abs(p.x - x) < .55 && Math.abs(p.y - y) < .55) || null;
  }
  function solidAt(x, y) {
    const rd = curDef(); if (!rd) return true;
    const w = rd.w, h = rd.h, m = .5;
    if (x < m || x > w - m || y < m || y > h - m) {
      const side = x < m ? 'west' : x > w - m ? 'east' : y < m ? 'north' : 'south';
      const link = linkFor(R.room, side);
      const c = doorCenter(R.room, side);
      const gap = (side === 'east' || side === 'west') ? Math.abs(y - c.y) < .85 : Math.abs(x - c.x) < .85;
      if (link && gap) return !canPass(link);
      return true;
    }
    for (const p of R.props) {
      if (!p.solid) continue;
      if (Math.abs(p.x - x) < .48 && Math.abs(p.y - y) < .48) return true;
    }
    return false;
  }
  function pushBlock(b, dx, dy) {
    const r = D().interact({ kind: 'push', id: b.id, dx: dx, dy: dy });
    if (r && r.ok) {
      buildProps();
      if (r.solved) { R.msg = T('The mechanism moves. The door is open.', 'Der Mechanismus bewegt sich. Die Tuer ist offen.'); R.msgT = 2.4; }
      if (SW.Save && SW.Save.touch) SW.Save.touch();
    } else if (r && r.failed) { R.msg = T('The block is stuck.', 'Der Block steckt fest.'); R.msgT = 1.5; }
    return !!(r && r.ok);
  }
  function tryAxis(dx, dy) {
    const nx = R.player.x + dx, ny = R.player.y + dy;
    const b = blockAt(nx, ny);
    if (b) { pushBlock(b, Math.sign(dx), Math.sign(dy)); return; }
    if (!solidAt(nx, ny)) { R.player.x = nx; R.player.y = ny; }
  }
  function checkDoorUse(vec) {
    if (!R.layout) return;
    for (const link of (R.layout.links[R.room] || [])) {
      const c = doorCenter(R.room, link.side);
      if (dist(c, R.player) > 1.05) continue;
      const out = (link.side === 'east' && vec.x > .25) || (link.side === 'west' && vec.x < -.25) ||
        (link.side === 'south' && vec.y > .25) || (link.side === 'north' && vec.y < -.25);
      if (!out) continue;
      if (!cleared(R.room)) { R.msg = T('The room is not cleared. The door stays shut.', 'Der Raum ist nicht geschafft. Die Tuer bleibt zu.'); R.msgT = 2; return; }
      if (link.locked && !R.unlocked[link.key]) {
        if (R.keys > 0) {
          R.keys--; R.unlocked[link.key] = true;
          enterRoom(link.to, opposite(link.side));
          R.msg = T('Key used. The door opens.', 'Schluessel benutzt. Die Tuer oeffnet sich.');
          R.msgT = 2.2;
          if (SW.Save && SW.Save.touch) SW.Save.touch();
          return;
        }
        R.msg = T('Locked. Find the key in the side room.', 'Verschlossen. Suche den Schluessel im Nebenraum.');
        R.msgT = 2.2; return;
      }
      enterRoom(link.to, opposite(link.side));
      return;
    }
  }
  function move(dt, vec) {
    const v = vec || { x: 0, y: 0 };
    const sp = 3.15 * ((SW.Input && SW.Input.sprint) ? 1.3 : 1);
    const dx = (v.x || 0) * sp * dt, dy = (v.y || 0) * sp * dt;
    if (Math.abs(dx) + Math.abs(dy) > .0001) {
      const m = Math.hypot(v.x || 0, v.y || 0) || 1;
      R.facing = { x: (v.x || 0) / m, y: (v.y || 0) / m };
    }
    if (dx) tryAxis(dx, 0);
    if (dy) tryAxis(0, dy);
    checkDoorUse(v);
    tryPuzzle();
  }

  // ---- Kampf und Interaktion --------------------------------------------
  function playerDamage() {
    let atk = 10;
    try { const c = SW.Char && SW.Char.combat ? SW.Char.combat() : null; if (c && Number.isFinite(c.atk)) atk = Math.max(8, Math.round(c.atk * 18)); } catch (e) { /* Basiswert */ }
    return atk;
  }
  function attack() {
    if (!R.active) return false;
    // Naehe-Interaktion hat Vorrang: Bodenbeute, Truhe, Sockel, Ausgang. Sie ist
    // nicht an den Angriffs-Cooldown gebunden, damit ein Tippen immer wirkt.
    const loot = SW.Loot && SW.Loot.near ? SW.Loot.near(R.player, lootScope(), 1.15) : null;
    if (loot) {
      const res = SW.Loot.pickup(loot);
      if (res && res.ok) { R.msg = SW.t('loot_picked', SW.Loot.label(res.item)); R.msgT = 2; }
      else { R.msg = res && res.reason === 'owned' ? SW.t('already_owned', SW.Loot.label(res.item)) : SW.t('bag_full_loot'); R.msgT = 2.2; }
      return true;
    }
    const secret = propNear('secret', 1.05);
    if (secret) { searchSecret(secret); return true; }
    const reward = propNear('reward', 1.05);
    if (reward) { takeReward(reward); return true; }
    const exit = propNear('exit', 1.05);
    if (exit) { finish(); return true; }
    if (R.attackT > 0) return false;
    R.attackT = .34;
    const dmg = playerDamage();
    let hit = null;
    if (R.boss && !R.boss.dead && dist(R.boss, R.player) < 1.55) hit = R.boss;
    if (!hit) {
      let best = 1.55;
      for (const e of R.enemies) {
        if (e.dead) continue;
        const d = dist(e, R.player);
        if (d < best) { best = d; hit = e; }
      }
    }
    if (!hit) { R.msg = T('Nothing in reach.', 'Nichts in Reichweite.'); R.msgT = 1.1; return false; }
    hit.hp -= dmg; hit.hitT = .18; R.hitFlash = .12;
    if (hit === R.boss) {
      R.bossFlash = .2;
      if (hit.hp <= 0) bossDefeated();
    } else if (hit.hp <= 0) {
      hit.dead = true;
      D().hit(1);
      R.msg = T('Enemy defeated.', 'Gegner besiegt.'); R.msgT = 1.2;
      if (SW.Save && SW.Save.touch) SW.Save.touch();
    }
    return true;
  }
  function lootScope() { const rd = curDef(); return 'dungeon:' + R.id + ':' + (rd ? rd.id : 'room'); }
  function spawnGear(item, x, y, boss) {
    if (!SW.Loot || !SW.Loot.isGear || !SW.Loot.isGear(item)) return null;
    return SW.Loot.spawn(item, x, y, { scope: lootScope(), boss: !!boss });
  }
  function grant(rew, skipItem) {
    if (!rew) return;
    try {
      if (rew.coins && SW.Inv && SW.Inv.addCoins) SW.Inv.addCoins(rew.coins);
      if (rew.xp && SW.Char && SW.Char.addXp) SW.Char.addXp(rew.xp);
      if (rew.item && !skipItem) {
        // 0.99.58: Waffen/Ruestung liegen sichtbar im Raum, alles andere automatisch.
        if (SW.Loot && SW.Loot.isGear && SW.Loot.isGear(rew.item)) spawnGear(rew.item, R.player.x, R.player.y, false);
        else if (SW.Inv && SW.Inv.add) SW.Inv.add(rew.item, 1);
      }
    } catch (e) { /* Belohnung darf den Lauf nicht stoppen */ }
  }
  function searchSecret(p) {
    if (p.searched) { R.msg = T('The pedestal is empty.', 'Der Sockel ist leer.'); R.msgT = 1.5; return; }
    const rew = D().search();
    if (rew) {
      grant(rew);
      R.keys++;
      p.searched = true;
      R.msg = T('A key was hidden here. The boss door can be opened.', 'Hier lag ein Schluessel. Die Boss-Tuer laesst sich oeffnen.');
      R.msgT = 3;
      if (SW.Save && SW.Save.touch) SW.Save.touch();
    }
  }
  function takeReward(p) {
    if (p.taken) { R.msg = T('The chest is empty.', 'Die Truhe ist leer.'); R.msgT = 1.5; return; }
    const rew = D().take();
    if (rew) {
      grant(rew);
      p.taken = true;
      if (R.layout && R.layout.keyRoom === R.room && R.keys < 1) R.keys++;
      R.msg = T('Chest opened. The reward is in your inventory.', 'Truhe geoeffnet. Die Belohnung ist im Inventar.');
      R.msgT = 2.5;
      if (SW.Save && SW.Save.touch) SW.Save.touch();
    }
  }
  function bossDefeated() {
    const rd = curDef(); if (!rd || !R.boss) return;
    const info = (D().bossInfo && D().bossInfo(rd.boss)) || {};
    const rew = D().bossReward(rd.boss), bx = R.boss.x, by = R.boss.y;
    let drop = null;
    if (rew && rew.item && SW.Loot && SW.Loot.isGear && SW.Loot.isGear(rew.item)) drop = spawnGear(rew.item, bx, by, true);
    if (rew) grant(rew, !!(rew.item && SW.Loot && SW.Loot.isGear && SW.Loot.isGear(rew.item)));
    D().bossDefeated(R.id, rd.id);
    R.boss.dead = true; R.boss = null;
    R.msg = drop ? SW.t('boss_loot_spawn', SW.Loot.label(rew.item)) : T('Boss defeated. The exit portal is open.', 'Boss besiegt. Das Ausgangsportal ist offen.');
    R.msgT = 3.5;
    buildProps();
    if (SW.UI && SW.UI.banner) SW.UI.banner(drop ? SW.t('boss_loot_spawn', SW.Loot.label(rew.item)) : T('Boss defeated!', 'Boss besiegt!'));
    if (SW.Save) { if (SW.Save.touch) SW.Save.touch(); if (SW.Save.save) SW.Save.save(); }
  }
  function finish() {
    if (!R.active) return;
    const rew = D().grantReward();
    if (rew) grant(rew);
    R.finished = true;
    if (SW.UI && SW.UI.banner) SW.UI.banner(T('Dungeon cleared!', 'Dungeon geschafft!'));
    leave(true);
  }
  function die() {
    if (!R.active) return;
    R.msg = T('You fall. You wake at the shrine; your progress is kept.', 'Du faellst. Du erwachst am Schrein; dein Fortschritt bleibt.');
    R.msgT = 3;
    if (SW.UI && SW.UI.banner) SW.UI.banner(T('You wake at the shrine.', 'Du erwachst am Schrein.'));
    leave(false);
  }

  // ---- Betreten / Verlassen / Speichern ---------------------------------
  function ensureUI() {
    if (R.ui || typeof document === 'undefined') return;
    const root = document.createElement('div');
    root.id = 'dgw-ui';
    root.style.cssText = 'position:fixed;inset:0;z-index:36;pointer-events:none;display:none;font-family:system-ui,sans-serif';
    const atk = document.createElement('button');
    atk.id = 'dgw-attack'; atk.type = 'button'; atk.textContent = '⚔';
    atk.setAttribute('aria-label', T('Attack or interact', 'Angreifen oder benutzen'));
    atk.style.cssText = 'position:absolute;right:18px;bottom:76px;width:68px;height:68px;border-radius:50%;border:2px solid rgba(255,240,210,.75);background:rgba(20,18,24,.72);color:#ffe9b0;font-size:30px;line-height:1;pointer-events:auto;touch-action:none;box-shadow:0 4px 16px rgba(0,0,0,.45)';
    atk.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); attack(); });
    const leave = document.createElement('button');
    leave.id = 'dgw-leave'; leave.type = 'button'; leave.textContent = '✕';
    leave.setAttribute('aria-label', T('Leave dungeon', 'Dungeon verlassen'));
    leave.style.cssText = 'position:absolute;right:16px;top:14px;width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,240,210,.5);background:rgba(20,18,24,.6);color:#f4ecd8;font-size:20px;pointer-events:auto;touch-action:none';
    leave.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); leaveDungeon(); });
    root.appendChild(atk); root.appendChild(leave);
    document.body.appendChild(root);
    R.ui = root; R.btnAttack = atk; R.btnLeave = leave;
  }
  const HUD_IDS = ['hud-vitals', 'mini', 'compass', 'pos', 'season', 'world-sprint', 'world-jump', 'menu-btn', 'perf3d', 'cbt', 'banner', 'act-btn'];
  function setWorldHud(on) {
    if (typeof document === 'undefined') return;
    if (on) {
      if (R.hudHidden) return;
      R.hudPrev = {}; R.hudHidden = true;
      for (const id of HUD_IDS) {
        const el = document.getElementById(id); if (!el) continue;
        R.hudPrev[id] = el.style.display;
        el.style.display = 'none';
      }
      if (SW.Perf) { R.perfWas = SW.Perf.visible ? SW.Perf.visible() : false; if (SW.Perf.suppress) SW.Perf.suppress(true); else if (SW.Perf.hide) SW.Perf.hide(); }
    } else {
      if (!R.hudHidden) return;
      R.hudHidden = false;
      for (const id of HUD_IDS) {
        const el = document.getElementById(id); if (!el) continue;
        el.style.display = (R.hudPrev && R.hudPrev[id]) || '';
      }
      if (SW.Perf && SW.Perf.suppress) SW.Perf.suppress(false);
      if (SW.Perf && R.perfWas && SW.Perf.show) SW.Perf.show();
      R.perfWas = false;
    }
  }
  function showUI(on) {
    ensureUI();
    if (R.ui) R.ui.style.display = on ? 'block' : 'none';
    setWorldHud(!!on);
  }
  function enter(id) {
    if (!id) return false;
    if (R.active && R.id === id) return true;
    if (R.active) leave(false);
    const same = R.id === id && !!R.layout;
    if (!D() || !D().start(id)) return false;
    R.id = id; R.active = true; R.finished = false;
    if (!same) { R.keys = 0; R.unlocked = {}; R.visited = {}; }
    R.savePos = SW.Player ? { x: SW.Player.x, y: SW.Player.y } : null;
    try { R.hpMax = Math.max(60, Math.round((SW.Char && SW.Char.combat ? SW.Char.combat().hp : 100) || 100)); } catch (e) { R.hpMax = 100; }
    R.hp = R.hpMax;
    buildLayout();
    // Alter Stand: Geheimraum schon durchsucht, Schluessel aber nicht im Weltstand.
    if (R.layout && R.layout.keyRoom != null && cleared(R.layout.keyRoom) && R.layout.boss != null && !cleared(R.layout.boss)) R.keys = Math.max(R.keys, 1);
    const st = D().state();
    enterRoom(st && Number.isFinite(st.index) ? st.index : 0, null, true);
    if (SW.DungeonRun && SW.DungeonRun.close) SW.DungeonRun.close();
    if (SW.World3D && SW.World3D.hide) SW.World3D.hide();
    showUI(true);
    R.msg = T('Dungeon entered. Find the way deeper.', 'Dungeon betreten. Finde den Weg tiefer hinein.');
    R.msgT = 2.6;
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    return true;
  }
  function leaveDungeon() {
    if (!R.active) return;
    if (D() && D().active) D().stop();
    R.active = false;
    showUI(false);
    if (R.savePos && SW.Player) {
      SW.Player.x = R.savePos.x; SW.Player.y = R.savePos.y; SW.Player.z = null;
      if (SW.cam) { SW.cam.x = SW.Player.x; SW.cam.y = SW.Player.y; }
    }
    if (SW.World3D && SW.World3D.show) { try { SW.World3D.show(); } catch (e) { /* 3D optional */ } }
    if (SW.Input && SW.Input.reset) SW.Input.reset();
    if (SW.Save) { if (SW.Save.touch) SW.Save.touch(); if (SW.Save.save) SW.Save.save(); }
  }
  function leave(finished) {
    if (!R.active) return;
    R.finished = !!finished;
    leaveDungeon();
    if (SW.UI && SW.UI.banner && !finished) SW.UI.banner(T('Dungeon left. Progress saved.', 'Dungeon verlassen. Fortschritt gespeichert.'));
  }
  function dump() {
    return {
      v: 1, active: !!R.active, id: R.id, room: R.room, keys: R.keys,
      unlocked: Object.assign({}, R.unlocked), visited: Object.assign({}, R.visited), hp: R.hp
    };
  }
  function load(d) {
    try {
      if (!d || typeof d !== 'object' || !d.active || !d.id) return false;
      if (!D() || !D().get || !D().get(d.id)) return false;
      if (!D().active || (D().state && D().state().id !== d.id)) {
        if (!D().start(d.id)) return false;
      }
      R.id = d.id; R.active = true; R.finished = false;
      R.keys = Math.max(0, Math.min(9, Math.floor(Number(d.keys) || 0)));
      R.unlocked = (d.unlocked && typeof d.unlocked === 'object') ? Object.assign({}, d.unlocked) : {};
      R.visited = (d.visited && typeof d.visited === 'object') ? Object.assign({}, d.visited) : {};
      R.savePos = SW.Player ? { x: SW.Player.x, y: SW.Player.y } : null;
      try { R.hpMax = Math.max(60, Math.round((SW.Char && SW.Char.combat ? SW.Char.combat().hp : 100) || 100)); } catch (e) { R.hpMax = 100; }
      R.hp = clamp(Number(d.hp) || R.hpMax, 1, R.hpMax);
      buildLayout();
      const room = Number.isFinite(d.room) ? d.room : (D().state().index || 0);
      enterRoom(room, null, true);
      if (SW.World3D && SW.World3D.hide) SW.World3D.hide();
      showUI(true);
      return true;
    } catch (e) { return false; }
  }

  // ---- Update ------------------------------------------------------------
  function update(dt, vec) {
    if (!R.active) return;
    dt = Math.max(0, Math.min(.1, Number(dt) || 0));
    R.t += dt;
    R.attackT = Math.max(0, R.attackT - dt);
    R.hurtT = Math.max(0, R.hurtT - dt);
    R.hitFlash = Math.max(0, R.hitFlash - dt);
    R.bossFlash = Math.max(0, R.bossFlash - dt);
    if (R.msgT > 0) { R.msgT -= dt; if (R.msgT <= 0) R.msg = ''; }
    if (D() && D().active) D().tick(dt);
    move(dt, vec);
    updateEnemies(dt);
    updateBoss(dt);
    if (SW.Save && SW.Save.tick) SW.Save.tick(dt);
  }

  // ---- Zeichnen ----------------------------------------------------------
  function paint(c, cw, ch, time) {
    const rd = curDef(), th = theme(); if (!rd) return;
    c.fillStyle = th.dark; c.fillRect(0, 0, cw, ch);
    const u = Math.max(18, Math.min((cw - 34) / (rd.w + 1.1), (ch - 92) / (rd.h + 1.1)));
    const ox = (cw - rd.w * u) / 2, oy = Math.max(52, (ch - rd.h * u) / 2 + 8);
    const X = x => ox + x * u, Y = y => oy + y * u;
    // Boden mit regionalem Muster.
    for (let y = 0; y < rd.h; y++) for (let x = 0; x < rd.w; x++) {
      const alt = (x + y) % 2 === 0;
      c.fillStyle = alt ? th.floor : th.floor2;
      c.fillRect(X(x), Y(y), u + 1, u + 1);
      if (th.decor === 'coast' && (x + y) % 5 === 0) { c.fillStyle = 'rgba(120,220,210,.12)'; c.fillRect(X(x) + u * .2, Y(y) + u * .2, u * .6, u * .6); }
      if (th.decor === 'mirror' && (x * 3 + y) % 7 === 0) { c.strokeStyle = 'rgba(190,235,255,.18)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X(x) + u * .2, Y(y) + u * .8); c.lineTo(X(x) + u * .8, Y(y) + u * .2); c.stroke(); }
      if (th.decor === 'jade' && (x * 5 + y) % 9 === 0) { c.fillStyle = 'rgba(220,100,60,.18)'; c.fillRect(X(x) + u * .3, Y(y) + u * .3, u * .4, u * .12); }
      if (th.decor === 'sky') {
        if ((x * 3 + y) % 6 === 0) { c.strokeStyle = 'rgba(225,246,255,.18)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(X(x) + u * .15, Y(y) + u * .62); c.quadraticCurveTo(X(x) + u * .5, Y(y) + u * .38, X(x) + u * .85, Y(y) + u * .5); c.stroke(); }
        if ((x * 7 + y) % 13 === 0) { c.fillStyle = 'rgba(210,240,255,.10)'; c.fillRect(X(x) + u * .2, Y(y) + u * .2, u * .6, u * .6); }
      }
    }
    // 0.99.63: erhoehte Steinplattform in Boss-, Schatz- und Geheimraeumen.
    if (rd.type === 'boss' || rd.type === 'reward' || rd.type === 'secret') {
      const cx0 = X(rd.w / 2), cy0 = Y(rd.h / 2), rw = (rd.type === 'boss' ? 3.1 : 1.9) * u;
      c.fillStyle = 'rgba(8,16,26,.28)';
      c.beginPath(); c.ellipse(cx0, cy0 + u * .12, rw, rw * .55, 0, 0, TAU); c.fill();
      c.fillStyle = th.floor2; c.beginPath(); c.ellipse(cx0, cy0, rw, rw * .55, 0, 0, TAU); c.fill();
      c.strokeStyle = th.accent; c.lineWidth = Math.max(1, u * .05); c.globalAlpha = .55; c.stroke(); c.globalAlpha = 1;
    }
    // Waende mit sichtbaren Tuerluecken.
    const wall = u * .42;
    c.fillStyle = th.wall;
    c.fillRect(X(0) - wall, Y(0) - wall, rd.w * u + wall * 2, wall);
    c.fillRect(X(0) - wall, Y(rd.h), rd.w * u + wall * 2, wall);
    c.fillRect(X(0) - wall, Y(0), wall, rd.h * u);
    c.fillRect(X(rd.w), Y(0), wall, rd.h * u);
    c.strokeStyle = th.wall2; c.lineWidth = Math.max(1, u * .04);
    for (let x = 0; x <= rd.w; x += 1) { c.beginPath(); c.moveTo(X(x), Y(0) - wall); c.lineTo(X(x), Y(0)); c.stroke(); c.beginPath(); c.moveTo(X(x), Y(rd.h)); c.lineTo(X(x), Y(rd.h) + wall); c.stroke(); }
    for (let y = 0; y <= rd.h; y += 1) { c.beginPath(); c.moveTo(X(0) - wall, Y(y)); c.lineTo(X(0), Y(y)); c.stroke(); c.beginPath(); c.moveTo(X(rd.w), Y(y)); c.lineTo(X(rd.w) + wall, Y(y)); c.stroke(); }
    // Tueren.
    for (const link of (R.layout ? R.layout.links[R.room] || [] : [])) {
      const cc = doorCenter(R.room, link.side), pass = canPass(link);
      const dw = .95 * u, dh = .95 * u;
      c.fillStyle = pass ? th.accent : (link.locked ? '#b04a3a' : '#5b5148');
      c.globalAlpha = .9;
      if (link.side === 'east' || link.side === 'west') c.fillRect(X(cc.x) - (link.side === 'east' ? 0 : dw), Y(cc.y) - dh / 2, dw, dh);
      else c.fillRect(X(cc.x) - dw / 2, Y(cc.y) - (link.side === 'south' ? 0 : dh), dw, dh);
      c.globalAlpha = 1;
      if (link.locked && !R.unlocked[link.key]) {
        c.strokeStyle = '#f0c070'; c.lineWidth = Math.max(2, u * .06);
        for (let k = -1; k <= 1; k++) {
          c.beginPath();
          if (link.side === 'east' || link.side === 'west') { c.moveTo(X(cc.x) + k * u * .2, Y(cc.y) - dh * .42); c.lineTo(X(cc.x) + k * u * .2, Y(cc.y) + dh * .42); }
          else { c.moveTo(X(cc.x) - dw * .42, Y(cc.y) + k * u * .2); c.lineTo(X(cc.x) + dw * .42, Y(cc.y) + k * u * .2); }
          c.stroke();
        }
      }
    }
    // Props nach Tiefe.
    const list = R.props.slice().sort((a, b) => a.y - b.y);
    for (const p of list) drawProp(c, p, X, Y, u, th, time);
    // 0.99.58: Bodenbeute im Dungeon (Waffen/Ruestung).
    if (SW.Loot && SW.Loot.list) for (const d of SW.Loot.list(lootScope())) SW.Loot.drawDrop(c, X(d.x), Y(d.y), u, time, d);
    // Gegner.
    for (const e of R.enemies) if (!e.dead) drawEnemy(c, e, X, Y, u, th, time);
    if (R.boss && !R.boss.dead) drawBoss(c, R.boss, X, Y, u, th, time);
    // Spieler.
    drawPlayer(c, X(R.player.x), Y(R.player.y), u, th, time);
    // HUD.
    drawHud(c, cw, ch, rd, th, u);
  }
  function drawProp(c, p, X, Y, u, th, time) {
    const x = X(p.x), y = Y(p.y);
    if (p.kind === 'plate') {
      c.fillStyle = p.i === R.lastPlate ? th.glow : th.accent;
      c.globalAlpha = .55; c.beginPath(); c.arc(x, y, u * .28, 0, TAU); c.fill(); c.globalAlpha = 1;
      c.strokeStyle = th.dark; c.lineWidth = 2; c.stroke();
      c.fillStyle = th.dark; c.font = 'bold ' + Math.round(u * .24) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(p.i + 1), x, y + 1);
    } else if (p.kind === 'switch') {
      c.fillStyle = th.accent; c.fillRect(x - u * .24, y - u * .24, u * .48, u * .48);
      c.strokeStyle = th.glow; c.lineWidth = 2; c.strokeRect(x - u * .24, y - u * .24, u * .48, u * .48);
      c.fillStyle = th.dark; c.font = 'bold ' + Math.round(u * .2) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(p.id).slice(0, 2), x, y + 1);
    } else if (p.kind === 'mirror') {
      c.save(); c.translate(x, y); c.rotate((p.angle || 0) * Math.PI / 2);
      c.fillStyle = 'rgba(200,240,255,.75)'; c.fillRect(-u * .07, -u * .38, u * .14, u * .76);
      c.strokeStyle = th.glow; c.lineWidth = 2; c.strokeRect(-u * .07, -u * .38, u * .14, u * .76); c.restore();
    } else if (p.kind === 'block') {
      c.fillStyle = '#7a5a38'; c.fillRect(x - u * .36, y - u * .36, u * .72, u * .72);
      c.strokeStyle = '#3a2818'; c.lineWidth = 2; c.strokeRect(x - u * .36, y - u * .36, u * .72, u * .72);
      c.beginPath(); c.moveTo(x - u * .36, y - u * .36); c.lineTo(x + u * .36, y + u * .36); c.moveTo(x + u * .36, y - u * .36); c.lineTo(x - u * .36, y + u * .36); c.stroke();
    } else if (p.kind === 'secret') {
      c.fillStyle = p.searched ? '#4a4038' : th.accent;
      c.fillRect(x - u * .26, y - u * .3, u * .52, u * .6);
      c.strokeStyle = th.glow; c.lineWidth = 2; c.strokeRect(x - u * .26, y - u * .3, u * .52, u * .6);
      if (!p.searched) { c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(x, y - u * .05, u * .1, 0, TAU); c.fill(); }
    } else if (p.kind === 'reward') {
      c.fillStyle = p.taken ? '#4a3a2a' : '#8a5a2a'; c.fillRect(x - u * .32, y - u * .22, u * .64, u * .44);
      c.fillStyle = p.taken ? '#3a2a1a' : '#c89a4a'; c.fillRect(x - u * .32, y - u * .32, u * .64, u * .16);
      c.strokeStyle = '#2a1a10'; c.lineWidth = 2; c.strokeRect(x - u * .32, y - u * .32, u * .64, u * .54);
    } else if (p.kind === 'exit') {
      c.save(); c.globalAlpha = .55 + .2 * Math.sin(time * 3);
      c.fillStyle = th.glow; c.beginPath(); c.ellipse(x, y, u * .32, u * .46, 0, 0, TAU); c.fill(); c.restore();
      c.strokeStyle = th.accent; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, u * .32, u * .46, 0, 0, TAU); c.stroke();
    } else if (p.kind === 'pillar') {
      c.fillStyle = th.wall2; c.fillRect(x - u * .22, y - u * .55, u * .44, u * .9);
      c.fillStyle = th.accent; c.fillRect(x - u * .28, y - u * .62, u * .56, u * .12);
    } else if (p.kind === 'statue') {
      c.fillStyle = th.wall2; c.fillRect(x - u * .2, y - u * .45, u * .4, u * .65);
      c.fillStyle = th.accent; c.beginPath(); c.arc(x, y - u * .5, u * .16, 0, TAU); c.fill();
    } else if (p.kind === 'banner') {
      c.fillStyle = '#7a2a2a'; c.fillRect(x - u * .18, y - u * .5, u * .36, u * .7);
      c.fillStyle = '#d9a45b'; c.fillRect(x - u * .04, y - u * .4, u * .08, u * .5);
    } else if (p.kind === 'bars') {
      c.strokeStyle = '#9a9a9a'; c.lineWidth = Math.max(2, u * .05);
      for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + k * u * .16, y - u * .45); c.lineTo(x + k * u * .16, y + u * .35); c.stroke(); }
    } else if (p.kind === 'water') {
      c.fillStyle = th.water; c.globalAlpha = .7; c.fillRect(x - u * .5, y - u * .5, u, u); c.globalAlpha = 1;
    } else if (p.kind === 'lava') {
      c.fillStyle = '#b04a2a'; c.globalAlpha = .55; c.fillRect(x - u * .35, y - u * .2, u * .7, u * .3); c.globalAlpha = 1;
    } else if (p.kind === 'coral') {
      c.strokeStyle = '#e08a7a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y + u * .2); c.lineTo(x - u * .18, y - u * .2); c.moveTo(x, y + u * .2); c.lineTo(x + u * .2, y - u * .15); c.stroke();
    } else if (p.kind === 'crystal') {
      c.fillStyle = 'rgba(190,235,255,.8)'; c.beginPath(); c.moveTo(x, y - u * .4); c.lineTo(x + u * .18, y); c.lineTo(x, y + u * .3); c.lineTo(x - u * .18, y); c.closePath(); c.fill();
    } else if (p.kind === 'mirrorpool') {
      c.fillStyle = 'rgba(120,190,220,.35)'; c.beginPath(); c.ellipse(x, y, u * .35, u * .18, 0, 0, TAU); c.fill();
    } else if (p.kind === 'torch') {
      c.fillStyle = '#5a3a22'; c.fillRect(x - u * .04, y - u * .1, u * .08, u * .35);
      c.fillStyle = th.glow; c.globalAlpha = .8; c.beginPath(); c.arc(x, y - u * .18, u * .1 + Math.sin(time * 8 + p.x) * u * .015, 0, TAU); c.fill(); c.globalAlpha = 1;
    } else if (p.kind === 'column') {
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y + u * .1, u * .34, u * .12, 0, 0, TAU); c.fill();
      c.fillStyle = th.wall2; c.fillRect(x - u * .22, y - u * .95, u * .44, u * 1.05);
      c.fillStyle = th.floor2; c.fillRect(x - u * .16, y - u * .88, u * .08, u * .95);
      c.fillStyle = th.accent; c.fillRect(x - u * .28, y - u * 1.02, u * .56, u * .1); c.fillRect(x - u * .28, y - u * .02, u * .56, u * .1);
    } else if (p.kind === 'brazier') {
      c.fillStyle = '#3a2a22'; c.fillRect(x - u * .18, y - u * .05, u * .36, u * .22);
      c.fillStyle = th.glow; c.globalAlpha = .75 + .2 * Math.sin(time * 7 + p.x); c.beginPath(); c.arc(x, y - u * .12, u * .13, 0, TAU); c.fill(); c.globalAlpha = 1;
    } else if (p.kind === 'cloud') {
      c.fillStyle = 'rgba(225,245,255,.38)'; c.beginPath();
      c.ellipse(x - u * .2, y, u * .25, u * .3, 0, 0, TAU); c.ellipse(x + u * .12, y - u * .08, u * .3, u * .34, 0, 0, TAU); c.ellipse(x + u * .35, y + u * .08, u * .22, u * .24, 0, 0, TAU); c.fill();
    } else if (p.kind === 'windchime') {
      c.strokeStyle = th.accent; c.lineWidth = Math.max(1.5, u * .04);
      c.beginPath(); c.moveTo(x, y - u * .5); c.lineTo(x, y - u * .15); c.stroke();
      for (let k = -1; k <= 1; k++) { const sw = Math.sin(time * 3 + k) * u * .05; c.beginPath(); c.moveTo(x + k * u * .12, y - u * .15); c.lineTo(x + k * u * .12 + sw, y + u * .22); c.stroke(); }
      c.fillStyle = th.glow; c.beginPath(); c.arc(x, y - u * .52, u * .08, 0, TAU); c.fill();
    }
  }
  function drawEnemy(c, e, X, Y, u, th, time) {
    const x = X(e.x), y = Y(e.y), s = u * .34;
    c.save(); c.translate(x, y);
    c.fillStyle = e.hitT > 0 ? '#fff' : (e.type === 'shadow' ? '#4a3a5a' : e.type === 'oni' ? '#a04a3a' : '#6a4a3a');
    c.beginPath(); c.ellipse(0, 0, s * .7, s, 0, 0, TAU); c.fill();
    c.fillStyle = '#f0d8b0'; c.beginPath(); c.arc(0, -s * .55, s * .42, 0, TAU); c.fill();
    c.fillStyle = '#1a1010'; c.fillRect(-s * .22, -s * .62, s * .12, s * .1); c.fillRect(s * .1, -s * .62, s * .12, s * .1);
    c.strokeStyle = '#2a1a14'; c.lineWidth = 2; c.beginPath(); c.moveTo(-s * .5, s * .3); c.lineTo(s * .5, s * .3); c.stroke();
    c.restore();
    if (e.hp < e.max) { c.fillStyle = '#2a1010'; c.fillRect(x - u * .28, y - u * .62, u * .56, u * .06); c.fillStyle = '#d85a4a'; c.fillRect(x - u * .28, y - u * .62, u * .56 * Math.max(0, e.hp / e.max), u * .06); }
  }
  function drawBoss(c, b, X, Y, u, th, time) {
    const x = X(b.x), y = Y(b.y), s = u * .62;
    c.save(); c.translate(x, y);
    c.fillStyle = b.hitT > 0 ? '#fff' : '#5a2a2a';
    c.beginPath(); c.ellipse(0, 0, s * .8, s, 0, 0, TAU); c.fill();
    c.fillStyle = '#d8b080'; c.beginPath(); c.arc(0, -s * .55, s * .45, 0, TAU); c.fill();
    c.fillStyle = '#1a0a0a'; c.fillRect(-s * .25, -s * .62, s * .14, s * .12); c.fillRect(s * .11, -s * .62, s * .14, s * .12);
    c.strokeStyle = '#f0c070'; c.lineWidth = 3; c.beginPath(); c.moveTo(-s * .7, -s * .2); c.lineTo(-s * 1.1, -s * .7); c.moveTo(s * .7, -s * .2); c.lineTo(s * 1.1, -s * .7); c.stroke();
    c.restore();
  }
  function drawPlayer(c, x, y, u, th, time) {
    const s = u * .34;
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, s * .85, s * .55, s * .18, 0, 0, TAU); c.fill();
    c.fillStyle = R.hurtT > 0 ? '#ffb0a0' : '#2a2a38'; c.beginPath(); c.ellipse(0, 0, s * .55, s * .8, 0, 0, TAU); c.fill();
    c.fillStyle = '#e8d8b8'; c.beginPath(); c.arc(0, -s * .55, s * .38, 0, TAU); c.fill();
    c.fillStyle = '#3a2a20'; c.beginPath(); c.ellipse(0, -s * .78, s * .62, s * .18, 0, 0, TAU); c.fill();
    c.strokeStyle = '#d8d8e8'; c.lineWidth = Math.max(2, u * .05); c.beginPath(); c.moveTo(s * .35, -s * .1); c.lineTo(s * .85, -s * .7); c.stroke();
    c.restore();
  }
  function drawHud(c, cw, ch, rd, th, u) {
    const fs = Math.max(10, Math.round(ch * .028));
    c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillStyle = 'rgba(10,10,14,.55)'; c.fillRect(10, 8, Math.min(cw * .62, 430), fs * 2.6);
    c.fillStyle = '#f4ecd8'; c.font = 'bold ' + fs + 'px system-ui,sans-serif';
    c.fillText((def() ? def().name : '') + ' · ' + (rd.name || ''), 18, 12);
    c.fillStyle = th.accent; c.font = Math.round(fs * .82) + 'px system-ui,sans-serif';
    c.fillText(objective(), 18, 12 + fs * 1.25);
    // Schluessel
    c.textAlign = 'right'; c.fillStyle = '#ffe9a0'; c.font = 'bold ' + fs + 'px system-ui,sans-serif';
    c.fillText('⚿ ' + R.keys, cw - 18, 14);
    // HP
    const bw = Math.min(cw * .34, 230), bh = Math.max(8, fs * .55), bx = 18, by = ch - 30;
    c.fillStyle = 'rgba(10,10,14,.65)'; c.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
    c.fillStyle = '#3a1414'; c.fillRect(bx, by, bw, bh);
    c.fillStyle = R.hp / R.hpMax < .3 ? '#e04a3a' : '#d8b04a'; c.fillRect(bx, by, bw * clamp(R.hp / R.hpMax, 0, 1), bh);
    c.fillStyle = '#f4ecd8'; c.font = Math.round(fs * .72) + 'px system-ui,sans-serif'; c.textAlign = 'left';
    c.fillText('HP ' + Math.ceil(R.hp) + '/' + R.hpMax, bx, by - fs * .95);
    // Minimap
    if (R.layout) {
      const ms = Math.max(8, Math.min(14, ch * .026)), gap = 3, cols = 5;
      const mx = cw - 18 - cols * (ms + gap), my = 42;
      c.fillStyle = 'rgba(10,10,14,.45)'; c.fillRect(mx - 6, my - 6, cols * (ms + gap) + 8, 2 * (ms + gap) + 8);
      for (const idx in R.layout.pos) {
        const p = R.layout.pos[idx], st = roomState(idx);
        c.fillStyle = Number(idx) === R.room ? '#ffe9a0' : (st && st.cleared ? '#6b8f5a' : '#4a4a54');
        c.fillRect(mx + p.x * (ms + gap), my + (p.y + 1) * (ms + gap), ms, ms);
      }
    }
    // Bossbalken
    if (R.boss && !R.boss.dead) {
      // Unter dem Raumtitel, damit sich Bossbalken und Titel nicht ueberlagern.
      const bw2 = Math.min(cw * .5, 420), bx2 = (cw - bw2) / 2, by2 = Math.max(72, Math.round(ch * .19));
      c.fillStyle = 'rgba(10,10,14,.7)'; c.fillRect(bx2 - 4, by2 - 4, bw2 + 8, fs * 1.9);
      c.fillStyle = '#3a1010'; c.fillRect(bx2, by2 + fs * .8, bw2, fs * .55);
      c.fillStyle = '#d84a3a'; c.fillRect(bx2, by2 + fs * .8, bw2 * clamp(R.boss.hp / R.boss.max, 0, 1), fs * .55);
      c.fillStyle = '#f4ecd8'; c.font = 'bold ' + Math.round(fs * .8) + 'px system-ui,sans-serif'; c.textAlign = 'center';
      c.fillText(R.boss.name + ' · ' + T('Phase', 'Phase') + ' ' + (R.boss.phase + 1), cw / 2, by2);
    }
    // Meldung
    if (R.msg) {
      c.textAlign = 'center'; c.font = Math.round(fs * .9) + 'px system-ui,sans-serif';
      const tw = Math.min(cw - 40, c.measureText(R.msg).width + 24);
      c.fillStyle = 'rgba(10,10,14,.72)'; c.fillRect((cw - tw) / 2, ch - 76, tw, fs * 1.8);
      c.fillStyle = '#f4ecd8'; c.fillText(R.msg, cw / 2, ch - 70);
    }
    // Steuerungshinweis
    c.textAlign = 'center'; c.fillStyle = 'rgba(244,236,216,.55)'; c.font = Math.round(fs * .68) + 'px system-ui,sans-serif';
    c.fillText(T('Move: joystick / WASD · Attack & use: ⚔ / J', 'Laufen: Joystick / WASD · Angriff & Benutzen: ⚔ / J'), cw / 2, ch - 16);
  }
  function draw(ctx, w, h, time) {
    if (!R.active) return;
    if (SW.Renderer && SW.Renderer.pixelPass) SW.Renderer.pixelPass(ctx, w, h, (c, cw, ch) => paint(c, cw, ch, time));
    else paint(ctx, w, h, time);
  }

  // ---- Tasten ------------------------------------------------------------
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', e => {
      if (!R.active) return;
      const k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === 'j' || k === 'e' || k === ' ') { e.preventDefault(); attack(); }
      if (k === 'Escape') { e.preventDefault(); leave(false); }
    });
  }

  // ---- Oeffentliche Schnittstelle ---------------------------------------
  const API = {
    enter: enter, leave: leave, finish: finish, active: () => R.active,
    update: update, draw: draw, dump: dump, load: load, attack: attack,
    state: function () {
      const rd = curDef(), st = curRoom();
      return {
        active: R.active, id: R.id, name: def() ? def().name : '', theme: theme().region,
        room: R.room, roomName: rd ? rd.name : '', roomType: rd ? rd.type : '',
        roomW: rd ? rd.w : 0, roomH: rd ? rd.h : 0,
        cleared: !!(st && st.cleared), keys: R.keys, unlocked: Object.assign({}, R.unlocked),
        visited: Object.assign({}, R.visited), hp: R.hp, hpMax: R.hpMax,
        player: { x: R.player.x, y: R.player.y }, facing: { x: R.facing.x, y: R.facing.y },
        enemies: R.enemies.filter(e => !e.dead).map(e => ({ type: e.type, x: e.x, y: e.y, hp: e.hp, max: e.max })),
        boss: R.boss ? { name: R.boss.name, x: R.boss.x, y: R.boss.y, hp: R.boss.hp, max: R.boss.max, phase: R.boss.phase } : null,
        props: R.props.map(p => ({ kind: p.kind, x: p.x, y: p.y, i: p.i, id: p.id, solid: !!p.solid })),
        loot: SW.Loot && SW.Loot.list ? SW.Loot.list(lootScope()).map(d => ({ id: d.id, item: d.item, x: d.x, y: d.y, boss: !!d.boss })) : [],
        links: R.layout ? (R.layout.links[R.room] || []).map(l => ({ to: l.to, side: l.side, locked: !!l.locked, key: l.key })) : [],
        layout: R.layout ? { pos: R.layout.pos, main: R.layout.main, side: R.layout.side, keyRoom: R.layout.keyRoom, boss: R.layout.boss } : null,
        objective: objective(), msg: R.msg
      };
    },
    debug: {
      enter: enter, leave: leave, gotoRoom: i => enterRoom(i, null, true),
      setPos: (x, y) => { R.player.x = Number(x); R.player.y = Number(y); },
      update: (dt, v) => update(dt, v || { x: 0, y: 0 }),
      attack: attack, state: () => API.state(),
      door: side => { const l = linkFor(R.room, side); return l ? { to: l.to, side: l.side, locked: l.locked, key: l.key } : null; },
      solvePuzzle: () => { const r = D().solvePuzzle ? D().solvePuzzle() : null; buildProps(); return r; },
      damageBoss: n => { if (R.boss) { R.boss.hp = Math.max(0, R.boss.hp - Math.max(1, Number(n) || 1)); if (R.boss.hp <= 0) bossDefeated(); } },
      clearRoom: () => { const rd = curDef(); if (!rd) return; if (rd.type === 'combat') { while (R.enemies.some(e => !e.dead)) { const e = R.enemies.find(q => !q.dead); e.dead = true; D().hit(1); } } if (rd.type === 'boss' && R.boss) { R.boss.hp = 0; bossDefeated(); } }
    }
  };
  return API;
})();
