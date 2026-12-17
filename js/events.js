'use strict';
// Dynamische Weltereignisse (Phase 7): Ueberfall, Patrouille, Reisender, Streit,
// verlassenes Lager, Zufallsbegegnung. Ein Ereignis ist ein Punkt in der Naehe des
// Spielers mit Text und kleiner Belohnung; es startet keinen Kampf und aendert keine
// Gegner. Daten: data/events.json. Eine Art tritt je Spieltag hoechstens einmal auf.
SW.Events = (function () {
  const E = { cur: null, seen: {}, kinds: [], timer: 4, count: 0, lastDay: -1 };
  const TAU = 6.2832;
  const data = () => (SW.Data && SW.Data.events) || { kinds: [] };
  const day = () => (SW.Time && Number.isFinite(SW.Time.day)) ? SW.Time.day : 0;
  const hour = () => (SW.Time && Number.isFinite(SW.Time.h)) ? SW.Time.h : 12;
  const W = () => SW.World;
  const hash = (a, b, c) => {
    let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };
  const isLand = (x, y) => {
    const w = W();
    if (!w) return false;
    const T = w.T || {}, t = w.t(Math.floor(x), Math.floor(y));
    if (t === T.WATER || t === T.DEEP || t === T.SEA || t === T.LAVA || t === T.ROCK || t === T.WALL || t === T.BRIDGE) return false;
    return !w.solid(Math.floor(x), Math.floor(y));
  };
  function hourIn(k, h) {
    const a = k.hours ? k.hours[0] : 0, b = k.hours ? k.hours[1] : 24;
    if (b >= 24) return h >= a || h < (b - 24);
    return h >= a && h < b;
  }
  function init() {
    E.kinds = (data().kinds || []).filter(k => k && k.id && k.textKey);
    return E.kinds.length;
  }
  init();

  function freeSpot(x, y) {
    for (let r = 0; r <= 10; r++) {
      const n = r ? r * 6 : 1;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (isLand(px, py) && isLand(px + .7, py) && isLand(px, py + .7)) return { x: px, y: py };
      }
    }
    return null;
  }
  function npcsAt(k, x, y) {
    const list = (SW.Data && SW.Data.npcs) || (SW.Data && SW.Data.world && SW.Data.world.npcs) || [];
    const roles = k.roles || [], out = [];
    for (const n of list) {
      if (!n || roles.length && roles.indexOf(n.role) < 0) continue;
      const dx = (n.x || 0) - x, dy = (n.y || 0) - y;
      if (dx * dx + dy * dy > 400) continue;
      out.push(n.id);
      if (out.length >= 3) break;
    }
    return out;
  }
  function pickKind(reg, h, d) {
    let total = 0;
    const ok = [];
    for (const k of E.kinds) {
      if ((k.regions || []).indexOf(reg) < 0) continue;
      if (!hourIn(k, h)) continue;
      if (E.seen[k.id] === d) continue;
      const w = Math.max(1, k.weight || 1);
      ok.push({ k: k, w: w }); total += w;
    }
    if (!ok.length) return null;
    let r = hash(d, reg + 3, Math.floor(h * 4) + 19) * total;
    for (const o of ok) { r -= o.w; if (r <= 0) return o.k; }
    return ok[ok.length - 1].k;
  }
  // 0.99.62 (Phase 8): Der Haendler auf der Strasse ist ein echter NPC in der
  // Welt (gleiche Liste SW.Shop.npcs wie alle anderen, 2D + 3D + Dialog + Laden).
  // Der Hinweis erscheint nur, wenn der NPC wirklich gesetzt werden konnte.
  function spawnMerchant(x, y) {
    if (!SW.Shop || !Array.isArray(SW.Shop.npcs)) return null;
    let m = SW.Shop.npcs.find(n => n && n.id === 'ev_merchant');
    if (!m) {
      m = { id: 'ev_merchant', role: 'general', x: x, y: y, hx: x, hy: y, robe: '#8a5a2a', hat: '#5a3a1a', ev: true, rad: .3 };
      SW.Shop.npcs.push(m);
    } else { m.x = x; m.y = y; m.hx = x; m.hy = y; m.in = false; }
    return m;
  }
  function removeMerchant() {
    if (!SW.Shop || !Array.isArray(SW.Shop.npcs)) return;
    const i = SW.Shop.npcs.findIndex(n => n && n.id === 'ev_merchant');
    if (i >= 0) SW.Shop.npcs.splice(i, 1);
  }
  function make(k, x, y, d) {
    const spot = freeSpot(x, y);
    if (!spot) return null;
    if (k.kind === 'merchant_travel' && !spawnMerchant(spot.x, spot.y)) return null;
    if (SW.Quests && SW.Quests.noteEvent) { try { SW.Quests.noteEvent(k.id); } catch (e) { /* optional */ } }
    const id = k.kind + ':' + d + ':' + (E.count++);
    E.cur = {
      id: id, kind: k.kind, defId: k.id, x: spot.x, y: spot.y,
      textKey: k.textKey, npcIds: npcsAt(k, spot.x, spot.y),
      ttl: k.ttl || 34, t: 0, day: d, reward: k.reward || null
    };
    E.seen[k.id] = d;
    if (SW.Audio) { try { SW.Audio.play('interact'); } catch (e) { /* Ton optional */ } }
    if (SW.UI && SW.UI.banner) { try { SW.UI.banner(SW.t(k.textKey)); } catch (e) { /* Banner optional */ } }
    return E.cur;
  }
  // Ereignis an einer Stelle ausloesen (auch fuer Tests und geskriptete Szenen).
  E.trigger = function (defId, x, y) {
    if (!E.kinds.length) init();
    const k = E.kinds.filter(q => q.id === defId)[0];
    const d = day();
    if (E.lastDay !== d) { E.lastDay = d; E.seen = {}; }
    if (!k || E.cur) return null;
    if (E.seen[k.id] === d) return null;
    if (!hourIn(k, hour())) return null;
    return make(k, +x || 0, +y || 0, d);
  };
  E.tick = function (dt, player) {
    if (!E.kinds.length) init();
    if (SW.paused || (SW.Combat && SW.Combat.active) || (SW.Trials && SW.Trials.active)) return;
    dt = Math.max(0, Math.min(.5, +dt || 0));
    const d = day();
    if (d !== E.lastDay) { E.lastDay = d; E.seen = {}; }
    if (E.cur) {
      E.cur.t += dt; E.cur.ttl -= dt;
      if (E.cur.ttl <= 0) E.resolve(E.cur.id);
      return;
    }
    if (!player) return;
    E.timer -= dt;
    if (E.timer > 0) return;
    E.timer = (data().scanSeconds || 9) + hash(d, Math.floor(player.x), Math.floor(player.y)) * 6;
    const w = W();
    if (!w || !w.regionAt) return;
    const reg = w.regionAt(Math.floor(player.x), Math.floor(player.y));
    const k = pickKind(reg, hour(), d);
    if (!k) return;
    const a = hash(d, Math.floor(player.x), Math.floor(player.y) + 7) * TAU;
    const dist = (k.minDist || 8) + hash(d, Math.floor(player.y), 13) * Math.max(1, (k.maxDist || 14) - (k.minDist || 8));
    make(k, player.x + Math.cos(a) * dist, player.y + Math.sin(a) * dist, d);
  };
  E.active = function () { return E.cur; };
  E.resolve = function (id) {
    const c = E.cur;
    if (!c || (id && id !== c.id)) return { ok: false, reason: 'none' };
    let got = null;
    if (c.reward) {
      if (c.reward.coins && SW.Inv) { SW.Inv.coins = (SW.Inv.coins || 0) + c.reward.coins; got = { coins: c.reward.coins }; }
      else if (c.reward.item && SW.Inv && SW.Inv.add) { if (SW.Inv.add(c.reward.item, c.reward.n || 1)) got = { item: c.reward.item, n: c.reward.n || 1 }; }
      if (got && SW.Save && SW.Save.touch) SW.Save.touch();
    }
    E.cur = null;
    removeMerchant();
    E.timer = Math.max(E.timer, 6);
    if (SW.Audio) { try { SW.Audio.play(got ? 'coin' : 'interact'); } catch (e) { /* Ton optional */ } }
    return { ok: true, reward: got };
  };
  E.reset = function () { E.cur = null; removeMerchant(); E.seen = {}; E.timer = 4; E.count = 0; E.lastDay = -1; init(); return true; };
  E.dump = function () {
    return { v: 1, day: E.lastDay, seen: Object.assign({}, E.seen), cur: E.cur ? Object.assign({}, E.cur) : null };
  };
  E.load = function (d) {
    if (!d || typeof d !== 'object') return false;
    E.seen = d.seen && typeof d.seen === 'object' ? Object.assign({}, d.seen) : {};
    E.lastDay = Number.isFinite(d.day) ? d.day : -1;
    const c = d.cur;
    E.cur = c && c.id && c.kind && Number.isFinite(c.x) && Number.isFinite(c.y)
      ? { id: c.id, kind: c.kind, defId: c.defId || '', x: c.x, y: c.y, textKey: c.textKey || 'ev_random_encounter',
        npcIds: Array.isArray(c.npcIds) ? c.npcIds.slice(0, 3) : [], ttl: Number.isFinite(c.ttl) ? Math.max(1, c.ttl) : 20, t: 0, day: c.day, reward: c.reward || null }
      : null;
    if (E.cur && E.cur.kind === 'merchant_travel') {
      if (!spawnMerchant(E.cur.x, E.cur.y)) { E.cur = null; }
    } else removeMerchant();
    return true;
  };
  E.debug = function () { return { kinds: E.kinds.length, cur: E.cur ? E.cur.kind : null, seen: Object.keys(E.seen).length, timer: Math.round(E.timer * 10) / 10 }; };

  // ---- Anzeige ----------------------------------------------------------
  E.draw2d = function (c, cam, u, w, h) {
    if (!c || !E.cur || !cam || !(u > 0)) return;
    const e = E.cur, sx = w * .5 + (e.x - cam.x) * u, sy = h * .5 + (e.y - cam.y) * u;
    if (sx < -80 || sy < -80 || sx > w + 80 || sy > h + 80) return;
    const pulse = .5 + .5 * Math.sin(e.t * 2.4), r = u * (.7 + pulse * .25);
    c.save();
    c.strokeStyle = 'rgba(255,226,122,' + (.35 + pulse * .4) + ')';
    c.lineWidth = Math.max(1.5, u * .06);
    c.beginPath(); c.ellipse(sx, sy, r, r * .45, 0, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(255,226,122,.18)'; c.fill();
    c.fillStyle = '#ffe27a'; c.font = '700 ' + Math.max(10, Math.round(u * .5)) + 'px sans-serif'; c.textAlign = 'center';
    c.fillText('!', sx, sy - u * .55);
    c.font = Math.max(9, Math.round(u * .3)) + 'px sans-serif';
    c.lineWidth = Math.max(2, u * .08); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineJoin = 'round';
    const label = SW.t(e.textKey);
    c.strokeText(label, sx, sy - u * 1.05); c.fillText(label, sx, sy - u * 1.05);
    c.restore();
  };

  // ---- Texte ------------------------------------------------------------
  if (typeof SW !== 'undefined' && SW.TEXT) {
    const en = SW.TEXT.en || (SW.TEXT.en = {}), de = SW.TEXT.de || (SW.TEXT.de = {});
    Object.assign(en, {
      ev_bandit_ambush: 'Bandits in the area', ev_guard_patrol: 'A patrol passes by',
      ev_merchant_travel: 'A merchant on the road', ev_lost_traveller: 'A lost traveller',
      ev_npc_quarrel: 'Voices in dispute', ev_abandoned_camp: 'An abandoned camp',
      ev_random_encounter: 'A ronin watches you'
    });
    Object.assign(de, {
      ev_bandit_ambush: 'Banditen in der Naehe', ev_guard_patrol: 'Eine Patrouille zieht vorbei',
      ev_merchant_travel: 'Ein Haendler auf dem Weg', ev_lost_traveller: 'Ein verirrter Reisender',
      ev_npc_quarrel: 'Stimmen im Streit', ev_abandoned_camp: 'Ein verlassenes Lager',
      ev_random_encounter: 'Ein Ronin beobachtet dich'
    });
  }
  return E;
})();
