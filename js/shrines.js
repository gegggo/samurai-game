'use strict';
// Schreine, Aktivierung, Schnellreise (Phase 5a). Namensraum SW.Shrines.
// Ablauf: Schrein in Sichtweite = entdeckt (auf Karte sichtbar, kein Reiseziel). Am Schrein beten = erweckt (Reiseziel, gespeichert).
// Schnellreise: über die Karte im Menü, nur zu erweckten Schreinen, nicht im Kampf.
SW.Shrines = (function () {
  const D = SW.Data, W = SW.World, S = { list: [], found: new Set(), on: new Set(), RANGE: 2.3, SEE: 14, XP: 20 };

  function free(x, y) {
    for (let r = 0; r < 40; r++) {
      const n = r ? r * 8 : 1;
      for (let a = 0; a < n; a++) {
        const g = a / n * 6.2832, px = Math.floor(x + Math.cos(g) * r), py = Math.floor(y + Math.sin(g) * r);
        if (!W.solid(px, py) && !W.solid(px + 1, py) && !W.solid(px, py + 1) && !W.solid(px - 1, py) && !W.solid(px, py - 1)) return { x: px + .5, y: py + .5 };
      }
    }
    return { x, y };
  }
  D.shrines.forEach(d => { const p = free(d.x, d.y); S.list.push({ id: d.id, x: p.x, y: p.y }); });

  // Regionale Schreine: jede Region erhält insgesamt fünf. Plätze werden auf
  // begehbarem Terrain gesucht und mit Mindestabstand zu vorhandenen Schreinen gewählt.
  S.expand = function () {
    if (S.expanded) return 0;
    S.expanded = true;
    const counts = Array(W.CEN.length).fill(0); // alle Layout-Regionen, auch die Aussenlappen
    // Drei Regionen erhalten bewusst weniger Schreine, weil dort das begehbare
    // Terrain fuer fuenf Standorte zu eng ist: Region 9 = 3, Regionen 17/22 = 4.
    const targetForRegion = reg => reg === 9 ? 3 : (reg === 17 || reg === 22 ? 4 : 5);
    D.shrines.forEach(d => { const r = W.regionAt(d.x, d.y); if (r >= 0 && r < counts.length) counts[r]++; });
    let added = 0;
    // Der 220er-Mindestabstand gilt fuer neu platzierte Schreine untereinander.
    // Bestehende feste Schreine sind landmarks und sollen die regionale Erweiterung nicht blockieren.
    const placed = D.shrines.filter(d => d.generated).map(d => ({ x: d.x, y: d.y }));
    for (let reg = 0; reg < counts.length; reg++) {
      const center = W.CEN[reg];
      const target = targetForRegion(reg);
      if (!center || counts[reg] >= target) continue;
      const candidates = [], cx = center[0], cy = center[1];
      // Die bisherigen 1.050 Einheiten decken die Randbereiche mehrerer
      // Regionen nicht ab. Die Suche bleibt auf die jeweilige Region begrenzt,
      // wird bis 3.200 Einheiten erweitert. Ein 64er-Raster begrenzt die Startlast.
      const searchRadius = 3200, searchStep = 32;
      for (let y = Math.floor((cy - searchRadius) / searchStep) * searchStep; y <= cy + searchRadius; y += searchStep) {
        for (let x = Math.floor((cx - searchRadius) / searchStep) * searchStep; x <= cx + searchRadius; x += searchStep) {
          const radius = Math.hypot(x - cx, y - cy);
          if (radius < 150 || radius > searchRadius) continue;
          // regionAt prueft die echte Layout-Zugehoerigkeit. terrainRegionAt mischt
          // an Regionsraendern absichtlich Nachbarbiome (60/40) und wuerde
          // dort gueltige, begehbare Flaechen faelschlich ausschliessen.
          if (W.regionAt(x, y) !== reg) continue;
          if (W.regionAt(x - 36, y) !== reg || W.regionAt(x + 36, y) !== reg ||
              W.regionAt(x, y - 36) !== reg || W.regionAt(x, y + 36) !== reg) continue;
          if (W.solid(x, y) || W.solid(x + 1, y) || W.solid(x - 1, y) ||
              W.solid(x, y + 1) || W.solid(x, y - 1)) continue;
          candidates.push({ x, y, radius });
        }
      }
      while (counts[reg] < target && candidates.length) {
        let best = -1, bestScore = -Infinity;
        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          let nearest = Infinity;
          for (const d of placed) nearest = Math.min(nearest, Math.hypot(c.x - d.x, c.y - d.y));
          if (nearest < 220) continue;
          const jitter = ((c.x * 17 + c.y * 31 + reg * 13) % 23) / 23;
          const score = nearest - Math.abs(c.radius - 560) * .12 + jitter;
          if (score > bestScore) { bestScore = score; best = i; }
        }
        if (best < 0) break;
        const c = candidates.splice(best, 1)[0], n = counts[reg] + 1;
        const id = 'r' + reg + '_' + n;
        const tier = reg < 4 ? 1 : reg < 12 ? 2 : 3;
        D.shrines.push({ id, x: c.x, y: c.y, ed: 'lite', tier, generated: true });
        const enRegion = SW.TEXT.en['reg_' + reg] || ('Region ' + reg);
        const deRegion = (SW.TEXT.de || {})['reg_' + reg] || ('Region ' + reg);
        SW.TEXT.en['shr_' + id] = enRegion + ' Shrine ' + n;
        SW.TEXT.de['shr_' + id] = deRegion + '-Schrein ' + n;
        const p = free(c.x, c.y);
        S.list.push({ id, x: p.x, y: p.y });
        counts[reg]++; added++;
        placed.push({ x: c.x, y: c.y });
        for (let i = candidates.length - 1; i >= 0; i--) {
          if (Math.hypot(candidates[i].x - c.x, candidates[i].y - c.y) < 220) candidates.splice(i, 1);
        }
      }
    }
    S.expansionReport = { added, counts };
    return added;
  };

  S.get = id => S.list.find(s => s.id === id) || null;
  S.name = id => SW.t('shr_' + id);

  // ---- Stufen, Segen, Opfergaben, Legenden --------------------------------
  // Jeder Schrein hat eine Stufe (1 Wegschrein, 2 grosser Schrein, 3 Tempelschrein).
  // Beten erweckt ihn; in seiner Naehe schenkt er danach fuer einige Minuten einen Segen.
  // Opfergaben (Beere, Kraut oder Muenzen) erhoehen dauerhaft die maximale Ausdauer.
  const BLESS = { swift: 1, stone: 1, eye: 1, bounty: 1 }; // nur die Namen, Werte unten
  const BLESS_IDS = ['swift', 'stone', 'eye', 'bounty'];
  S.BLESSINGS = BLESS_IDS.slice();
  S.ble = null;                       // { id, end (ms), tier }
  S.offers = {};                      // Schrein-ID -> Anzahl Opfergaben (0..OFFER_MAX)
  S.cool = {};                        // Schrein-ID -> ms, bis der naechste Segen moeglich ist
  const OFFER_MAX = 5, BLESS_R = 3.5, BLESS_CD = 300000;
  const nowMs = () => Date.now();
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

  S.tier = function (id) {
    const s = S.get(id);
    const d = s ? D.shrines.find(x => x.id === id) : null;
    if (d && d.tier) return Math.max(1, Math.min(3, d.tier));
    if (!s) return 1;
    const r = W.regionAt(s.x, s.y);
    return r < 4 ? 1 : r < 12 ? 2 : 3;
  };
  S.tierLabel = id => SW.t('shrine_tier_' + S.tier(id));
  S.label = id => S.name(id) + ' · ' + S.tierLabel(id);

  // Segen lesen: neutrale Werte, solange keiner laeuft. Verfaellt von selbst.
  S.blessing = function () {
    const out = { id: null, left: 0, move: 1, dmgTaken: 1, crit: 1, berry: 1, tier: 0 };
    const b = S.ble;
    if (!b || !BLESS[b.id]) return out;
    const left = (b.end - nowMs()) / 1000;
    if (left <= 0) { S.ble = null; return out; }
    const t = Math.max(1, Math.min(3, b.tier || 1));
    out.id = b.id; out.left = left; out.tier = t;
    if (b.id === 'swift') out.move = 1.15 + .05 * t;
    else if (b.id === 'stone') out.dmgTaken = Math.max(.6, .85 - .05 * t);
    else if (b.id === 'eye') out.crit = 1.1 + .05 * t;
    else if (b.id === 'bounty') out.berry = 1.5 + .25 * t;
    return out;
  };
  S.blessingName = () => SW.t('bles_' + (S.ble ? S.ble.id : 'none'));

  function grant(id, kind) {
    const tier = S.tier(id);
    const k = BLESS[kind] ? kind : BLESS_IDS[hash(id) % BLESS_IDS.length];
    const dur = 120 + (tier - 1) * 60;
    S.ble = { id: k, end: nowMs() + dur * 1000, tier };
    S.cool[id] = nowMs() + BLESS_CD;
    if (SW.UI) SW.UI.banner(SW.t('shrine_bless', SW.t('bles_' + k)) + ' · ' + Math.round(dur / 60) + ' min');
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    return { id: k, dur, tier };
  }
  // Segen an einem erweckten Schrein abholen (Abklingzeit je Schrein).
  S.bless = function (id, kind) {
    if (!S.get(id) || !S.on.has(id)) return false;
    if (S.ble && nowMs() < S.ble.end) return false;          // nicht ueberlagern
    if ((S.cool[id] || 0) > nowMs()) return false;
    return grant(id, kind);
  };

  // Legende des Schreins: pro Region eine kurze Zeile, einmal gezeigt.
  S.loreSeen = new Set();
  S.lore = function (id) {
    const s = S.get(id); if (!s) return '';
    const r = Math.max(0, W.regionAt(s.x, s.y));
    return SW.t('shrine_lore_' + (r % 6 + 1));
  };
  function loreShow(id) {
    if (S.loreSeen.has(id)) return;
    S.loreSeen.add(id);
    const line = S.lore(id);
    if (!line || line.indexOf('shrine_lore_') === 0) return;
    if (SW.UI && typeof setTimeout === 'function') setTimeout(() => { if (SW.UI) SW.UI.banner(line); }, 1500);
    if (SW.Save && SW.Save.touch) SW.Save.touch();
  }

  // Opfergabe: Beere, Kraut oder 25 Muenzen geben dauerhaft +2 maximale Ausdauer.
  S.offer = function (id) {
    const s = S.get(id);
    if (!s || !S.on.has(id)) return { ok: false, why: 'dormant' };
    const n = S.offers[id] || 0;
    if (n >= OFFER_MAX) return { ok: false, why: 'max' };
    const I = SW.Inv, P = SW.Player;
    if (!I || !P) return { ok: false, why: 'none' };
    let used = null;
    if (I.remove && (I.bag.berry || 0) > 0 && I.remove('berry', 1)) used = 'berry';
    else if (I.remove && (I.bag.herb || 0) > 0 && I.remove('herb', 1)) used = 'herb';
    else if (I.coins >= 25) { I.coins -= 25; used = 'coins'; }
    if (!used) return { ok: false, why: 'empty' };
    S.offers[id] = n + 1;
    P.maxStamina += 2; P.stamina = Math.min(P.maxStamina, P.stamina + 2);
    if (SW.UI) SW.UI.banner(SW.t('shrine_offer', S.name(id)) + ' +2 ' + SW.t('hud_ki'));
    if (SW.Audio) SW.Audio.play('shrine');
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    return { ok: true, used, max: P.maxStamina, step: n + 1 };
  };
  S.isOn = id => S.on.has(id);
  S.isFound = id => S.found.has(id);
  S.near = function (p) {
    let best = null, bd = S.RANGE;
    S.list.forEach(s => { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = s; } });
    return best;
  };
  // Entdeckung: jeden Frame billig prüfen
  S.check = function (p) {
    for (let i = 0; i < S.list.length; i++) {
      const s = S.list[i];
      if (!S.found.has(s.id) && Math.hypot(s.x - p.x, s.y - p.y) < S.SEE) {
        S.found.add(s.id); if (SW.UI) SW.UI.banner(SW.t('shrine_found', S.name(s.id))); SW.Save.touch();
      }
      // Erweckte Schreine segnen, wer ihnen nahe kommt (Abklingzeit in S.bless).
      if (S.on.has(s.id) && !S.ble && !(S.THROTTLE && (S.THROTTLE % 8))) {
        if (Math.hypot(s.x - p.x, s.y - p.y) < BLESS_R) S.bless(s.id);
      }
    }
    S.THROTTLE = (S.THROTTLE || 0) + 1;
  };
  S.activate = function (id) {
    if (!S.get(id) || S.on.has(id)) return false;
    S.found.add(id); S.on.add(id);
    if (SW.Audio) SW.Audio.play('shrine');
    const m = SW.Char.addXp(S.XP);
    if (SW.UI) SW.UI.banner(SW.t('shrine_on', S.name(id)) + (m.length ? ' ' + m.join(' ') : ''));
    grant(id);            // der erste Segen kommt mit dem Erwachen
    loreShow(id);
    SW.Save.touch(); return true;
  };
  // Beten am Schrein: erweckt ihn beim ersten Mal, danach gibt es den Segen erneut.
  S.pray = function (id, kind) {
    if (!S.get(id)) return false;
    if (!S.on.has(id)) return S.activate(id);
    return !!S.bless(id, kind);
  };
  // Erstes Beten erweckt den Schrein. Danach ist nur noch das Betreten möglich.
  S.interact = function (s) {
    if (!s || SW.paused || SW.Combat.active) return false;
    if (!S.on.has(s.id)) return S.pray(s.id);
    if (SW.Trials && SW.Trials.can(s.id)) return SW.Trials.enter(s.id);
    return !!S.pray(s.id);
  };
  // Schnellreise ist sowohl in Arena-Kämpfen als auch in laufenden Weltkämpfen gesperrt.
  S.canTravel = id => !!(S.get(id) && S.on.has(id) && !SW.Combat.active && !(SW.WCombat && SW.WCombat.active));
  S.travel = function (id) {
    if (!S.canTravel(id)) return false;
    const s = S.get(id), p = SW.Player;
    // Ankunft knapp südlich des Schreins, sonst am Schrein selbst
    const a = [[0, 1.4], [1.4, 0], [-1.4, 0], [0, -1.4], [0, 0]].find(o => !W.solid(Math.floor(s.x + o[0]), Math.floor(s.y + o[1])));
    p.x = s.x + a[0]; p.y = s.y + a[1]; p.moving = false;
    if (SW.cam) { SW.cam.x = p.x; SW.cam.y = p.y; }
    if (SW.UI) SW.UI.banner(SW.t('shrine_travel', S.name(id)));
    SW.Save.touch(); return true;
  };
  S.dump = () => ({
    found: [...S.found], on: [...S.on],
    // Segen als Restsekunden speichern, damit er einen Neustart ueberlebt.
    bless: S.ble ? { id: S.ble.id, left: Math.max(0, (S.ble.end - nowMs()) / 1000), tier: S.ble.tier } : null,
    offers: Object.assign({}, S.offers), lore: [...S.loreSeen]
  });
  S.load = function (d) {
    if (!d) return;
    const ok = id => typeof id === 'string' && !!S.get(id);
    (Array.isArray(d.found) ? d.found : []).filter(ok).forEach(id => S.found.add(id));
    (Array.isArray(d.on) ? d.on : []).filter(ok).forEach(id => { S.on.add(id); S.found.add(id); });
    (Array.isArray(d.lore) ? d.lore : []).filter(ok).forEach(id => S.loreSeen.add(id));
    if (d.offers && typeof d.offers === 'object') {
      Object.keys(d.offers).forEach(id => { if (ok(id)) S.offers[id] = Math.max(0, Math.min(OFFER_MAX, Math.floor(+d.offers[id]) || 0)); });
    }
    const b = d.bless;
    if (b && BLESS[b.id] && (+b.left) > 0) S.ble = { id: b.id, end: nowMs() + Math.min(1800, +b.left) * 1000, tier: Math.max(1, Math.min(3, +b.tier || 1)) };
  };
  return S;
})();
