// Animations-Vorschau (Pilot). Geriggte GLB-Modelle werden nur angesehen:
// Clips auflisten, einzeln abspielen, pausieren, stoppen. Keine Knochen-
// Bearbeitung und kein Rig-Export. Der Mixer laeuft nur, solange ein Clip
// spielt; der Editor zeichnet weiterhin nur bei Bedarf.
import * as THREE from 'three';
import { view } from './core/viewport.js';
import { state } from './core/scene-state.js';

const LOOPS = new Set(['idle', 'walk', 'run', 'loop']);
const clipInfo = new WeakMap();   // Wurzel -> [{key, name, duration}]
let active = null;                 // {root, clips, mixer, actions, current, playing}
let raf = 0;
let last = 0;

const $ = id => document.getElementById(id);
const isLoop = name => LOOPS.has(String(name || '').toLowerCase());

export function initAnimPreview() {
  const play = $('anim-play'), pause = $('anim-pause'), stop = $('anim-stop');
  if (play) play.addEventListener('click', resume);
  if (pause) pause.addEventListener('click', pauseClip);
  if (stop) stop.addEventListener('click', stopClip);
  renderPanel();
}

export function clipsOf(root) {
  const info = root && clipInfo.get(root);
  return info ? info.slice() : [];
}

export function setModel(root, clips) {
  clearAnimation();
  if (!root) return;
  const list = Array.from(clips || []).filter(c => c && c.tracks && c.tracks.length);
  if (list.length) {
    const info = list.map((c, i) => ({
      key: uniqueKey(list, i),
      name: c.name || `Clip ${i + 1}`,
      duration: Number(c.duration) || 0
    }));
    clipInfo.set(root, info);
    const actions = {};
    const mixer = new THREE.AnimationMixer(root);
    list.forEach((clip, i) => {
      const action = mixer.clipAction(clip);
      action.enabled = true;
      action.setEffectiveWeight(1);
      if (isLoop(info[i].name)) action.setLoop(THREE.LoopRepeat, Infinity);
      else {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      actions[info[i].key] = action;
    });
    active = { root, clips: info, mixer, actions, current: '', playing: false };
    renderPanel();
    // Idle zuerst, sonst der erste Clip: so ist die Vorschau sofort sichtbar.
    const first = info.find(c => /^idle$/i.test(c.name)) || info[0];
    if (first) playClip(first.key);
    return;
  }
  active = { root, clips: [], mixer: null, actions: {}, current: '', playing: false };
  renderPanel();
}

export function clearAnimation() {
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  if (active && active.mixer) {
    active.mixer.stopAllAction();
    try { active.mixer.uncacheRoot(active.root); } catch (e) { /* schon entfernt */ }
  }
  active = null;
  renderPanel();
}

// Wird bei Struktur-Aenderungen aufgerufen: Modell geloescht -> Vorschau zu.
export function pruneAnimation() {
  if (!active) return;
  let p = active.root;
  while (p && p !== state.root) p = p.parent;
  if (p !== state.root) clearAnimation();
}

// Export-Sperre: Clips oder Skelett irgendwo im Baum.
export function hasAnimation(root) {
  if (!root || !root.traverse) return false;
  let hit = false;
  root.traverse(o => {
    if (hit) return;
    if (o.isSkinnedMesh || o.isBone || clipInfo.has(o)) hit = true;
  });
  return hit;
}

export function activeRoot() { return active ? active.root : null; }

// Kurzer Zustand fuer Tests und Konsole (keine Three-Objekte nach aussen).
export function previewState() {
  if (!active || (!active.clips.length && !active.mixer)) return null;
  const a = active.actions[active.current];
  return {
    current: active.current || '', playing: !!active.playing,
    time: a ? Number(a.time.toFixed(3)) : 0,
    mixerTime: active.mixer ? Number(active.mixer.time.toFixed(3)) : 0,
    running: a ? a.isRunning() : false,
    clips: active.clips.map(c => c.name)
  };
}

function uniqueKey(list, index) {
  const base = String(list[index].name || `clip${index + 1}`);
  const used = new Set(list.slice(0, index).map(c => String(c.name || '')));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}_${n}`)) n++;
  return `${base}_${n}`;
}

function playClip(key) {
  if (!active || !active.actions[key]) return;
  const action = active.actions[key];
  // Alle anderen Aktionen ausblenden, damit nur ein Clip den Koerper bewegt.
  for (const [k, a] of Object.entries(active.actions)) {
    if (a !== action) a.fadeOut(0.15);
  }
  action.reset().setEffectiveWeight(1).fadeIn(0.15).play();
  active.current = key;
  active.playing = true;
  startLoop();
  renderPanel();
}

function startLoop() {
  if (raf) return;
  last = performance.now();
  raf = requestAnimationFrame(tick);
}

function tick(now) {
  raf = 0;
  if (!active || !active.playing || !active.mixer) return;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  active.mixer.update(dt);
  view.invalidate();
  const action = active.actions[active.current];
  if (action && !action.isRunning() && !isLoop(active.clips.find(c => c.key === active.current)?.name)) {
    active.playing = false;
    renderPanel();
    return;
  }
  raf = requestAnimationFrame(tick);
}

function pauseClip() {
  if (!active || !active.playing) return;
  active.playing = false;
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  renderPanel();
}

function resume() {
  if (!active) return;
  if (!active.current) {
    const first = active.clips.find(c => /^idle$/i.test(c.name)) || active.clips[0];
    if (first) playClip(first.key);
    return;
  }
  const a = active.actions[active.current];
  // Einmaliger Clip schon zu Ende: von vorn abspielen statt reglos zu bleiben.
  if (a && !a.isRunning()) { playClip(active.current); return; }
  active.playing = true;
  startLoop();
  renderPanel();
}

function stopClip() {
  if (!active) return;
  if (active.mixer) { active.mixer.stopAllAction(); active.mixer.update(0); }
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  active.current = '';
  active.playing = false;
  view.invalidate();
  renderPanel();
}

function renderPanel() {
  const box = $('anim-preview');
  if (!box) return;
  const list = $('anim-clips'), note = $('anim-note'), status = $('anim-status');
  const has = !!(active && (active.clips.length || (active.root && hasSkinned(active.root))));
  box.hidden = !has;
  if (!has) return;
  if (note) note.textContent = 'Nur Vorschau · Export gesperrt';
  if (list) {
    list.innerHTML = '';
    for (const c of active.clips) {
      const b = document.createElement('button');
      b.className = 'mini anim-clip' + (c.key === active.current ? ' on' : '');
      b.textContent = `${c.name} (${c.duration.toFixed(2)} s)`;
      b.title = `Clip ${c.name} abspielen`;
      b.addEventListener('click', () => playClip(c.key));
      list.appendChild(b);
    }
    if (!active.clips.length) {
      const p = document.createElement('div');
      p.className = 'dim anim-empty';
      p.textContent = 'Skelett erkannt, aber kein Animations-Clip in der Datei.';
      list.appendChild(p);
    }
  }
  const cur = active.clips.find(c => c.key === active.current);
  if (status) {
    status.textContent = !active.clips.length ? ''
      : cur ? `${active.playing ? 'spielt' : 'angehalten'}: ${cur.name} · ${active.clips.length} Clip(s)`
      : `bereit · ${active.clips.length} Clip(s)`;
  }
  const set = (id, on) => { const el = $(id); if (el) el.disabled = !on; };
  set('anim-play', !!active.clips.length);
  set('anim-pause', !!active.playing);
  set('anim-stop', !!active.current);
}

function hasSkinned(root) {
  let yes = false;
  root.traverse(o => { if (o.isSkinnedMesh) yes = true; });
  return yes;
}
