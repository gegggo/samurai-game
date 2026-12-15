'use strict';
// Fortschrittssysteme (Phase 3). Getrennte Namensräume:
// SW.Char (XP, Level, Werte) | SW.Essence (nur Skilltree) | SW.YinYang (dauerhafte Voraussetzungen) | SW.Karma (Ruf) | SW.Save (Speichern)
// Alle Zahlen sind Platzhalter bis zum Balancing.
SW.Char = (function () {
  const BAL = SW.Data.balance;
  const C = { level: 1, xp: 0, sp: 1, ap: 0, pts: { hp: 0, ki: 0, atk: 0, def: 0, end: 0, crit: 0 }, MAX: BAL.editions[BAL.edition].cap }; // Cap je Edition (data/balance.json)
  const PER = { hp: 8, ki: 5, atk: .6, def: 1, end: 1, crit: .5 }; // Wert je Attributpunkt
  C.PER = PER;
  C.need = l => BAL.xpMul * l; // 36*l: Level 50 = 44 100 XP gesamt
  C.base = function () {
    const L = C.level - 1, P = C.pts;
    return {
      hp: 100 + 6 * L + PER.hp * P.hp, ki: 100 + 3 * L + PER.ki * P.ki, atk: 10 + .3 * L + PER.atk * P.atk,
      def: .2 * L + PER.def * P.def, end: PER.end * P.end, crit: Math.min(40, 5 + PER.crit * P.crit)
    };
  };
  C.addXp = function (n) {
    const out = [];
    if (C.level >= C.MAX || !(n > 0)) return out;
    C.xp += n;
    while (C.level < C.MAX && C.xp >= C.need(C.level)) { C.xp -= C.need(C.level); C.level++; C.sp++; C.ap += 3; out.push(SW.t('lv_up', C.level)); }
    if (C.level >= C.MAX) C.xp = 0;
    if (SW.Skills) SW.Skills.check();
    SW.Save.touch();
    return out;
  };
  C.spend = function (k) {
    if (C.ap < 1 || !(k in C.pts)) return false;
    if (k === 'crit' && C.base().crit >= 40) return false;
    C.pts[k]++; C.ap--; SW.Save.touch(); return true;
  };
  // Alle Kampfwerte (Basis + Skilltree-Passive + Yin/Yang-Bonus)
  C.combat = function () {
    const b = C.base(), f = SW.Skills.fx();
    const g = SW.Inv ? SW.Inv.bonus() : { atk: 0, def: 0, hp: 0, crit: 0, rec: 0, dodge: 0, ambush: 0, parry: 0, counter: 0, kiCost: 0, kiRegen: 0, critDmg: 0, rdmg: 0, rwind: 0, rrec: 0 }; // Ausrüstung (Phase 4)
    return {
      hp: Math.round(b.hp + f.hpFlat + g.hp), ki: Math.round(b.ki + f.kiFlat),
      kiRegen: 3 * (1 + f.kiRegen + g.kiRegen), atk: b.atk / 10 * (1 + f.dmg + g.atk), def: (b.def + g.def), end: b.end,
      crit: Math.min(.6, (b.crit + f.crit + g.crit) / 100),
      recMul: Math.max(.4, (1 - f.rec) / (1 + b.end * .015) * (1 + g.rec)), dodgeCdMul: Math.max(.4, (1 - f.dodgeCd) / (1 + b.end * .01) * (1 + g.dodge)),
      breathMul: 1 + f.breath, kiCostMul: Math.max(.3, 1 - f.kiCost - g.kiCost), critMul: 1.5 + g.critDmg, blockMul: f.blockMul, parry: (SW.Progression && SW.Progression.parry ? SW.Progression.parry().window : .22) + f.parry + g.parry,
      counterMul: 1 + f.counter + g.counter, ambush: f.ambush + g.ambush, range: f.range, move: f.move, healWin: f.healWin, kiDodge: f.kiDodge, dodgeWin: f.dodgeWindow, knock: f.knockback, dmgRed: Math.min(.6, f.damageReduction), kiDmg: f.kiDamage, hpRegen: f.hpRegen, berryHeal: f.berryHeal, slots: SW.Skills.slotMoves(),
      // Fernkampf (Phase 4c): nur mit ausgerüsteter Fernkampfwaffe
      ranged: SW.Inv && SW.Inv.eq.ranged ? { id: SW.Inv.eq.ranged, dmg: g.rdmg, wind: g.rwind || .25, rec: g.rrec || .4 } : null
    };
  };
  C.dump = () => ({ level: C.level, xp: C.xp, sp: C.sp, ap: C.ap, pts: Object.assign({}, C.pts) });
  C.load = function (d) {
    if (!d) return;
    const n = (v, a, b, def) => (typeof v === 'number' && isFinite(v)) ? Math.min(b, Math.max(a, v)) : def;
    C.level = n(d.level, 1, C.MAX, 1); C.xp = n(d.xp, 0, 1e9, 0); C.sp = n(d.sp, 0, 999, 0); C.ap = n(d.ap, 0, 999, 0);
    for (const k in C.pts) C.pts[k] = n(d.pts && d.pts[k], 0, 999, 0);
  };
  return C;
})();

SW.Essence = (function () {
  // Eine einzige Essence ohne Arten/Seltenheit (Spec 32.5/33.2). Ausgabe nur im Skilltree. BALANCE-PLATZHALTER: Startwert 2.
  const E = { n: 2 };
  E.add = function (k) { if (!Number.isFinite(k) || !(k > 0)) return false; E.n = Math.min(999, E.n + Math.floor(k)); SW.Save.touch(); return true; };
  E.has = c => Number.isFinite(c) && E.n >= c;
  E.spend = function (c) { if (!E.has(c)) return false; E.n -= c; SW.Save.touch(); return true; };
  E.dump = () => E.n;
  // Altstand (Format <= 2): Objekt je Art -> Summe 1:1, nichts geht verloren. Neu: Zahl.
  E.load = function (d) {
    const v = typeof d === 'number' ? d : (d && typeof d === 'object') ? Object.keys(d).reduce((a, t) => a + (Number.isFinite(d[t]) && d[t] > 0 ? Math.floor(d[t]) : 0), 0) : NaN;
    if (Number.isFinite(v) && v >= 0) E.n = Math.min(999, Math.floor(v));
  };
  return E;
})();

SW.YinYang = (function () {
  const Y = { yin: 20, yang: 20 };
  // Wer eine Seite stärkt, verliert langsam etwas von der anderen: keine dauerhafte Festlegung.
  Y.gain = function (k, g) {
    if ((k !== 'yin' && k !== 'yang') || !Number.isFinite(g) || !(g > 0)) return 0;
    const o = k === 'yin' ? 'yang' : 'yin', before = Y[k];
    Y[k] = Math.min(100, Y[k] + g); Y[o] = Math.max(0, Y[o] - g * .35);
    SW.Save.touch(); SW.Skills.check(); return Y[k] - before;
  };
  // Yin/Yang geben keine Kampfboni mehr: sie sind Voraussetzungen im Skilltree und bei Geheimtechniken.
  // Pro Kampf begrenzt (max. 6 je Seite), damit Wiederholen nichts erzwingt.
  Y.fromCombat = function (st) {
    const yg = Math.round(Math.min(6, st.heavy + 2 * st.special + 1.5 * st.counter) * 10) / 10;
    const ng = Math.round(Math.min(6, 2 * st.parry + .7 * st.dodge + .4 * st.block + .5 * st.breath) * 10) / 10;
    if (yg > 0) Y.gain('yang', yg);
    if (ng > 0) Y.gain('yin', ng);
    SW.Save.touch(); SW.Skills.check();
    return { yin: ng, yang: yg };
  };
  Y.balanced = min => Math.abs(Y.yang - Y.yin) <= 12 && Math.min(Y.yin, Y.yang) >= min;
  Y.dump = () => ({ yin: Y.yin, yang: Y.yang });
  Y.load = function (d) {
    if (!d) return;
    if (typeof d.yin === 'number' && isFinite(d.yin)) Y.yin = Math.min(100, Math.max(0, d.yin));
    if (typeof d.yang === 'number' && isFinite(d.yang)) Y.yang = Math.min(100, Math.max(0, d.yang));
  };
  return Y;
})();

SW.Karma = (function () {
  const K = { v: 0, seen: {} };
  // id = Handlung. Gleiche Handlung wiederholt bringt jedes Mal nur die Hälfte (Schutz vor Farmen).
  K.add = function (id, n) {
    if (typeof id !== 'string' || !id || !Number.isFinite(n) || n === 0) return 0;
    const c = Math.max(0, Math.min(30, Math.floor(Number(K.seen[id]) || 0))), g = Math.round(n * Math.pow(.5, c) * 10) / 10;
    K.seen[id] = c + 1;
    if (!g) return 0;
    K.v = Math.max(-100, Math.min(100, K.v + g));
    SW.Save.touch(); if (SW.Skills) SW.Skills.check();
    return g;
  };
  K.rank = () => K.v >= 70 ? 'revered' : K.v >= 30 ? 'honored' : K.v <= -70 ? 'despised' : K.v <= -30 ? 'distrusted' : 'neutral';
  K.dump = () => ({ v: K.v, seen: Object.assign({}, K.seen) });
  K.load = function (d) {
    if (!d) return;
    if (typeof d.v === 'number' && isFinite(d.v)) K.v = Math.max(-100, Math.min(100, d.v));
    if (d.seen && typeof d.seen === 'object' && !Array.isArray(d.seen)) { K.seen = {}; Object.keys(d.seen).slice(0, 500).forEach(id => { const n = Number(d.seen[id]); if (Number.isFinite(n) && n >= 0) K.seen[id] = Math.min(30, Math.floor(n)); }); }
  };
  return K;
})();

SW.Relations = (function () {
  const R = { values: {} };
  const validId = id => typeof id === 'string' && /^n_[a-z0-9_]{1,48}$/.test(id);
  R.get = id => validId(id) && Number.isFinite(R.values[id]) ? R.values[id] : 0;
  R.rank = id => {
    const n = R.get(id);
    return n >= 60 ? 'trusted' : n >= 25 ? 'friendly' : n <= -70 ? 'hostile' : n <= -30 ? 'wary' : 'neutral';
  };
  R.add = function (id, amount) {
    if (!validId(id) || !Number.isFinite(amount) || amount === 0) return 0;
    const before = R.get(id), next = Math.max(-100, Math.min(100, before + amount));
    R.values[id] = next;
    if (next !== before) SW.Save.touch();
    return next - before;
  };
  R.dump = () => Object.assign({}, R.values);
  R.load = function (data) {
    R.values = {};
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    Object.keys(data).slice(0, 200).forEach(id => {
      const n = data[id];
      if (validId(id) && typeof n === 'number' && Number.isFinite(n)) R.values[id] = Math.max(-100, Math.min(100, n));
    });
  };
  Object.assign(SW.TEXT.en, {
    relations_title: 'People you know',
    rel_trusted: 'Trusted', rel_friendly: 'Friendly', rel_neutral: 'Neutral',
    rel_wary: 'Wary', rel_hostile: 'Hostile'
  });
  return R;
})();

// Lokale Speicherung des Spielstands (Phase 6). Format v4 + Umschlag {ts, pt, sum, d}: Zeitstempel, Spielzeit, Prüfsumme über den Daten-Text.
// Sicherheit: vor jedem Schreiben wird der letzte gültige Stand als Kopie gesichert; defekter Stand (Prüfsumme falsch) fällt auf die Kopie zurück.
// Hauptstand + 4 rotierende Wiederherstellungspunkte (alle 10 min Echtzeit rückt der alte Hauptstand nach). Alte Stände ohne Umschlag werden übernommen.
SW.Save = (function () {
  const KEY = 'sw_progress_v1', BAK = 'sw_progress_v1_bak', FUT = 'sw_progress_v1_future', RP = 'sw_progress_v1_rp', NRP = 4, GAP = 600000, VER = 4, V = {};
  let tmr = 0, acc = 0, lp = null, wiped = false, pt = 0;
  // Lauf-Protokoll (0.71.6): Zahlen fürs Balancing, im Spielstand gespeichert.
  const LOGV = { deaths: 0, wins: 0, coins: 0 };
  V.log = LOGV;
  V.bump = function (k, n) { if (!(k in LOGV)) return; LOGV[k] += Math.max(0, Math.floor(Number(n) || 1)); V.touch(); };
  V.info = () => ({ pt: Math.floor(pt), deaths: LOGV.deaths, wins: LOGV.wins, coins: LOGV.coins });
  const hash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return h >>> 0; };
  // Neue Weltsysteme (0.99.35) speichern nur, wenn ihr Modul geladen ist. Fehlt es,
  // bleibt null im Stand - alte und neue Spielstaende laden weiter ohne Fehler.
  function part(name) {
    try { const o = SW[name]; return o && typeof o.dump === 'function' ? o.dump() : null; } catch (e) { return null; }
  }
  V.data = () => ({
    v: VER, gv: SW.version, char: SW.Char.dump(), ess: SW.Essence.dump(), yy: SW.YinYang.dump(), karma: SW.Karma.dump(), rel: SW.Relations.dump(), skills: SW.Skills.dump(),
    inv: SW.Inv ? SW.Inv.dump() : null, loot: part('Loot'),
    shr: SW.Shrines ? SW.Shrines.dump() : null, tr: SW.Trials ? SW.Trials.dump() : null, q: SW.Quests ? SW.Quests.dump() : null,
    village: SW.Village ? SW.Village.dump() : null, dlg: SW.Dialog ? SW.Dialog.dump() : null, gather: SW.Gather ? SW.Gather.dump() : null, time: SW.Time ? SW.Time.dump() : null,
    pos: SW.Player ? { x: Math.round(SW.Player.x * 100) / 100, y: Math.round(SW.Player.y * 100) / 100 } : null,
    defeated: SW.Combat.spots.filter(s => s.dead && !s.respawn).map(s => s.id), pt: Math.floor(pt),
    disc: SW.UI ? [...SW.UI.disc] : [], seen: SW.UI ? [...SW.UI.seen] : [], pins: SW.UI ? SW.UI.dumpPins() : [],
    dungeons: part('Dungeons'), dungeonWorld: part('DungeonWorld'), events: part('Events'), wildlife: part('Wildlife'), characters: part('Characters') || part('Schedules'),
    log: { deaths: LOGV.deaths, wins: LOGV.wins, coins: LOGV.coins }
  });
  V.save = function () {
    if (tmr) { clearTimeout(tmr); tmr = 0; } // zuerst entriegeln, sonst blockiert ein verworfener Timer (hold) alle späteren touch()
    if (wiped || V.hold) return; // hold: Startbildschirm offen, noch nichts überschreiben
    try {
      const old = SW.Store.getItem(KEY), d = JSON.stringify(V.data());
      keep(old);
      if (old && unpack(old)) { SW.Store.setItem(BAK, old); rotate(old, false); } // defekten Stand nie als Kopie sichern
      SW.Store.setItem(KEY, JSON.stringify({ e: 1, ts: Date.now(), pt: Math.floor(pt), sum: hash(d), d }));
      if (SW.Player) lp = { x: SW.Player.x, y: SW.Player.y };
    } catch (e) { /* Speicher gesperrt oder voll */ }
  };
  // Spielstand löschen (beide Kopien); danach wird nichts mehr geschrieben, die Seite lädt neu. Sprache bleibt.
  V.clear = function () {
    wiped = true; if (tmr) { clearTimeout(tmr); tmr = 0; }
    try { SW.Store.removeItem(KEY); SW.Store.removeItem(BAK); SW.Store.removeItem(FUT); for (let i = 0; i < NRP; i++) SW.Store.removeItem(RP + i); } catch (e) { /* Speicher gesperrt */ }
    location.reload();
  };
  V.touch = function () { if (!tmr) tmr = setTimeout(V.save, 500); };
  // Position regelmäßig sichern (alle 5 s Spielzeit, nur nach Bewegung), nicht bei jedem Bild
  V.tick = function (dt) {
    pt += dt; acc += dt; if (acc < 5) return; acc = 0;
    const P = SW.Player;
    if (!lp || Math.hypot(P.x - lp.x, P.y - lp.y) > .5) V.touch();
  };
  // Ältere Formate auf die aktuelle Version heben. Fehlende neue Felder werden nur
  // ergänzt, nie überschrieben; unbekannte Felder bleiben unangetastet.
  function migrate(d) {
    if (!d || typeof d !== 'object' || Array.isArray(d) || typeof d.v !== 'number' || d.v > VER) return null;
    if (d.v === 1) d.v = 2; // v1 -> v2: nur Position kommt neu dazu (fehlt = Startpunkt)
    if (d.v === 2) d.v = 3; // v2 -> v3: Essence ist eine Zahl (Altformat wird in Essence.load summiert)
    if (d.v === 3) { // v3 -> v4: optionale Weltzustaende (Dungeons, Ereignisse, Tiere, Figuren)
      d.v = 4;
      for (const k of ['dungeons', 'events', 'wildlife', 'characters']) {
        if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = {};
      }
    }
    return d;
  }
  // Prüfhaken für Tests: Kopie heben, Original bleibt unverändert.
  V.migrate = function (obj) {
    try { if (!obj || typeof obj !== 'object') return null; return migrate(JSON.parse(JSON.stringify(obj))); } catch (e) { return null; }
  };
  // Umschlag prüfen und auspacken: {ts, pt, d} oder null (beschädigt/zu neu). Alter Stand ohne Umschlag: ts 0.
  function unpack(raw) {
    try {
      const o = JSON.parse(raw); if (!o || typeof o !== 'object') return null;
      if (o.e === 1) { if (typeof o.d !== 'string' || hash(o.d) !== o.sum) return null; const d = migrate(JSON.parse(o.d)); return d ? { ts: o.ts || 0, pt: o.pt || 0, d } : null; }
      const d = migrate(o); return d ? { ts: 0, pt: 0, d } : null;
    } catch (e) { return null; }
  }
  // Phase 19: Stand mit NEUERER Formatversion (z. B. spätere Edition) darf von dieser Version nie überschrieben oder gelöscht werden -> eigener Platz
  function future(raw) { try { const o = JSON.parse(raw), d = o && o.e === 1 && typeof o.d === 'string' ? JSON.parse(o.d) : o; return !!d && typeof d.v === 'number' && d.v > VER; } catch (e) { return false; } }
  function keep(raw) { if (raw && future(raw) && !unpack(raw) && SW.Store.getItem(FUT) !== raw) SW.Store.setItem(FUT, raw); }
  V.future = () => { try { return !!SW.Store.getItem(FUT); } catch (e) { return false; } };
  function read(key) { try { const r = SW.Store.getItem(key); return r ? unpack(r) : null; } catch (e) { return null; } }
  // Alten Hauptstand in die Wiederherstellungspunkte schieben (nur wenn force oder seit 10 min kein neuer Punkt)
  function rotate(old, force) {
    const tk = RP + '_t';
    if (!force && Date.now() - Number(SW.Store.getItem(tk) || 0) < GAP) return;
    for (let i = NRP - 1; i > 0; i--) { const v = SW.Store.getItem(RP + (i - 1)); if (v) SW.Store.setItem(RP + i, v); }
    SW.Store.setItem(RP + 0, old); SW.Store.setItem(tk, String(Date.now()));
  }
  // Liste für die Auswahl: Hauptstand + Wiederherstellungspunkte (nur vorhandene), mit Kurzinfo
  V.slots = function () {
    const out = [];
    [KEY, BAK].concat([0, 1, 2, 3].map(i => RP + i)).forEach((k, i) => {
      let raw = null; try { raw = SW.Store.getItem(k); } catch (e) { /* gesperrt */ }
      if (!raw) return;
      const r = unpack(raw), d = r && r.d, q = d && d.pos, W = SW.World;
      out.push({ key: k, main: i === 0, n: i <= 1 ? 0 : i - 1, backup: i === 1, ok: !!r, ts: r ? r.ts : 0, pt: r ? (d.pt || r.pt) : 0, lvl: r ? (d.char && d.char.level) || 1 : 0,
        reg: q && isFinite(q.x) && isFinite(q.y) ? W.regionAt(Math.floor(q.x), Math.floor(q.y)) : 0, shr: r && d.shr && d.shr.on ? d.shr.on.length : 0, def: r && d.defeated ? d.defeated.length : 0 });
    });
    return out;
  };
  // Tausch: Wiederherstellungspunkt wird Hauptstand, alter Hauptstand nimmt dessen Platz ein (nichts geht verloren). Danach Neuladen.
  V.restore = function (key) {
    try {
      const sel = SW.Store.getItem(key), main = SW.Store.getItem(KEY), backup = SW.Store.getItem(BAK);
      if (key === KEY || !sel || !unpack(sel)) return false;
      const current = main && unpack(main) ? { raw: main, key: KEY } : backup && unpack(backup) ? { raw: backup, key: BAK } : null;
      wiped = true; if (tmr) { clearTimeout(tmr); tmr = 0; }
      // Nur einen gueltigen aktuellen Stand tauschen; einen beschaedigten Hauptstand nie in den Restore-Slot kopieren.
      if (current && key !== current.key) SW.Store.setItem(key, current.raw);
      SW.Store.setItem(KEY, sel);
    } catch (e) { return false; }
    location.reload(); return true;
  };
  // Neues Spiel: aktueller Hauptstand wird Wiederherstellungspunkt 1 (ältester Punkt entfällt), dann leerer Start.
  V.newGame = function () {
    wiped = true; if (tmr) { clearTimeout(tmr); tmr = 0; }
    try { const main = SW.Store.getItem(KEY), bak = SW.Store.getItem(BAK); const cur = main && unpack(main) ? main : bak && unpack(bak) ? bak : null; keep(main); if (cur) rotate(cur, true); SW.Store.removeItem(KEY); SW.Store.removeItem(BAK); } catch (e) { /* gesperrt */ }
    location.reload();
  };
  // Export/Import (Phase 0.9.27): Spielstand als JSON-Datei {sw, fmt, gv, ts, sum, raw}; raw = Umschlag des Hauptstands (eigene Prüfsumme), sum = Prüfsumme über raw.
  const LX = 'sw_last_export', FMT = 1, DAY = 86400000;
  V.exportText = function () {
    if (!wiped && !V.hold) V.save(); // aktuellen Stand zuerst schreiben (Startbildschirm: gespeicherter Stand)
    let raw = null; try { raw = SW.Store.getItem(KEY); if (!raw || !unpack(raw)) raw = SW.Store.getItem(BAK); } catch (e) { return null; }
    if (!raw || !unpack(raw)) return null;
    return JSON.stringify({ sw: 'save', fmt: FMT, gv: SW.version, ts: Date.now(), sum: hash(raw), raw });
  };
  V.exportName = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return 'samurai-wanderer-' + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + '.json'; };
  // Datei prüfen, ohne etwas zu ändern: {ok:true, raw, info} oder {err:'bad'|'sum'|'new'}
  V.inspect = function (text) {
    let o; try { o = JSON.parse(text); } catch (e) { return { err: 'bad' }; }
    if (!o || o.sw !== 'save' || typeof o.raw !== 'string' || typeof o.sum !== 'number') return { err: 'bad' };
    if (o.fmt > FMT) return { err: 'new' };
    if (hash(o.raw) !== o.sum) return { err: 'sum' };
    const r = unpack(o.raw); if (!r) { let n = 0; try { n = JSON.parse(JSON.parse(o.raw).d).v; } catch (e) { /* egal */ } return { err: n > VER ? 'new' : 'sum' }; }
    const d = r.d, q = d.pos, W = SW.World;
    return { ok: true, raw: o.raw, info: { ts: r.ts, pt: d.pt || r.pt || 0, lvl: (d.char && d.char.level) || 1,
      reg: q && isFinite(q.x) && isFinite(q.y) ? W.regionAt(Math.floor(q.x), Math.floor(q.y)) : 0, shr: d.shr && d.shr.on ? d.shr.on.length : 0, def: d.defeated ? d.defeated.length : 0 } };
  };
  // Import: aktueller Hauptstand wird Wiederherstellungspunkt 1 (nichts geht verloren), Datei wird Hauptstand, Neuladen.
  V.applyImport = function (text) {
    const r = V.inspect(text); if (!r.ok) return false;
    try {
      const cur = SW.Store.getItem(KEY), bak = SW.Store.getItem(BAK);
      const safe = cur && unpack(cur) ? cur : bak && unpack(bak) ? bak : null;
      wiped = true; if (tmr) { clearTimeout(tmr); tmr = 0; }
      keep(cur); if (safe) rotate(safe, true);
      SW.Store.setItem(KEY, r.raw); SW.Store.removeItem(BAK);
    } catch (e) { wiped = false; return false; }
    location.reload(); return true;
  };
  V.lastExport = () => { try { return Number(SW.Store.getItem(LX)) || 0; } catch (e) { return 0; } };
  V.markExported = () => { try { SW.Store.setItem(LX, String(Date.now())); } catch (e) { /* gesperrt */ } };
  // Hinweis zum Sichern: Spielstand vorhanden und seit 7 Tagen (bzw. noch nie bei >30 min Spielzeit) nicht exportiert
  V.backupDue = function () {
    const le = V.lastExport(), r = read(KEY) || read(BAK); if (!r) return false;
    return le ? Date.now() - le > 7 * DAY : (r.d.pt || r.pt || 0) > 1800;
  };
  V.has = () => !!(read(KEY) || read(BAK));
  const step = fn => { try { fn(); } catch (e) { /* ein defekter Teil darf den Rest nicht blockieren */ } };
  V.load = function () {
    const mainRaw = (function () { try { return SW.Store.getItem(KEY); } catch (e) { return null; } })();
    const backupRaw = (function () { try { return SW.Store.getItem(BAK); } catch (e) { return null; } })();
    const main = mainRaw ? unpack(mainRaw) : null, backup = backupRaw ? unpack(backupRaw) : null;
    const r = main || backup, d = r && r.d;
    V.recovered = !main && !!backup;
    V.damaged = !r && !!(mainRaw || backupRaw);
    if (V.recovered) { try { SW.Store.setItem(KEY, backupRaw); } catch (e) { /* der Backup bleibt weiterhin lesbar */ } }
    if (!d) return;
    pt = d.pt || r.pt || 0;
    step(() => SW.Char.load(d.char)); step(() => SW.Essence.load(d.ess)); step(() => SW.YinYang.load(d.yy));
    step(() => SW.Karma.load(d.karma)); step(() => SW.Relations.load(d.rel)); step(() => SW.Skills.load(d.skills));
    if (SW.Inv) step(() => SW.Inv.load(d.inv));
    if (SW.Loot) step(() => SW.Loot.load(d.loot));
    if (SW.Shrines) step(() => SW.Shrines.load(d.shr));
    if (SW.Quests) step(() => SW.Quests.load(d.q));
    if (SW.Village) step(() => SW.Village.load(d.village));
    if (SW.Dialog) step(() => SW.Dialog.load(d.dlg));
    if (SW.Trials) step(() => SW.Trials.load(d.tr));
    if (SW.Time) step(() => SW.Time.load(d.time));
    if (SW.Gather) step(() => SW.Gather.load(d.gather));
    step(() => (d.defeated || []).forEach(id => { const s = SW.Combat.spot(id); if (s) s.dead = true; }));
    step(() => { if (SW.Dungeons && SW.Dungeons.load) SW.Dungeons.load(d.dungeons); });
    step(() => { if (SW.DungeonWorld && SW.DungeonWorld.load) SW.DungeonWorld.load(d.dungeonWorld); });
    step(() => { if (SW.Events && SW.Events.load) SW.Events.load(d.events); });
    step(() => { if (SW.Wildlife && SW.Wildlife.load) SW.Wildlife.load(d.wildlife); });
    step(() => { if (SW.Characters && SW.Characters.load) SW.Characters.load(d.characters); else if (SW.Schedules && SW.Schedules.load) SW.Schedules.load(d.characters); });
    if (SW.UI) step(() => { (d.disc || []).forEach(i => SW.UI.disc.add(i)); (d.seen || []).forEach(i => SW.UI.seen.add(i)); SW.UI.loadPins(d.pins); });
    step(() => { const g = d.log || {}; LOGV.deaths = Math.max(0, Math.floor(+g.deaths || 0)); LOGV.wins = Math.max(0, Math.floor(+g.wins || 0)); LOGV.coins = Math.max(0, Math.floor(+g.coins || 0)); });
    step(() => {
      const q = d.pos, W = SW.World;
      if (!q || !isFinite(q.x) || !isFinite(q.y) || q.x < 1 || q.y < 1 || q.x > SW.CFG.W - 1 || q.y > SW.CFG.H - 1) return;
      if (W.solid(Math.floor(q.x), Math.floor(q.y))) return;
      SW.Player.x = q.x; SW.Player.y = q.y; lp = { x: q.x, y: q.y };
      if (SW.cam) { SW.cam.x = q.x; SW.cam.y = q.y; }
    });
  };
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) V.save(); });
    window.addEventListener('pagehide', V.save);
  }
  return V;
})();
