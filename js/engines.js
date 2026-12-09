'use strict';
// Engines (0.93.0): die zehn Repos aus dem Reel als vendorbare Browser-Bibliotheken.
// Nur vier davon existieren als Web-Build (Jolt, Recast, Effekseer, meshoptimizer) und liegen
// lokal unter vendor/. Terrain3D, Voxel Tools, Material Maker (Godot) und ozz-animation,
// The Forge, FastNoise2 (C++ ohne Web-Build) lassen sich nur nativ einbinden.
// Jede Probe rechnet wirklich: Jolt lässt eine Kugel fallen, Recast baut ein NavMesh,
// Effekseer laedt einen Effekt in WebGL, meshoptimizer dekodiert einen Vertex-Buffer.
SW.Engines = (function () {
  const V = 'vendor/';
  const T = (k, n) => SW.t(k, n);
  const ITEMS = [
    { id: 'jolt', name: 'Jolt Physics', repo: 'jrouwe/JoltPhysics', what: 'Physik' },
    { id: 'recast', name: 'Recast Navigation', repo: 'recastnavigation/recastnavigation', what: 'Navigation' },
    { id: 'effekseer', name: 'Effekseer', repo: 'effekseer/Effekseer', what: 'Effekte' },
    { id: 'meshopt', name: 'meshoptimizer', repo: 'zeux/meshoptimizer', what: 'Meshes' },
    { id: 'terrain3d', name: 'Terrain3D', repo: 'TokisanGames/Terrain3D', what: 'Terrain', native: 'Godot-4-Erweiterung (C++)' },
    { id: 'voxel', name: 'Voxel Tools', repo: 'Zylann/godot_voxel', what: 'Voxel', native: 'Godot-Modul (C++)' },
    { id: 'materialmaker', name: 'Material Maker', repo: 'RodZill4/material-maker', what: 'Material', native: 'Godot-Werkzeug (kein Web-Build)' },
    { id: 'ozz', name: 'ozz-animation', repo: 'guillaumeblanc/ozz-animation', what: 'Animation', native: 'C++-Bibliothek ohne Web-Build' },
    { id: 'forge', name: 'The Forge', repo: 'ConfettiFX/The-Forge', what: 'Engine', native: 'C++/GPU-Framework ohne Web-Build' },
    { id: 'fastnoise2', name: 'FastNoise2', repo: 'Auburn/FastNoise2', what: 'Rauschen', native: 'nur WASM-Node-Editor, keine Bibliothek' }
  ];
  const st = {};
  ITEMS.forEach(it => { st[it.id] = { state: it.native ? 'native' : 'idle', msg: it.native || '' }; });
  const mods = {};
  let recastInited = false;
  const url = p => new URL(V + p, document.baseURI).href;

  // Vertex-Buffer, mit meshoptimizer 1.3 encodiert (8 Vertices, 12 Byte Stride) - nur fuer die Probe.
  const MESHOPT_B64 = 'oXrqqgAAAICAQEBAAAYAfwEAgH+Af4B/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAA==';
  const b64 = s => {
    const bin = atob(s), a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  };
  const num = v => (Math.round(v * 100) / 100).toString();

  // Manche Bundles (Effekseer) legen das globale Objekt erst nach dem Laden an - kurz warten.
  async function until(fn, ms) {
    const t0 = Date.now();
    while (!fn()) { if (Date.now() - t0 > ms) return false; await new Promise(r => setTimeout(r, 100)); }
    return true;
  }

  async function loadScript(src) {
    if (mods[src]) return mods[src];
    mods[src] = new Promise((ok, bad) => {
      const s = document.createElement('script');
      s.src = src; s.onload = () => ok(); s.onerror = () => bad(new Error('nicht geladen'));
      document.head.appendChild(s);
    });
    return mods[src];
  }

  // Jolt: echte Simulation - Kugel faellt 1 s, Position wird gemessen.
  async function jolt() {
    const Jolt = (await import(url('jolt/jolt-physics.wasm.mjs'))).default;
    const J = await Jolt({ locateFile: () => url('jolt/jolt-physics.wasm.wasm') });
    const L = 0;
    const layers = new J.ObjectLayerPairFilterTable(1); layers.EnableCollision(L, L);
    const bp = new J.BroadPhaseLayer(0), bpi = new J.BroadPhaseLayerInterfaceTable(1, 1);
    bpi.MapObjectToBroadPhaseLayer(L, bp);
    const bpf = new J.ObjectVsBroadPhaseLayerFilterTable(bpi, 1, layers, 1);
    const set = new J.JoltSettings();
    set.mObjectLayerPairFilter = layers; set.mBroadPhaseLayerInterface = bpi; set.mObjectVsBroadPhaseLayerFilter = bpf;
    const jolt = new J.JoltInterface(set);
    const world = jolt.GetPhysicsSystem(), bi = world.GetBodyInterface();
    const bcs = new J.BodyCreationSettings(new J.SphereShape(0.5, null), new J.RVec3(0, 10, 0), new J.Quat(0, 0, 0, 1), J.EMotionType_Dynamic, L);
    const body = bi.CreateBody(bcs);
    bi.AddBody(body.GetID(), J.EActivation_Activate);
    const y0 = body.GetPosition().GetY();
    for (let i = 0; i < 60; i++) jolt.Step(1 / 60, 1);
    const y1 = body.GetPosition().GetY();
    J.destroy(jolt);
    return T('eng_jolt_ok', num(y0) + ' / ' + num(y1));
  }

  // Recast: NavMesh aus einer Bodenflaeche mit einem Loch (Hindernis).
  async function recast() {
    // init() bekommt die Fabrikfunktion; sie laedt recast-navigation.wasm.wasm neben wasm.mjs.
    const Recast = (await import(url('recast/wasm.mjs'))).default;
    const core = await import(url('recast/core.mjs'));
    if (!recastInited) { await core.init(Recast); recastInited = true; }
    const gen = await import(url('recast/generators.mjs'));
    // 20x20 Boden in zwei Streifen, in der Mitte eine Luecke (2 m).
    const P = [], I = [];
    // Recast zaehlt nur nach oben zeigende Dreiecke als begehbar -> Wicklung gegen den Uhrzeigersinn.
    const add = (x0, z0, x1, z1) => { const b = P.length / 3; P.push(x0, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1); I.push(b, b + 2, b + 1, b + 2, b + 3, b + 1); };
    add(0, 0, 20, 8); add(0, 10, 20, 20); add(0, 8, 8, 10); add(12, 8, 20, 10);
    const res = gen.generateSoloNavMesh(new Float32Array(P), new Uint32Array(I), {
      cs: 0.3, ch: 0.2, walkableSlopeAngle: 45, walkableHeight: 2, walkableClimb: 1, walkableRadius: 1,
      maxSimplificationError: 1.3, maxEdgeLen: 12, maxVertsPerPoly: 6, detailSampleDist: 6, detailSampleMaxError: 1
    });
    if (!res.success || !res.navMesh) throw new Error('kein NavMesh');
    let tiles = 0;
    try { tiles = res.navMesh.getMaxTiles(); } catch (e) { tiles = 1; }
    return T('eng_recast_ok', tiles);
  }

  // Effekseer: Effekt in einen WebGL-Kontext laden, einen Frame rechnen.
  async function effekseer() {
    await loadScript(url('effekseer/effekseer.js'));
    // Effekseer baut seine API erst nach dem WASM-Start auf, das dauert ein paar Sekunden.
    const ok = await until(() => window.effekseer && typeof window.effekseer.createContext === 'function' && typeof window.effekseer.initRuntime === 'function', 20000);
    if (!ok) throw new Error(T('eng_no_webgl'));
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) throw new Error(T('eng_no_webgl'));
    if (!mods.ctx) {
      // Ohne initRuntime gibt createContext null zurueck - der WASM-Kern muss erst laden.
      await new Promise((ok, bad) => {
        const t = setTimeout(() => bad(new Error(T('eng_timeout'))), 15000);
        window.effekseer.initRuntime(url('effekseer/effekseer.core.wasm'),
          () => { clearTimeout(t); ok(); }, e => { clearTimeout(t); bad(new Error(String(e || 'WASM'))); });
      });
      mods.ctx = window.effekseer.createContext();
      if (!mods.ctx) throw new Error(T('eng_timeout'));
      mods.ctx.init(gl);
      try { window.effekseer.setRestorationOfStatesFlag(true); } catch (e) { /* aeltere Builds */ }
    }
    const ctx = mods.ctx;
    const eff = await new Promise((ok, bad) => {
      const timer = setTimeout(() => bad(new Error(T('eng_timeout'))), 8000);
      ctx.loadEffect(url('effekseer/Resources/Simple_Ring_Shape1.efk'), 1,
        () => { clearTimeout(timer); ok(true); },
        r => { clearTimeout(timer); bad(new Error(String(r || 'Effekt'))); });
    });
    if (!eff) throw new Error(T('eng_timeout'));
    ctx.update(1 / 60); ctx.draw();
    return T('eng_effekseer_ok');
  }

  // meshoptimizer: Buffer dekodieren und die Eckpunkte pruefen.
  async function meshopt() {
    const { MeshoptDecoder } = await import(url('meshopt/meshopt_decoder.mjs'));
    await MeshoptDecoder.ready;
    const src = b64(MESHOPT_B64), out = new Uint8Array(8 * 12);
    MeshoptDecoder.decodeVertexBuffer(out, 8, 12, src);
    const f = new Float32Array(out.buffer);
    if (f[0] !== 0 || f[1] !== 0 || f[6] !== 2) throw new Error('Daten falsch');
    return T('eng_meshopt_ok', src.length + ' → ' + out.length + ' B');
  }

  const RUN = { jolt, recast, effekseer, meshopt };

  function set(id, state, msg) { st[id] = { state: state, msg: msg || '' }; }
  function busy(id) { return st[id].state === 'load'; }

  async function run(id) {
    const it = ITEMS.filter(i => i.id === id)[0];
    if (!it) return null;
    if (it.native) { set(id, 'native', it.native); return st[id]; }
    if (!RUN[id]) { set(id, 'fail', T('eng_missing')); return st[id]; }
    set(id, 'load', T('eng_loading'));
    try { set(id, 'ready', await RUN[id]()); }
    catch (e) { set(id, 'fail', (e && e.message) || String(e)); }
    return st[id];
  }

  async function runAll() {
    for (const it of ITEMS) if (!it.native) await run(it.id);
  }

  // Menue-Seite: Liste mit Zustand und Probier-Knopf.
  function page(panel) {
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
    const root = el('div', 'pn'); panel.appendChild(root);
    root.appendChild(el('h3', '', T('tab_engines')));
    root.appendChild(el('p', 'dim', T('eng_intro')));
    const head = el('div', 'row');
    head.appendChild(el('span', 'chip', T('eng_web', 4)));
    head.appendChild(el('span', 'chip', T('eng_native_count', 6)));
    const all = el('button', 'btn', T('eng_test_all'));
    all.onclick = () => { all.disabled = true; runAll().then(() => SW.UI.refresh()); };
    head.appendChild(all);
    root.appendChild(head);
    ITEMS.forEach(it => {
      const s = st[it.id], row = el('div', 'row eng-row');
      const box = el('div', 'eng-info');
      box.appendChild(el('b', '', it.name));
      box.appendChild(el('span', 'dim', it.repo + ' · ' + it.what));
      row.appendChild(box);
      const chip = el('span', 'chip eng-' + s.state, T('eng_state_' + s.state));
      row.appendChild(chip);
      if (s.msg) row.appendChild(el('span', 'dim eng-msg', s.msg));
      if (!it.native) {
        const b = el('button', 'btn', T('eng_test'));
        b.disabled = s.state === 'load';
        b.onclick = () => { b.disabled = true; run(it.id).then(() => SW.UI.refresh()); };
        row.appendChild(b);
      }
      root.appendChild(row);
    });
  }

  return { items: ITEMS, state: st, run, runAll, page };
})();
