'use strict';
// Animations-Pilot (0.99.20): geriggte GLB-Figuren ueber den vorhandenen GLTFLoader.
// Statische Modelle bleiben bei SW.GLB3D. Dieser Pfad ist optional: fehlt der Loader,
// eine Datei oder ein Clip, nimmt die Welt das prozedurale Modell.
//
//   SW.Rig3D.preload({ms: 9000})        -> Promise<{loaded, failed}>
//   SW.Rig3D.figure(kind, opt)          -> Group mit userData.rig | null
//   rig.play('Idle'|'Walk'|'Run'|'Attack'|'Hit'|'Death', opt)
//   rig.setBase('Walk'), rig.update(dt), rig.dispose()
//   SW.Rig3D.tick(dt)                   -> alle sichtbaren Figuren animieren
//
// Eine Figur = ein SkinnedMesh = ein Zeichnen-Aufruf. Der Mixer laeuft nur, solange
// die Figur sichtbar ist. Quell-Geometrie, Material und Textur werden geteilt; jedes
// Exemplar bekommt ein eigenes Skelett (sonst bewegt eine Drehung alle Figuren).
SW.Rig3D = (function () {
  const R = { version: '0.99.20' };
  const DIR = '3d/assets/models/';
  const FILES = { npc: 'pilot_npc.glb', bandit: 'pilot_bandit.glb', oni: 'pilot_oni.glb', player: 'pilot_player.glb' };
  const SCALE = { npc: .75, bandit: .75, oni: 1.05, player: .75 };
  const CLIPS = ['Idle', 'Walk', 'Run', 'Attack', 'Hit', 'Death'];
  const LOOP = { Idle: true, Walk: true, Run: true, Attack: false, Hit: false, Death: false };
  const proto = new Map();       // kind -> { scene, clips, tris }
  const failed = [];             // {kind, reason}
  const live = new Set();        // aktive Rig-Objekte (nur sichtbare werden geupdated)
  const SELF = document.currentScript && document.currentScript.src; // hier, nicht spaeter: currentScript ist async null
  let loadJob = null, loader = null;
  const warn = (m, d) => { if (typeof console !== 'undefined' && console.warn) console.warn('[Rig3D] ' + m, d || ''); };

  function loaderOf() {
    if (loader) return Promise.resolve(loader);
    // import() in einem klassischen Skript loest relativ zur Seite auf. Der Pfad wird
    // aus dem eigenen Skript-Tag gebaut, damit er auch unter einem Unterpfad stimmt.
    const url = SELF ? new URL('../../editor/vendor/addons/loaders/GLTFLoader.js', SELF).href
      : 'editor/vendor/addons/loaders/GLTFLoader.js';
    return import(url).then(m => { loader = new m.GLTFLoader(); return loader; });
  }

  const clampNum = (v, a, b) => v < a ? a : v > b ? b : v;
  function countTris(root) {
    let n = 0;
    root.traverse(o => {
      if (!o.isMesh || !o.geometry) return;
      const g = o.geometry, pos = g.attributes && g.attributes.position;
      if (!pos) return;
      n += (g.index ? g.index.count : pos.count) / 3;
    });
    return Math.round(n);
  }
  function loadOne(kind, file, dir) {
    return loaderOf().then(L => L.loadAsync((dir || DIR) + file)).then(g => {
      const scene = g.scene || g.scenes[0];
      const clips = (g.animations || []).filter(c => c && c.name);
      if (!scene) throw new Error('keine Szene');
      const names = clips.map(c => c.name);
      for (const need of CLIPS) if (names.indexOf(need) < 0) throw new Error('Clip fehlt: ' + need);
      let skinned = 0, bones = 0;
      scene.traverse(o => {
        if (o.isSkinnedMesh) { skinned++; bones = Math.max(bones, o.skeleton ? o.skeleton.bones.length : 0); o.frustumCulled = false; }
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      });
      if (!skinned) throw new Error('kein SkinnedMesh');
      scene.traverse(o => { if (o.isBone) o.userData.isBone = true; });
      proto.set(kind, { scene: scene, clips: clips, tris: countTris(scene), bones: bones });
      if (window.SW && SW.World3D && SW.World3D.upgradePlayer) {
        try { SW.World3D.upgradePlayer(); } catch (e) { /* Welt noch nicht bereit */ }
      }
      return { kind: kind, clips: names, bones: bones, tris: countTris(scene) };
    }).catch(err => {
      failed.push({ kind: kind, reason: String(err && err.message || err) });
      warn('Modell ' + kind + ' nicht geladen: ' + (err && err.message || err));
      return null;
    });
  }

  // Skelettfeste Kopie: Object3D.clone(true) kopiert die Knochen, aber SkinnedMesh
  // zeigt weiter auf die alten. Die neuen Knochen werden in gleicher Reihenfolge
  // zugeordnet und das Mesh neu gebunden (gleiche inverse Bind-Matrizen, geteilt).
  function cloneRig(src) {
    const T = window.THREE, root = src.clone(true);
    // Das Spiel dreht Figuren so, dass -Z nach vorn zeigt (models.js). Die Pilotdateien
    // sind mit +Z nach vorn gebaut; einmal um 180 Grad drehen, dann passt dieselbe Logik.
    root.rotation.y = Math.PI;
    const srcBones = [], dstBones = [];
    src.traverse(o => { if (o.isBone) srcBones.push(o); });
    root.traverse(o => { if (o.isBone) dstBones.push(o); });
    const map = new Map();
    for (let i = 0; i < srcBones.length; i++) map.set(srcBones[i], dstBones[i]);
    const srcMesh = [], dstMesh = [];
    src.traverse(o => { if (o.isSkinnedMesh) srcMesh.push(o); });
    root.traverse(o => { if (o.isSkinnedMesh) dstMesh.push(o); });
    for (let i = 0; i < srcMesh.length; i++) {
      const sm = srcMesh[i], dm = dstMesh[i], sk = sm.skeleton;
      const bones = sk.bones.map(b => map.get(b) || b);
      dm.bind(new T.Skeleton(bones, sk.boneInverses), sm.bindMatrix);
      dm.frustumCulled = false;
    }
    return root;
  }

  function makeRig(root, clips, scale) {
    const T = window.THREE;
    const wrap = new T.Group();
    wrap.scale.setScalar(scale);
    wrap.add(root);
    const mixer = new T.AnimationMixer(root);
    const actions = {};
    for (const c of clips) if (CLIPS.indexOf(c.name) >= 0) actions[c.name] = mixer.clipAction(c);
    const names = Object.keys(actions);
    let active = '', base = 'Idle', dead = false;
    const rig = {
      root: wrap, mixer: mixer, actions: actions, clips: names,
      state: function () { return active; },
      time: function () { const a = actions[active]; return a ? a.time : 0; },
      play: function (name, o) {
        o = o || {};
        if (dead && name !== 'Death') return false;
        const a = actions[name];
        if (!a) return false;
        if (name === active && !o.restart) return true;
        const prev = actions[active];
        const once = o.once != null ? !!o.once : !LOOP[name];
        a.reset();
        a.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
        a.clampWhenFinished = !!o.clamp;
        a.enabled = true;
        a.setEffectiveTimeScale(o.speed > 0 ? o.speed : 1);
        a.setEffectiveWeight(1);
        if (prev && prev !== a) a.crossFadeFrom(prev, o.fade != null ? o.fade : .15, false);
        a.play();
        active = name;
        if (name === 'Death') dead = true;
        if (name === 'Idle' || name === 'Walk' || name === 'Run') base = name;
        return true;
      },
      setBase: function (name) {
        base = name;
        if (!dead && (!active || active === 'Idle' || active === 'Walk' || active === 'Run')) rig.play(name);
      },
      // Tempo an die echte Geschwindigkeit koppeln: weniger Fussrutschen.
      // 1 = Clip wie gebaut; 2 = doppelt so schnell.
      tempo: function (v) {
        const a = actions[active];
        if (a) a.setEffectiveTimeScale(clampNum(v, .4, 2.4));
      },
      rate: function () { const a = actions[active]; return a ? a.getEffectiveTimeScale() : 0; },
      revive: function () { dead = false; base = 'Idle'; rig.play('Idle', { restart: true }); },
      update: function (dt) { if (wrap.visible) mixer.update(Math.min(dt || 0, .05)); },
      dispose: function () {
        live.delete(rig);
        try { mixer.stopAllAction(); mixer.uncacheRoot(root); } catch (e) { /* schon weg */ }
        // Jede Kopie hat ein eigenes Skeleton mit eigener Bone-Textur. Ohne dispose
        // bleibt die Textur im GPU-Speicher, auch wenn die Figur laengst weg ist.
        wrap.traverse(o => {
          if (o.isSkinnedMesh && o.skeleton && o.skeleton.dispose) {
            try { o.skeleton.dispose(); } catch (e) { /* schon weg */ }
          }
        });
      }
    };
    const actionName = new Map();
    for (const n in actions) actionName.set(actions[n], n);
    mixer.addEventListener('finished', e => {
      if (dead) return;
      const done = actionName.get(e.action);
      if (done && done === active && !LOOP[done]) rig.play(base);
    });
    wrap.userData.rig = rig;
    wrap.userData.pilot = true;
    wrap.userData.rigScale = scale;
    live.add(rig);
    return wrap;
  }

  // Oeffentliche Schnittstelle -------------------------------------------------
  R.has = function (kind) { return proto.has(String(kind)); };
  R.kinds = function () { return Array.from(proto.keys()); };
  R.clipNames = function (kind) { const p = proto.get(String(kind)); return p ? p.clips.map(c => c.name) : []; };
  R.info = function () {
    const out = { version: R.version, loaded: [], failed: failed.slice(0, 8), live: live.size, states: {} };
    for (const rig of live) { const s = rig.state() || 'none'; out.states[s] = (out.states[s] || 0) + 1; }
    for (const [k, p] of proto) out.loaded.push({ kind: k, bones: p.bones, tris: p.tris, clips: p.clips.map(c => c.name) });
    return out;
  };
  R.figure = function (kind, opt) {
    const k = String(kind || '');
    const p = proto.get(k);
    if (!p) return null;
    try {
      const root = cloneRig(p.scene);
      return makeRig(root, p.clips, SCALE[k] || .75);
    } catch (e) { warn('Kopie fehlgeschlagen: ' + k, e); return null; }
  };
  R.tick = function (dt) {
    for (const rig of live) rig.update(dt);
  };
  R.dispose = function () {
    for (const rig of Array.from(live)) rig.dispose();
    live.clear();
    for (const [, p] of proto) {
      p.scene.traverse(o => {
        if (o.geometry && o.geometry.dispose) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) { if (m.map && m.map.dispose) m.map.dispose(); if (m.dispose) m.dispose(); }
        }
      });
    }
    proto.clear();
    if (loader && loader.manager) { try { loader.manager.onLoad = null; } catch (e) { /* egal */ } }
    loader = null;
  };
  // Einmal laden, bevor die Welt ihre Figuren baut. Fehler sind erlaubt und fuehren
  // zum prozeduralen Modell; das Zeitlimit haelt den 3D-Start nicht auf.
  R.preload = function (opt) {
    if (loadJob) return loadJob;
    opt = opt || {};
    const kinds = opt.kinds || Object.keys(FILES);
    const jobs = kinds.map(k => loadOne(k, FILES[k], opt.dir));
    const timeout = new Promise(res => setTimeout(() => res(null), opt.ms || 9000));
    loadJob = Promise.race([Promise.all(jobs), timeout]).then(res => {
      const out = { loaded: R.kinds(), failed: failed.slice(0, 8), done: !!res };
      if (out.loaded.length) warn('Figuren geladen: ' + out.loaded.join(', '));
      return out;
    }).catch(e => ({ loaded: R.kinds(), failed: failed.slice(0, 8), done: false, error: String(e) }));
    return loadJob;
  };
  return R;
})();
