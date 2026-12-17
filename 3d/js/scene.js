'use strict';
// WebGL-Ansicht der Boss-Arena: runde Arena (Radius 9), Wand, Bodenringe, Licht, Schatten,
// Boss-Figur (js/models.js, Kapsel nur als Rueckfall) und Waffe in Ego-Ansicht. Keine Spiellogik:
// gelesen wird nur SW.Arena.view(). Die Arena traegt die Bosskaempfe (js/arena3d.js), die offene
// Welt (js/world3d.js) zeigt nur normale Gegner.
// Zeichnet unter #game; das 2D-Overlay (HUD, Texte, Effekte) bleibt in js/arena3d.js.
(function () {
  const V = SW.View3D, EYE = 1.5, WALL = 3.4;
  // Arena-Radius kommt aus der Simulation (arena3d.js), damit 3D und 2D gleich groß sind.
  const RA = (SW.Arena && SW.Arena.RADIUS) || 12;
  let renderer = null, scene = null, camera = null, canvas = null, bossMesh = null, weapon = null;
  let bossClub = null, telegraph = null, groundMesh = null, wallMesh = null, bossMats = [], weaponMats = [], palette = '';
  let raf = 0, last = 0, lost = false, ready = false, pitch = .08, baseFov = 56, roll = 0, winFade = 0;
  let torchFlames = [], emberPts = null, emberData = null, fireLight = null;
  // Punkt 7 (0.98.0): der Boss kommt aus den echten Modellen (js/models.js). Die Kapsel aus
  // placeholders.js bleibt nur Rueckfall, wenn models.js fehlt oder figure() einen Fehler wirft.
  let bossKind = '', bossSource = '', bossLastPhase = -1;
  const view = { x: -6, y: 0, yaw: 0, boss: { x: 3, y: 0 }, sky: null, gnd: null };
  const onFrame = [];

  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }
  const mix = (a, b, t) => a + (b - a) * t;

  function arena() {
    const root = new THREE.Group();
    groundMesh = new THREE.Mesh(new THREE.CircleGeometry(RA, 64),
      new THREE.MeshStandardMaterial({ color: 0x2b2621, roughness: .96 }));
    groundMesh.rotation.x = -Math.PI / 2; groundMesh.receiveShadow = true; root.add(groundMesh);

    wallMesh = new THREE.Mesh(new THREE.CylinderGeometry(RA, RA, WALL, 48, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x3b342c, roughness: .95, side: THREE.DoubleSide }));
    wallMesh.position.y = WALL / 2; wallMesh.receiveShadow = true; root.add(wallMesh);

    const postMat = new THREE.MeshStandardMaterial({ color: 0x241f1a, roughness: .9 });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xd8cfae, transparent: true, opacity: .16, depthWrite: false });
    torchFlames = [];
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, post = new THREE.Mesh(new THREE.BoxGeometry(.34, WALL * 1.05, .34), postMat);
      post.position.set(Math.cos(a) * (RA - .2), WALL * .52, Math.sin(a) * (RA - .2));
      post.castShadow = true; root.add(post);
      // Fackel am Pfosten: dunkler Halter, gluehende Flamme (Basis-Material, kein Licht je Fackel).
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(.05, .08, .5, 6), new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: .9 }));
      holder.position.set(Math.cos(a) * (RA - .42), WALL * .78, Math.sin(a) * (RA - .42)); root.add(holder);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(.1, .3, 5), new THREE.MeshBasicMaterial({ color: 0xffb257 }));
      flame.position.set(holder.position.x, WALL * .78 + .34, holder.position.z);
      flame.rotation.x = Math.PI; root.add(flame);
      torchFlames.push(flame);
    }
    // Warmes Feuerlicht in der Mitte + aufsteigende Glut (nur ein Punktlicht, bleibt guenstig).
    fireLight = new THREE.PointLight(0xff9a4a, .9, RA * 3.2, 2);
    fireLight.position.set(0, 2.2, 0); scene.add(fireLight);
    const en = 110, ep = new Float32Array(en * 3);
    emberData = new Float32Array(en * 3);
    for (let i = 0; i < en; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * RA * .92;
      ep[i * 3] = Math.cos(a) * r; ep[i * 3 + 1] = Math.random() * WALL; ep[i * 3 + 2] = Math.sin(a) * r;
      emberData[i * 3] = .12 + Math.random() * .3; emberData[i * 3 + 1] = .4 + Math.random() * .8; emberData[i * 3 + 2] = Math.random() * 6.28;
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
    emberPts = new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xffb060, size: .07, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending }));
    emberPts.frustumCulled = false; scene.add(emberPts);
    [3, 6, RA - .2].forEach(R => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(R - .04, R + .04, 72), ringMat);
      ring.rotation.x = -Math.PI / 2; ring.position.y = .02; root.add(ring);
    });
    for (let i = 0; i < 8; i++) { // Speichen wie in der 2D-Arena
      const a = i / 8 * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.PlaneGeometry(.035, RA), ringMat);
      spoke.rotation.x = -Math.PI / 2; spoke.rotation.z = -a; spoke.position.set(Math.cos(a) * RA / 2, .015, Math.sin(a) * RA / 2);
      root.add(spoke);
    }

    scene.add(new THREE.HemisphereLight(0xbfd0e8, 0x2a241e, 1.1));
    const sun = new THREE.DirectionalLight(0xffe2b0, 1.6);
    sun.position.set(6, 11, 5); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 40;
    sun.shadow.camera.left = -RA; sun.shadow.camera.right = RA;
    sun.shadow.camera.top = RA; sun.shadow.camera.bottom = -RA;
    scene.add(sun);

    setBoss('boss');

    weapon = makeWeapon();
    camera.add(weapon);
    scene.add(camera);

    // Angriffsanzeige am Boden: Sektor in Blickrichtung des Bosses, nur beim Ausholen sichtbar.
    const sector = new THREE.RingGeometry(.6, 2.4, 28, 1, Math.PI / 2 - .55, 1.1);
    sector.rotateX(Math.PI / 2);
    telegraph = new THREE.Mesh(sector, new THREE.MeshBasicMaterial({ color: 0xff5a3c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    telegraph.position.y = .04; telegraph.visible = false;
    scene.add(telegraph);
    scene.add(root);
    palette = '';
  }

  // Waffe in Ego-Ansicht: schmale Klinge am Kamera-Rand, schwingt mit den Angriffswerten aus der Simulation.
  function makeWeapon() {
    const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0xd9dee4, metalness: .3, roughness: .32 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(.036, .52, .012), steel); blade.position.y = .34;
    weaponMats = [steel];
    const edge = new THREE.Mesh(new THREE.BoxGeometry(.01, .5, .016), new THREE.MeshStandardMaterial({ color: 0xf0f4f8, metalness: .2, roughness: .25 }));
    edge.position.y = .34;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(.13, .026, .04), new THREE.MeshStandardMaterial({ color: 0xb8923a, metalness: .45, roughness: .4 })); guard.position.y = .075;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(.019, .019, .2, 8), new THREE.MeshStandardMaterial({ color: 0x2a211b, roughness: .9 })); grip.position.y = -.03;
    g.add(blade, edge, guard, grip);
    g.position.set(.62, -.62, -1.15); g.rotation.set(-.2, -.3, .45);
    return g;
  }

  // Boss-Figur bauen: erst SW.Models.figure, sonst die Kapsel. Keule immer dazu, sie zeigt
  // Ausholen und Schlag (auch in den Tests).
  // 0.99.63 (Phase 8): Alle Bosse nutzen ein geladenes, wiederverwendbares Rig.
  // Oni behaelt sein eigenes Rig; Warden, Chief, Mist und Monk verwenden das
  // Banditen-Rig mit ihrer Groesse aus SW.SCALE.enemies. So bleiben genau vier
  // Pilotdateien geladen, aber kein Boss faellt mehr auf ein prozedurales Modell
  // zurueck. Drehen uebernimmt die Blickausrichtung, Ducken/Blocken die Neigung,
  // schwere Angriffe laufen langsamer, Phasen nutzen einen kurzen Angriffs-Clip.
  function bossRigSpec(kind, fk) {
    const R3 = SW.Rig3D, E = (SW.SCALE && SW.SCALE.enemies) || {};
    if (fk === 'oni' && R3 && R3.has('oni')) return { k: 'oni', scale: 0 };
    if (!R3 || !R3.has('bandit')) return null;
    const s = String(kind || '');
    const key = /oni/i.test(s) ? 'boss_oni' : /mist|shadow/i.test(s) ? 'boss_warden' :
      /chief/i.test(s) || /(^|_)boss($|_)/.test(s) || /monk/i.test(s) ? 'boss' : 'boss_warden';
    return { k: 'bandit', scale: .75 * (+E[key] > 0 ? +E[key] : 1.45) };
  }
  function makeBoss(kind) {
    let g = null;
    // Animations-Pilot: geriggte Figur zuerst (alle Bosse), sonst das prozedurale Modell.
    try {
      const fk = SW.Models && SW.Models.figureKind ? SW.Models.figureKind(kind || 'boss') : kind;
      const rs = bossRigSpec(kind, fk);
      if (rs) g = SW.Rig3D.figure(rs.k, rs.scale > 0 ? { scale: rs.scale } : undefined);
    } catch (e) { g = null; }
    if (!g) try { if (SW.Models && SW.Models.figure) g = SW.Models.figure(kind || 'boss'); } catch (e) { g = null; }
    bossSource = g ? (g.userData && g.userData.pilot ? 'rig' : 'models') : 'placeholder';
    if (!g) g = SW.View3D.placeholders.fighter({ color: 0x5a2a6e, horns: true, height: 2.1 });
    // models.js teilt EIN Material ueber alle Figuren der Welt. Fuer den Boss wird es kopiert,
    // sonst wuerde das Trefferrot auch den Spieler und alle Buesche faerben.
    g.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; if (o.material && o.material.clone) o.material = o.material.clone(); });
    bossMats = [];
    g.traverse(o => { if (o.isMesh && o.material && o.material.emissive) bossMats.push(o.material); });
    const club = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.15, .1),
      new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: .85 }));
    club.position.set(.42, 1.05, .1); club.rotation.set(-.4, 0, .3); club.castShadow = true;
    // Die Modelle haben ihre eigene Keule: die Zusatz-Keule nur bei der Kapsel zeigen. Sie bleibt
    // im Baum, weil V.state().bossSwing (Tests) ihren Winkel liest.
    club.visible = bossSource === 'placeholder';
    g.add(club);
    bossClub = club;
    return g;
  }
  // Anderer Boss (Oni, Moench, Schatten ...): Figur tauschen, wenn die Simulation eine neue Art meldet.
  function setBoss(kind) {
    if (bossMesh && scene) {
      // Alter Boss: Geometrie und die kopierten Materialien freigeben, sonst waechst der
      // Grafikspeicher mit jedem Bosswechsel.
      scene.remove(bossMesh);
      // Geriggte Figuren teilen Geometrie mit dem Prototyp: nur Mixer und die
      // kopierten Materialien freigeben, sonst bricht die naechste Figur.
      const pilot = !!(bossMesh.userData && bossMesh.userData.pilot);
      if (pilot && bossMesh.userData.rig) bossMesh.userData.rig.dispose();
      bossMesh.traverse(o => {
        if (!o.isMesh) return;
        if (!pilot && o.geometry && o.geometry.dispose) o.geometry.dispose();
        if (o.material && o.material.dispose) o.material.dispose();
      });
    }
    bossKind = kind || '';
    winFade = 0;
    bossMesh = makeBoss(kind);
    bossMesh.position.set((view.boss && view.boss.x) || 0, 0, (view.boss && view.boss.y) || 0);
    bossLastX = bossMesh.position.x; bossLastZ = bossMesh.position.z; bossMoving = false;
    bossWasWind = false; bossWasStagger = false;
    scene.add(bossMesh);
  }

  function build() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0b0e);
    scene.fog = new THREE.Fog(0x0b0b0e, RA * 1.6, RA * 4.6); // Tiefe: Wand und Boden verschwinden weich
    camera = new THREE.PerspectiveCamera(56, 1, .08, 80);
    arena();
    applyPalette(true);
  }

  // Farben der Arena aus den Daten (data/combat.json), damit 3D zum Boss passt.
  function applyPalette(force) {
    if (!scene || !view.gnd || !view.sky) return;
    const key = view.sky.join() + view.gnd.join();
    if (!force && key === palette) return;
    palette = key;
    scene.background.set(view.sky[0]);
    groundMesh.material.color.set(view.gnd[0]).multiplyScalar(.82);
    wallMesh.material.color.set(view.gnd[1]).multiplyScalar(.8);
  }

  V.init = function () {
    if (ready) return V;
    if (!window.THREE) throw 'load:three';
    canvas = document.getElementById('webgl3d');
    if (!canvas) {
      canvas = document.createElement('canvas'); canvas.id = 'webgl3d';
      canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none;pointer-events:none;touch-action:none';
      document.body.insertBefore(canvas, document.body.firstChild); // vor #game: 2D-Overlay bleibt oben
    }
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    build();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; stop(); }, false);
    canvas.addEventListener('webglcontextrestored', () => { lost = false; build(); V.resize(); V.show(); }, false);
    window.addEventListener('resize', V.resize);
    ready = true;
    V.resize();
    return V;
  };

  V.resize = function () {
    if (!renderer || !camera) return;
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    // Gleiches Blickfeld wie proj() in arena3d.js: FOC = Breite * 0.62, Horizont bei 42 % Hoehe.
    camera.aspect = w / h;
    baseFov = 2 * Math.atan((h / 2) / (w * .62)) * 180 / Math.PI;
    camera.fov = baseFov;
    pitch = Math.atan((.5 * h - .42 * h) / (w * .62));
    camera.updateProjectionMatrix();
  };

  V.setView = function (v) { if (v) Object.assign(view, v); };
  V.onFrame = fn => { if (typeof fn === 'function') onFrame.push(fn); };
  V.isReady = () => ready;
  V.hasContext = () => !lost;
  V.canvas = () => canvas;
  // Werte der Ansicht fuer Tests (keine Spiellogik).
  V.state = () => {
    let inView = false, footY = null;
    try {
      if (bossMesh && camera && window.THREE) {
        const q = new THREE.Vector3(bossMesh.position.x, 1.1, bossMesh.position.z).project(camera);
        inView = !!(bossMesh.visible && q.z > -1 && q.z < 1 && Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1);
        const box = new THREE.Box3().setFromObject(bossMesh);
        if (isFinite(box.min.y)) footY = box.min.y;
      }
    } catch (e) { /* Three fehlt in Trockentests */ }
    return {
    weaponY: weapon ? weapon.position.y : 0, weaponTilt: weapon ? weapon.rotation.z : 0,
    bossSwing: bossClub ? bossClub.rotation.x : 0, roll, fov: camera ? camera.fov : 0,
    bossVisible: !!(bossMesh && bossMesh.visible), bossGlow: bossMats[0] ? bossMats[0].emissiveIntensity : 0,
    bossModel: bossSource, bossKind,
    bossDist: bossMesh ? Math.hypot(bossMesh.position.x - (view.x || 0), bossMesh.position.z - (view.y || 0)) : 0,
    bossRig: !!(bossMesh && bossMesh.userData && bossMesh.userData.rig),
    bossAnim: (bossMesh && bossMesh.userData && bossMesh.userData.rig) ? bossMesh.userData.rig.state() : '',
    bossY: bossMesh ? bossMesh.position.y : 0,
    bossX: bossMesh ? bossMesh.position.x : 0, bossZ: bossMesh ? bossMesh.position.z : 0,
    camX: camera ? camera.position.x : 0, camZ: camera ? camera.position.z : 0,
    camY: camera ? camera.position.y : 0, arenaRadius: RA,
    bossInView: inView, bossLockOn: !!view.lockOn, bossFootY: footY,
    telegraph: !!(telegraph && telegraph.visible)
  };
  };

  V.show = function () {
    if (!ready) return false;
    if (canvas.style.display !== 'block') { canvas.style.display = 'block'; V.resize(); if (V.perf) V.perf.show(); }
    start(); return true;
  };
  V.hide = function () { stop(); if (canvas) canvas.style.display = 'none'; if (V.perf) V.perf.hide(); };

  function animateWeapon(t) {
    const pm = view.pm, bl = Math.max(0, Math.min(1, view.bl || 0));
    let rise = 0, swing = 0, rec = 0;
    if (pm) {
      const wind = Math.max(.01, pm.wind);
      if (pm.t < wind) rise = Math.min(1, pm.t / wind);
      else if (pm.t < wind + .18) { rise = 1; swing = (pm.t - wind) / .18; }
      else { rise = 1; swing = 1; rec = Math.min(1, (pm.t - wind - .18) / Math.max(.06, (pm.rec || .3) - .18)); }
    }
    const bob = Math.abs(Math.sin((view.bob || 0))) * .012, idle = Math.sin(t * 1.6) * .008;
    weapon.position.set(mix(.62, .16, bl), mix(-.62, -.38, bl) + bob + idle, mix(-1.15, -1.02, bl));
    weapon.rotation.set(-.2 + rise * .45 - swing * .9 + bl * .1, -.3 + swing * .7, .45 + rise * .2 + bl * .5);
    weapon.position.x -= rec * .04;
    weapon.position.y += rec * .03;
    // Aufgeladener Schlag: Klinge glueht mit dem Ladefortschritt (0 bis 1,35 s in der Simulation).
    const ch = Math.min(1, (view.charge || 0) / 1.35);
    weaponMats.forEach(m => { m.emissive.setHex(ch > 0 ? 0xffca4a : 0x000000); m.emissiveIntensity = ch * 1.2; });
  }

  // Lock-on: Boss mindestens 4,0 Einheiten entfernt zeichnen, sonst fuellt er in Ego-Sicht das Bild.
  // Die Kamera zielt dabei auf dieselbe Stelle, damit er mittig bleibt.
  const MIN_LOCK_DIST = 4.0;
  V.lockDist = MIN_LOCK_DIST; // js/arena3d.js gleicht die Trefferreichweite daran an
  function bossSpot() {
    const b = view.boss || {}, bx = b.x || 0, by = b.y || 0;
    if (!view.lockOn) return { x: bx, y: by };
    const dx = bx - (view.x || 0), dy = by - (view.y || 0), d = Math.hypot(dx, dy) || 1;
    let px, py;
    if (d >= MIN_LOCK_DIST) { px = bx; py = by; }
    else { px = (view.x || 0) + dx / d * MIN_LOCK_DIST; py = (view.y || 0) + dy / d * MIN_LOCK_DIST; }
    // 0.99.52: Auch die Lock-on-Darstellung bleibt innerhalb der Arenawand.
    const lim = RA - .6, rr = Math.hypot(px, py);
    if (rr > lim) { px *= lim / rr; py *= lim / rr; }
    return { x: px, y: py };
  }

  let bossLastX = 0, bossLastZ = 0, bossMoving = false, bossWasWind = false, bossWasStagger = false;
  function animateBoss(t, dt) {
    const b = view.boss || {}, spot = bossSpot();
    // Nach dem Sieg verschwindet der Boss: in Ego-Naehe wuerde er sonst den Belohnungstext verdecken.
    winFade = view.state === 'win' ? Math.min(1, winFade + (dt || 0) * 1.1) : 0;
    bossMesh.visible = winFade < 1;
    const mdx = spot.x - bossLastX, mdz = spot.y - bossLastZ;
    bossMoving = !!dt && Math.hypot(mdx, mdz) > .004 * Math.max(.016, dt) * 60;
    bossLastX = spot.x; bossLastZ = spot.y;
    bossMesh.position.set(spot.x, Math.abs(Math.sin(t * 2.2)) * .02, spot.y);
    if (bossMesh.userData && bossMesh.userData.idle) bossMesh.userData.idle(t, 0);
    bossMesh.rotation.y = Math.atan2((view.x || 0) - spot.x, (view.y || 0) - spot.y);
    const wind = b.st === 'wind' ? Math.min(1, (b.t || 0) / Math.max(.01, b.dur || 1)) : 0;
    bossMesh.rotation.x = -wind * .22;
    bossMesh.rotation.z = b.st === 'stagger' ? Math.sin(t * 18) * .06 : 0;
    const rig = bossMesh.userData && bossMesh.userData.rig;
    bossMesh.scale.setScalar((bossMesh.userData.rigScale || 1) * (b.st === 'stagger' ? .97 : 1) * (1 - winFade * .92));
    const attacking = b.st === 'wind' || view.fswing > 0, staggering = b.st === 'stagger';
    const guarding = view.state === 'fight' && !!b.guarding && !attacking && !staggering;
    const phase = view.phase | 0;
    const phaseChanged = phase !== bossLastPhase;
    bossLastPhase = phase;
    if (rig) {
      // Einmal-Clips nur beim Zustandswechsel neu starten, sonst frieren sie im ersten Bild ein.
      if (view.state === 'win') rig.play('Death', { once: true, clamp: true });
      else if (staggering) { if (!bossWasStagger) rig.play('Hit', { once: true, restart: true }); }
      else if (attacking) { if (!bossWasWind || phaseChanged) rig.play('Attack', { once: true, restart: true, speed: (b.heavy || phaseChanged) ? .55 : 1 }); }
      else if (guarding) rig.play('Idle', { speed: .55 });
      else if (bossMoving) rig.play('Walk');
      else rig.play('Idle');
      rig.update(dt);
    }
    // Blockhaltung: Oberkoerper leicht nach vorn, Waffe dichter am Koerper.
    if (guarding) bossMesh.rotation.x = Math.min(bossMesh.rotation.x + .08, .12);
    bossWasWind = attacking; bossWasStagger = staggering;
    // Ausserhalb des Kampfes (Sieg/Niederlage/Einleitung) darf kein Trefferrot stehen bleiben:
    // die Simulation laesst `flash` dort nicht mehr auslaufen.
    const fight = view.state === 'fight';
    const flash = fight && b.flash ? Math.min(1, b.flash / .1) : 0;
    let glow = 0x000000, power = 0;
    if (flash > 0) { glow = 0xff4020; power = .35 + flash * .65; }
    else if (b.guarding) { glow = 0x2f6fa8; power = .28; }
    else if (wind > 0) { glow = 0xffa040; power = .1 + wind * .16; }
    bossMats.forEach(m => { m.emissive.setHex(glow); m.emissiveIntensity = power; });

    // Keule: Ausholen (wind) und Zuschlagen (fswing laeuft von .18 auf 0).
    const strike = view.fswing > 0 ? 1 - Math.max(0, view.fswing) / .18 : 0;
    let target = -.4 - wind * 1.25 + strike * 2.1;
    if (b.st === 'rec' && !strike) target = .15;
    if (bossClub) {
      bossClub.rotation.x = mix(bossClub.rotation.x, target, .3);
      bossClub.rotation.z = mix(bossClub.rotation.z, .3 - strike * .25, .3);
    }
    // Echte Modelle schwingen mit dem Schwertarm (models.js userData.armPivot), wie der Spieler
    // in der offenen Welt. -x hebt den Arm, +x schlaegt zu.
    const arm = bossMesh.userData && bossMesh.userData.armPivot;
    if (arm) {
      const want = -.15 - wind * 1.15 + strike * 1.9;
      arm.rotation.x += (want - arm.rotation.x) * .3;
    }
    // Trefferbereich am Boden: nur beim Ausholen, Farbe warnt vor unblockbaren Angriffen.
    if (telegraph) {
      const on = fight && wind > 0 && !strike;
      telegraph.visible = on;
      telegraph.position.set(spot.x, .04, spot.y);
      telegraph.rotation.y = bossMesh.rotation.y;
      if (on) {
        telegraph.material.color.setHex(b.unblock ? 0xb45cff : 0xff5a3c);
        telegraph.material.opacity = .1 + wind * .35;
      }
    }
  }

  function sync(t, dtArg) {
    const c = Math.cos(view.yaw || 0), s = Math.sin(view.yaw || 0);
    const sh = view.shake || 0, jx = sh ? (Math.random() - .5) * sh * .12 : 0, jz = sh ? (Math.random() - .5) * sh * .12 : 0;
    const dodge = Math.min(1, (view.dodge || 0) / .38), bl = Math.max(0, Math.min(1, view.bl || 0));
    camera.position.set(view.x + jx, EYE - dodge * .45 - bl * .04, view.y + jz);
    // Lock-on zielt auf die Brust des Bosses; ohne Sperre gilt die feste Neigung wie im 2D-Bild.
    const b = view.boss;
    if (view.lockOn && b) {
      const spot = bossSpot(), dx = spot.x - view.x, dz = spot.y - view.y, d = Math.hypot(dx, dz) || 1;
      const far = Math.max(d, 2.2) / d;
      camera.lookAt(view.x + dx * far, 1.05 + Math.sin(t * 2.2) * .02, view.y + dz * far);
    } else {
      camera.lookAt(view.x + c * 3, EYE - Math.tan(pitch) * 3, view.y + s * 3);
    }
    // Ausweichen kippt die Kamera kurz, Deckung zieht das Bild etwas zusammen.
    roll = mix(roll, -dodge * .16, .25);
    camera.rotateZ(roll);
    const fov = baseFov + dodge * 5 - bl * 1.5;
    if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    applyPalette(false);
    // Fackelflackern und Glut: kleine, billige Bewegung, die die Arena lebendig macht.
    if (fireLight) fireLight.intensity = .78 + Math.sin(t * 9.3) * .1 + Math.sin(t * 23.7) * .06;
    for (let i = 0; i < torchFlames.length; i++) {
      const f = torchFlames[i];
      f.scale.set(1 + Math.sin(t * 7 + i) * .12, 1 + Math.sin(t * 11 + i * 2) * .2, 1 + Math.cos(t * 8 + i) * .12);
    }
    if (emberPts && emberData) {
      const arr = emberPts.geometry.attributes.position.array;
      for (let i = 0; i < arr.length / 3; i++) {
        const o = i * 3;
        arr[o + 1] += emberData[o + 1] * (dtArg || .016) * .5;
        arr[o] += Math.sin(t * .7 + emberData[o + 2]) * .004;
        if (arr[o + 1] > WALL * 1.1) { arr[o + 1] = 0; }
        emberPts.material.opacity = .55 + Math.sin(t * 3) * .2;
      }
      emberPts.geometry.attributes.position.needsUpdate = true;
    }
    if (view.kind && view.kind !== bossKind) setBoss(view.kind); // neuer Boss = neue Figur
    if (bossMesh) animateBoss(t, dtArg);
    if (weapon) { weapon.visible = view.state !== 'win' && view.state !== 'lose' && !!(SW.Inv && SW.Inv.eq && SW.Inv.eq.main); animateWeapon(t); }
  }

  function frame(now) {
    if (!ready || lost) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const t = now / 1000, raw = last ? t - last : 0, dt = Math.min(.1, raw); last = t;
    sync(t, dt);
    renderer.render(scene, camera);
    if (V.perf) V.perf.sample(raw, renderer.info.render); // echte Frame-Zeit, nicht die fuer Animation gekappte
    onFrame.forEach(fn => { try { fn(dt, t); } catch (e) { /* Effekt darf Bild nicht stoppen */ } });
  }
  function start() { if (!raf && ready && !lost) raf = requestAnimationFrame(frame); }
  V.start = start; V.stop = stop;

  V.dispose = function () {
    stop();
    try { if (bossMesh && bossMesh.userData && bossMesh.userData.rig) bossMesh.userData.rig.dispose(); } catch (e) { /* Rig optional */ }
    if (renderer) { renderer.dispose(); renderer = null; }
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    window.removeEventListener('resize', V.resize);
    scene = camera = bossMesh = weapon = canvas = null; bossMats = []; ready = false;
  };
})();
