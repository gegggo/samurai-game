'use strict';
// Zentrale Asset-Verwaltung fuer die 3D-Welt (0.99.0).
// Eine Stelle fuer Modelle, Texturen, Materialien und Varianten. Modelle aus
// 3d/js/models.js sind prozedural und werden hier nur verwaltet (Name -> Geometrie,
// Referenzzaehler, Freigabe). Echte GLB-/glTF-Dateien koennen ergaenzt werden; fehlt
// der Loader oder die Datei, meldet die Verwaltung das klar und die Welt nimmt das
// prozedurale Modell. Nichts hier darf die Bildschleife anhalten oder werfen.
//
// Namenskonvention:  model/<kind>@v<variante>   texture/<pfad-ohne-endung>
//                    material/<name>            gltf/<pfad>
SW.Assets3D = (function () {
  const A = { version: '0.99.0' };
  const geo = new Map();      // Name -> { object, refs, meta, kind }
  const tex = new Map();      // Pfad -> { object, refs }
  const mat = new Map();      // Name -> { object, refs }
  const missing = [];         // fehlende Dateien/Modelle mit Grund
  const errors = [];          // Ladefehler (GLB, Textur)
  let created = 0, released = 0;

  const warn = (msg, data) => {
    if (typeof console !== 'undefined' && console.warn) console.warn('[Assets3D] ' + msg, data || '');
  };
  function noteMissing(name, reason) {
    if (!missing.some(m => m.name === name)) missing.push({ name: name, reason: reason || 'missing' });
    warn('missing ' + name + ' (' + (reason || 'missing') + ')');
  }
  const modelName = (kind, v) => 'model/' + String(kind) + '@v' + ((v | 0) || 0);
  const ext = p => { const s = String(p || ''); const i = s.lastIndexOf('.'); return i < 0 ? '' : s.slice(i + 1).toLowerCase(); };

  // ---- Registrierung und Referenzzaehlung -------------------------------
  // registerGeometry: von models.js nach dem Bau einer Sorte aufgerufen. Mehrfachaufrufe
  // mit derselben Geometrie zaehlen nicht hoch (es ist dieselbe Instanz im Cache).
  A.registerGeometry = function (name, object, meta) {
    if (!name || !object) return null;
    let e = geo.get(name);
    if (e) { e.refs++; return e; }
    e = { object: object, refs: 1, meta: meta || null, kind: (meta && meta.kind) || name };
    geo.set(name, e); created++;
    return e;
  };
  // acquire: Eintrag holen, ohne zu bauen (Welt/Modelle bauen selbst).
  A.model = function (kind, v) {
    const name = modelName(kind, v);
    let e = geo.get(name);
    if (!e) {
      const Md = window.SW && SW.Models;
      if (Md && Md.prop && Md.has && Md.has(kind)) {
        const g = Md.prop(kind, { v: v | 0 });
        e = geo.get(name) || A.registerGeometry(name, g, { kind: kind, v: v | 0 });
      }
    }
    if (!e) { noteMissing(name, 'no model'); return null; }
    return e.object;
  };
  A.has = function (kind, v) {
    const Md = window.SW && SW.Models;
    if (Md && Md.has) return Md.has(kind) || geo.has(modelName(kind, v));
    return geo.has(modelName(kind, v));
  };
  A.release = function (name) {
    const e = geo.get(name);
    if (!e) return false;
    e.refs--;
    if (e.refs > 0) return true;
    if (e.object && e.object.dispose) e.object.dispose();
    geo.delete(name); released++;
    return true;
  };
  // Alle nicht mehr benutzten Modelle freigeben (Grafikspeicher).
  A.disposeUnused = function () {
    let n = 0;
    for (const [name, e] of Array.from(geo)) {
      if (e.refs <= 0) { if (e.object && e.object.dispose) e.object.dispose(); geo.delete(name); released++; n++; }
    }
    return n;
  };

  // ---- Texturen und Materialien -----------------------------------------
  A.texture = function (path) {
    if (!path) return null;
    let e = tex.get(path);
    if (e) { e.refs++; return e.object; }
    const T = window.THREE;
    if (!T || !T.TextureLoader) { noteMissing('texture/' + path, 'no THREE'); return null; }
    try {
      const t = new T.TextureLoader().load(path, undefined, undefined, () => {
        errors.push({ name: 'texture/' + path, reason: 'load' });
        warn('texture failed', path);
      });
      e = { object: t, refs: 1 }; tex.set(path, e); created++;
      return t;
    } catch (ex) { errors.push({ name: 'texture/' + path, reason: String(ex) }); return null; }
  };
  A.releaseTexture = function (path) {
    const e = tex.get(path);
    if (!e) return false;
    e.refs--;
    if (e.refs <= 0) { if (e.object && e.object.dispose) e.object.dispose(); tex.delete(path); released++; }
    return true;
  };
  A.material = function (name, factory) {
    if (!name) return null;
    let e = mat.get(name);
    if (e) { e.refs++; return e.object; }
    if (typeof factory !== 'function') return null;
    try {
      e = { object: factory(), refs: 1 }; mat.set(name, e); created++;
      return e.object;
    } catch (ex) { errors.push({ name: 'material/' + name, reason: String(ex) }); return null; }
  };
  A.releaseMaterial = function (name) {
    const e = mat.get(name);
    if (!e) return false;
    e.refs--;
    if (e.refs <= 0) { if (e.object && e.object.dispose) e.object.dispose(); mat.delete(name); released++; }
    return true;
  };

  // ---- GLB / glTF --------------------------------------------------------
  // GLTFLoader wird lokal nicht mitgeliefert (3d/vendor enthaelt nur three.min.js).
  // Der Haken ist vorbereitet: liegt der Loader spaeter lokal vor, laedt diese Funktion
  // echte Modelle; sonst bleibt das prozedurale Modell und der Grund wird protokolliert.
  const gltfCache = new Map();
  A.hasGltfLoader = function () { const T = window.THREE; return !!(T && T.GLTFLoader); };
  A.loadGLB = function (url, opt) {
    const key = String(url);
    if (!A.hasGltfLoader()) {
      noteMissing('gltf/' + key, 'no loader');
      return Promise.resolve(null);
    }
    if (gltfCache.has(key)) return gltfCache.get(key);
    const T = window.THREE;
    const p = new Promise(resolve => {
      try {
        new T.GLTFLoader().load(key, g => resolve(g), undefined, e => {
          errors.push({ name: 'gltf/' + key, reason: String(e && e.message || e) });
          warn('glb failed', key);
          resolve(null);
        });
      } catch (ex) { errors.push({ name: 'gltf/' + key, reason: String(ex) }); resolve(null); }
    });
    gltfCache.set(key, p);
    return p;
  };
  // Modell mit Rueckfall: echte Datei, sonst prozedurale Sorte (Welt bleibt spielbar).
  A.modelWithFallback = function (url, kind, v) {
    return A.loadGLB(url).then(g => {
      if (g && g.scene) return g.scene;
      return A.model(kind, v);
    });
  };

  // ---- Pruefung ----------------------------------------------------------
  // Meldet fehlende Modelle und unbenutzte Eintraege. Kein Netzwerk, keine Ausnahme.
  A.validate = function (manifest) {
    const out = { ok: true, checked: 0, missing: [], extra: [], kinds: [] };
    const list = manifest || (window.SW && SW.Models && SW.Models.kinds ? SW.Models.kinds() : []);
    for (const kind of list) {
      out.checked++;
      const Md = window.SW && SW.Models;
      const good = !!(Md && Md.has && Md.has(kind));
      if (!good) { out.ok = false; out.missing.push(String(kind)); noteMissing('model/' + kind, 'not built'); }
      else out.kinds.push(String(kind));
    }
    for (const name of geo.keys()) {
      const m = /^model\/(.+?)@v(\d+)$/.exec(name);
      if (!m) continue;
      const Md = window.SW && SW.Models;
      if (Md && Md.has && !Md.has(m[1])) out.extra.push(name);
    }
    return out;
  };
  A.path = function (kind, v) { return '3d/assets/models/' + String(kind) + (v ? '_v' + v : '') + '.glb'; };
  A.debug = function () {
    return {
      version: A.version, models: geo.size, textures: tex.size, materials: mat.size,
      created: created, released: released, missing: missing.slice(0, 20), missingCount: missing.length,
      errors: errors.slice(0, 20), errorCount: errors.length,
      gltf: A.hasGltfLoader()
    };
  };
  A.reset = function () { missing.length = 0; errors.length = 0; };
  return A;
})();
