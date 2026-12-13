// Einstieg. Start lädt nur Ansicht, Touch, Zustand, Import und die kleinen
// Panels. Export, Bauteile, Bibliothek, Trennen und Collider kommen bei Bedarf.
import * as THREE from 'three';
import { init as initViewport, view, focusObject, invalidate } from './core/viewport.js';
import {
  init as initState, state, addObject, select, emit, ensureUniqueNames, uniqueName,
  onState, stats, removeObjects
} from './core/scene-state.js';
import { initTouch } from './core/touch.js';
import { initHierarchy, renderHierarchy } from './ui/hierarchy.js';
import { initProperties, renderProperties } from './ui/properties.js';
import { initToolbar } from './ui/toolbar.js';
import { importFiles, importUrl } from './io/import-gltf.js';
import { initAnimPreview, setModel as setAnimModel, clearAnimation, pruneAnimation, previewState } from './anim-preview.js';
import { undo, redo, clear as clearHistory } from './core/history.js';
import { disposeObject } from './core/dispose.js';
import {
  toast, confirmDialog, openDrawer, toggleDrawer, closeDrawer, closeDrawers, closeModal
} from './ui/panels.js';

const VERSION = '0.1.3';
let root = null;

boot();

function boot() {
  const canvas = document.getElementById('view');
  initViewport(canvas);

  root = new THREE.Group();
  root.name = 'Szene';
  view.scene.add(root);
  initState(root);

  const savedName = localStorage.getItem('sw_editor_project');
  if (savedName) state.projectName = savedName;

  initTouch(canvas);
  initAnimPreview();
  initToolbar();
  initHierarchy();
  initProperties();

  onState(handleState);
  view.frameHook = updatePerf;
  wireTopbar();
  wireKeyboard();
  wireDrop();
  window.addEventListener('resize', () => { if (innerWidth < 1000) closeDrawers(); });

  document.getElementById('st-mode').textContent = 'Auswahl';
  updateStats();
  updateHint();
  view.updateSelectionBoxes([]);
  renderHierarchy();
  renderProperties();

  if (innerWidth >= 1000) {
    openDrawer('panel-left');
    openDrawer('panel-right');
  }

  registerServiceWorker();
  invalidate();
  setTimeout(updatePerf, 120);
  window.Editor = {
    version: VERSION,
    state,
    view,
    scene: root,
    importFiles: handleFiles,
    loadSample,
    newScene,
    selectByName(name) {
      const obj = root.getObjectByName(name);
      if (obj) select([obj]);
      return obj || null;
    },
    animation: { setModel: setAnimModel, clear: clearAnimation, state: previewState },
    async addModule(kind, x = 0, z = 0, y = 0) {
      const { startPlacement, placement, cancelPlacement } = await import('./building/modules.js');
      startPlacement(kind, new THREE.Vector3(x, 0, z));
      placement.height = y;
      const made = placement.place(new THREE.Vector3(x, 0, z));
      cancelPlacement();
      return made;
    },
    async exportNow(selectionOnly = false) {
      const { exportNow } = await import('./ui/export-flow.js');
      return exportNow(selectionOnly);
    },
    async lastSummary() {
      const { lastSummary } = await import('./ui/export-flow.js');
      return lastSummary();
    },
    stats,
    get fullStats() { return stats(); }
  };
}

function handleState(reason) {
  if (reason === 'init' || reason === 'structure' || reason === 'select') {
    if (reason === 'structure') pruneAnimation();
    renderHierarchy();
    updateStats();
    updateHint();
    view.updateSelectionBoxes(state.selection);
    invalidate();
  } else if (reason === 'transform' || reason === 'material' || reason === 'collider' || reason === 'wireframe') {
    view.updateSelectionBoxes(state.selection);
    updateStats();
    invalidate();
  } else if (reason === 'tool' || reason === 'placement') {
    updateHint();
  }
}

function fmt(n) { return Number(n || 0).toLocaleString('de-DE'); }

function updateStats() {
  const s = stats();
  let colliders = 0;
  root.traverse(o => { if (o.userData && o.userData.collider && /^COL_/.test(o.name || '')) colliders++; });
  const el = document.getElementById('stats');
  if (el) {
    el.innerHTML = `<span>△ <b>${fmt(s.triangles)}</b></span>
      <span>◈ <b>${fmt(s.meshes)}</b></span>
      <span>▤ <b>${fmt(s.materialCount)}</b></span>
      ${colliders ? `<span>⬚ <b>${colliders}</b></span>` : ''}`;
  }
  document.title = `${state.projectName} – Werkstatt`;
}

function updatePerf() {
  const st = document.getElementById('st-perf');
  if (!st) return;
  const info = view.renderer.info;
  st.textContent = `${view.ms.toFixed(1)} ms · ${info.render.calls} draw · ${fmt(info.render.triangles)} tri · ${info.memory.geometries} geo`;
}

function updateHint() {
  const hint = document.getElementById('hint');
  if (!hint) return;
  const has = root.children.length > 0;
  if (has) {
    hint.hidden = true;
    return;
  }
  hint.hidden = false;
  hint.innerHTML = '<b>Kein Modell.</b> Importiere eine GLB-Datei, lade das Beispiel über <b>Hierarchie → Beispiel laden</b> oder baue mit <b>Bauen</b>.';
}

// ---- Import --------------------------------------------------------------
async function handleFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const wait = toast('Import läuft…', 'wait', 0);
  try {
    const res = await importFiles(files);
    // Bei Rigs bleiben die Knochennamen unveraendert: Clips binden ueber Namen.
    if (res.clips && res.clips.length) res.root.name = uniqueName(res.root.name);
    else ensureUniqueNames(state.root);
    addObject(res.root, { label: 'Modell importieren' });
    focusObject(res.root);
    setAnimModel(res.root, res.clips);
    for (const w of res.warnings) toast(w, 'wait', 6000);
    toast(`${res.root.name}: ${fmt(res.info.triangles)} Dreiecke, ${res.info.meshes} Meshes`, 'ok', 3600);
    if (res.clips && res.clips.length) toast(`${res.clips.length} Animation(en): nur Vorschau, Export gesperrt.`, 'wait', 5600);
    // Bei Rigs die Animationsliste zeigen; sonst wie bisher die Ansicht freimachen.
    if (res.clips && res.clips.length) openDrawer('panel-right');
    else closeDrawers();
  } catch (err) {
    console.error('[Editor] Import', err);
    toast(`Import fehlgeschlagen: ${err.message}`, 'bad', 5200);
  } finally {
    wait.remove();
  }
}

async function loadSample() {
  if (root.children.length) {
    const ok = await confirmDialog('Beispiel laden', 'Das Beispiel wird zur vorhandenen Szene hinzugefügt. Die Szene bleibt erhalten.', 'Hinzufügen');
    if (!ok) return;
  }
  const wait = toast('Beispiel wird geladen…', 'wait', 0);
  try {
    const res = await importUrl('../3d/assets/models/torii.glb', 'torii.glb');
    ensureUniqueNames(state.root);
    addObject(res.root, { label: 'Beispiel laden' });
    focusObject(res.root);
    toast('Beispiel geladen: torii.glb', 'ok');
  } catch (err) {
    toast(`Beispiel fehlt: ${err.message}`, 'bad', 5000);
  } finally {
    wait.remove();
  }
}

async function newScene() {
  window.dispatchEvent(new CustomEvent('editor-escape'));
  if (!root.children.length) { toast('Die Szene ist schon leer.', 'wait'); return; }
  const ok = await confirmDialog('Neue Szene', 'Alle Objekte werden aus der Szene entfernt. Nicht gespeicherte Arbeit geht verloren.', 'Leeren', true);
  if (!ok) return;
  for (const child of root.children.slice()) {
    root.remove(child);
    disposeObject(child);
  }
  clearHistory();
  clearAnimation();
  ensureUniqueNames(root);
  select([]);
  emit('structure');
  view.target.set(0, 1, 0);
  view.radius = 7;
  invalidate();
  focusObject(root);
  toast('Szene geleert.', 'ok');
}

// ---- UI-Verkabelung ------------------------------------------------------
function wireTopbar() {
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
  on('btn-hierarchy', () => toggleDrawer('panel-left'));
  on('btn-props', () => toggleDrawer('panel-right'));
  document.querySelectorAll('.closepanel').forEach(b => b.addEventListener('click', () => closeDrawer(b.dataset.close)));
  on('btn-import', () => document.getElementById('file-input').click());
  on('btn-export', () => import('./ui/export-flow.js').then(m => m.exportNow(false)));
  on('btn-sample', loadSample);
  on('btn-new', newScene);

  const input = document.getElementById('file-input');
  if (input) input.addEventListener('change', () => {
    handleFiles(input.files);
    input.value = '';
  });
}

function isTyping(e) {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

function wireKeyboard() {
  window.addEventListener('keydown', e => {
    if (isTyping(e)) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.selection.length) { e.preventDefault(); removeObjects(state.selection); }
      return;
    }
    if (e.key === 'Escape') {
      closeModal();
      closeDrawers();
      window.dispatchEvent(new CustomEvent('editor-escape'));
      return;
    }
    if (e.key === '1') { state.tool = 'select'; emit('tool'); }
    else if (e.key === '2') { state.tool = 'move'; emit('tool'); }
    else if (e.key === '3') { state.tool = 'rotate'; emit('tool'); }
    else if (e.key === '4') { state.tool = 'scale'; emit('tool'); }
    else if (e.key.toLowerCase() === 'f') {
      if (state.selection.length) focusObject(state.selection[0]);
      else focusObject(root);
    } else if (e.key.toLowerCase() === 'r') {
      import('./building/modules.js').then(m => { if (m.placement.active) m.placement.rotate(); });
    }
  });
}

function wireDrop() {
  const stage = document.getElementById('stage');
  stage.addEventListener('dragover', e => { e.preventDefault(); });
  stage.addEventListener('drop', e => {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files) handleFiles(e.dataTransfer.files);
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (!/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.register('./sw.js').catch(err => {
    console.warn('[Editor] Service Worker nicht registriert:', err.message);
  });
}
