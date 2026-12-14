'use strict';
// Phase 6 - RPG-Systeme: Set-Boni, Ausruestungsvergleich, Werkstatt-Stationen,
// Kombo- und Gegnerphasen-Daten. Reine Helfer ohne UI, DOM und Three.js.
// Die Datei laedt nach data/bundle.js und nach js/lang-de.js. Texte fuer die neuen
// Inhalte (Items, Sets, Quests, Skills) stehen hier, damit keine zweite Textdatei noetig ist.
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const SW = (G.SW = G.SW || {});
  SW.TEXT = SW.TEXT || { en: {}, de: {} };
  SW.TEXT.en = SW.TEXT.en || {};
  SW.TEXT.de = SW.TEXT.de || {};

  const TX = {
    en: {
      it_ronin_blade: 'Ronin Blade', itd_ronin_blade: 'A blade carried by a masterless warrior. Part of the Ronin set.',
      it_ronin_kabuto: 'Ronin Kabuto', itd_ronin_kabuto: 'A battered helmet with a dented crest. Part of the Ronin set.',
      it_ronin_kote: 'Ronin Kote', itd_ronin_kote: 'Armoured sleeves, patched many times. Part of the Ronin set.',
      it_ronin_hakama: 'Ronin Hakama', itd_ronin_hakama: 'Wide trousers that never slow the step. Part of the Ronin set.',
      it_yamabushi_hood: 'Yamabushi Hood', itd_yamabushi_hood: 'A hood of rough cloth, scented with mountain herbs. Part of the Yamabushi set.',
      it_yamabushi_robe: 'Yamabushi Robe', itd_yamabushi_robe: 'A wanderer robe woven for long climbs. Part of the Yamabushi set.',
      it_yamabushi_wraps: 'Yamabushi Wraps', itd_yamabushi_wraps: 'Herb-soaked hand wraps that steady the breath. Part of the Yamabushi set.',
      it_yamabushi_mask: 'Yamabushi Mask', itd_yamabushi_mask: 'A carved mask of a mountain spirit. Part of the Yamabushi set.',
      set_ronin: 'Ronin', setd_ronin: '2 pieces: damage +6%. 4 pieces: critical chance +4%, counter damage +10%.',
      set_yamabushi: 'Yamabushi', setd_yamabushi: '2 pieces: stamina regeneration +15%. 4 pieces: stamina costs -10%, parry window +30 ms.',
      sk_sm_p6_1: 'Keen Edge I', sk_sm_p6_2: 'Keen Edge II', sk_sm_p6_3: 'Keen Edge III',
      skd_sm_p6_1: 'Damage +2%, critical chance +1%.', skd_sm_p6_2: 'Damage +4%, critical chance +2%.', skd_sm_p6_3: 'Damage +6%, critical chance +3%.',
      sk_sw_p6_1: 'Silent Cut I', sk_sw_p6_2: 'Silent Cut II', sk_sw_p6_3: 'Silent Cut III',
      skd_sw_p6_1: 'Ambush damage +5%, dodge window +0.02 s.', skd_sw_p6_2: 'Ambush damage +10%, dodge window +0.04 s.', skd_sw_p6_3: 'Ambush damage +15%, dodge window +0.06 s.',
      sk_km_p6_1: 'Breath of the Mountain', skd_km_p6_1: 'Stamina regeneration +10%, stamina costs -5%, stamina damage +5%.',
      qn_ronin1: "The Watchman's Blades", qd_ronin1: 'The watchman at the village gate has seen bandits on the west road. Clear them out.',
      qo_ronin1: 'Defeat the bandits on the west road', qdone_ronin1: 'The west road is quiet again. The watchman nods.',
      qn_ronin2: 'A Debt of Steel', qd_ronin2: "The watchman wants the raiders' trail followed into the woods.",
      qo_ronin2: "Follow the raiders' trail", qdone_ronin2: 'The trail ends. He pays with a hood from his own pack.',
      qn_ronin3: 'The Mask in the Ruins', qd_ronin3: "A carved mask was stolen from the watchman's shrine and carried to the old ruins.",
      qo_ronin3: 'Recover the mask from the ruins', qdone_ronin3: 'The mask is back. He sets it on the shrine and bows.',
      station_smithy: 'Smithy', station_armorer: 'Armorer', station_herbalist: 'Herbalist', station_cook: 'Cook',
      set_pieces: '{n} pieces', set_bonus: 'Set bonus',
      combo_breaker: 'Breaker!', combo_swift: 'Swift Chain!', combo_rise: 'Rising Cut!', combo_crush: 'Crushing Blow!',
      nothing_craft: 'No recipes at this station.'
    },
    de: {
      it_ronin_blade: 'Ronin-Klinge', itd_ronin_blade: 'Die Klinge eines herrenlosen Kriegers. Teil des Ronin-Sets.',
      it_ronin_kabuto: 'Ronin-Kabuto', itd_ronin_kabuto: 'Ein verbeulter Helm mit abgestoßenem Wappen. Teil des Ronin-Sets.',
      it_ronin_kote: 'Ronin-Kote', itd_ronin_kote: 'Gepanzerte Ärmel, oft geflickt. Teil des Ronin-Sets.',
      it_ronin_hakama: 'Ronin-Hakama', itd_ronin_hakama: 'Weite Hosen, die den Schritt nie bremsen. Teil des Ronin-Sets.',
      it_yamabushi_hood: 'Yamabushi-Kapuze', itd_yamabushi_hood: 'Eine Kapuze aus rauem Stoff, nach Bergkräutern duftend. Teil des Yamabushi-Sets.',
      it_yamabushi_robe: 'Yamabushi-Robe', itd_yamabushi_robe: 'Eine Wanderrobe, für lange Anstiege gewebt. Teil des Yamabushi-Sets.',
      it_yamabushi_wraps: 'Yamabushi-Wickel', itd_yamabushi_wraps: 'Kräutergetränkte Handwickel, die den Atem beruhigen. Teil des Yamabushi-Sets.',
      it_yamabushi_mask: 'Yamabushi-Maske', itd_yamabushi_mask: 'Eine geschnitzte Maske eines Berggeistes. Teil des Yamabushi-Sets.',
      set_ronin: 'Ronin', setd_ronin: '2 Teile: Schaden +6 %. 4 Teile: Kritische Chance +4 %, Konter-Schaden +10 %.',
      set_yamabushi: 'Yamabushi', setd_yamabushi: '2 Teile: Ki-Regeneration +15 %. 4 Teile: Ki-Kosten -10 %, Parade-Fenster +30 ms.',
      sk_sm_p6_1: 'Scharfe Klinge I', sk_sm_p6_2: 'Scharfe Klinge II', sk_sm_p6_3: 'Scharfe Klinge III',
      skd_sm_p6_1: 'Schaden +2 %, Kritische Trefferchance +1 %.', skd_sm_p6_2: 'Schaden +4 %, Kritische Trefferchance +2 %.', skd_sm_p6_3: 'Schaden +6 %, Kritische Trefferchance +3 %.',
      sk_sw_p6_1: 'Lautloser Schnitt I', sk_sw_p6_2: 'Lautloser Schnitt II', sk_sw_p6_3: 'Lautloser Schnitt III',
      skd_sw_p6_1: 'Hinterhalt-Schaden +5 %, Ausweichfenster +0,02 s.', skd_sw_p6_2: 'Hinterhalt-Schaden +10 %, Ausweichfenster +0,04 s.', skd_sw_p6_3: 'Hinterhalt-Schaden +15 %, Ausweichfenster +0,06 s.',
      sk_km_p6_1: 'Atem des Berges', skd_km_p6_1: 'Ki-Regeneration +10 %, Ki-Kosten -5 %, Ki-Schaden +5 %.',
      qn_ronin1: 'Die Klingen des Wächters', qd_ronin1: 'Der Wächter am Dorftor hat Banditen auf der Weststraße gesehen. Räume sie weg.',
      qo_ronin1: 'Besiege die Banditen auf der Weststraße', qdone_ronin1: 'Die Weststraße ist wieder ruhig. Der Wächter nickt.',
      qn_ronin2: 'Eine Schuld aus Stahl', qd_ronin2: 'Der Wächter will die Spur der Räuber in den Wald verfolgt sehen.',
      qo_ronin2: 'Verfolge die Spur der Räuber', qdone_ronin2: 'Die Spur endet. Er zahlt mit einer Kapuze aus seinem eigenen Bündel.',
      qn_ronin3: 'Die Maske in den Ruinen', qd_ronin3: 'Eine geschnitzte Maske wurde aus dem Schrein des Wächters gestohlen und in die alten Ruinen gebracht.',
      qo_ronin3: 'Hole die Maske aus den Ruinen zurück', qdone_ronin3: 'Die Maske ist zurück. Er stellt sie auf den Schrein und verneigt sich.',
      station_smithy: 'Schmiede', station_armorer: 'Rüstungsschmied', station_herbalist: 'Kräuterkundiger', station_cook: 'Koch',
      set_pieces: '{n} Teile', set_bonus: 'Set-Bonus',
      combo_breaker: 'Durchbruch!', combo_swift: 'Schnelle Kette!', combo_rise: 'Aufsteigender Hieb!', combo_crush: 'Zermalmender Hieb!',
      nothing_craft: 'Keine Rezepte an dieser Station.'
    }
  };
  Object.assign(SW.TEXT.en, TX.en);
  Object.assign(SW.TEXT.de, TX.de);

  const P = {};
  SW.Progression = P;
  P.texts = TX;
  P.version = 1;

  const D = () => SW.Data || {};
  const arr = v => (Array.isArray(v) ? v : []);
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

  function item(id) { const m = D().itemMap || {}; return m[id] || null; }
  function items() { return arr(D().items); }
  function progressionData() { return D().progression || {}; }
  function sets() { return arr(progressionData().sets); }
  function stations() { return progressionData().stations || {}; }
  function combos() { return arr(progressionData().combos); }
  function phases() { return progressionData().enemyPhases || {}; }
  P.sets = sets; P.stations = stations; P.combos = combos;

  function addFx(dst, src) {
    if (!src || typeof src !== 'object') return dst;
    for (const k in src) { const v = Number(src[k]); if (isFinite(v)) dst[k] = (dst[k] || 0) + v; }
    return dst;
  }
  function clone(o) { const c = {}; for (const k in (o || {})) c[k] = o[k]; return c; }
  function equippedIds(equipped) {
    if (Array.isArray(equipped)) return equipped.filter(id => typeof id === 'string' && !!item(id));
    const out = [];
    if (equipped && typeof equipped === 'object') for (const slot in equipped) { const id = equipped[slot]; if (typeof id === 'string' && item(id)) out.push(id); }
    return out;
  }
  P.equippedIds = equippedIds;

  P.setOf = function (id) {
    for (const s of sets()) if (arr(s.items).indexOf(id) >= 0) return s.id;
    const d = item(id);
    return d && d.set ? d.set : null;
  };

  // Set-Boni: Schwellen (2/4 Teile) aus data/progression.json. Rueckgabe enthaelt
  // die Anzahl je Set, die erreichten Stufen und alle Boni als Summe.
  P.setBonus = function (equipped) {
    const ids = equippedIds(equipped), counts = {}, tiers = [], fx = {};
    for (const s of sets()) {
      const n = ids.filter(id => arr(s.items).indexOf(id) >= 0).length;
      if (!n) continue;
      counts[s.id] = n;
      const keys = Object.keys(s.bonus || {}).map(Number).filter(v => isFinite(v)).sort((a, b) => a - b);
      for (const t of keys) if (n >= t) { addFx(fx, s.bonus[t] || s.bonus[String(t)]); tiers.push({ set: s.id, pieces: t, fx: clone(s.bonus[t] || s.bonus[String(t)]) }); }
    }
    return { counts: counts, tiers: tiers, fx: fx };
  };

  // Summe aller Ausruestungswerte eines Slots-Objekts {main:'id',...}.
  // levels: {itemId: stufe} oder {slot: stufe} fuer die Schmiedeverbesserungen.
  P.statsOf = function (equipment, levels) {
    const eq = (equipment && typeof equipment === 'object' && !Array.isArray(equipment)) ? equipment : {};
    const upFx = D().upFx || { atk: .05, def: .25, rdmg: 1 };
    const fx = {}, ids = [];
    for (const slot in eq) {
      const id = eq[slot], d = item(id); if (!d) continue;
      ids.push(id);
      addFx(fx, d.fx);
      const lv = Math.max(0, Math.floor(num(levels && (levels[id] !== undefined ? levels[id] : levels[slot]), 0)));
      if (!lv) continue;
      if (d.slot === 'ranged') addFx(fx, { rdmg: (upFx.rdmg || 1) * lv });
      else if (d.type === 'weapon') addFx(fx, { atk: (upFx.atk || .05) * lv });
      else if (d.type === 'armor') addFx(fx, { def: (upFx.def || .25) * lv });
    }
    const set = P.setBonus(ids);
    addFx(fx, set.fx);
    return { fx: fx, ids: ids, sets: set };
  };

  const WEIGHT = { atk: 120, def: 4, hp: .6, crit: 2.2, rec: -60, dodge: -20, ambush: 30, parry: 400, counter: 25, kiCost: 80, kiRegen: 40, critDmg: 30, rdmg: 3, rwind: -10, rrec: -10 };
  P.score = function (id) {
    const d = item(id);
    if (!d) return 0;
    let s = 0;
    for (const k in (d.fx || {})) s += num(WEIGHT[k], 0) * num(d.fx[k], 0);
    return Math.round(s * 100) / 100;
  };

  // Vergleich fuer das Inventar. delta = Werte von b minus Werte von a:
  // positiv heisst, b ist die bessere Wahl.
  P.compare = function (a, b) {
    const A = item(a), B = item(b), delta = {};
    if (!A || !B) return { winner: 'equal', a: P.score(a), b: P.score(b), delta: delta };
    for (const k in (A.fx || {})) delta[k] = num(delta[k], 0) - num(A.fx[k], 0);
    for (const k in (B.fx || {})) delta[k] = num(delta[k], 0) + num(B.fx[k], 0);
    const sa = P.score(a), sb = P.score(b);
    return { winner: sa > sb ? 'a' : sa < sb ? 'b' : 'equal', a: sa, b: sb, delta: delta };
  };

  function upMax() {
    const b = D().balance || {};
    if (typeof D().upMax === 'number') return D().upMax;
    const ed = b.edition || 'lite';
    return num(b.upgradeMax && b.upgradeMax[ed], 3);
  }
  P.upgradeMax = upMax;

  P.canUpgrade = function (id, level) {
    const d = item(id);
    if (!d || (d.type !== 'weapon' && d.type !== 'armor')) return false;
    return Math.max(0, Math.floor(num(level, 0))) < upMax();
  };

  P.upgradeCost = function (id, level) {
    const d = item(id);
    if (!d || !P.canUpgrade(id, level)) return null;
    const l = Math.max(0, Math.floor(num(level, 0)));
    if (typeof D().upCost === 'function') return D().upCost(id, l);
    const b = D().balance || {}, ed = b.edition || 'lite';
    const factor = num(b.priceFactor && b.priceFactor[ed], 1);
    const rank = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 }[d.rar] || 0;
    return { coins: Math.round(50 * (l + 1) * (1 + rank * .5) * factor), iron: l + 1 };
  };

  // Werkstatt: Rezept oder Item -> Station. Rezeptangaben gewinnen.
  P.stationFor = function (recipe) {
    let r = null, d = null;
    if (typeof recipe === 'string') { r = arr(D().recipes).find(x => x.id === recipe) || null; if (!r) d = item(recipe); }
    else if (recipe && typeof recipe === 'object') { r = recipe; d = item(recipe.id); }
    const st = stations();
    if (r && r.station && st[r.station]) return r.station;
    if (!d) return null;
    if (d.type === 'weapon') return st.smithy ? 'smithy' : null;
    if (d.type === 'res') return st.herbalist ? 'herbalist' : null;
    if (d.type === 'armor') {
      if (d.slot === 'armor' && st.armorer) return 'armorer';
      return st.smithy ? 'smithy' : null;
    }
    return null;
  };
  P.recipesFor = function (station) {
    return arr(D().recipes).filter(r => P.stationFor(r) === station);
  };

  P.parry = function () {
    const p = progressionData().parry || {};
    return { window: num(p.window, .22), perfect: num(p.perfect, .09), counterMul: num(p.counterMul, 1.6) };
  };

  // Kombo-Erkennung: die laengste Definition, die am Ende der Eingabekette passt.
  P.comboFor = function (chain) {
    const c = Array.isArray(chain) ? chain.map(String) : String(chain || '').split(/[\s,>\-]+/).filter(Boolean);
    let best = null;
    for (const combo of combos()) {
      const k = arr(combo.chain);
      if (!k.length || k.length > c.length) continue;
      let ok = true;
      for (let i = 0; i < k.length; i++) if (c[c.length - k.length + i] !== k[i]) { ok = false; break; }
      if (ok && (!best || k.length > best.chain.length)) best = combo;
    }
    return best;
  };

  // Gegnerphase nach Lebensanteil: Phasen sind absteigend nach "at" sortiert.
  P.hasPhase = function (kind) { return !!phases()[kind]; };

  P.phaseFor = function (kind, ratio) {
    const table = phases(), list = arr(table[kind] || table.default);
    const r = Math.max(0, Math.min(1, num(ratio, 1)));
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (r <= num(p.at, 1)) return Object.assign({ index: i, phase: p, count: list.length }, p);
    }
    return { index: -1, phase: null, count: list.length };
  };

  P.snapshot = function () {
    return { version: P.version, sets: sets().length, combos: combos().length, stations: Object.keys(stations()).length, skills: arr(D().skills).length };
  };
})();
