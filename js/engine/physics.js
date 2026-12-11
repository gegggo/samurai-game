'use strict';
// Physik-Fassade (Phase 4): eine Schnittstelle vor Jolt, Collide3D und der
// 2D-Kachelkollision. Es wird keine Physik ersetzt und kein Koerper doppelt gebaut.
(function () {
  const P = { version: '0.1.0' };

  P.groundAt = function (x, y, z, rad) {
    return SW.WorldQuery ? SW.WorldQuery.groundAt(x, y, z, rad) : 0;
  };

  P.solidAt = function (x, y) {
    return SW.WorldQuery ? SW.WorldQuery.solidAt(x, y) : false;
  };

  P.resolve = function (x, y, z, rad) {
    try {
      return SW.Collide3D && SW.Collide3D.resolve ? SW.Collide3D.resolve(x, y, z, rad) : null;
    } catch (e) { if (SW.Engine) SW.Engine.error('physics.resolve', e); return null; }
  };

  P.step = function () {
    try { if (SW.Phys3D && SW.Phys3D.step) SW.Phys3D.step(); } catch (e) { if (SW.Engine) SW.Engine.error('physics.step', e); }
  };

  P.ready = function () {
    return !!(SW.Phys3D && SW.Phys3D.ready && SW.Phys3D.ready());
  };

  P.debug = function () {
    return {
      jolt: SW.Phys3D && SW.Phys3D.debug ? SW.Phys3D.debug() : null,
      colliders: SW.Collide3D && SW.Collide3D.count ? SW.Collide3D.count() : null,
      active3D: !!(SW.WorldQuery && SW.WorldQuery.active3D())
    };
  };

  SW.Physics = P;
})();
