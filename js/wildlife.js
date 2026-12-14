'use strict';
// Tiere der offenen Welt (Phase 7): Hirsche, Fuechse, Hasen, Voegel, Kraniche und Wildschweine.
// Sie laufen, ruhen und fliehen; sie kaempfen nicht und nehmen keinen Schaden.
// Daten: data/wildlife.json. 2D zeichnet Silhouetten, 3D baut ein Instanz-Mesh je Art
// (3d/js/animals3d.js). Ohne THREE und ohne 2D-Kamera bleibt das Modul still.
SW.Wildlife = (function () {
  const V = { list: [] };
  const TAU = 6.2832;
  const FALLBACK = [{ id: 'deer', size: 1.3, body: '#8a6a44', accent: '#d8c6a2', leg: '#5c4630', speed: 1.9, fleeSpeed: 4.8, fleeRadius: 7, homeRadius: 12, active: 'day', count: 1, regions: [1] }];
  const data = () => (SW.Data && SW.Data.wildlife && SW.Data.wildlife.species) || FALLBACK;
  const W = () => SW.World;
  const day = () => (SW.Time && Number.isFinite(SW.Time.day)) ? SW.Time.day : 0;
  const hour = () => (SW.Time && Number.isFinite(SW.Time.h)) ? SW.Time.h : 12;
  const hash = (a, b, c) => {
    let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };
  const isLand = (x, y) => {
    const w = W();
    if (!w) return false;
    const T = w.T || {};
    const t = w.t(Math.floor(x), Math.floor(y));
    if (t === T.WATER || t === T.DEEP || t === T.SEA || t === T.LAVA || t === T.ROCK || t === T.WALL || t === T.BRIDGE) return false;
    return !w.solid(Math.floor(x), Math.floor(y)) && !w.solid(Math.floor(x) + 1, Math.floor(y));
  };
  const activeNow = (sp, h) => {
    if (sp.active === 'day') return h >= 5 && h < 21;
    if (sp.active === 'night') return h >= 21 || h < 5;
    return true;
  };

  // ---- Erzeugung (deterministisch je Region) ----------------------------
  function spawnSpot(region, seed, radius) {
    const w = W();
    const c = w && w.CEN && w.CEN[region];
    if (!c) return null;
    for (let i = 0; i < 12; i++) {
      const a = hash(region, seed, i + 3) * TAU, r = 5 + hash(region, seed, i + 17) * radius;
      const x = c[0] + Math.cos(a) * r, y = c[1] + Math.sin(a) * r;
      if (isLand(x, y) && isLand(x + .6, y) && isLand(x, y + .6)) return { x: x, y: y };
    }
    return null;
  }
  function build() {
    V.list = [];
    const sps = data();
    for (let si = 0; si < sps.length; si++) {
      const sp = sps[si];
      const regs = sp.regions || [];
      for (let ri = 0; ri < regs.length; ri++) {
        const reg = regs[ri];
        for (let n = 0; n < (sp.count || 1); n++) {
          const spot = spawnSpot(reg, si * 31 + n * 7 + 5, 24);
          if (!spot) continue;
          const r = hash(si, reg, n + 101);
          V.list.push({
            id: sp.id + '_' + reg + '_' + n,
            kind: sp.id, sp: sp, reg: reg,
            x: spot.x, y: spot.y, hx: spot.x, hy: spot.y,
            dir: r * TAU, state: 'rest', timer: .5 + r * 5,
            tx: spot.x, ty: spot.y, phase: r * TAU, awake: false, speed: 0
          });
        }
      }
    }
    V.ready = true;
    return V.list.length;
  }

  // ---- Verhalten --------------------------------------------------------
  function pickTarget(a) {
    const sp = a.sp, r = 3 + sp.homeRadius * .8;
    for (let i = 0; i < 6; i++) {
      const ang = hash(a.reg, Math.floor(a.phase * 100), i + Math.floor(a.timer * 10) + 7) * TAU;
      const rad = 1.5 + hash(a.reg, i + 3, Math.floor(a.hx)) * r;
      const x = a.hx + Math.cos(ang) * rad, y = a.hy + Math.sin(ang) * rad;
      if (isLand(x, y)) { a.tx = x; a.ty = y; return true; }
    }
    return false;
  }
  function flee(a, px, py) {
    const dx = a.x - px, dy = a.y - py, d = Math.hypot(dx, dy) || 1;
    a.state = 'flee'; a.timer = 2.2 + hash(a.reg, Math.floor(a.x), Math.floor(a.y)) * 1.4;
    a.tx = a.x + dx / d * 8; a.ty = a.y + dy / d * 8;
    a.dir = Math.atan2(dx, dy < 0 ? Math.abs(dy) : dy) || 0;
  }
  function step(a, dt) {
    const sp = a.sp, st = a.state;
    let speed = 0;
    if (st === 'flee') speed = sp.fleeSpeed;
    else if (st === 'wander') speed = sp.speed;
    if (!(speed > 0)) { a.speed = 0; return; }
    let dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
    if (d < .25) { a.state = 'rest'; a.timer = 2 + hash(a.reg, Math.floor(a.x), Math.floor(a.y)) * 5; a.speed = 0; return; }
    dx /= d; dy /= d;
    const nx = a.x + dx * speed * dt, ny = a.y + dy * speed * dt;
    if (isLand(nx, ny)) { a.x = nx; a.y = ny; }
    else if (isLand(nx, a.y)) { a.x = nx; a.ty = a.y + Math.sin(a.phase) * 3; }
    else if (isLand(a.x, ny)) { a.y = ny; a.tx = a.x + Math.cos(a.phase) * 3; }
    else { a.state = 'rest'; a.timer = 1.5; a.tx = a.x; a.ty = a.y; }
    a.dir = Math.atan2(a.x - (a.x - dx), a.y - (a.y - dy)) || Math.atan2(dx, dy);
    a.phase += dt * (st === 'flee' ? 12 : 6);
    a.speed = speed;
  }
  V.tick = function (dt, player) {
    if (!V.ready) build();
    dt = Math.max(0, Math.min(.25, +dt || 0));
    const px = player ? +player.x : 0, py = player ? +player.y : 0;
    const h = hour(), ar = (SW.Data && SW.Data.wildlife && SW.Data.wildlife.activeRange) || 72;
    for (let i = 0; i < V.list.length; i++) {
      const a = V.list[i];
      const d = player ? Math.hypot(a.x - px, a.y - py) : 1e9;
      a.awake = d < ar && activeNow(a.sp, h);
      if (!a.awake) { a.state = 'rest'; a.speed = 0; continue; }
      if (player && d < a.sp.fleeRadius && a.state !== 'flee') flee(a, px, py);
      a.timer -= dt;
      if (a.state === 'flee' && a.timer <= 0) { a.state = 'rest'; a.timer = 1.2 + hash(i, 3, 9); }
      if (a.state === 'rest' && a.timer <= 0) {
        a.state = pickTarget(a) ? 'wander' : 'rest';
        a.timer = 4 + hash(i, Math.floor(a.x), Math.floor(a.y)) * 5;
      }
      if (a.state === 'wander' && a.timer <= 0) { a.state = 'rest'; a.timer = 2 + hash(i, 5, 11) * 4; }
      step(a, dt);
    }
    if (V.group) sync3d();
  };
  V.near = function (x, y, radius) {
    const r = radius || 8, out = [];
    for (const a of V.list) if (Math.hypot(a.x - x, a.y - y) <= r) out.push(a);
    return out;
  };
  V.debug = function () {
    const by = {};
    for (const a of V.list) by[a.kind] = (by[a.kind] || 0) + 1;
    return { count: V.list.length, by: by, awake: V.list.filter(a => a.awake).length, group: !!V.group };
  };
  V.reset = function () { V.list = []; V.ready = false; return build(); };
  // Spielstand: nur die letzten Positionen und Zustaende. Erzeugung bleibt deterministisch,
  // unbekannte IDs (andere Datenversion) werden still uebergangen.
  V.dump = function () {
    return { v: 1, list: V.list.map(a => ({ id: a.id, x: Math.round(a.x * 100) / 100, y: Math.round(a.y * 100) / 100, s: a.state, t: Math.round(a.timer * 10) / 10 })) };
  };
  V.load = function (d) {
    if (!d || !Array.isArray(d.list)) return false;
    const by = {};
    for (const a of V.list) by[a.id] = a;
    let n = 0;
    for (const s of d.list) {
      const a = by[s.id];
      if (!a || !s) continue;
      if (Number.isFinite(s.x) && Number.isFinite(s.y) && isLand(s.x, s.y)) { a.x = s.x; a.y = s.y; }
      if (s.s === 'rest' || s.s === 'wander' || s.s === 'flee') a.state = s.s;
      if (Number.isFinite(s.t)) a.timer = Math.max(0, Math.min(20, s.t));
      n++;
    }
    return n > 0;
  };

  // ---- 2D-Zeichnung -----------------------------------------------------
  // Kamera-Mitte in Kacheln, u = Pixel je Kachel. Nur Tiere im Bild werden gezeichnet.
  V.draw2d = function (c, cam, u, w, h) {
    if (!c || !cam || !(u > 0) || !V.list.length) return;
    const halfW = w * .5 / u + 2, halfH = h * .5 / u + 2;
    for (const a of V.list) {
      if (Math.abs(a.x - cam.x) > halfW || Math.abs(a.y - cam.y) > halfH) continue;
      const sx = w * .5 + (a.x - cam.x) * u, sy = h * .5 + (a.y - cam.y) * u, s = u * a.sp.size;
      draw(c, a, sx, sy, s, u);
    }
  };
  function draw(c, a, x, y, s, u) {
    const sp = a.sp, flip = Math.sin(a.dir) < 0 ? -1 : 1, moving = a.speed > 0;
    const bob = moving ? Math.sin(a.phase) * s * .03 : 0;
    c.save(); c.translate(x, y + bob);
    // Schatten
    c.fillStyle = 'rgba(0,0,0,.22)';
    c.beginPath(); c.ellipse(0, 0, s * .42, s * .14, 0, 0, TAU); c.fill();
    c.scale(flip, 1);
    c.strokeStyle = sp.leg || '#3a2f28'; c.lineWidth = Math.max(1, s * .07); c.lineCap = 'round';
    const legY = -s * .12, legSwing = moving ? Math.sin(a.phase) * s * .12 : 0;
    const legs = sp.id === 'bird' || sp.id === 'crane' ? 2 : 4;
    for (let i = 0; i < legs; i++) {
      const lx = (i % 2 ? s * .16 : -s * .16) + (legs === 4 && i > 1 ? s * .2 : 0);
      c.beginPath(); c.moveTo(lx, -s * .22); c.lineTo(lx + (i % 2 ? legSwing : -legSwing), 0); c.stroke();
    }
    c.fillStyle = sp.body;
    c.beginPath(); c.ellipse(0, -s * .42, s * .27, s * .22, 0, 0, TAU); c.fill();
    // Kopf und arttypische Merkmale
    const hx = s * .3, hy = -s * .62;
    if (sp.id === 'crane' || sp.id === 'bird') {
      c.strokeStyle = sp.body; c.lineWidth = Math.max(1, s * .1);
      c.beginPath(); c.moveTo(s * .16, -s * .5); c.lineTo(hx, hy); c.stroke();
      c.fillStyle = sp.body; c.beginPath(); c.arc(hx, hy, s * .11, 0, TAU); c.fill();
      c.fillStyle = sp.accent; c.beginPath(); c.moveTo(hx + s * .1, hy); c.lineTo(hx + s * .3, hy + s * .04); c.lineTo(hx + s * .1, hy + s * .08); c.closePath(); c.fill();
      if (sp.id === 'bird') { c.fillStyle = sp.accent; c.beginPath(); c.moveTo(-s * .1, -s * .5); c.lineTo(-s * .34, -s * .74); c.lineTo(-s * .02, -s * .62); c.closePath(); c.fill(); }
    } else {
      c.fillStyle = sp.body;
      c.beginPath(); c.arc(hx, hy, s * (sp.id === 'rabbit' ? .15 : .14), 0, TAU); c.fill();
      if (sp.id === 'rabbit') { c.fillStyle = sp.accent; c.beginPath(); c.ellipse(hx - s * .01, hy - s * .2, s * .05, s * .17, -.15, 0, TAU); c.fill(); }
      if (sp.id === 'deer') { c.strokeStyle = sp.accent; c.lineWidth = Math.max(1, s * .04); c.beginPath(); c.moveTo(hx, hy - s * .1); c.lineTo(hx - s * .08, hy - s * .34); c.moveTo(hx, hy - s * .2); c.lineTo(hx + s * .1, hy - s * .36); c.stroke(); }
      if (sp.id === 'fox') { c.fillStyle = sp.body; c.beginPath(); c.moveTo(-s * .22, -s * .46); c.lineTo(-s * .5, -s * .54); c.lineTo(-s * .22, -s * .32); c.closePath(); c.fill(); }
      if (sp.id === 'boar') { c.fillStyle = sp.accent; c.beginPath(); c.moveTo(hx + s * .02, hy + s * .06); c.lineTo(hx + s * .12, hy + s * .18); c.lineTo(hx - s * .02, hy + s * .12); c.closePath(); c.fill(); }
    }
    c.restore();
  }

  // ---- 3D-Zeichnung (Instanzen) -----------------------------------------
  V.attach3d = function (scene, heightAt) {
    const T = window.THREE;
    if (!scene || !T || !SW.Animals3D || !SW.Animals3D.build) return null;
    if (V.group) return V.group;
    const g = new T.Group(); g.name = 'wildlife';
    V.inst = {};
    const by = {};
    for (const a of V.list) (by[a.kind] = by[a.kind] || []).push(a);
    for (const k in by) {
      const proto = SW.Animals3D.build(by[k][0].sp);
      if (!proto) continue;
      const n = by[k].length, mat = new T.MeshLambertMaterial({ vertexColors: true });
      const body = new T.InstancedMesh(proto.body, mat, n);
      const head = new T.InstancedMesh(proto.head, mat, n);
      for (const m of [body, head]) { m.frustumCulled = false; m.castShadow = true; m.instanceMatrix.setUsage(T.DynamicDrawUsage); }
      body.count = head.count = 0;
      g.add(body); g.add(head);
      V.inst[k] = { body: body, head: head, n: n };
    }
    V.heightAt = heightAt || ((x, y) => (SW.World3D && SW.World3D.heightAt ? SW.World3D.heightAt(x, y) : 0));
    V.dummy = new T.Object3D();
    scene.add(g); V.group = g;
    sync3d();
    return g;
  };
  V.detach3d = function () {
    if (!V.group) return;
    const g = V.group;
    g.traverse(o => {
      if (o.isInstancedMesh) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      }
    });
    if (g.parent) g.parent.remove(g);
    V.group = null; V.inst = null; V.dummy = null;
  };
  function sync3d() {
    if (!V.group || !V.inst) return;
    const H = V.heightAt || (() => 0), d = V.dummy;
    const by = {};
    for (const a of V.list) (by[a.kind] = by[a.kind] || []).push(a);
    for (const k in V.inst) {
      const slot = V.inst[k], arr = by[k] || [];
      let n = 0;
      for (let i = 0; i < arr.length && n < slot.n; i++) {
        const a = arr[i];
        if (!a.awake) continue;
        const y = H(a.x, a.y);
        if (!Number.isFinite(y)) continue;
        d.position.set(a.x, y, a.y);
        d.rotation.set(0, a.dir, 0);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        slot.body.setMatrixAt(n, d.matrix);
        const bob = a.speed > 0 ? Math.sin(a.phase) * .025 * a.sp.size : 0;
        d.position.y = y + bob;
        d.updateMatrix();
        slot.head.setMatrixAt(n, d.matrix);
        n++;
      }
      slot.body.count = n; slot.head.count = n;
      slot.body.instanceMatrix.needsUpdate = true; slot.head.instanceMatrix.needsUpdate = true;
    }
  }
  V.sync3d = sync3d;
  V.animalKind = a => (a && a.kind) || '';
  V.SPECIES = data;
  build();
  return V;
})();
