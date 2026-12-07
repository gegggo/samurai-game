'use strict';
// 3D-Boden der offenen Welt (S2): Terrain-Chunks mit Hoehen, Wege/Wasser als Farbe,
// Baeume/Felsen/Haeuser als einfache Platzhalter (Modelle kommen in S4).
// Eigene Three.js-Szene auf eigenem Canvas (#webglworld) UNTER #game. Die 2D-Zeichnung
// in js/render.js faellt weg, solange diese Ansicht laeuft; HUD, Menues und Kampf bleiben 2D.
// Keine Spiellogik: gelesen werden nur Kacheln, Objekte, Strukturen und die Spielerposition.
SW.World3D = (function () {
  const V = { ready: false, error: null };
  const W = () => SW.World;
  const CS = 16, VIEW = 2;            // Chunk-Groesse in Kacheln, geladener Radius in Chunks (5x5)
  const EYE = 5.4, BACK = 8.5, LOOK = 3.2, FOV = 58;
  let cv, rd, scene, cam, sun, player, chunkGrp, propGrp, thingGrp, raf = 0, last = 0, lastCx = 1e9, lastCy = 1e9, tier = 'low';
  let trees = null, bamboo = null, rocks = null, houses = null;
  let px = 0, py = 0, cx = 0, cy = 0, face = 0;

  const mobile = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '') || Math.min(screen.width, screen.height) < 500;

  // ---- Hoehen aus dem Kacheltyp (automatisch, ohne Handarbeit) -----------
  function tileH(t, x, y) {
    const T = W().T, n = W().h(x, y, 91);
    if (t === T.WATER) return -.35;
    if (t === T.DEEP || t === T.SEA) return -1.1;
    if (t === T.LAVA) return -.15;
    if (t === T.PATH || t === T.BRIDGE || t === T.STONE || t === T.STAIR) return .03;
    if (t === T.ROCK) return .8 + n * 2.2;
    if (t === T.WALL) return 1.3;
    if (t === T.CAVE) return .5 + n * .5;
    return .16 + n * .42;
  }
  // Eckenhoehe: Mittel der bis zu vier angrenzenden Kacheln (glatte Kanten).
  function cornerH(x, y) {
    let s = 0, k = 0;
    for (let j = -1; j <= 0; j++) for (let i = -1; i <= 0; i++) {
      const tx = x + i, ty = y + j;
      if (tx < 0 || ty < 0 || tx >= W().WIDTH || ty >= W().HEIGHT) continue;
      s += tileH(W().t(tx, ty), tx, ty); k++;
    }
    return k ? s / k : 0;
  }
  function colorOf(t, x, y, out) {
    const p = W().PAL[t] || W().PAL[0], v = .9 + W().h(x, y, 55) * .2;
    out[0] = p[0] / 255 * v; out[1] = p[1] / 255 * v; out[2] = p[2] / 255 * v;
  }
  function heightAt(x, y) { return cornerH(Math.floor(x), Math.floor(y)); }

  // ---- Terrain ----------------------------------------------------------
  function buildChunk(cx, cy) {
    const T = window.THREE, n = CS + 1, cnt = n * n;
    const pos = new Float32Array(cnt * 3), col = new Float32Array(cnt * 3), idx = [];
    const rgb = [0, 0, 0];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const wx = cx * CS + i, wy = cy * CS + j, o = (j * n + i) * 3;
      pos[o] = i - CS / 2; pos[o + 1] = cornerH(wx, wy); pos[o + 2] = j - CS / 2;
      colorOf(W().t(Math.min(wx, W().WIDTH - 1), Math.min(wy, W().HEIGHT - 1)), wx, wy, rgb);
      col[o] = rgb[0]; col[o + 1] = rgb[1]; col[o + 2] = rgb[2];
    }
    for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, matTerrain);
    m.position.set(cx * CS + CS / 2, 0, cy * CS + CS / 2);
    m.matrixAutoUpdate = false; m.updateMatrix();
    chunkGrp.add(m);
  }

  // ---- Platzhalter fuer Objekte und Haeuser ----------------------------
  let dummy = null; // THREE.Object3D, in setup gesetzt
  function placeInstanced(mesh, list) {
    if (!list.length) { mesh.count = 0; return; }
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.r || 0, 0);
      dummy.scale.set(it.sx || 1, it.sy || 1, it.sz || 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
  }

  function buildProps(x0, x1, y0, y1) {
    const Wd = W(), T = Wd.T, tr = [], ba = [], ro = [], ho = [];
    const lim = 420;
    for (let y = Math.max(0, y0); y <= Math.min(Wd.HEIGHT - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(Wd.WIDTH - 1, x1); x++) {
        const o = Wd.o(x, y); if (!o) continue;
        if (o === Wd.O.TREE) { if (tr.length < lim) tr.push({ x: x + .5, y: tileH(Wd.t(x, y), x, y), z: y + .5, r: Wd.h(x, y, 7) * 6.28, sx: .8 + Wd.h(x, y, 8) * .5, sy: .8 + Wd.h(x, y, 9) * .6, sz: .8 + Wd.h(x, y, 8) * .5 }); }
        else if (o === Wd.O.BAMBOO) { if (ba.length < lim) ba.push({ x: x + .5, y: tileH(Wd.t(x, y), x, y), z: y + .5, r: 0 }); }
        else if (o === Wd.O.BOULDER || o === Wd.O.PILLAR) { if (ro.length < lim) ro.push({ x: x + .5, y: tileH(Wd.t(x, y), x, y), z: y + .5, r: Wd.h(x, y, 6) * 6.28, sx: .8 + Wd.h(x, y, 4) * .7, sy: .7 + Wd.h(x, y, 5) * .9, sz: .8 + Wd.h(x, y, 4) * .7 }); }
      }
    }
    // Haeuser / Gebaeude: ein Kasten je Struktur (S3 ersetzt das durch Modelle).
    if (Wd.S) for (let i = 0; i < Wd.S.length; i++) {
      const s = Wd.S[i];
      if (s.x + s.w < x0 || s.x > x1 || s.y + s.h < y0 || s.y > y1) continue;
      ho.push({ x: s.x + s.w / 2, y: heightAt(s.x + s.w / 2, s.y + s.h / 2) + 1.15, z: s.y + s.h / 2, sx: Math.max(1.2, s.w * .9), sy: 2.3, sz: Math.max(1.2, s.h * .9) });
    }
    placeInstanced(trees, tr); placeInstanced(bamboo, ba); placeInstanced(rocks, ro); placeInstanced(houses, ho);
    // Staemme: dieselben Stellen wie die Kronen, nur unten und schlank.
    placeInstanced(trees.userData.trunks, tr.map(t => ({ x: t.x, y: t.y + .45, z: t.z, sx: 1, sy: 1, sz: 1 })));
  }

  // ---- Figuren und Dinge (Platzhalter bis S4) --------------------------
  // Jede Sorte hat einen kleinen Pool aus einfachen Koerpern; pro Frame werden nur
  // Positionen gesetzt und unbenutzte Koerper versteckt. Keine Sprites, keine Logik.
  const pool = {};
  const mats = {};
  function mat(hex, extra) { const k = hex + '|' + (extra || ''); return mats[k] || (mats[k] = new window.THREE.MeshLambertMaterial(Object.assign({ color: hex }, extra || {}))); }
  function make(kind) {
    const T = window.THREE;
    if (kind === 'enemy') return new T.Mesh(new T.CapsuleGeometry(.42, .95, 4, 10), mat(0x8f3b2e));
    if (kind === 'npc') {
      const g = new T.Group();
      const b = new T.Mesh(new T.CapsuleGeometry(.3, .7, 4, 8), mat(0x3f6b8a)); b.position.y = .65;
      const h = new T.Mesh(new T.SphereGeometry(.2, 10, 8), mat(0xd8b48a)); h.position.y = 1.45;
      g.add(b, h); return g;
    }
    if (kind === 'chest') {
      const g = new T.Group();
      const b = new T.Mesh(new T.BoxGeometry(.7, .42, .45), mat(0x6b4a2a)); b.position.y = .21;
      const lid = new T.Mesh(new T.BoxGeometry(.74, .16, .49), mat(0xc9a03c)); lid.position.y = .5;
      g.add(b, lid); return g;
    }
    if (kind === 'shrine') {
      const g = new T.Group();
      const b = new T.Mesh(new T.CylinderGeometry(.3, .38, 1.3, 8), mat(0x9a9488)); b.position.y = .65;
      const r = new T.Mesh(new T.TorusGeometry(.3, .06, 6, 14), mat(0xf2c14e)); r.rotation.x = Math.PI / 2; r.position.y = 1.4;
      g.add(b, r); return g;
    }
    if (kind === 'altar') return new T.Mesh(new T.BoxGeometry(1.2, .5, .8), mat(0x8a8578));
    if (kind === 'portal') {
      const m = new T.Mesh(new T.TorusGeometry(.75, .08, 6, 18), mat(0x7fd0ff));
      m.position.y = 1.0; return m;
    }
    if (kind === 'inscription') return new T.Mesh(new T.BoxGeometry(.9, .8, .25), mat(0x8f8a7e));
    if (kind === 'pickup') return new T.Mesh(new T.BoxGeometry(.26, .26, .26), mat(0xf2c14e));
    if (kind === 'gate') return new T.Mesh(new T.BoxGeometry(1.6, 2.2, .5), mat(0x6a6055));
    return new T.Mesh(new T.BoxGeometry(.5, .5, .5), mat(0x999999));
  }
  function put(kind, x, z, y, ry) {
    let p = pool[kind] || (pool[kind] = { arr: [], n: 0 });
    let m = p.arr[p.n];
    if (!m) { m = make(kind); p.arr.push(m); thingGrp.add(m); }
    m.visible = true; m.position.set(x, y, z); if (ry) m.rotation.y = ry;
    p.n++;
  }
  function recycle() { for (const k in pool) { const p = pool[k]; for (let i = p.n; i < p.arr.length; i++) p.arr[i].visible = false; p.n = 0; } }
  function enemyColor(type) {
    const s = String(type || '');
    if (/warden|boss/.test(s)) return 0x5a2a6e;
    if (/monk/.test(s)) return 0x7a5a2e;
    if (/oni/.test(s)) return 0x8a2a2a;
    if (/wolf/.test(s)) return 0x555555;
    return 0x8f3b2e;
  }
  function updateThings() {
    if (!SW.Player) return;
    const p = SW.Player, R = 70, far = (x, y) => Math.abs(x - p.x) < R && Math.abs(y - p.y) < R;
    const H = (x, y) => heightAt(x, y);
    const C = SW.Combat, I = SW.Inv, S = SW.Shop, Sh = SW.Shrines, Ga = SW.Gather, Se = SW.Seals, In = SW.Inscriptions;
    try {
      if (C && C.spots) for (const e of C.spots) {
        if (!far(e.x, e.y) || (C.on && !C.on(e))) continue;
        put('enemy', e.x, e.y, H(e.x, e.y) + .95, 0);
        const m = pool.enemy.arr[pool.enemy.n - 1], want = mat(enemyColor(e.type));
        if (m && m.material !== want) m.material = want;
      }
      if (I && I.chests) for (const e of I.chests) if (far(e.x, e.y)) put('chest', e.x, e.y, H(e.x, e.y), 0);
      if (S && S.npcs) for (const e of S.npcs) if (far(e.x, e.y) && (!S.on || S.on(e))) put('npc', e.x, e.y, H(e.x, e.y), 0);
      if (Sh && Sh.list) for (const e of Sh.list) if (far(e.x, e.y)) put('shrine', e.x, e.y, H(e.x, e.y), 0);
      if (Se) {
        if (Se.altarVisible && Se.altarVisible() && !Se.isDeposited() && far(Se.altar.x, Se.altar.y)) put('altar', Se.altar.x, Se.altar.y, H(Se.altar.x, Se.altar.y) + .25, 0);
        if (Se.isOpen && Se.isOpen() && far(Se.portal.x, Se.portal.y)) put('portal', Se.portal.x, Se.portal.y, H(Se.portal.x, Se.portal.y), 0);
      }
      if (In) {
        if (In.list) for (const e of In.list) if (!In.isFound(e.id) && far(e.x, e.y)) put('inscription', e.x, e.y, H(e.x, e.y) + .4, 0);
        if (In.gateVisible && In.gateVisible() && far(In.gate.x, In.gate.y)) put('gate', In.gate.x, In.gate.y, H(In.gate.x, In.gate.y) + 1.1, 0);
      }
      if (Ga && Ga.pickups) {
        const list = Ga.pickups(p.x - R, p.x + R, p.y - R, p.y + R) || [];
        for (const e of list) put('pickup', e.x, e.y, H(e.x, e.y) + .3, 0);
      }
    } catch (err) { /* fehlende Modullisten duerfen das Bild nicht stoppen */ }
  }

  // ---- Aufbau ----------------------------------------------------------
  let matTerrain, matTrunk, matLeaf, matBamboo, matRock, matHouse, matPlayer;
  function setup() {
    const T = window.THREE;
    if (!T) { V.error = 'kein THREE'; return false; }
    tier = mobile() ? 'low' : 'high';
    cv = document.createElement('canvas');
    cv.id = 'webglworld';
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none;pointer-events:none;touch-action:none';
    document.body.insertBefore(cv, document.body.firstChild); // unter #game (HUD bleibt oben)
    rd = new T.WebGLRenderer({ canvas: cv, antialias: tier === 'high', alpha: false, powerPreference: 'high-performance' });
    rd.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier === 'high' ? 1.5 : 1.1));
    rd.setClearColor(0x9fb4c8, 1);

    scene = new T.Scene();
    scene.background = new T.Color(0x9fb4c8);
    scene.fog = new T.Fog(0x9fb4c8, 34, 78);
    cam = new T.PerspectiveCamera(FOV, 1, .1, 200);

    scene.add(new T.HemisphereLight(0xd8e6f2, 0x40412f, 1.05));
    sun = new T.DirectionalLight(0xfff0d8, 1.05);
    sun.position.set(30, 60, 20);
    scene.add(sun);

    matTerrain = new T.MeshLambertMaterial({ vertexColors: true });
    matTrunk = new T.MeshLambertMaterial({ color: 0x4a3626 });
    matLeaf = new T.MeshLambertMaterial({ color: 0x2f5a2c });
    matBamboo = new T.MeshLambertMaterial({ color: 0x6f8f3c });
    matRock = new T.MeshLambertMaterial({ color: 0x6c6a63 });
    matHouse = new T.MeshLambertMaterial({ color: 0x6b5540 });
    matPlayer = new T.MeshLambertMaterial({ color: 0xb5352b });

    chunkGrp = new T.Group(); scene.add(chunkGrp);
    propGrp = new T.Group(); scene.add(propGrp);
    thingGrp = new T.Group(); scene.add(thingGrp);

    // Platzhalter-Figuren: Baum = Stamm + Krone (2 Instanzen), Fels = Klumpen.
    dummy = new T.Object3D();
    trees = new T.InstancedMesh(new T.ConeGeometry(.55, 2.2, 6), matLeaf, 420);
    const trunks = new T.InstancedMesh(new T.CylinderGeometry(.14, .18, 1, 5), matTrunk, 420);
    trees.userData.trunks = trunks;
    bamboo = new T.InstancedMesh(new T.BoxGeometry(.18, 2.4, .18), matBamboo, 420);
    rocks = new T.InstancedMesh(new T.DodecahedronGeometry(.7, 0), matRock, 420);
    houses = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), matHouse, 200);
    [trees, trunks, bamboo, rocks, houses].forEach(m => { m.count = 0; m.frustumCulled = false; propGrp.add(m); });

    player = new T.Group();
    const body = new T.Mesh(new T.CapsuleGeometry(.32, .8, 4, 10), matPlayer);
    body.position.y = .85;
    const nose = new T.Mesh(new T.ConeGeometry(.12, .3, 6), new T.MeshLambertMaterial({ color: 0xf0d9a0 }));
    nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.15, -.42);
    player.add(body, nose);
    scene.add(player);

    V.ready = true;
    window.addEventListener('resize', resize);
    return true;
  }

  function disposeGroup(g) {
    for (let i = g.children.length - 1; i >= 0; i--) {
      const m = g.children[i];
      if (m.geometry) m.geometry.dispose();
      g.remove(m);
    }
  }

  function rebuild(cxp, cyp) {
    disposeGroup(chunkGrp);
    for (let j = -VIEW; j <= VIEW; j++) for (let i = -VIEW; i <= VIEW; i++) buildChunk(cxp + i, cyp + j);
    const sp = CS * (VIEW + 1);
    buildProps(cxp * CS - sp, cxp * CS + sp, cyp * CS - sp, cyp * CS + sp);
  }

  function resize() {
    if (!rd) return;
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    rd.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }

  // ---- Bild ------------------------------------------------------------
  function frame(now) {
    if (!V.active()) { V.hide(); return; } // Kampf/Menue: 3D-Welt aus, Arena bzw. 2D uebernimmt
    raf = requestAnimationFrame(frame);
    const t = now / 1000, dt = last ? Math.min(.1, t - last) : 0; last = t;
    const p = SW.Player;
    if (!p) return;
    px += (p.x - px) * Math.min(1, dt * 10); py += (p.y - py) * Math.min(1, dt * 10);
    face = p.face || 0;
    const cxp = Math.floor(p.x / CS), cyp = Math.floor(p.y / CS);
    if (cxp !== lastCx || cyp !== lastCy) { lastCx = cxp; lastCy = cyp; rebuild(cxp, cyp); }
    player.position.set(px, heightAt(px, py), py);
    player.rotation.y = -face + Math.PI; // Blickrichtung (Modell schaut nach -z)
    // Kamera hinter dem Spieler, Blick nach -y (Norden ist oben wie im 2D-Bild).
    cam.position.set(px, heightAt(px, py) + EYE, py + BACK);
    cam.lookAt(px, heightAt(px, py) + .9, py - LOOK);
    recycle(); updateThings();
    rd.render(scene, cam);
    if (V.perf) V.perf.sample(dt, rd.info.render);
  }

  // ---- Oeffentlich ------------------------------------------------------
  V.active = function () {
    return !!(SW.Visual && SW.Visual.isThree && SW.Visual.isThree() && !(SW.Combat && SW.Combat.active) && !(SW.Trials && SW.Trials.active));
  };
  V.show = function () {
    if (!V.ready && !setup()) return false;
    if (cv.style.display !== 'block') { cv.style.display = 'block'; resize(); }
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    return true;
  };
  V.hide = function () { if (raf) cancelAnimationFrame(raf); raf = 0; if (cv) cv.style.display = 'none'; };
  // HUD/Joystick auf #game, waehrend der 3D-Boden darunter liegt.
  V.drawOverlay = function (c, cw, ch) {
    c.clearRect(0, 0, cw, ch);
    const j = SW.Input && SW.Input.joy, dpr = (SW.dpr || 1);
    if (j && j.active) {
      c.strokeStyle = 'rgba(232,224,208,.5)'; c.lineWidth = 3 * dpr; c.beginPath(); c.arc(j.bx * dpr, j.by * dpr, SW.Input.RAD * dpr, 0, 6.2832); c.stroke();
      c.fillStyle = 'rgba(232,224,208,.35)'; c.beginPath(); c.arc(j.cx * dpr, j.cy * dpr, 26 * dpr, 0, 6.2832); c.fill();
    }
  };
  V.heightAt = heightAt;
  return V;
})();
