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
  const A = { version: '0.99.9' };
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
  // Eigene Modelle (0.99.8): 3d/js/glb3d.js liest GLB lokal, ohne GLTFLoader und
  // ohne CDN. Erwartet wird eine Datei je Modellart, benannt wie die Sorte aus
  // models.js (z. B. torii.glb, house_a.glb, teahouse.glb). Fehlt die Datei, bleibt
  // das prozedurale Modell. models.json daneben darf Groesse und Drehung setzen.
  const gltfCache = new Map();
  const glb = new Map();          // Sorte -> fertige Gruppe (Fuss auf y=0)
  const glbFound = [], glbBad = [];
  let glbJob = null, glbMissing = 0;
  A.GLB_DIR = '3d/assets/models/';
  A.hasGltfLoader = function () { const T = window.THREE; return !!(T && T.GLTFLoader) || !!(window.SW && SW.GLB3D); };
  // Rohdatei laden (ohne Sorte). Bleibt fuer Aufrufer, die nur eine Datei wollen.
  A.loadGLB = function (url, opt) {
    const key = String(url);
    const G = window.SW && SW.GLB3D;
    if (!G || !G.load) { noteMissing('gltf/' + key, 'no loader'); return Promise.resolve(null); }
    if (gltfCache.has(key)) return gltfCache.get(key);
    const p = G.load(key, opt || {}).then(g => (g && g.isObject3D ? g : null));
    gltfCache.set(key, p);
    return p;
  };
  // Modell mit Rueckfall: echte Datei, sonst prozedurale Sorte (Welt bleibt spielbar).
  A.modelWithFallback = function (url, kind, v) {
    return A.loadGLB(url).then(g => g || A.model(kind, v));
  };
  // Alle Moeglichkeiten einmal laden. Laeuft im 3D-Start (3d/loader.js) mit Zeitlimit;
  // danach ist die Welt synchron und braucht kein Warten je Objekt.
  A.preloadGLB = function (opt) {
    if (glbJob) return glbJob;
    const G = window.SW && SW.GLB3D, Md = window.SW && SW.Models;
    if (!G || !G.load || !Md || !Md.kinds) return Promise.resolve(A);
    const dir = (opt && opt.dir) || A.GLB_DIR;
    const kinds = Md.kinds();
    const heightOf = k => { try { return Md.propHeight ? Md.propHeight(k, 0) : 0; } catch (e) { return 0; } };
    const readManifest = fetch(dir + 'models.json', { cache: 'no-cache' })
      .then(r => (r && r.ok ? r.json() : null)).catch(() => null);
    const jobs = readManifest.then(man => {
      const m = man && typeof man === 'object' ? man : null;
      // models.json da? Dann genau die Eintraege laden (keine vergeblichen Anfragen).
      // Ohne Liste werden alle Sortennamen probiert: <sorte>.glb.
      const list = m ? Object.keys(m) : kinds;
      const work = [];
      for (const kind of list) {
        const cfg = m ? m[kind] : undefined;
        if (cfg === false) continue;
        const o = cfg && typeof cfg === 'object' ? cfg : {};
        const file = typeof cfg === 'string' ? cfg : (o.file || kind + '.glb');
        const url = /^(?:\/|\.\/|3d\/|assets\/)/.test(file) ? file : dir + file;
        const height = (+o.height > 0 ? +o.height : heightOf(kind)) * (+o.scale > 0 ? +o.scale : 1);
        work.push(G.load(url, { height: height > 0 ? height : 1, rotate: +o.rotate || 0 }).then(proto => {
          if (!proto) {
            const why = G.reason ? G.reason(url) : '';
            if (/http 404/.test(why)) glbMissing++;
            else glbBad.push({ kind: kind, reason: why || 'unknown' });
            return;
          }
          // Import-Normalisierung: Hoehe steht in models.json (oder Modellwert), nie
          // implizit aus der Dateigroesse. So bleibt das Verhaeltnis zum Spieler gleich.
          if (proto.userData && proto.userData.glb) {
            proto.userData.glb.kind = kind;
            proto.userData.glb.manifestHeight = +o.height > 0 ? +o.height : null;
          }
          glb.set(kind, proto);
          glbFound.push(kind);
        }));
      }
      return Promise.all(work);
    });
    // Zeitlimit: eine grosse oder langsame Datei haelt den 3D-Start nicht auf.
    glbJob = Promise.race([jobs, new Promise(r => setTimeout(r, (opt && opt.ms) || 9000))])
      .catch(() => null)
      .then(() => { if (glbFound.length) warn('GLB geladen: ' + glbFound.length + ' (' + glbFound.join(', ') + ')'); return A; });
    // Kam eine Datei erst nach dem Zeitlimit, stand die Welt schon. Dann die
    // naechsten Chunks neu bauen, damit GLB-Klone und Collider nicht fehlen.
    jobs.then(() => {
      if (window.SW && SW.World3D && SW.World3D.refreshGlb) SW.World3D.refreshGlb();
    }).catch(() => {});
    return glbJob;
  };
  // Fertiges Modell einer Sorte oder null. clone() teilt Geometrie/Material.
  A.glb = function (kind) { return glb.get(String(kind)) || null; };
  A.glbInfo = function () {
    const out = { loaded: [], failed: glbBad.slice(0, 10), missing: glbMissing, version: G_VERSION() };
    for (const [k, g] of glb) {
      const d = g.userData && g.userData.glb ? g.userData.glb : {};
      out.loaded.push({ kind: k, meshes: d.meshes || 0, tris: d.tris || 0, size: d.size || null });
    }
    return out;
  };
  function G_VERSION() { return window.SW && SW.GLB3D ? SW.GLB3D.version : ''; }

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
      gltf: A.hasGltfLoader(), glb: A.glbInfo ? A.glbInfo() : null
    };
  };
  A.reset = function () { missing.length = 0; errors.length = 0; };
  return A;
})();
