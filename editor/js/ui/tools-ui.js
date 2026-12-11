// Dialoge für Bauen, Trennen und Collider. Wird erst beim ersten Öffnen geladen.
import * as THREE from 'three';
import { state, onState, emit, primary } from '../core/scene-state.js';
import { view } from '../core/viewport.js';
import { openModal, closeModal, toast, confirmDialog, escapeHtml } from './panels.js';
import { openBuildDialog as openBuild, openAssetLibrary } from '../library/library-ui.js';
import {
  splitLooseParts, splitByMaterial, splitByPlane, detachSelectedFaces,
  countLooseParts, splitByMaterialAndLoose, splitByHeight, mergeSelected,
  isolateSelection, showAll, removeSmallParts,
  faceSelectionCount, clearFaceSelection, faceTapHandler
} from '../tools/separate.js';
import { setFaceHandler, setPlacementHandler } from '../core/touch.js';
import { setCollidersVisible, addBoxCollider, addMeshCollider, colliderCount } from '../tools/collider.js';
import { placement } from '../building/modules.js';

// Platzierung läuft über das Touch-Modul; der Zeiger ist die gemeinsame Instanz.
setPlacementHandler(placement);

export function openLibraryDialog() {
  return openAssetLibrary('Bauteile');
}

export function openBuildDialog() {
  return openBuild();
}

function selectedMeshes() {
  const out = [];
  const seen = new Set();
  for (const o of state.selection) {
    if (o.isMesh && !/^COL_/.test(o.name)) { if (!seen.has(o)) { seen.add(o); out.push(o); } }
    else o.traverse(m => { if (m.isMesh && !/^COL_/.test(m.name) && !seen.has(m)) { seen.add(m); out.push(m); } });
  }
  return out;
}

function selectionBox() {
  const box = new THREE.Box3();
  state.selection.forEach(o => box.expandByObject(o));
  return box.isEmpty() ? null : box;
}

// ---- Trennen -------------------------------------------------------------
export function openSeparateDialog() {
  const box = selectionBox();
  const centerY = box ? +box.getCenter(new THREE.Vector3()).y.toFixed(2) : 0;
  const body = document.createElement('div');
  body.innerHTML = `
    <p class="dim" style="margin:0 0 10px;font-size:12px">Trennen wirkt auf die gewählten Meshes. Nichts auswählen = nichts zu trennen.</p>
    <div class="prop-section" style="margin-top:0">
      <h3 class="prop-title">Meshy-Modell</h3>
      <div class="field"><span class="lab">Toleranz</span><input type="number" id="sep-tol" value="0.0005" step="0.0001" min="0"></div>
      <div class="actions" style="grid-template-columns:1fr 1fr">
        <button class="mini" data-sep="count">Teile zählen</button>
        <button class="mini" data-sep="loose">Lose Teile</button>
        <button class="mini" data-sep="material">Nach Material</button>
        <button class="mini" data-sep="matloose">Material + Teile</button>
        <button class="mini" data-sep="height">Nach Höhe</button>
        <button class="mini" data-sep="merge">Teile verbinden</button>
        <button class="mini" data-sep="isolate">Nur Auswahl</button>
        <button class="mini" data-sep="showall">Alle zeigen</button>
      </div>
      <div class="field"><span class="lab">Höhe (m)</span><input type="number" id="sep-step" value="1" step="0.1" min="0.1"></div>
      <div class="field"><span class="lab">Min. Dreiecke</span><input type="number" id="sep-min" value="4" step="1" min="1"></div>
      <button class="btn" data-sep="small" style="width:100%">Splitter löschen</button>
      <p class="dim" style="font-size:11px;margin:6px 0 0">Toleranz 0 = exakte Kanten. 0,0005 verbindet kleine Nähte.</p>
    </div>
    <div class="prop-section" style="margin-top:10px">
      <h3 class="prop-title">Ebene schneiden</h3>
      <div class="lib-tabs" id="axis-tabs">
        <button class="mini" data-axis="x">X</button>
        <button class="mini" data-axis="y" aria-pressed="true">Y (Höhe)</button>
        <button class="mini" data-axis="z">Z</button>
      </div>
      <div class="field"><span class="lab">Weltwert</span><input type="number" id="sep-value" value="${centerY}" step="0.1"></div>
      <button class="btn" data-sep="plane" style="margin-top:8px">An Ebene schneiden</button>
      <p class="dim" style="font-size:11px;margin:6px 0 0">Die Schnittfläche bleibt offen. Kein Cap.</p>
    </div>
    <div class="prop-section">
      <h3 class="prop-title">Einzelne Flächen</h3>
      <p class="dim" style="font-size:11.5px;margin:0 0 8px">Flächen auf dem Modell antippen, sammeln, dann abtrennen. Erneut tippen entfernt eine Fläche.</p>
      <button class="btn" data-sep="faces">Flächen antippen</button>
    </div>
    <div class="warnbox">Automatische Trennung errät Grenzen. Prüfe das Ergebnis und korrigiere es von Hand. Lose Teile findet nur getrennte Flächen, keine unsichtbaren Nähte.</div>
  `;
  let axis = 'y';
  const modal = openModal({ title: 'Bauteile trennen', body, wide: true });
  body.querySelectorAll('[data-axis]').forEach(b => b.addEventListener('click', () => {
    axis = b.dataset.axis;
    body.querySelectorAll('[data-axis]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const v = document.getElementById('sep-value');
    if (v && box) v.value = +box.getCenter(new THREE.Vector3())[axis].toFixed(2);
  }));

  const warn = msg => toast(msg, 'bad', 4000);
  const tol = () => Math.max(0, Number(document.getElementById('sep-tol').value) || 0);
  body.querySelector('[data-sep="count"]').addEventListener('click', () => {
    if (!selectedMeshes().length) { warn('Zuerst ein Bauteil auswählen.'); return; }
    const info = countLooseParts(state.selection, tol());
    toast(`${info.parts} Teile in ${info.meshes} Meshes${info.small ? `, ${info.small} kleine` : ''}.`, 'ok', 4000);
  });
  body.querySelector('[data-sep="loose"]').addEventListener('click', () => {
    if (!selectedMeshes().length) { warn('Zuerst ein Bauteil auswählen.'); return; }
    const n = splitLooseParts(state.selection, { tolerance: tol() });
    toast(n > 1 ? `${n} Teile getrennt.` : 'Keine getrennten Flächen gefunden.', n > 1 ? 'ok' : 'wait', 3500);
  });
  body.querySelector('[data-sep="material"]').addEventListener('click', () => {
    if (!selectedMeshes().length) { warn('Zuerst ein Bauteil auswählen.'); return; }
    const n = splitByMaterial(state.selection);
    toast(n > 1 ? `${n} Materialteile getrennt.` : 'Nur ein Material vorhanden.', n > 1 ? 'ok' : 'wait', 3500);
  });
  body.querySelector('[data-sep="matloose"]').addEventListener('click', () => {
    if (!selectedMeshes().length) { warn('Zuerst ein Bauteil auswählen.'); return; }
    const n = splitByMaterialAndLoose(state.selection, tol());
    toast(n > 1 ? `${n} Material-Teile getrennt.` : 'Nur ein Material oder ein Teil.', n > 1 ? 'ok' : 'wait', 3500);
  });
  body.querySelector('[data-sep="height"]').addEventListener('click', () => {
    if (!selectedMeshes().length) { warn('Zuerst ein Bauteil auswählen.'); return; }
    const step = Math.max(0.1, Number(document.getElementById('sep-step').value) || 1);
    const n = splitByHeight(state.selection, step, tol());
    toast(n > 1 ? `${n} Höhen-Teile getrennt.` : 'Das Modell ist flacher als eine Stufe.', n > 1 ? 'ok' : 'wait', 3500);
  });
  body.querySelector('[data-sep="merge"]').addEventListener('click', () => {
    if (selectedMeshes().length < 2) { warn('Mindestens zwei Meshes auswählen.'); return; }
    const n = mergeSelected(state.selection);
    toast(n > 1 ? `${n} Teile verbunden.` : 'Teile haben verschiedene Attribute.', n > 1 ? 'ok' : 'bad', 4000);
  });
  body.querySelector('[data-sep="isolate"]').addEventListener('click', () => {
    if (!state.selection.length) { warn('Zuerst ein Teil auswählen.'); return; }
    const n = isolateSelection();
    toast(n ? `${n} Wurzel(n) sichtbar.` : 'Keine Auswahl gefunden.', n ? 'ok' : 'wait', 3000);
  });
  body.querySelector('[data-sep="showall"]').addEventListener('click', () => {
    showAll();
    toast('Alle Teile sichtbar.', 'ok', 2500);
  });
  body.querySelector('[data-sep="small"]').addEventListener('click', () => {
    if (!selectedMeshes().length) { warn('Zuerst ein Bauteil auswählen.'); return; }
    const min = Math.max(1, Number(document.getElementById('sep-min').value) || 4);
    const n = removeSmallParts(state.selection, min, tol());
    toast(n ? `${n} Dreiecke entfernt.` : 'Keine Splitter gefunden.', n ? 'ok' : 'wait', 3500);
  });
  body.querySelector('[data-sep="plane"]').addEventListener('click', () => {
    const meshes = selectedMeshes();
    if (!meshes.length) { warn('Zuerst ein Bauteil auswählen.'); return; }
    const value = Number(document.getElementById('sep-value').value) || 0;
    let n = 0;
    for (const m of meshes) n += splitByPlane(m, axis, value);
    toast(n ? 'Schnitt ausgeführt. Schnittfläche ist offen.' : 'Ebene trifft das Modell nicht.', n ? 'ok' : 'bad', 4000);
  });
  body.querySelector('[data-sep="faces"]').addEventListener('click', () => {
    if (!selectedMeshes().length) { warn('Zuerst ein Bauteil auswählen.'); return; }
    closeModal();
    startFaceMode();
  });
  return modal;
}

// ---- Flächenmodus --------------------------------------------------------
let facebar = null;
let faceListener = false;

function faceBar() {
  if (facebar) facebar.remove();
  facebar = document.createElement('div');
  facebar.className = 'placebar facebar';
  facebar.innerHTML = '<span class="pb-info">0 Flächen</span><button class="mini" data-face="cut">Abtrennen</button><button class="mini" data-face="clear">Leeren</button><button class="mini" data-face="done">Fertig</button>';
  document.getElementById('stage').appendChild(facebar);
  const update = () => {
    const info = facebar && facebar.querySelector('.pb-info');
    if (info) info.textContent = `${faceSelectionCount()} Fläche${faceSelectionCount() === 1 ? '' : 'n'} markiert`;
  };
  facebar.querySelector('[data-face="cut"]').addEventListener('click', () => {
    const n = detachSelectedFaces();
    if (!n) toast('Keine Fläche markiert.', 'wait', 2000);
    else toast('Fläche abgetrennt.', 'ok', 2500);
    update();
  });
  facebar.querySelector('[data-face="clear"]').addEventListener('click', () => { clearFaceSelection(); update(); });
  facebar.querySelector('[data-face="done"]').addEventListener('click', () => stopFaceMode());
  if (!faceListener) {
    faceListener = true;
    onState(reason => { if (reason === 'faceSelect') update(); });
  }
  update();
}

function startFaceMode() {
  clearFaceSelection();
  setFaceHandler(faceTapHandler);
  faceBar();
  toast('Flächen antippen. Erneut tippen entfernt sie.', 'ok', 3600);
}

function stopFaceMode() {
  setFaceHandler(null);
  clearFaceSelection();
  if (facebar) { facebar.remove(); facebar = null; }
}

window.addEventListener('editor-escape', () => { if (facebar) stopFaceMode(); });

// ---- Collider ------------------------------------------------------------
export function openColliderDialog() {
  const cols = colliderCount();
  const body = document.createElement('div');
  body.innerHTML = `
    <p class="dim" style="margin:0 0 8px;font-size:12px">Collider werden als Kind-Nodes <span class="code">COL_box_*</span> und <span class="code">COL_mesh_*</span> gespeichert. Im Editor orange, im Export unsichtbar.</p>
    <div class="statline"><span>Box-Collider</span><b>${cols.boxes}</b></div>
    <div class="statline"><span>Mesh-Collider</span><b>${cols.meshes}</b></div>
    <div class="actions" style="grid-template-columns:1fr 1fr;margin-top:10px">
      <button class="mini" data-col="box">Box für Auswahl</button>
      <button class="mini" data-col="mesh">Mesh für Auswahl</button>
      <button class="mini" data-col="toggle">${state.collidersVisible ? 'Collider ausblenden' : 'Collider zeigen'}</button>
      <button class="mini" data-col="close">Schließen</button>
    </div>
    <div class="warnbox">Metadaten im GLB: <span class="code">collider</span>, <span class="code">walkable</span>, <span class="code">blocks</span>. Die Spielseite muss diese Nodes lesen. Der Editor bringt keine Physik-Engine mit.</div>
    <p class="dim" style="font-size:11.5px">Begehbar und blockierend stellst du rechts ein, wenn du einen Collider auswählst.</p>
  `;
  const modal = openModal({ title: 'Kollisionen', body });
  body.querySelector('[data-col="box"]').addEventListener('click', () => {
    if (!state.selection.length) { toast('Zuerst ein Bauteil auswählen.', 'bad'); return; }
    const made = addBoxCollider(state.selection);
    toast(made.length ? `${made.length} Box-Collider erstellt.` : 'Kein Mesh gefunden.', made.length ? 'ok' : 'bad');
    closeModal();
  });
  body.querySelector('[data-col="mesh"]').addEventListener('click', () => {
    if (!primary()) { toast('Zuerst ein Bauteil auswählen.', 'bad'); return; }
    const made = addMeshCollider(primary());
    toast(made ? 'Mesh-Collider erstellt. Dreiecke prüfen.' : 'Kein Mesh gefunden.', made ? 'ok' : 'bad');
    closeModal();
  });
  body.querySelector('[data-col="toggle"]').addEventListener('click', () => {
    setCollidersVisible(!state.collidersVisible);
    closeModal();
  });
  body.querySelector('[data-col="close"]').addEventListener('click', closeModal);
  return modal;
}
