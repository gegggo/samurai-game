'use strict';
// Bodenbeute (0.99.58): Waffen und Ruestung fallen sichtbar in die Welt und
// werden erst durch Aufheben ins Inventar gelegt. Normale Belohnungen (XP,
// Muenzen, Material, Verbrauch, Questgegenstaende) vergibt weiterhin das
// bestehende Belohnungssystem direkt. Kein Three.js-Zwang: 2D zeichnet direkt,
// 3D nutzt nur einen Marker im vorhandenen Overlay.
SW.Loot = (function () {
  const L = { drops: [] };
  const T = (k, n) => SW.t(k, n);
  let seq = 0, pending = [];
  const copy = d => ({ id: d.id, item: d.item, x: d.x, y: d.y, scope: d.scope, boss: !!d.boss });
  const itemDef = id => (SW.Data && SW.Data.itemMap ? SW.Data.itemMap[id] : null);
  const validId = id => typeof id === 'string' && /^[a-z0-9_]{1,64}$/.test(id);
  const validScope = s => typeof s === 'string' && /^(world|dungeon:[a-z0-9_]{1,48}:[a-z0-9_]{1,48})$/.test(s);

  L.isGear = function (id) {
    const d = itemDef(id);
    return !!(d && (d.type === 'weapon' || d.type === 'armor'));
  };
  L.label = function (id) {
    return SW.Inv && SW.Inv.name ? SW.Inv.name(id) : T('it_' + id);
  };
  function uid() {
    let id;
    do { seq++; id = 'loot_' + seq.toString(36) + '_' + Date.now().toString(36); } while (L.drops.some(d => d.id === id));
    return id;
  }

  // ---- Sichere Plaetze in der Welt --------------------------------------
  function worldFree(x, y) {
    const W = SW.World; if (!W) return false;
    if (W.WIDTH && (x < 1.2 || y < 1.2 || x > W.WIDTH - 2.2 || y > W.HEIGHT - 2.2)) return false;
    const tx = Math.floor(x), ty = Math.floor(y), TT = W.T || {};
    if (W.t && [TT.WATER, TT.DEEP, TT.SEA, TT.LAVA].some(v => v !== undefined && W.t(tx, ty) === v)) return false;
    if (W.solid && W.solid(tx, ty)) return false;
    if (W.solidAt && W.solidAt(x, y)) return false;
    return true;
  }
  function nearestFree(x, y) {
    const W = SW.World;
    if (!W || worldFree(x, y)) return { x: x, y: y };
    const cx = Math.floor(x) + .5, cy = Math.floor(y) + .5;
    for (let r = 1; r <= 16; r++) {
      for (let a = 0; a < 16; a++) {
        const g = a / 16 * Math.PI * 2, px = cx + Math.cos(g) * r, py = cy + Math.sin(g) * r;
        if (worldFree(px, py)) return { x: px, y: py };
      }
    }
    if (W.spawn) return { x: W.spawn.x, y: W.spawn.y };
    return { x: cx, y: cy };
  }

  // ---- Erzeugen / Ablegen ------------------------------------------------
  L.spawn = function (item, x, y, opts) {
    opts = opts || {};
    if (!L.isGear(item)) return null;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const d = itemDef(item), scope = opts.scope || 'world';
    if (!validScope(scope)) return null;
    // Einzigartige Waffen nie doppelt: weder im Beutel noch als zweite Bodenbeute.
    if (d.type === 'weapon' && ((SW.Inv && SW.Inv.owned && SW.Inv.owned(item)) || L.drops.some(q => q.item === item))) return null;
    let px = x, py = y;
    if (scope === 'world') { const p = nearestFree(x, y); px = p.x; py = p.y; }
    const drop = { id: uid(), item: item, x: Math.round(px * 100) / 100, y: Math.round(py * 100) / 100, scope: scope, boss: !!opts.boss, source: opts.source || '' };
    L.drops.push(drop);
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    if (drop.boss) {
      if (typeof document !== 'undefined' && document.body && document.body.classList.contains('combat')) pending.push(drop.id);
      else announce(drop);
    }
    return drop;
  };
  function announce(drop) {
    if (!SW.UI || !SW.UI.banner) return;
    const name = L.label(drop.item);
    SW.UI.banner(T(drop.boss ? 'boss_loot_spawn' : 'loot_spawn', name));
  }
  L.announcePending = function () {
    const q = pending.slice(); pending.length = 0;
    q.forEach(id => { const d = L.drops.find(x => x.id === id); if (d) announce(d); });
  };

  // Beute fuer einen besiegten Gegner/Boss. Arena-Spots mit Dungeon-ID haben
  // keine Weltkoordinaten; dann liegt die Beute beim Spieler.
  L.spawnForVictory = function (item, spot, opts) {
    opts = opts || {};
    let x = null, y = null;
    if (spot && Number.isFinite(spot.x) && Number.isFinite(spot.y)) { x = spot.x; y = spot.y; }
    if (x === null && SW.Player && Number.isFinite(SW.Player.x) && Number.isFinite(SW.Player.y)) { x = SW.Player.x; y = SW.Player.y; }
    if (x === null) return null;
    const boss = !!opts.boss;
    return L.spawn(item, x, y, { scope: opts.scope || 'world', boss: boss, source: opts.source || '' });
  };
  L.stageBoss = function (item, x, y, opts) {
    return L.spawn(item, x, y, Object.assign({}, opts || {}, { boss: true }));
  };

  // ---- Abfragen / Aufheben ----------------------------------------------
  L.list = function (scope, x0, x1, y0, y1) {
    return L.drops.filter(d => d.scope === scope && (x0 === undefined || (d.x >= x0 - 1 && d.x <= x1 + 1 && d.y >= y0 - 1 && d.y <= y1 + 1)));
  };
  L.near = function (p, scope, range) {
    if (!p) return null;
    scope = scope || 'world'; range = range || 1.9;
    let best = null, bd = range;
    for (const d of L.drops) {
      if (d.scope !== scope) continue;
      const dist = Math.hypot(d.x - p.x, d.y - p.y);
      if (dist < bd) { bd = dist; best = d; }
    }
    return best;
  };
  L.pickup = function (dropOrId) {
    let d = typeof dropOrId === 'string' ? L.drops.find(x => x.id === dropOrId) : dropOrId;
    if (d && L.drops.indexOf(d) < 0 && d.id) d = L.drops.find(x => x.id === d.id);
    const idx = d ? L.drops.indexOf(d) : -1;
    if (idx < 0) return { ok: false, reason: 'missing' };
    const item = itemDef(d.item);
    if (!item || !L.isGear(d.item)) return { ok: false, reason: 'missing' };
    const owned = item.type === 'weapon' && SW.Inv && SW.Inv.owned && SW.Inv.owned(d.item);
    if (!SW.Inv || !SW.Inv.canAdd || !SW.Inv.canAdd(d.item, 1)) {
      const reason = owned ? 'owned' : 'full';
      if (SW.UI && SW.UI.banner) SW.UI.banner(owned ? T('already_owned', L.label(d.item)) : T('bag_full_loot'));
      return { ok: false, reason: reason, item: d.item };
    }
    if (!SW.Inv.add(d.item, 1)) return { ok: false, reason: 'full' };
    L.drops.splice(idx, 1);
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    if (SW.UI && SW.UI.banner) SW.UI.banner(T('loot_picked', L.label(d.item)));
    if (SW.Audio) SW.Audio.play('harvest');
    return { ok: true, item: d.item, drop: d };
  };

  // ---- Speichern / Laden ------------------------------------------------
  L.dump = function () { return L.drops.map(copy); };
  L.load = function (data) {
    L.drops = []; seq = 0; pending = [];
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.drops) ? data.drops : []);
    arr.slice(0, 200).forEach(o => {
      if (!o || typeof o !== 'object') return;
      if (typeof o.id !== 'string' || !/^[a-z0-9_]{1,80}$/.test(o.id)) return;
      if (!validId(o.item) || !L.isGear(o.item)) return;
      if (!Number.isFinite(o.x) || !Number.isFinite(o.y)) return;
      const scope = validScope(o.scope) ? o.scope : 'world';
      if (L.drops.some(d => d.id === o.id)) return;
      // Einzigartige Waffen auch aus alten Staenden nur einmal laden.
      if (itemDef(o.item).type === 'weapon' && L.drops.some(d => d.item === o.item)) return;
      L.drops.push({ id: o.id, item: o.item, x: o.x, y: o.y, scope: scope, boss: !!o.boss, source: '' });
    });
  };
  L.debug = function () { return L.drops.map(copy); };

  // ---- Darstellung 2D ---------------------------------------------------
  const icons = {};
  function iconFor(id) {
    if (icons[id] !== undefined) return icons[id];
    if (typeof Image === 'undefined') { icons[id] = null; return null; }
    const img = new Image(); img._ok = false;
    img.onload = () => { img._ok = true; };
    img.src = 'assets/images/items/icons/' + id + '.png';
    icons[id] = img; return img;
  }
  function colorOf(id) {
    const d = itemDef(id) || {};
    return (SW.Data && SW.Data.rarityCol && SW.Data.rarityCol[d.rar]) || '#e8d8b8';
  }
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function fallback(c, d, cx, cy, sz, col) {
    c.save(); c.translate(cx, cy); c.lineWidth = Math.max(2, sz * .10); c.strokeStyle = 'rgba(20,16,18,.85)';
    if (d.type === 'weapon') {
      c.strokeStyle = col; c.beginPath(); c.moveTo(-sz * .28, sz * .38); c.lineTo(sz * .30, -sz * .38); c.stroke();
      c.strokeStyle = '#d8c8a8'; c.beginPath(); c.moveTo(-sz * .12, sz * .02); c.lineTo(-sz * .42, sz * .20); c.moveTo(-sz * .08, sz * .16); c.lineTo(-sz * .33, sz * .43); c.stroke();
    } else {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, -sz * .4); c.lineTo(sz * .34, -sz * .22); c.lineTo(sz * .28, sz * .22); c.lineTo(0, sz * .42); c.lineTo(-sz * .28, sz * .22); c.lineTo(-sz * .34, -sz * .22); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(20,16,18,.5)'; c.beginPath(); c.moveTo(0, -sz * .3); c.lineTo(0, sz * .3); c.stroke();
    }
    c.restore();
  }
  // cx/cy = Fuss-/Bodenpunkt in Bildschirmpixeln, u = Kachelgroesse.
  L.drawDrop = function (c, cx, cy, u, time, drop) {
    const d = itemDef(drop.item); if (!d) return;
    const col = colorOf(drop.item), ph = (drop.id.length || 0) * .7, pulse = .5 + .5 * Math.sin(time * 4.5 + ph);
    c.save();
    if (drop.boss) {
      const h = u * 2.5, w = u * (.42 + .10 * pulse), g = c.createLinearGradient(0, cy - h, 0, cy);
      g.addColorStop(0, 'rgba(255,232,150,0)'); g.addColorStop(.35, 'rgba(255,222,130,' + (.30 + .12 * pulse).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,220,120,' + (.10 + .08 * pulse).toFixed(3) + ')');
      c.fillStyle = g; c.fillRect(cx - w / 2, cy - h, w, h);
      c.strokeStyle = 'rgba(255,236,170,' + (.55 + .25 * pulse).toFixed(3) + ')'; c.lineWidth = Math.max(1.5, u * .035);
      c.beginPath(); c.ellipse(cx, cy, u * (.62 + .08 * pulse), u * (.25 + .03 * pulse), 0, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.ellipse(cx, cy, u * (.36 + .06 * pulse), u * (.14 + .025 * pulse), 0, 0, Math.PI * 2); c.stroke();
      for (let i = 0; i < 5; i++) {
        const a = time * .9 + i * 1.26 + ph, rr2 = u * (.34 + .25 * ((i + time * .5) % 1));
        c.globalAlpha = .35 + .35 * pulse; c.fillStyle = '#ffe9a8';
        c.beginPath(); c.arc(cx + Math.cos(a) * rr2, cy - u * .35 - (i % 3) * u * .22 + Math.sin(a * 1.7) * u * .10, Math.max(1.2, u * .035), 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
    } else {
      c.globalAlpha = .30 + .16 * pulse; c.fillStyle = col;
      c.beginPath(); c.ellipse(cx, cy, u * .42, u * .17, 0, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
    const bob = Math.sin(time * 3 + ph) * u * .045, sz = u * (drop.boss ? 1.15 : .86), iy = cy - u * (drop.boss ? .82 : .58) + bob;
    const img = iconFor(drop.item);
    if (img && img._ok) { c.drawImage(img, cx - sz / 2, iy - sz / 2, sz, sz); }
    else fallback(c, d, cx, iy, sz, col);
    const name = L.label(drop.item), fs = Math.max(10, Math.round(Math.min(15, u * .30)));
    c.font = '700 ' + fs + 'px system-ui,-apple-system,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom';
    const tw = c.measureText(name).width, ly = cy - u * (drop.boss ? 1.58 : 1.14);
    c.fillStyle = 'rgba(10,9,13,.74)'; rr(c, cx - tw / 2 - 6, ly - fs - 4, tw + 12, fs + 8, 5); c.fill();
    c.fillStyle = drop.boss ? '#ffe27a' : col; c.fillText(name, cx, ly);
    if (drop.boss) {
      c.font = '700 ' + Math.max(9, fs - 2) + 'px system-ui,-apple-system,sans-serif';
      c.fillStyle = '#ffe27a'; c.fillText(T('boss_drop_label'), cx, ly - fs - 6);
    }
    c.restore();
  };
  // Marker im vorhandenen 3D-Overlay (3d/js/world3d.js).
  L.draw3dOverlay = function (c, cw, ch, cam, heightAt, dpr) {
    if (!cam || typeof window === 'undefined' || !window.THREE) return;
    const v = new window.THREE.Vector3();
    const time = (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
    for (const drop of L.drops) {
      if (drop.scope !== 'world') continue;
      const hy = heightAt && heightAt(drop.x, drop.y) || 0;
      v.set(drop.x, hy + .35, drop.y).project(cam);
      if (v.z > 1 || v.z < -1 || v.x < -1.2 || v.x > 1.2 || v.y < -1.2 || v.y > 1.2) continue;
      const sx = (v.x * .5 + .5) * cw, sy = (-v.y * .5 + .5) * ch, u = Math.max(30, Math.min(56, ch * .10));
      c.save(); c.globalAlpha = .95; L.drawDrop(c, sx, sy, u, time, drop); c.restore();
    }
  };

  Object.assign(SW.TEXT.en || (SW.TEXT.en = {}), {
    pickup: 'Pick up', loot_picked: 'Picked up: {n}', loot_spawn: 'Loot appeared: {n}', boss_loot_spawn: 'Boss loot appeared: {n}',
    loot_ground: 'Loot on the ground', drop_ground: 'On the ground: {n}', bag_full_loot: 'Inventory full — the item stays on the ground.', boss_drop_label: 'BOSS LOOT'
  });
  return L;
})();
