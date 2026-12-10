'use strict';
// LOD mit meshoptimizer 1.3 (vendor/meshopt): ferne Objekte bekommen weniger Dreiecke.
// Stufe 0 ist die unveraenderte Geometrie aus 3d/js/models.js; Stufe 1 entsteht beim ersten
// Bedarf per MeshoptSimplifier (eigene WASM, lokal, kein Netz) und wird gemerkt.
// Faellt der Simplifier aus (kein WASM, Fehler, zu wenig Dreiecke), bleibt Stufe 0 stehen -
// nichts hier darf in die Bildschleife werfen.
SW.Lod3D = (function () {
  const L = { loaded: false, loading: null, error: null };
  const cache = new Map(), waiting = new Set();
  const stat = { saved: 0, built: 0 };
  let SIMP = null;
  const T = () => window.THREE;

  // Erst laden, wenn die 3D-Welt wirklich etwas braucht (nie im 2D-Stil).
  // Der Build endet mit `export { MeshoptSimplifier }`, ist also ein ES-Modul: import()
  // liefert den Simplifier. Ein Script-Tag wuerde am `export` scheitern.
  function load() {
    if (L.loading) return L.loading;
    L.loading = import(new URL('vendor/meshopt/meshopt_simplifier.js', document.baseURI).href)
      .then(m => {
        SIMP = m.MeshoptSimplifier || null;
        if (!SIMP) { L.error = 'api'; L.loading = null; return false; }
        return Promise.resolve(SIMP.ready).then(() => { L.loaded = true; L.error = null; waiting.clear(); return true; });
      })
      .catch(e => { L.error = (e && e.message) || String(e); L.loading = null; return false; });
    return L.loading;
  }

  const Q = v => Math.round(v * 1e4) / 1e4;
  // Attribute, die eine Modellgeometrie traegt (models.js: position, normal, color).
  const ATTRS = ['position', 'normal', 'color', 'uv'];

  // Nicht indizierte Modelle erst zusammenfassen (gleiche Punkte = ein Punkt): ohne das
  // findet der Simplifier keine Nachbarn und spart fast nichts.
  function weld(geo, tris, src) {
    const P = geo.attributes.position.array, map = new Map();
    const rep = [], idx = new Uint32Array(tris * 3);
    for (let t = 0; t < tris * 3; t++) {
      const i = src ? src[t] : t, o = i * 3;
      const k = Q(P[o]) + ',' + Q(P[o + 1]) + ',' + Q(P[o + 2]);
      let w = map.get(k);
      if (w === undefined) { w = rep.length; map.set(k, w); rep.push(i); }
      idx[t] = w;
    }
    const pos = new Float32Array(rep.length * 3);
    for (let w = 0; w < rep.length; w++) { const o = rep[w] * 3; pos[w * 3] = P[o]; pos[w * 3 + 1] = P[o + 1]; pos[w * 3 + 2] = P[o + 2]; }
    return { idx, pos, rep };
  }

  // Neue, kompakte Geometrie aus den uebrig gebliebenen Dreiecken (nur benutzte Punkte).
  function pack(geo, indices, rep) {
    const Tn = T(), remap = new Map(), used = [], idx = new Uint32Array(indices.length);
    for (let i = 0; i < indices.length; i++) {
      const w = indices[i];
      let u = remap.get(w);
      if (u === undefined) { u = used.length; remap.set(w, u); used.push(w); }
      idx[i] = u;
    }
    const out = new Tn.BufferGeometry();
    for (const name of ATTRS) {
      const a = geo.attributes[name];
      if (!a) continue;
      const n = a.itemSize, src = a.array, dst = new Float32Array(used.length * n);
      for (let u = 0; u < used.length; u++) {
        const o = rep[used[u]] * n, d = u * n;
        for (let c = 0; c < n; c++) dst[d + c] = src[o + c];
      }
      out.setAttribute(name, new Tn.BufferAttribute(dst, n));
    }
    out.setIndex(new Tn.BufferAttribute(used.length > 65535 ? idx : new Uint16Array(idx), 1));
    out.computeBoundingSphere();
    return out;
  }

  // Vereinfachen: liefert eine neue Geometrie oder null (dann bleibt die volle stehen).
  L.simplify = function (geo, ratio) {
    if (!SIMP || !geo || !geo.attributes || !geo.attributes.position) return null;
    const pos = geo.attributes.position;
    const src = geo.index ? geo.index.array : null;
    const tris = Math.floor((src ? src.length : pos.count) / 3);
    if (tris < 8) return null;
    const target = Math.floor(tris * (ratio || .55) / 3) * 3; // Vielfaches von 3, deutlich unter voll
    if (target < 12) return null;
    try {
      const w = weld(geo, tris, src);
      if (w.pos.length / 3 < 4) return null;
      // Fehlertoleranz in Welteinheiten: Baeume sind 10-14 hoch, ein fester Wert waere
      // entweder nichts oder ein Klotz. Gemessen an der Modellgroesse skaliert sie mit.
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const rad = (geo.boundingSphere && geo.boundingSphere.radius) || 1;
      const e1 = Math.max(.01, Math.min(.8, rad * .03)), e2 = Math.max(.02, Math.min(1.2, rad * .05));
      const res = SIMP.simplify(w.idx, w.pos, 3, target, e1, []);
      let indices = res && res[0];
      // Modelle aus vielen getrennten Primitiven haben fast nur Randkanten; der strenge
      // Simplifier laesst sie dann stehen. Sloppy ignoriert Nachbarschaft und spart fuer die
      // Ferne trotzdem - bringt auch das nichts, bleibt die volle Geometrie.
      if (!indices || indices.length > tris * 3 * .92) {
        const loose = SIMP.simplifySloppy(w.idx, w.pos, 3, null, target, e2);
        const alt = loose && loose[0];
        if (alt && alt.length >= 12 && (!indices || alt.length < indices.length)) indices = alt;
      }
      // Unter ~8 % Ersparnis lohnt der zweite Satz Geometrie nicht.
      if (!indices || indices.length < 12 || indices.length > tris * 3 * .92) return null;
      const out = pack(geo, indices, w.rep);
      stat.built++; stat.saved += tris - indices.length / 3;
      return out;
    } catch (e) { L.error = (e && e.message) || String(e); return null; }
  };

  // Geometrie je Stufe: 0 = voll (models.js, zwischengespeichert), 1 = vereinfacht.
  L.geom = function (kind, level, vs) {
    const v = vs || 0, full = SW.Models.prop(kind, { v: v });
    if (!full) return null;
    if (!level) return full;
    const key = kind + '|' + v;
    if (cache.has(key)) { const g = cache.get(key); return g || full; }
    if (!SIMP) {
      if (!waiting.has(key)) { waiting.add(key); load(); }  // naechster Aufruf hat Stufe 1
      return full;
    }
    const g = L.simplify(full, .55);
    cache.set(key, g);
    return g || full;
  };

  L.ready = () => L.loaded;
  L.load = load;
  // Ferne-Gruppen freigeben: nur die eigens gebauten Stufen 1 besitzen die Geometrie;
  // Stufe 0 gehoert models.js und bleibt im Modell-Cache. So waechst der Grafikspeicher
  // beim Wechsel der Welt/Region nicht mit jeder Vereinfachung.
  L.dispose = function () {
    for (const g of cache.values()) {
      if (!g) continue;
      const Md = window.SW && SW.Models;
      let shared = false;
      if (Md && Md.prop && Md.has) {
        for (const kind of (Md.kinds ? Md.kinds() : [])) {
          if (Md.prop(kind, { v: 0 }) === g) { shared = true; break; }
        }
      }
      if (!shared && g.dispose) g.dispose();
    }
    cache.clear(); waiting.clear();
    stat.saved = 0; stat.built = 0;
  };
  L.debug = function () {
    let before = 0, after = 0;
    for (const [k, g] of cache) {
      if (!g) continue;
      const f = SW.Models.prop(k.split('|')[0], { v: +k.split('|')[1] });
      before += (f.index ? f.index.count : f.attributes.position.count) / 3;
      after += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
    return { loaded: L.loaded, error: L.error, keys: cache.size, built: stat.built, tris: [before, after], saved: stat.saved };
  };
  return L;
})();
