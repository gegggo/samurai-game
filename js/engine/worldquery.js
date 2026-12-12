'use strict';
// Weltabfrage (Phase 3): heightAt, solidAt, groundAt, roomFloorAt und navPath.
// Die Fassade liest nur. 2D und 3D behalten ihre Datenquellen; fehlt 3D, gilt 2D.
(function () {
  const Q = { version: '0.1.0' };
  const W = () => SW.World;
  const W3 = () => (SW.World3D && SW.World3D.active && SW.World3D.active()) ? SW.World3D : null;

  Q.active3D = function () { return !!W3(); };

  Q.heightAt = function (x, y) {
    const v = W3();
    return v && v.heightAt ? v.heightAt(x, y) : 0;
  };

  Q.roomFloorAt = function (x, y) {
    const v = W3();
    return v && v.roomFloorAt ? v.roomFloorAt(x, y) : null;
  };

  Q.solidAt = function (x, y) {
    const w = W();
    if (!w) return false;
    if (w.solidAt) return !!w.solidAt(x, y);
    if (w.solid) return !!w.solid(Math.floor(x), Math.floor(y));
    return false;
  };

  Q.regionAt = function (x, y) {
    const w = W();
    return w && w.regionAt ? w.regionAt(x, y) : 0;
  };

  // Boden in der 3D-Ansicht: Jolt zuerst, dann sichtbare Hoehe und zentrale Collider.
  // Fehlt ein Modul, bleibt die jeweils andere Quelle zustaendig.
  Q.groundAt = function (x, y, z, rad) {
    let h = Q.heightAt(x, y);
    const rf = Q.roomFloorAt(x, y);
    if (typeof rf === 'number' && rf > h) h = rf;
    const P = SW.Phys3D;
    if (P && P.groundAt) {
      try {
        if (P.step) P.step();
        const g = P.groundAt(x, y);
        if (typeof g === 'number' && isFinite(g)) h = Math.max(h, g);
      } catch (e) { if (SW.Engine) SW.Engine.error('query.phys3d', e); }
    }
    const C = SW.Collide3D;
    if (C && C.ground) {
      try {
        const g = C.ground(x, y, z === null || z === undefined ? h : Math.max(h, z), rad || .28);
        if (typeof g === 'number' && isFinite(g) && g > h) h = g;
      } catch (e) { if (SW.Engine) SW.Engine.error('query.collide3d', e); }
    }
    return h;
  };

  Q.navPath = function (sx, sy, tx, ty) {
    try { return SW.Nav3D && SW.Nav3D.path ? SW.Nav3D.path(sx, sy, tx, ty) : null; }
    catch (e) { if (SW.Engine) SW.Engine.error('query.nav', e); return null; }
  };

  Q.stats = function () {
    return {
      active3D: Q.active3D(),
      colliders: SW.Collide3D && SW.Collide3D.count ? SW.Collide3D.count() : null,
      physics: SW.Phys3D && SW.Phys3D.debug ? SW.Phys3D.debug() : null
    };
  };

  SW.WorldQuery = Q;
})();
