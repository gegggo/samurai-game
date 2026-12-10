'use strict';
// Effekseer im 3D-Bild: echte Partikel (Hieb, Schuss, Parade, Staub) ueber dem Boden.
// Eigenes, durchsichtiges Canvas #fx3d: Effekseer braucht seinen eigenen WebGL-Kontext,
// der sich nicht mit dem Three.js-Renderer teilen laesst. Das Canvas liegt zwischen
// #webglworld (Boden) und #game (HUD) und nimmt keine Eingaben an.
// Fehlt WebGL, scheitert das WASM oder kommt eine Datei nicht: jede Funktion tut nichts,
// das Spiel laeuft unveraendert weiter (kein Fehler im Bild-Loop).
SW.Fx3D = (function () {
  const V = {};
  const S = { ready: false, error: null };
  const DIR = 'vendor/effekseer/';
  const u = p => new URL(DIR + p, document.baseURI).href; // absolut: auch von Unterseiten aus
  // 0.99.0: Laser01 (Hieb/Schuss) entfernt - der Effekt zeichnete lange, farbige
  // Lichtsaeulen ueber der Welt. Hieb/Schuss nutzen jetzt die Partikel aus particles3d.js.
  // Bleiben: Ring (Parade) und Sprite (Landestaub).
  const FX = [
    { id: 'parry', file: 'Resources/Simple_Ring_Shape1.efk', scale: .55 },
    { id: 'land', file: 'Resources/Simple_Sprite_FixedYAxis.efk', scale: .5 }
  ];
  let cv = null, gl = null, ctx = null, booted = false, lastW = 0, lastH = 0, last = 0;
  const eff = {};          // id -> geladener Effekt
  const gone = {};         // id -> true, wenn das Laden scheiterte (nicht wiederholen)
  const at = {};           // id -> Zeit des letzten Abspielens (Spam-Bremse)
  let fwd = null, up = null;

  function fail(why) { S.error = why; return false; }
  function canvas() {
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.id = 'fx3d';
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none;pointer-events:none;touch-action:none';
    const g = document.getElementById('game');
    if (g && g.parentNode) g.parentNode.insertBefore(cv, g); else document.body.appendChild(cv);
    return cv;
  }
  function resize() {
    if (!cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(window.innerWidth * dpr)), h = Math.max(1, Math.round(window.innerHeight * dpr));
    if (w === lastW && h === lastH) return;
    lastW = w; lastH = h; cv.width = w; cv.height = h;
    if (gl) gl.viewport(0, 0, w, h);
  }
  // Effekte laden; ein einziger fertiger Effekt genuegt, damit die Schicht arbeitet.
  function load() {
    let left = FX.length, ok = 0, err = '';
    FX.forEach(f => {
      let e = null, done = false;
      // Fertig (gut oder schlecht) genau einmal je Effekt zaehlen, damit left nie unter 0 faellt.
      const finish = bad => {
        if (done) return;
        done = true;
        if (bad) { gone[f.id] = true; err = err || bad; } else { eff[f.id] = e; ok++; }
        if (--left > 0) return;
        S.ready = ok > 0;
        if (!S.ready) fail(err || 'effect');
      };
      const timer = setTimeout(() => finish('timeout'), 9000);
      try {
        e = ctx.loadEffect(u(f.file), f.scale,
          () => { clearTimeout(timer); finish(null); },
          r => { clearTimeout(timer); finish(String(r || 'effect')); });
      } catch (ex) { clearTimeout(timer); finish(String(ex)); }
    });
  }
  function boot() {
    if (booted) return;
    booted = true;
    try {
      gl = canvas().getContext('webgl', { alpha: true, antialias: false, depth: true, premultipliedAlpha: true }) ||
        canvas().getContext('experimental-webgl', { alpha: true });
      if (!gl) return fail('nogl');
      if (!window.THREE) return fail('kein THREE');
      const s = document.createElement('script');
      s.src = u('effekseer.js');
      s.onerror = () => fail('load');
      s.onload = () => {
        const t0 = Date.now();
        const wait = () => {
          const E = window.effekseer;
          if (!E || typeof E.initRuntime !== 'function' || typeof E.createContext !== 'function') {
            if (Date.now() - t0 > 20000) return fail('api');
            return setTimeout(wait, 120);
          }
          // Ohne initRuntime liefert createContext() null: erst den WASM-Kern starten.
          try {
            E.initRuntime(u('effekseer.core.wasm'), () => {
              try {
                ctx = E.createContext();
                if (!ctx) return fail('context');
                ctx.init(gl);
                ctx.setRestorationOfStatesFlag(false); // eigenes Canvas: nichts zu retten, spart Zeit
                resize();
                load();
              } catch (e) { fail('init'); }
            }, () => fail('wasm'));
          } catch (e) { fail('runtime'); }
        };
        wait();
      };
      document.head.appendChild(s);
    } catch (e) { fail('boot'); }
  }
  V.ensure = function () { if (!S.ready && !S.error) boot(); return !!(S.ready && ctx); };
  V.ready = function () { return !!(S.ready && ctx); };
  V.error = function () { return S.error; };
  V.show = function () {
    V.ensure();
    if (!cv) return false;
    resize();
    if (cv.style.display !== 'block') cv.style.display = 'block';
    return true;
  };
  V.hide = function () {
    if (cv && cv.style.display !== 'none') cv.style.display = 'none';
    if (ctx && ctx.stopAll) { try { ctx.stopAll(); } catch (e) { /* optional */ } }
  };
  // Effekt an einer Weltposition (x/z = Kacheln wie im Spiel, y = Hoehe in Einheiten).
  // o.rot: Blickrichtung des Spielers im Kartenmass (0 = Osten) - der Laser zeigt sonst nach +z.
  V.play = function (id, x, y, z, o) {
    if (!V.ready() || !eff[id] || !cv || cv.style.display !== 'block') return null;
    const now = performance.now();
    if (at[id] && now - at[id] < 70) return null; // Spam-Bremse: hoechstens ~14 Effekte je Sekunde
    at[id] = now;
    try {
      const h = ctx.play(eff[id], x, y, z);
      if (h && o && o.rot !== undefined && h.setRotation) h.setRotation(0, o.rot, 0);
      return h;
    } catch (e) { return null; }
  };
  // Jedes Bild: Kamera und Projektion aus der Three.js-Kamera setzen, dann rechnen und zeichnen.
  V.frame = function (dt, cam) {
    if (!V.ready() || !cam || !cv || cv.style.display !== 'block') return;
    try {
      const T = window.THREE;
      if (!fwd) { fwd = new T.Vector3(); up = new T.Vector3(); }
      resize();
      // LookAt statt Matrix: keine Verdrehung durch Spalten-/Zeilenreihenfolge.
      fwd.set(0, 0, -1).applyQuaternion(cam.quaternion).add(cam.position);
      up.set(0, 1, 0).applyQuaternion(cam.quaternion);
      ctx.setProjectionPerspective(cam.fov, cam.aspect, cam.near, cam.far);
      ctx.setCameraLookAt(cam.position.x, cam.position.y, cam.position.z, fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const now = performance.now(), step = last ? Math.min(.1, (now - last) / 1000) : (dt || .016);
      last = now;
      ctx.update(Math.max(.001, step));
      ctx.draw();
    } catch (e) { /* Partikel sind optional */ }
  };
  V.debug = function () {
    const ids = [];
    for (const k in eff) if (eff[k]) ids.push(k);
    return { ready: V.ready(), error: S.error, shown: !!(cv && cv.style.display === 'block'),
      effects: ids, failed: Object.keys(gone), size: cv ? [cv.width, cv.height] : null,
      instances: V.ready() && ctx.getRestInstancesCount ? ctx.getRestInstancesCount() : null };
  };
  return V;
})();
