'use strict';
// Renderer-Fassade (Phase 3): eine Schnittstelle vor Render2D, World3D und Arena3D.
// Sie ersetzt keinen Renderer. Zeichnen und Groesse gehen an die vorhandenen Systeme.
(function () {
  const R = { version: '0.1.0', canvas: null, ctx: null };

  R.init = function (canvas, ctx) {
    R.canvas = canvas || null;
    R.ctx = ctx || null;
    return R;
  };

  R.resize = function (w, h) {
    try { return !!(SW.Render && SW.Render.resize && SW.Render.resize(w, h)); }
    catch (e) { if (SW.Engine) SW.Engine.error('renderer.resize', e); return false; }
  };

  R.draw = function (ctx, w, h, time, drawCombat) {
    try { return SW.Render && SW.Render.draw ? SW.Render.draw(ctx, w, h, time, drawCombat) : null; }
    catch (e) { if (SW.Engine) SW.Engine.error('renderer.draw', e); return null; }
  };

  R.pixelPass = function (ctx, w, h, fn) {
    try { return SW.Render && SW.Render.pixelPass ? SW.Render.pixelPass(ctx, w, h, fn) : fn(ctx, w, h); }
    catch (e) { if (SW.Engine) SW.Engine.error('renderer.pixelPass', e); return null; }
  };

  R.setMode = function (mode) {
    try { return !!(SW.Visual && SW.Visual.set && SW.Visual.set(mode)); }
    catch (e) { if (SW.Engine) SW.Engine.error('renderer.mode', e); return false; }
  };

  R.stats = function () {
    const W3 = SW.World3D;
    let draw = null, tri = null, drawReason = null;
    try {
      const ri = W3 && W3.ready && W3.renderInfo ? W3.renderInfo() : null;
      if (ri) { draw = Number.isFinite(ri.draw) ? ri.draw : null; tri = Number.isFinite(ri.tri) ? ri.tri : null; }
      else drawReason = W3 && W3.ready ? 'no renderInfo' : (SW.Visual && SW.Visual.isThree() ? '3d not ready' : 'canvas-2d has no draw-call counter');
    } catch (e) { drawReason = 'renderInfo failed'; }
    return {
      mode: SW.Visual ? SW.Visual.mode : '2d',
      tile: SW.Render ? SW.Render.tile : 0,
      canvas: R.canvas ? { w: R.canvas.width, h: R.canvas.height } : null,
      ready3d: !!(W3 && W3.ready),
      colliders: W3 && Number.isFinite(W3.colliders) ? W3.colliders : 0,
      quality: SW.Quality ? SW.Quality.tier : null,
      draw, tri, drawReason
    };
  };

  // Freigabe der 3D-Ansicht. 2D-Renderer und Modell-Cache bleiben bestehen.
  R.dispose = function () {
    try {
      if (SW.World3D && SW.World3D.dispose) SW.World3D.dispose();
      return true;
    } catch (e) { if (SW.Engine) SW.Engine.error('renderer.dispose', e); return false; }
  };

  SW.Renderer = R;
})();
