'use strict';
// Partikel der 3D-Welt: ein fester Vorrat aus Punkten, zwei Zeichenpaesse
// (normal gemischt fuer Staub/Erde/Blueten, additiv fuer Funken/Glut/Glanz).
// Kein Erzeugen pro Bild: jeder Platz im Vorrat wird wiederverwendet, tote Partikel
// setzen nur Alpha und Groesse auf 0. So kostet die Schicht zwei Draw-Calls, egal wie
// viele Funken fliegen - und im 2D-Stil wird sie gar nicht erst gebaut.
// Ohne Szene oder THREE tun emit/frame nichts: das Bild darf nie an Partikeln haengen.
SW.Particles3D = (function () {
  const V = { ready: false };
  const ALPHA_CAP = 1800, ADD_CAP = 800, CAP = ALPHA_CAP + ADD_CAP;
  const TAU = 6.283185307;
  const rand = Math.random;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // ---- Vorrat je Zeichenpass -------------------------------------------
  // Ein Platz traegt Bewegung und Lebenslauf in eigenen Feldern; die Attribute
  // (Position/Farbe/Groesse/Alpha) sind nur die Kopie fuer die Grafikkarte.
  function pool(cap, additive) {
    const f = n => new Float32Array(cap * n);
    return {
      cap: cap, additive: additive, points: null,
      px: f(1), py: f(1), pz: f(1), vx: f(1), vy: f(1), vz: f(1),
      rem: f(1), max: f(1), s0: f(1), s1: f(1), a0: f(1), grav: f(1), drag: f(1), wf: f(1),
      gy: f(1), col: f(3), pos: f(3), size: f(1), alpha: f(1),
      free: new Int32Array(cap), freeN: 0,
      act: new Int32Array(cap), actN: 0
    };
  }
  const A = pool(ALPHA_CAP, false), B = pool(ADD_CAP, true);
  let scene = null, THREE = null, texture = null;
  let emitted = 0, wind = 0, lastDt = 0;

  // ---- Presets ----------------------------------------------------------
  // n = Anzahl je Aufruf, col = Farbpalette, life/size = Spanne (zufaellig),
  // grav = Fallbeschleunigung, drag = Luftwiderstand, spread/up = Starttempo,
  // wf = wie stark der Wind mitnimmt (Staub fliegt, Erde kaum),
  // grow = Groesse am Ende der Lebenszeit (Staub/Smoke blaehen auf, Spaene schrumpfen).
  const FX = {
    dust:    { add: false, col: [0xcfc0a4, 0xb8a888, 0xd8ccb4], n: 7,  life: [.45, .85], size: [.20, .44], grav: -.55, drag: 2.6, spread: .30, up: .55, wf: .55, a0: .55, grow: 2.2 },
    sprint:  { add: false, col: [0xd8cbb0, 0xc0b096], n: 12, life: [.40, .75], size: [.34, .82], grav: -.70, drag: 2.4, spread: .48, up: .75, wf: .8, a0: .58, grow: 2.6 },
    chip:    { add: false, col: [0x8a6a3a, 0x6a4a26, 0xa07c46], n: 10, life: [.65, 1.15], size: [.10, .20], grav: -9, drag: .55, spread: .55, up: 2.5, wf: .2, a0: .95 },
    spark:   { add: true,  col: [0xffe9a8, 0xffc35a, 0xff8a3a], n: 14, life: [.24, .50], size: [.06, .15], grav: -6, drag: 1.3, spread: 1.25, up: 2.6, wf: .3, a0: 1 },
    splash:  { add: false, col: [0xcfe6f2, 0xa8c8dc, 0xe8f4fa], n: 11, life: [.28, .58], size: [.12, .30], grav: -7, drag: 1.1, spread: .50, up: 1.9, wf: .5, a0: .8 },
    ember:   { add: true,  col: [0xff9a3c, 0xffcf6a, 0xff7a2a], n: 3,  life: [1.1, 2.1], size: [.08, .18], grav: .22, drag: .45, spread: .22, up: .55, wf: .7, a0: 1 },
    firefly: { add: true,  col: [0xd8ff9a, 0xfff2a8, 0xbfffa0], n: 5,  life: [1.8, 3.4], size: [.06, .13], grav: 0, drag: .30, spread: .85, up: .45, wf: .9, a0: 1 },
    petal:   { add: false, col: [0xffb9cd, 0xffd2e0, 0xf7a6c0], n: 7,  life: [2.2, 4.0], size: [.16, .26], grav: -.32, drag: .85, spread: .9, up: .45, wf: 1, a0: .95 },
    smoke:   { add: false, col: [0x9a968e, 0xbfbab0, 0x8a867e], n: 5,  life: [1.0, 1.8], size: [.40, 1.05], grav: .32, drag: 1.1, spread: .28, up: .60, wf: 1, a0: .34, grow: 3.2 },
    glow:    { add: true,  col: [0xffd873, 0xfff3c0, 0xffbe5a], n: 7,  life: [.55, 1.05], size: [.09, .24], grav: .20, drag: 1.5, spread: .34, up: .45, wf: .3, a0: .85 },
    heal:    { add: true,  col: [0x9affc8, 0xd8ffe8, 0x7fe8b0], n: 11, life: [.75, 1.35], size: [.16, .34], grav: .70, drag: 1.2, spread: .40, up: 1.15, wf: .2, a0: .9 },
    leaf:    { add: false, col: [0x8a9a4a, 0xb08a3a, 0x7a6a2a], n: 7,  life: [2.3, 4.2], size: [.18, .30], grav: -.38, drag: .80, spread: .9, up: .35, wf: 1, a0: .95 },
    climb:   { add: false, col: [0xb0a894, 0x8f8878, 0xc4bca8], n: 5,  life: [.35, .70], size: [.24, .50], grav: -1.2, drag: 2.2, spread: .28, up: .30, wf: .6, a0: .55, grow: 2.2 }
  };

  // Weiche Punktscheibe: ein Farbverlauf, der an den Raendern ganz ausblendet.
  // Ohne sie waeren die Punkte harte Quadrate.
  function dotTexture(three) {
    const s = 64, c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(.45, 'rgba(255,255,255,.85)');
    gr.addColorStop(.78, 'rgba(255,255,255,.30)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, TAU); g.fill();
    const tx = new three.CanvasTexture(c);
    tx.needsUpdate = true;
    return tx;
  }

  // ---- Aufbau -----------------------------------------------------------
  // Shader statt PointsMaterial: nur so bekommt jeder Punkt eine eigene Groesse
  // (Staub gross und weich, Funke klein und hell) - ein Punktepaar, ein Material.
  function build(p) {
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(p.pos, 3);
    const col = new THREE.BufferAttribute(p.col, 3);
    const size = new THREE.BufferAttribute(p.size, 1);
    const alpha = new THREE.BufferAttribute(p.alpha, 1);
    pos.setUsage(THREE.DynamicDrawUsage);
    col.setUsage(THREE.DynamicDrawUsage);
    size.setUsage(THREE.DynamicDrawUsage);
    alpha.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pos);
    geo.setAttribute('aColor', col);
    geo.setAttribute('aSize', size);
    geo.setAttribute('aAlpha', alpha);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1e7); // nie abschneiden
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: texture } },
      vertexShader: [
        'attribute float aSize;',
        'attribute float aAlpha;',
        'attribute vec3 aColor;',
        'varying float vAlpha;',
        'varying vec3 vColor;',
        'void main() {',
        '  vColor = aColor; vAlpha = aAlpha;',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  gl_PointSize = clamp(aSize * (330.0 / max(0.15, -mv.z)), 1.0, 260.0);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D map;',
        'varying float vAlpha;',
        'varying vec3 vColor;',
        'void main() {',
        '  vec4 t = texture2D(map, gl_PointCoord);',
        '  float a = t.a * vAlpha;',
        '  if (a < 0.008) discard;',
        '  gl_FragColor = vec4(vColor, a);',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: p.additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 8;               // nach Gelaende und Modellen
    pts.name = p.additive ? 'particles-add' : 'particles-alpha';
    scene.add(pts);
    p.points = pts;
    // Alle Plaetze frei, alle sichtbar aus (Alpha 0).
    for (let i = 0; i < p.cap; i++) p.free[i] = i;
    p.freeN = p.cap; p.actN = 0;
  }

  // Welt wird verlassen: Punkte aus der Szene nehmen und GPU-Speicher freigeben.
  // Beim naechsten 3D-Start baut ensure() den Vorrat frisch auf.
  V.dispose = function () {
    try {
      [A, B].forEach(p => {
        if (p.points) {
          if (p.points.parent) p.points.parent.remove(p.points);
          if (p.points.geometry) p.points.geometry.dispose();
          if (p.points.material) p.points.material.dispose();
          p.points = null;
        }
        p.actN = 0; p.freeN = p.cap;
        for (let i = 0; i < p.cap; i++) p.free[i] = i;
      });
      if (texture && texture.dispose) texture.dispose();
    } catch (e) { /* Schmuck darf nie stoppen */ }
    texture = null; scene = null; THREE = null;
    V.ready = false; emitted = 0; wind = 0; lastDt = 0;
    return true;
  };

  V.ensure = function (sc, three) {
    if (V.ready) return true;
    try {
      THREE = three || window.THREE;
      if (!sc || !THREE || !THREE.Points || !THREE.ShaderMaterial) return false;
      scene = sc;
      texture = dotTexture(THREE);
      build(A); build(B);
      V.ready = true;
      return true;
    } catch (e) {
      V.ready = false;
      return false;
    }
  };

  // ---- Erzeugen ---------------------------------------------------------
  function spawn(p, i, kind, x, y, z, o) {
    const d = FX[kind];
    const r = rand, pal = d.col;
    const sizeMul = o.size || 1, lifeMul = o.life || 1;
    p.px[i] = x; p.py[i] = y; p.pz[i] = z;
    // Richtung: ohne Vorgabe rundum, mit dir[] als Kegel davor.
    let ang = r() * TAU;
    if (o.dir) {
      const dx = +o.dir[0] || 0, dz = +o.dir[1] || 0;
      const base = Math.atan2(dz, dx);
      const arc = o.arc == null ? 1.5 : +o.arc;
      ang = base + (r() - .5) * arc;
    }
    const sp = d.spread * (o.spread == null ? 1 : +o.spread) * (.45 + r() * 1.05);
    p.vx[i] = Math.cos(ang) * sp;
    p.vz[i] = Math.sin(ang) * sp;
    p.vy[i] = d.up * (o.up == null ? 1 : +o.up) * (.55 + r() * .95);
    // Ein bisschen Streuung in der Hoehe, sonst starten alle Punkte in einer Ebene.
    p.py[i] += (r() - .5) * .18;
    const lf = (d.life[0] + r() * (d.life[1] - d.life[0])) * lifeMul;
    p.max[i] = lf; p.rem[i] = lf;
    const sz = (d.size[0] + r() * (d.size[1] - d.size[0])) * sizeMul;
    p.s0[i] = sz;
    // Staub/Smoke blaehen beim Verfliegen auf, Funken und Spaene werden kleiner.
    p.s1[i] = sz * (d.grow || (d.add ? 1.7 : .45));
    p.a0[i] = d.a0 * (o.a0 == null ? 1 : +o.a0) * (.8 + r() * .4);
    p.grav[i] = d.grav;
    p.drag[i] = d.drag;
    p.wf[i] = d.wf;
    p.gy[i] = y;
    const c = o.color != null ? o.color : pal[(r() * pal.length) | 0];
    const t = .9 + r() * .2;           // leichte Helligkeitsstreuung
    const cr = ((c >> 16) & 255) / 255 * t, cg = ((c >> 8) & 255) / 255 * t, cb = (c & 255) / 255 * t;
    p.col[i * 3] = clamp(cr, 0, 1); p.col[i * 3 + 1] = clamp(cg, 0, 1); p.col[i * 3 + 2] = clamp(cb, 0, 1);
    p.pos[i * 3] = p.px[i]; p.pos[i * 3 + 1] = p.py[i]; p.pos[i * 3 + 2] = p.pz[i];
    p.size[i] = sz; p.alpha[i] = p.a0[i];
  }

  V.emit = function (kind, x, y, z, o) {
    if (!V.ready) return 0;
    const d = FX[kind];
    if (!d) return 0;
    if (!isFinite(x) || !isFinite(y) || !isFinite(z)) return 0;
    const p = d.add ? B : A, opt = o || {};
    let want = opt.n == null ? d.n : Math.max(0, Math.min(160, opt.n | 0));
    if (want > p.freeN) want = p.freeN;   // Vorrat voll: lieber weniger als gar nichts
    for (let k = 0; k < want; k++) {
      const i = p.free[--p.freeN];
      spawn(p, i, kind, x + (rand() - .5) * (kind === 'splash' ? .1 : .05), y, z + (rand() - .5) * .05, opt);
      p.act[p.actN++] = i;
    }
    emitted += want;
    if (!p.points.visible) p.points.visible = true;
    return want;
  };

  V.setWind = function (w) {
    const v = +w;
    wind = isFinite(v) ? clamp(v, -1, 1) : 0;
  };

  // ---- Rechnen ----------------------------------------------------------
  // Nur lebende Plaetze laufen; sterbende werden aus der Liste getauscht und
  // ihr Platz kommt zurueck in den Vorrat (kein Suchen, keine Allokation).
  function step(p, dt) {
    if (!p.actN || !p.points) return;
    for (let k = p.actN - 1; k >= 0; k--) {
      const i = p.act[k];
      p.rem[i] -= dt;
      if (p.rem[i] <= 0) {
        // Platz freigeben: Alpha/Groesse aus, aus der Liste tauschen.
        p.alpha[i] = 0; p.size[i] = 0;
        p.act[k] = p.act[--p.actN];
        p.free[p.freeN++] = i;
        continue;
      }
      const dragK = 1 / (1 + p.drag[i] * dt);
      p.vy[i] += p.grav[i] * dt;
      p.vx[i] *= dragK; p.vy[i] *= dragK; p.vz[i] *= dragK;
      p.px[i] += p.vx[i] * dt + wind * p.wf[i] * 2.6 * dt;
      p.py[i] += p.vy[i] * dt;
      p.pz[i] += p.vz[i] * dt;
      const q = 1 - p.rem[i] / p.max[i];               // 0 = frisch, 1 = am Ende
      p.pos[i * 3] = p.px[i];
      p.pos[i * 3 + 1] = p.py[i];
      p.pos[i * 3 + 2] = p.pz[i];
      p.size[i] = p.s0[i] + (p.s1[i] - p.s0[i]) * q;
      // Weich einblenden (erste 12 %), dann ausblenden; unter dem Startboden
      // verblasst der Punkt, statt als harte Scheibe im Gelaende zu stehen.
      const fadeIn = q < .12 ? q / .12 : 1;
      const below = clamp((p.py[i] - (p.gy[i] - .45)) * 3, 0, 1);
      p.alpha[i] = p.a0[i] * fadeIn * (1 - q) * (1 - q * .35) * below;
    }
    const g = p.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aColor.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
  }

  V.frame = function (dt) {
    if (!V.ready) return;
    try {
      let d = +dt;
      if (!isFinite(d) || d <= 0) d = lastDt || .016;
      d = Math.min(.05, d);              // nach einem Tab-Wechsel kein Sprung
      lastDt = d;
      step(A, d); step(B, d);
    } catch (e) { /* Partikel sind Schmuck: nie das Bild anhalten */ }
  };

  V.debug = function () {
    return { ready: V.ready, alive: A.actN + B.actN, cap: CAP, emitted: emitted, alpha: A.actN, add: B.actN };
  };
  return V;
})();
