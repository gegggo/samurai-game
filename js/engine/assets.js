'use strict';
// Asset-Fassade (Phase 4): eine Schnittstelle vor SW.Assets3D und dem GLB-Lader.
// Sie verwaltet keine zweite Kopie; Modelle, Texturen und Materialien bleiben im Cache
// von Assets3D. Fehlt das Modul, meldet sie das und das Spiel nimmt seine Fallbacks.
(function () {
  const A = { version: '0.1.0' };

  A.load = function (kind, variant) {
    try { return SW.Assets3D && SW.Assets3D.model ? SW.Assets3D.model(kind, variant) : null; }
    catch (e) { if (SW.Engine) SW.Engine.error('assets.load', e); return null; }
  };
  A.preload = function (opts) {
    try { return SW.Assets3D && SW.Assets3D.preloadGLB ? SW.Assets3D.preloadGLB(opts || {}) : Promise.resolve(null); }
    catch (e) { if (SW.Engine) SW.Engine.error('assets.preload', e); return Promise.resolve(null); }
  };
  A.release = function (name) {
    try { return !!(SW.Assets3D && SW.Assets3D.release && SW.Assets3D.release(name)); }
    catch (e) { if (SW.Engine) SW.Engine.error('assets.release', e); return false; }
  };
  A.disposeUnused = function () {
    try { return SW.Assets3D && SW.Assets3D.disposeUnused ? SW.Assets3D.disposeUnused() : 0; }
    catch (e) { if (SW.Engine) SW.Engine.error('assets.dispose', e); return 0; }
  };
  A.stats = function () {
    const d = SW.Assets3D && SW.Assets3D.debug ? SW.Assets3D.debug() : null;
    return d ? {
      version: d.version, models: d.models, textures: d.textures, materials: d.materials,
      created: d.created, released: d.released, missing: d.missingCount, errors: d.errorCount,
      glb: d.glb
    } : { version: null, models: 0, textures: 0, materials: 0, created: 0, released: 0, missing: 0, errors: 0, glb: null };
  };

  SW.Assets = A;
})();
