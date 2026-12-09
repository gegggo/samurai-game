'use strict';
// Recast-NavMesh (0.94.0): Wege fuer die Gegner im 3D-Stil. Rechnet aus dem Gelaende um den
// Spieler ein NavMesh (recast-navigation 0.44, lokal unter vendor/recast) und liefert
// Wegpunkte in Kachelkoordinaten. Faellt still aus: ohne WebGL/3D oder bei Fehlern gibt
// path() null zurueck, dann laeuft im Weltkampf weiter der alte A*.
// Kein Spielzustand: es wird nur gelesen (Kacheln, Hoehen) und nie etwas geschrieben.
SW.Nav3D = (function () {
  const V = { error: null };
  const SPAN = 40;          // Kantenlaenge des NavMesh-Feldes in Kacheln
  const HALF = SPAN / 2;
  const REBUILD_DIST = 8;   // Kacheln: weiter weg vom Bauzentrum -> neu bauen
  const BUILD_GAP = 1200;   // ms: hoechstens ein Bau je 1,2 s (kein Ruckeln)
  const CFG = {             // 1 Kachel = 1 Welteinheit; cs 0.5 = 2 Zellen je Kachel
    cs: .5, ch: .25, walkableSlopeAngle: 46, walkableHeight: 2, walkableClimb: 1.2,
    walkableRadius: .55, maxSimplificationError: 1.3, maxEdgeLen: 12,
    maxVertsPerPoly: 6, detailSampleDist: 6, detailSampleMaxError: 1
  };
  let core = null, gen = null, inited = false, initFail = false;
  let cur = null;           // { navMesh, query, center, tiles, tris }
  let building = false, lastStart = -1e9, seq = 0;
  const abs = Math.abs;

  const W = () => SW.World;
  const water = t => { const T = W().T; return t === T.WATER || t === T.SEA || t === T.DEEP; };
  const mod = p => new URL('vendor/recast/' + p, document.baseURI).href;

  // WASM + Module einmal laden. init() will die Fabrikfunktion (Default-Export), nicht die Instanz.
  async function initModules() {
    if (inited) return true;
    if (initFail) return false;
    try {
      const factory = (await import(mod('wasm.mjs'))).default;
      core = await import(mod('core.mjs'));
      await core.init(factory);
      gen = await import(mod('generators.mjs'));
      inited = true; V.error = null;
      return true;
    } catch (e) {
      initFail = true; V.error = (e && e.message) || String(e);
      return false;
    }
  }

  // Ein Dreieckpaar je begehbarer Kachel, Wicklung wie in der Probe (js/engines.js recast()):
  // Recast nimmt nur nach oben zeigende Dreiecke als Boden.
  function terrain(cx, cy) {
    const T = W(), H = SW.World3D && SW.World3D.heightAt;
    if (!H) return null;
    const x0 = Math.max(0, Math.floor(cx) - HALF), y0 = Math.max(0, Math.floor(cy) - HALF);
    const P = [], I = [];
    let tiles = 0;
    for (let j = 0; j < SPAN; j++) for (let i = 0; i < SPAN; i++) {
      const wx = x0 + i, wy = y0 + j;
      if (wx >= T.WIDTH || wy >= T.HEIGHT) continue;
      if (water(T.t(wx, wy)) || T.solid(wx, wy)) continue;   // Wasser und Hindernisse: Loch im Netz
      const a = H(wx, wy), b = H(wx + 1, wy), c = H(wx, wy + 1), d = H(wx + 1, wy + 1);
      if (!isFinite(a) || !isFinite(b) || !isFinite(c) || !isFinite(d)) continue;
      const o = P.length / 3;
      P.push(wx, a, wy, wx + 1, b, wy, wx, c, wy + 1, wx + 1, d, wy + 1);
      I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
      tiles++;
    }
    return tiles < 16 ? null : { P: new Float32Array(P), I: new Uint32Array(I), tiles };
  }

  async function build(cx, cy) {
    if (building) return;
    building = true; lastStart = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const my = ++seq;
    try {
      if (!(await initModules())) return;
      const g = terrain(cx, cy);
      if (!g) { V.error = 'zu wenig Boden'; return; }
      const res = gen.generateSoloNavMesh(g.P, g.I, CFG);
      if (!res.success || !res.navMesh) { V.error = String((res && res.error) || 'kein NavMesh'); return; }
      if (my !== seq) { try { res.navMesh.destroy(); } catch (e) { /* egal */ } return; }
      const q = new core.NavMeshQuery(res.navMesh);
      const old = cur;
      cur = { navMesh: res.navMesh, query: q, center: { x: cx, y: cy }, tiles: g.tiles, tris: g.I.length / 3 };
      V.error = null;
      if (old) { try { old.query.destroy(); } catch (e) { /* egal */ } try { old.navMesh.destroy(); } catch (e) { /* egal */ } }
    } catch (e) {
      V.error = (e && e.message) || String(e);
    } finally {
      building = false;
    }
  }

  // Neu bauen, wenn das Feld fehlt oder der Spieler aus seinem Kern gelaufen ist.
  function maybeBuild(cx, cy) {
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (now - lastStart < BUILD_GAP) return;
    if (cur && abs(cx - cur.center.x) <= REBUILD_DIST && abs(cy - cur.center.y) <= REBUILD_DIST) return;
    build(cx, cy);
  }

  // Weg in Kachelkoordinaten [[x,y], ...] ohne den Startpunkt, oder null.
  V.path = function (sx, sy, tx, ty) {
    const H = SW.World3D && SW.World3D.heightAt, P = SW.Player;
    if (!H || !P) return null;
    if (!cur) { maybeBuild(P.x, P.y); return null; }
    maybeBuild(P.x, P.y);
    try {
      const r = cur.query.computePath(
        { x: sx, y: H(sx, sy), z: sy }, { x: tx, y: H(tx, ty), z: ty },
        { halfExtents: { x: 1.5, y: 2.5, z: 1.5 }, maxStraightPathPoints: 128 });
      if (!r || !r.success || !r.path || r.path.length < 2) return null;
      const out = [];
      for (let i = 1; i < r.path.length; i++) out.push([r.path[i].x, r.path[i].z]);
      return out.length ? out : null;
    } catch (e) { V.error = (e && e.message) || String(e); return null; }
  };
  V.ready = () => !!cur;
  V.debug = () => ({
    built: !!cur, building: building, center: cur ? cur.center : null, tiles: cur ? cur.tiles : 0,
    tris: cur ? cur.tris : 0, span: SPAN, error: V.error
  });
  return V;
})();
