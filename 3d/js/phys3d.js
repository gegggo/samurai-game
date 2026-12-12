'use strict';
// Jolt-Physik (0.93.1): der Spieler steht in der 3D-Ansicht auf einer echten Jolt-Hoehenflaeche.
// Der Boden unter ihm kommt aus einem Raycast gegen die simulierte Flaeche, nicht mehr aus der
// Handformel. Faellt Jolt aus (kein WASM, Ladefehler), liefert groundAt null und js/player.js
// rechnet wie bisher mit SW.World3D.heightAt - das Spiel merkt nichts davon.
// Geladen wird nur, wenn der 3D-Stil laeuft und der Boden zum ersten Mal gefragt wird.
SW.Phys3D = (function () {
  const V = { ready: false };
  const AREA = 64, SAMPLES = 65;            // 64 Kacheln Kantenlaenge, ein Sample je Kachel
  const CELL = AREA / (SAMPLES - 1);
  const HALF = (SAMPLES - 1) * CELL / 2;    // 32 Kacheln vom Mittelpunkt zum Rand
  const RAY_LEN = 400;                      // senkrechter Strahl: reicht fuer 300 Kacheln Berge
  const SELF = document.currentScript && document.currentScript.src;
  const BASE = SELF ? new URL('../../vendor/jolt/', SELF).href : new URL('vendor/jolt/', document.baseURI).href;
  let J = null, jolt = null, bi = null, bodyId = null, tshape = null, ray = null, hit = null;
  let ready = false, cx = 1e9, cy = 1e9, busy = false, err = null, lastStep = 0, lastGround = null, builds = 0;

  // Hoehe aus der Anzeige (dieselbe Flaeche, auf der der Spieler laeuft).
  function H(x, y) {
    const W3 = SW.World3D;
    return (W3 && W3.heightAt) ? W3.heightAt(x, y) : 0;
  }

  function setup() {
    const L = 0;
    const layers = new J.ObjectLayerPairFilterTable(1); layers.EnableCollision(L, L);
    const bp = new J.BroadPhaseLayer(0), bpi = new J.BroadPhaseLayerInterfaceTable(1, 1);
    bpi.MapObjectToBroadPhaseLayer(L, bp);
    const objBp = new J.ObjectVsBroadPhaseLayerFilterTable(bpi, 1, layers, 1);
    const set = new J.JoltSettings();
    set.mObjectLayerPairFilter = layers;
    set.mBroadPhaseLayerInterface = bpi;
    set.mObjectVsBroadPhaseLayerFilter = objBp;
    jolt = new J.JoltInterface(set);
    bi = jolt.GetPhysicsSystem().GetBodyInterface();
    ray = new J.RRayCast();
    hit = new J.RayCastResult();
  }

  // Hoehenflaeche um (px, py) bauen. Ein statischer Koerper, ein Raycast je Bodenfrage.
  function build(px, py) {
    const sx = Math.round(px), sy = Math.round(py);
    const s = new J.HeightFieldShapeSettings();
    s.mSampleCount = SAMPLES;
    s.mBlockSize = 2;
    s.mScale.Set(CELL, 1, CELL);
    s.mOffset.Set(-HALF, 0, -HALF);        // Flaeche mittig um den Koerper
    s.mHeightSamples.resize(SAMPLES * SAMPLES);
    // Sample-Reihenfolge von Jolt: Index = y * mSampleCount + x (x = Kachel-X, y = Kachel-Z).
    const view = new Float32Array(J.HEAPF32.buffer, J.getPointer(s.mHeightSamples.data()), SAMPLES * SAMPLES);
    for (let j = 0; j < SAMPLES; j++) {
      const wz = sy - HALF + j * CELL;
      for (let i = 0; i < SAMPLES; i++) view[j * SAMPLES + i] = H(sx - HALF + i * CELL, wz);
    }
    const shape = s.Create().Get();
    if (bodyId !== null) { bi.RemoveBody(bodyId); bi.DestroyBody(bodyId); bodyId = null; tshape = null; }
    const cs = new J.BodyCreationSettings(shape, new J.RVec3(sx, 0, sy), new J.Quat(0, 0, 0, 1), J.EMotionType_Static, 0);
    const body = bi.CreateBody(cs);
    bi.AddBody(body.GetID(), J.EActivation_Activate);
    bodyId = body.GetID();
    tshape = bi.GetTransformedShape(bodyId);
    cx = sx; cy = sy; builds++;
  }

  async function load() {
    if (J || busy) return false;
    busy = true;
    try {
      const mod = await import(BASE + 'jolt-physics.wasm.mjs');
      J = await mod.default({ locateFile: f => BASE + f });
      setup();
      ready = true; err = null;
    } catch (e) {
      J = null; ready = false; err = e || 'load';
    }
    busy = false;
    return V.ready;
  }

  // Boden unter (x, y) aus der Physikflaeche; null = noch nicht bereit / kein Treffer.
  V.groundAt = function (x, y) {
    if (!ready) { if (!J && !err && !busy) load(); return null; }
    if (!isFinite(x) || !isFinite(y)) return null;
    if (Math.abs(x - cx) > AREA / 4 || Math.abs(y - cy) > AREA / 4) {
      if (busy) return lastGround;
      busy = true;
      try { build(x, y); } catch (e) { err = e; ready = false; busy = false; return null; }
      busy = false;
    }
    const top = Math.max(H(x, y), lastGround === null ? -1e3 : lastGround) + RAY_LEN * .25;
    try {
      ray.mOrigin.Set(x, top, y);
      ray.mDirection.Set(0, -RAY_LEN, 0);
      hit.Reset();
      tshape.CastRay(ray, hit);
    } catch (e) { err = e; ready = false; return null; }
    if (!(hit.mFraction <= 1)) return null; // ausserhalb der Flaeche: Handformel bleibt zustaendig
    lastGround = top - RAY_LEN * hit.mFraction;
    return lastGround;
  };

  // Welt weiterschalten. Die Flaeche ist statisch, der Schritt haelt den Koerper nur wach;
  // hoechstens einmal je Frame, damit er nichts kostet.
  V.step = function () {
    if (!ready) return false;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (now - lastStep < 14) return false;
    lastStep = now;
    try { jolt.Step(1 / 60, 1); } catch (e) { err = e; ready = false; return false; }
    syncDebris(now);
    return true;
  };

  // ---- Truemmer (0.95.0): echte Jolt-Koerper fuer Holzspaene und Steinsplitter --------
  // Beim Hacken und beim Zerschlagen von Findlingen fliegen kleine dynamische Kaesten.
  // Sie fallen, prellen auf der Hoehenflaeche ab und verschwinden nach ihrer Lebenszeit.
  // Ein einziges InstancedMesh zeichnet alle: die ganze Sache kostet einen Draw-Call.
  // Ohne Jolt oder Three bleibt alles wie vorher - jede Funktion hier gibt dann 0 zurueck
  // und wirft nie in den Bild-Loop.
  const DEB_MAX = 48;                      // sichtbare Truemmer gleichzeitig (ein Draw-Call)
  const deb = new Array(DEB_MAX).fill(null);
  const shapes = new Map();               // Boxform je Groesse: kein Form-Leck bei jedem Span
  let debMesh = null, debScene = null, debDummy = null, debZero = null, debCursor = 0;
  let debSpawned = 0, debErr = null, debT = 0, debColor = null;

  // Szene finden: world3d.js gibt seine Szene auf Wunsch heraus; sonst per debrisAttach(scene).
  function findScene() {
    if (debScene) return debScene;
    const W3 = SW.World3D;
    if (!W3) return null;
    try {
      if (typeof W3.scene === 'function') { const s = W3.scene(); if (s && s.isScene) return s; }
      if (W3.scene && W3.scene.isScene) return W3.scene;
    } catch (e) { /* Szene ist optional */ }
    return null;
  }
  function makeMesh(scene) {
    const T = window.THREE;
    if (!T || !scene || debMesh) return debMesh;
    debScene = scene;
    const mat = new T.MeshLambertMaterial({ color: 0xffffff }); // Instanzfarbe traegt Holz/Stein
    debMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat, DEB_MAX);
    if (T.DynamicDrawUsage) debMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    debMesh.frustumCulled = false;
    debDummy = new T.Object3D();
    debZero = new T.Matrix4().makeScale(0, 0, 0);
    debColor = new T.Color();
    for (let i = 0; i < DEB_MAX; i++) {
      debMesh.setMatrixAt(i, debZero);
      debMesh.setColorAt(i, debColor.setHex(0x8a6a3a));
    }
    debMesh.instanceMatrix.needsUpdate = true;
    if (debMesh.instanceColor) debMesh.instanceColor.needsUpdate = true;
    scene.add(debMesh);
    return debMesh;
  }
  function dropDeb(i) {
    const d = deb[i];
    if (!d) return;
    try { bi.RemoveBody(d.id); bi.DestroyBody(d.id); } catch (e) { debErr = e; }
    deb[i] = null;
    if (debMesh) { debMesh.setMatrixAt(i, debZero); debMesh.instanceMatrix.needsUpdate = true; }
  }
  function freeSlot() {
    for (let i = 0; i < DEB_MAX; i++) {
      const s = (debCursor + i) % DEB_MAX;
      if (!deb[s]) { debCursor = (s + 1) % DEB_MAX; return s; }
    }
    // Voll: den aeltesten Truemmer ersetzen, statt gar nichts zu zeigen.
    let best = -1, bt = -1;
    for (let i = 0; i < DEB_MAX; i++) if (deb[i] && deb[i].t > bt) { bt = deb[i].t; best = i; }
    if (best >= 0) { dropDeb(best); return best; }
    return -1;
  }
  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;
  const int = (v, a, b) => Math.max(a, Math.min(b, Math.round(num(v, a))));

  // n Koerper an (x, y, z) ausstossen; o = { vx, vz, vy, spread, size, life, color, scene }.
  V.debris = function (x, y, z, n, o) {
    if (!ready || !J || !bi) return 0;
    if (!isFinite(x) || !isFinite(y) || !isFinite(z)) return 0;
    const opt = o || {};
    if (!debMesh) makeMesh(opt.scene || findScene());
    const cnt = int(n, 1, 10);
    const size0 = Math.max(.04, num(opt.size, .18)), life = Math.max(.3, num(opt.life, 4));
    const vx = num(opt.vx, 0), vy = Math.max(0, num(opt.vy, 3.4)), vz = num(opt.vz, 0);
    const spread = Math.max(0, num(opt.spread, 1.6)), col = opt.color || 0x8a6a3a;
    let made = 0;
    for (let k = 0; k < cnt; k++) {
      const slot = freeSlot(); if (slot < 0) break;
      const s = size0 * (.72 + Math.random() * .62);
      const a = Math.random() * 6.2832, r = Math.random() * spread * .28;
      // Zufaellige Startdrehung (Achse/Winkel) - sonst fliegen alle Kaesten gleich ausgerichtet.
      const ang = Math.random() * 6.2832;
      let ax = Math.random() - .5, ay = Math.random() - .5, az = Math.random() - .5;
      const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
      const sn = Math.sin(ang * .5);
      try {
        const sk = Math.round(s * 100) / 100;
        let shape = shapes.get(sk);
        if (!shape) { shape = new J.BoxShape(new J.Vec3(sk * .5, sk * .42, sk * .62), .01); shapes.set(sk, shape); }
        const cs = new J.BodyCreationSettings(shape,
          new J.RVec3(x + Math.cos(a) * r, y + .18 + Math.random() * .35, z + Math.sin(a) * r),
          new J.Quat(ax * sn, ay * sn, az * sn, Math.cos(ang * .5)), J.EMotionType_Dynamic, 0);
        cs.mRestitution = .35; cs.mFriction = .7;
        const body = bi.CreateBody(cs), id = body.GetID();
        bi.AddBody(id, J.EActivation_Activate);
        bi.SetLinearVelocity(id, new J.Vec3(
          vx + Math.cos(a) * (.6 + Math.random()) + (Math.random() - .5),
          vy * (.7 + Math.random() * .6),
          vz + Math.sin(a) * (.6 + Math.random()) + (Math.random() - .5)));
        bi.SetAngularVelocity(id, new J.Vec3((Math.random() - .5) * 9, (Math.random() - .5) * 9, (Math.random() - .5) * 9));
        // Etwas staerkere Schwerkraft: die Truemmer liegen nach ~1,5 s, statt zu schweben.
        try { bi.SetGravityFactor(id, 2.4); } catch (e) { /* aeltere Builds */ }
        deb[slot] = { id: id, t: 0, life: life * (.8 + Math.random() * .4), size: s };
        if (debMesh && debColor) debMesh.setColorAt(slot, debColor.setHex(col));
        debSpawned++; made++;
      } catch (e) { debErr = e; break; }
    }
    if (made && debMesh) {
      debMesh.instanceMatrix.needsUpdate = true;
      if (debMesh.instanceColor) debMesh.instanceColor.needsUpdate = true;
    }
    return made;
  };
  // Positionen der Koerper in das InstancedMesh schreiben (nach jedem Physikschritt).
  function syncDebris(now) {
    if (!debMesh || !bi) return;
    const dt = debT ? Math.min(.12, Math.max(0, (now - debT) / 1000)) : .016;
    debT = now;
    for (let i = 0; i < DEB_MAX; i++) {
      const d = deb[i];
      if (!d) continue;
      d.t += dt;
      if (d.t > d.life) { dropDeb(i); continue; }
      try {
        const p = bi.GetPosition(d.id), q = bi.GetRotation(d.id);
        if (p.GetY() < -80) { dropDeb(i); continue; } // aus der Welt gefallen
        debDummy.position.set(p.GetX(), p.GetY(), p.GetZ());
        debDummy.quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
        debDummy.scale.setScalar(d.size);
        debDummy.updateMatrix();
        debMesh.setMatrixAt(i, debDummy.matrix);
      } catch (e) { debErr = e; dropDeb(i); }
    }
    debMesh.instanceMatrix.needsUpdate = true;
  }
  // Szene von aussen setzen (world3d.js hat sie; hier gibt es keinen Renderer).
  V.debrisAttach = function (scene) {
    if (scene && scene.isScene) { debScene = scene; if (!debMesh) makeMesh(scene); }
    return !!debMesh;
  };
  V.debrisDetach = function () {
    if (debMesh) {
      try { if (debMesh.parent) debMesh.parent.remove(debMesh); } catch (e) { /* Szene schon weg */ }
      try { if (debMesh.geometry) debMesh.geometry.dispose(); } catch (e) { /* optional */ }
      try { if (debMesh.material) debMesh.material.dispose(); } catch (e) { /* optional */ }
    }
    debMesh = null; debScene = null; debDummy = null; debZero = null; debColor = null;
    return true;
  };
  V.debrisClear = function () { for (let i = 0; i < DEB_MAX; i++) dropDeb(i); return true; };
  V.debrisDebug = function () {
    let alive = 0;
    for (let i = 0; i < DEB_MAX; i++) if (deb[i]) alive++;
    return { ready: ready && !!bi, alive: alive, spawned: debSpawned, max: DEB_MAX,
      mesh: !!debMesh, error: debErr ? String((debErr && debErr.message) || debErr) : null };
  };

  V.wake = function () { if (!J && !err) load(); return ready; };
  V.ready = function () { return ready && !!tshape; };
  V.debug = function () {
    return { ready: V.ready(), loading: busy, error: err ? String((err && err.message) || err) : null,
             center: cx === 1e9 ? null : [cx, cy], area: AREA, samples: SAMPLES, builds: builds,
             body: bodyId !== null, lastGround: lastGround };
  };
  return V;
})();
