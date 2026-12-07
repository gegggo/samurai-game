'use strict';
// Echte 3D-Ansicht der Boss-Arena (P1, Prototyp mit Platzhalter-Koerpern).
// Three.js wird erst geladen, wenn der Grafikstil "3D" gewaehlt wird (lib/three.min.js, lokal im Repo).
// Die Simulation liegt in js/arena3d.js und kennt keine Zeichenroutinen: hier kommt nur
// A.view() an (Spieler, Gegner, Zustand). Diese Datei schreibt nie Spielwerte.
SW.View3D = (function () {
  const SRC = '3d/vendor/three.min.js';
  const V = { ready: false, loading: null, tier: 'auto', lockDist: 4.2 };
  let cv, rd, scene, cam, boss, bossMat, floor, wall, light, sun, view = null, tierNow = 'low';

  // ---- Qualitaetsstufen -------------------------------------------------
  // low  = Handy: keine Schatten, 0,75x Aufloesung, eine Lichtquelle
  // high = PC:    Schatten, volle Aufloesung, Fackellicht
  function pickTier() {
    if (V.tier !== 'auto') return V.tier;
    const ua = (navigator.userAgent || ''), hw = navigator.hardwareConcurrency || 4;
    const mobile = /iPhone|iPad|iPod|Android/i.test(ua) || Math.min(screen.width, screen.height) < 500;
    return mobile || hw < 8 ? 'low' : 'high';
  }

  // ---- Laden ------------------------------------------------------------
  function loadScript() {
    if (window.THREE) return Promise.resolve();
    return new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = SRC;
      s.async = true;
      s.onload = () => window.THREE ? ok() : fail(new Error('THREE fehlt'));
      s.onerror = () => fail(new Error('Three.js laedt nicht'));
      document.head.appendChild(s);
    });
  }

  function webglOk() {
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) { return false; }
  }

  // ---- Aufbau -----------------------------------------------------------
  function setup() {
    const T = window.THREE;
    if (!T || !webglOk()) throw new Error('kein WebGL');
    const R = (SW.Arena && SW.Arena.RADIUS) || 12; // gleicher Radius wie die Simulation (arena3d.js)

    cv = document.createElement('canvas');
    cv.id = 'view3d';
    // Auch inline sperren: das Bild darf nie Taps/Joystick abfangen (nur ansehen).
    cv.style.pointerEvents = 'none';
    cv.style.touchAction = 'none';
    document.body.insertBefore(cv, document.body.firstChild.nextSibling); // direkt ueber #game, unter dem HUD

    // preserveDrawingBuffer nur mit ?dbg3d=1 (Screenshots in Tests), sonst schneller Standard
    const dbg = /[?&]dbg3d=1/.test(location.search);
    rd = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, preserveDrawingBuffer: dbg, powerPreference: 'high-performance' });
    rd.setClearColor(0x101418, 1);

    scene = new T.Scene();
    scene.background = new T.Color(0x1a222b);
    scene.fog = new T.Fog(0x1a222b, 26, 60);

    cam = new T.PerspectiveCamera(62, 1, .08, 140);

    // Boden: runde Arena, Radius 9 Kacheln
    floor = new T.Mesh(new T.CircleGeometry(R, 56), new T.MeshStandardMaterial({ color: 0x6f6a5e, roughness: .95, metalness: 0 }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // Randlinie, damit man die Arena-Grenze sieht
    const rim = new T.Mesh(new T.RingGeometry(R - .45, R - .1, 64), new T.MeshBasicMaterial({ color: 0x2c2620, side: T.DoubleSide }));
    rim.rotation.x = -Math.PI / 2; rim.position.y = .02;
    scene.add(rim);

    // Wand: offener Zylinder, von innen sichtbar
    wall = new T.Mesh(new T.CylinderGeometry(R + .4, R + .4, 3.6, 56, 1, true), new T.MeshStandardMaterial({ color: 0x6a6055, roughness: 1, side: T.BackSide }));
    wall.position.y = 1.8;
    scene.add(wall);

    // Gegner-Platzhalter: Koerper + Kopf (wird in P4 durch ein Modell ersetzt)
    boss = new T.Group();
    bossMat = new T.MeshStandardMaterial({ color: 0x8f3b2e, roughness: .7, metalness: .05, emissive: 0x000000 });
    const body = new T.Mesh(new T.CapsuleGeometry(.42, .95, 6, 14), bossMat);
    body.position.y = 1.0;
    const head = new T.Mesh(new T.SphereGeometry(.26, 16, 12), bossMat);
    head.position.y = 1.95;
    boss.add(body, head);
    scene.add(boss);

    // Schatten-Blob unter dem Gegner (Handy-Stufe, billig)
    const blob = new T.Mesh(new T.CircleGeometry(.75, 24), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .28, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = .015;
    boss.add(blob);

    // Vier Pfosten mit gluehenden Spitzen: Orientierung im Raum, billig (keine Lichter)
    const postMat = new T.MeshStandardMaterial({ color: 0x40382f, roughness: .95 });
    const tipMat = new T.MeshStandardMaterial({ color: 0xffb060, emissive: 0xff8a30, emissiveIntensity: 1.1, roughness: .6 });
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + Math.PI / 4, px = Math.cos(a) * (R - .8), pz = Math.sin(a) * (R - .8);
      const post = new T.Mesh(new T.CylinderGeometry(.16, .2, 2.6, 8), postMat);
      post.position.set(px, 1.3, pz);
      const tip = new T.Mesh(new T.SphereGeometry(.2, 10, 8), tipMat);
      tip.position.set(px, 2.75, pz);
      scene.add(post, tip);
    }

    // Licht: eine Grundsonne, bei high mit Schatten
    scene.add(new T.HemisphereLight(0xbcd2e8, 0x2a2620, 1.0));
    scene.add(new T.AmbientLight(0xfff2dd, .35));
    sun = new T.DirectionalLight(0xfff0d0, 1.15);
    sun.position.set(6, 14, 8);
    scene.add(sun);
    light = new T.PointLight(0xffb060, 0, 18); // Fackellicht, nur in der hohen Stufe an
    light.position.set(0, 3, -6);
    scene.add(light);

    applyTier();
    V.ready = true;
    window.addEventListener('resize', resize);
    return V;
  }

  function applyTier() {
    const T = window.THREE;
    tierNow = pickTier();
    const high = tierNow === 'high';
    rd.shadowMap.enabled = high;
    sun.castShadow = high;
    if (high) {
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 1; sun.shadow.camera.far = 40;
      floor.receiveShadow = true;
      boss.traverse(o => { if (o.isMesh && o.geometry.type !== 'CircleGeometry') { o.castShadow = true; o.receiveShadow = true; } });
    }
    light.intensity = high ? 1.1 : 0;
    resize();
  }

  function resize() {
    if (!rd) return;
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    const scale = tierNow === 'high' ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2) * .75;
    rd.setPixelRatio(scale);
    rd.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    render();
  }

  // ---- Bild -------------------------------------------------------------
  function render() {
    if (!V.ready || !view || !cv || cv.style.display === 'none') return;
    const v = view;
    try { renderNow(v); } catch (e) { if (window.console) console.warn('view3d', e); }
  }
  function renderNow(v) {

    cam.position.set(v.x, 1.5, v.y);
    if (v.lockOn && v.boss) cam.lookAt(v.boss.x, 1.15, v.boss.y);
    else { const y = v.yaw || 0; cam.lookAt(v.x + Math.cos(y) * 6, 1.15, v.y + Math.sin(y) * 6); } // wie arena3d: vorwaerts = (cos yaw, sin yaw)

    const b = v.boss;
    if (b) {
      boss.position.set(b.x, 0, b.y);
      boss.rotation.y = Math.atan2(v.x - b.x, v.y - b.y) + Math.PI;
      const lean = b.st === 'attack' ? -.35 * Math.min(1, (b.t || 0) / Math.max(.01, b.dur || 1)) : b.guarding ? .16 : 0;
      boss.rotation.x = lean;
      const s = b.st === 'hurt' || b.st === 'stagger' ? .93 : 1;
      boss.scale.setScalar(s);
      const flash = Math.min(1, (b.flash || 0));
      bossMat.emissive.setHex(flash > .05 ? 0xffd0a0 : 0x000000);
      bossMat.emissiveIntensity = flash;
      bossMat.color.setHex(b.guarding ? 0x4a5f78 : 0x8f3b2e);
      boss.visible = v.state !== 'win';
    }

    if (v.gnd) floor.material.color.setHex(parseInt(String(v.gnd).replace('#', ''), 16) || 0x6f6a5e);
    if (v.sky) { const c = parseInt(String(v.sky).replace('#', ''), 16) || 0x1a222b; scene.fog.color.setHex(c); if (scene.background) scene.background.setHex(c); }

    rd.render(scene, cam);
  }

  // ---- oeffentliche Schnittstelle (so ruft arena3d.js sie auf) ----------
  V.ensure = function () {
    if (V.ready) return Promise.resolve(V);
    V.lastError = '';
    if (!V.loading) V.loading = loadScript().then(setup).catch(e => { V.loading = null; throw e; });
    return V.loading;
  };
  V.isReady = () => V.ready;
  V.lockDist = 4.2;
  V.setTier = t => { V.tier = t === 'high' || t === 'low' ? t : 'auto'; if (V.ready) { applyTier(); render(); } };
  V.currentTier = () => tierNow; // nicht V.tier: das ist die Vorgabe (auto/low/high)
  V.setView = function (v) { view = v; render(); };
  V.show = function () { if (!V.ready) return; if (cv.style.display !== 'block') { cv.style.display = 'block'; resize(); } render(); };
  V.hide = function () { if (V.ready && cv.style.display !== 'none') cv.style.display = 'none'; };

  // Beim Start: ist der Stil schon "3D" (nach dem Neuladen durch den Stilwechsel),
  // Three.js gleich nachladen. Klappt es nicht, sauber auf Pixel zurueckfallen.
  let bootTries = 0;
  function autoBoot() {
    if (!SW.Visual) { // visual.js kann je nach Reihenfolge spaeter dran sein
      if (++bootTries < 25) return setTimeout(autoBoot, 200);
      return;
    }
    if (!SW.Visual.isThree()) return;
    V.ensure().catch(e => {
      V.lastError = String(e && e.message || e);
      if (SW.UI && SW.UI.banner && SW.t) SW.UI.banner(SW.t('visual_3d_fail'));
      SW.Visual.set('pixel');
    });
  }
  // Stilwechsel im Menue: 3D sofort nachladen, sonst Bild ausblenden.
  if (SW.Visual && SW.Visual.onChange) SW.Visual.onChange(m => {
    if (m === '3d') V.ensure().catch(e => { V.lastError = String(e && e.message || e); V.hide(); });
    else V.hide();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(autoBoot, 300));
  else setTimeout(autoBoot, 300);

  // Testeinstieg fuer das Handy: index.html?demo3d=1 startet mit 3D gleich einen Demo-Kampf.
  function demoBoot() {
    if (!/[?&]demo3d=1/.test(location.search)) return;
    if (!SW.Visual || !SW.Arena || !SW.Arena.start) return setTimeout(demoBoot, 300);
    SW.Visual.set('3d');
    V.ensure().then(() => {
      SW.Arena.start({ x: 1600, y: 1200, type: 'boss_warden', id: 'demo3d', tier: 1, respawn: false });
    }).catch(() => {});
  }
  setTimeout(demoBoot, 1200);

  return V;
})();
