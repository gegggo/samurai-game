// Eigenschaften: Transform, Aktionen, Statistik, Material, Collider, Szenenlicht.
import * as THREE from 'three';
import { state, primary, rename, removeObjects, duplicateSelection, mirrorSelection, centerSelection, resetTransforms, groupSelection, ungroupSelection, setPivot, select, stats, onState, emit } from '../core/scene-state.js';
import { push } from '../core/history.js';
import { view, focusObject, setLighting, setResolutionScale, setGrid, invalidate } from '../core/viewport.js';
import { countObject } from '../core/dispose.js';
import { SWATCHES } from '../materials/palette.js';
import { materialEntries, setMaterialColor, setMaterialNumber, setTransparent, applyTextureFile, clearTexture, duplicateMaterialFor, texturePreview, materialColor } from '../materials/material-editor.js';
import { isCollider, colliderCount, addBoxCollider, addMeshCollider, setColliderFlag, resizeBoxCollider, removeCollider, setCollidersVisible } from '../tools/collider.js';
import { toast, openModal, confirmDialog, escapeHtml } from './panels.js';

const host = () => document.getElementById('properties');
const DEFAULTS = { ambient: 1.15, key: 2.1, exposure: 1.1, resolution: view.resolutionScale, textureCap: 1024, grid: true };
let settings = { ...DEFAULTS };
let matEntries = [];
let pendingTexture = null;
let renderQueued = false;

function loadSettings() {
  try {
    const raw = localStorage.getItem('sw_editor_settings');
    if (raw) settings = { ...DEFAULTS, ...JSON.parse(raw) };
  } catch (e) { /* Standardwerte */ }
}
function saveSettings() {
  try { localStorage.setItem('sw_editor_settings', JSON.stringify(settings)); } catch (e) { /* egal */ }
}

export function applySceneSettings() {
  setLighting({ ambient: settings.ambient, key: settings.key, exposure: settings.exposure });
  setResolutionScale(settings.resolution);
  setGrid(settings.grid);
  state.grid = !!settings.grid;
  state.textureCap = settings.textureCap;
}

export function initProperties() {
  loadSettings();
  applySceneSettings();
  const input = document.getElementById('texture-input');
  if (input) input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    if (!file || !pendingTexture) return;
    try {
      await applyTextureFile(pendingTexture, file, state.textureCap);
      toast('Textur gesetzt.', 'ok');
    } catch (err) {
      toast(`Textur fehlgeschlagen: ${err.message}`, 'bad');
    }
    pendingTexture = null;
    renderProperties();
  });
  onState(reason => {
    if (reason === 'transform') syncProperties();
    else if (reason === 'faceSelect') return;
    else if (reason === 'placement') return;
    else renderProperties();
  });
  renderProperties();
}

function applySettings() {
  setLighting({ ambient: settings.ambient, key: settings.key, exposure: settings.exposure });
  setResolutionScale(settings.resolution);
  setGrid(settings.grid);
  state.grid = !!settings.grid;
  state.textureCap = settings.textureCap;
  saveSettings();
}

function statLine(label, value) {
  return `<div class="statline"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`;
}

function fmt(n) { return Number(n || 0).toLocaleString('de-DE'); }

// ---- Szenen-Einstellungen -------------------------------------------------
function scenePanel() {
  const s = stats();
  const cols = colliderCount();
  return `
    <div class="prop-section">
      <div class="prop-name">Szene</div>
      <div class="prop-type">Alles ist ein Node. Gruppen bleiben beim Export erhalten.</div>
    </div>
    <div class="prop-section">
      <h3 class="prop-title">Projekt</h3>
      <div class="field"><span class="lab">Name für den Export</span>
        <input type="text" id="project-name" value="${escapeHtml(state.projectName)}" maxlength="40">
      </div>
    </div>
    <div class="prop-section">
      <h3 class="prop-title">Statistik</h3>
      ${statLine('Dreiecke', fmt(s.triangles))}
      ${statLine('Vertices', fmt(s.vertices))}
      ${statLine('Meshes', fmt(s.meshes))}
      ${statLine('Gruppen', fmt(s.groups))}
      ${statLine('Materialien', fmt(s.materialCount))}
      ${statLine('Collider', `${cols.boxes} Box · ${cols.meshes} Mesh`)}
    </div>
    <div class="prop-section">
      <h3 class="prop-title">Licht</h3>
      <div class="grid3">
        <div class="field"><span class="lab">Umgebung</span><input type="number" id="set-ambient" min="0" max="3" step="0.05" value="${settings.ambient}"></div>
        <div class="field"><span class="lab">Sonne</span><input type="number" id="set-key" min="0" max="5" step="0.1" value="${settings.key}"></div>
        <div class="field"><span class="lab">Belichtung</span><input type="number" id="set-exposure" min="0.3" max="2.5" step="0.05" value="${settings.exposure}"></div>
      </div>
      <div class="statline"><span>Grafikstil</span><span class="dim">dunkles Holz, blaues Dach</span></div>
    </div>
    <div class="prop-section">
      <h3 class="prop-title">Leistung</h3>
      <div class="field"><span class="lab">Auflösung <span id="lab-res">${Math.round(settings.resolution * 100)} %</span></span>
        <input type="range" id="set-res" min="0.5" max="1.5" step="0.05" value="${settings.resolution}">
      </div>
      <div class="grid2">
        <div class="field"><span class="lab">Texturgröße</span>
          <select id="set-tex">${[256, 512, 1024, 2048].map(v => `<option value="${v}"${settings.textureCap === v ? ' selected' : ''}>${v} px</option>`).join('')}</select>
        </div>
        <div class="field"><span class="lab">Raster</span>
          <label class="inline" style="min-height:34px"><input type="checkbox" id="set-grid" ${state.grid ? 'checked' : ''}> an</label>
        </div>
      </div>
      <div class="statline"><span>Render</span><b>nur bei Änderung</b></div>
    </div>
    <div class="prop-section">
      <h3 class="prop-title">Hilfe</h3>
      <div class="dim" style="font-size:12px;line-height:1.6">
        Ein Finger dreht die Ansicht.<br>
        Zwei Finger zoomen und drehen.<br>
        Werkzeug <b>Bewegen</b> zieht das Objekt am Boden.<br>
        <span class="kbd">⌘Z</span> / <span class="kbd">Ctrl Z</span> nimmt zurück. <span class="kbd">F</span> fokussiert.
      </div>
      <button class="mini" id="btn-help" style="margin-top:8px">Hilfe öffnen</button>
    </div>`;
}

function bindScenePanel() {
  const pn = document.getElementById('project-name');
  if (pn) pn.addEventListener('change', () => {
    state.projectName = pn.value.trim() || 'Samurai';
    localStorage.setItem('sw_editor_project', state.projectName);
    document.title = `${state.projectName} – Werkstatt`;
    saveSettings();
  });
  const help = document.getElementById('btn-help');
  if (help) help.addEventListener('click', openHelp);

  const bindNum = (id, key, after) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => {
      settings[key] = Number(el.value);
      if (after) after();
      applySettings();
    });
  };
  bindNum('set-ambient', 'ambient');
  bindNum('set-key', 'key');
  bindNum('set-exposure', 'exposure');

  const res = document.getElementById('set-res');
  if (res) {
    res.addEventListener('input', () => {
      const lab = document.getElementById('lab-res');
      if (lab) lab.textContent = `${Math.round(Number(res.value) * 100)} %`;
    });
    res.addEventListener('change', () => { settings.resolution = Number(res.value); applySettings(); });
  }
  const tex = document.getElementById('set-tex');
  if (tex) tex.addEventListener('change', () => { settings.textureCap = Number(tex.value); applySettings(); });
  const grid = document.getElementById('set-grid');
  if (grid) grid.addEventListener('change', () => { settings.grid = grid.checked; applySettings(); emit('wireframe'); });
}

// ---- Objekt --------------------------------------------------------------
function transformFields(obj) {
  const e = new THREE.Euler().setFromQuaternion(obj.quaternion, 'YXZ');
  const deg = v => +(v * 180 / Math.PI).toFixed(1);
  const num = (id, label, value, step) => `<div class="field"><span class="lab">${label}</span><input type="number" id="${id}" value="${value}" step="${step}"></div>`;
  return `
    <div class="grid3">
      ${num('tr-px', 'X', +obj.position.x.toFixed(3), 0.05)}
      ${num('tr-py', 'Y', +obj.position.y.toFixed(3), 0.05)}
      ${num('tr-pz', 'Z', +obj.position.z.toFixed(3), 0.05)}
    </div>
    <div class="grid3" style="margin-top:5px">
      ${num('tr-rx', 'RX°', deg(e.x), 5)}
      ${num('tr-ry', 'RY°', deg(e.y), 5)}
      ${num('tr-rz', 'RZ°', deg(e.z), 5)}
    </div>
    <div class="grid3" style="margin-top:5px">
      ${num('tr-sx', 'SX', +obj.scale.x.toFixed(3), 0.05)}
      ${num('tr-sy', 'SY', +obj.scale.y.toFixed(3), 0.05)}
      ${num('tr-sz', 'SZ', +obj.scale.z.toFixed(3), 0.05)}
    </div>`;
}

function actionButtons(obj, col) {
  if (col) {
    return `
      <div class="actions">
        <button class="mini" data-act="collider-remove">Collider löschen</button>
        <button class="mini" data-act="focus">Fokus</button>
        <button class="mini" data-act="parent">Eltern wählen</button>
      </div>`;
  }
  return `
    <div class="actions">
      <button class="mini" data-act="duplicate">Duplizieren</button>
      <button class="mini" data-act="delete">Löschen</button>
      <button class="mini" data-act="mirror-x">Spiegeln X</button>
      <button class="mini" data-act="mirror-z">Spiegeln Z</button>
      <button class="mini" data-act="group">Gruppieren</button>
      <button class="mini" data-act="ungroup" ${obj.isGroup ? '' : 'disabled'}>Gruppe lösen</button>
      <button class="mini" data-act="center">Zentrieren</button>
      <button class="mini" data-act="reset">Ursprung zurück</button>
      <button class="mini" data-act="pivot-center">Pivot Mitte</button>
      <button class="mini" data-act="pivot-origin">Pivot Null</button>
      <button class="mini" data-act="focus">Fokus</button>
      <button class="mini" data-act="export">Bauteil exportieren</button>
    </div>`;
}

function materialHtml(obj) {
  matEntries = materialEntries(obj);
  if (!matEntries.length) return '<p class="dim" style="font-size:12px">Kein sichtbares Material.</p>';
  return matEntries.map((entry, i) => {
    const m = entry.material;
    const preview = texturePreview(m);
    return `<div class="mat-row" data-mrow="${i}" style="flex-wrap:wrap">
      <span class="mat-dot" style="background:${materialColor(m)}"></span>
      <span class="mat-name" title="${escapeHtml(m.name || 'Material')}">${escapeHtml(m.name || 'Material')} <span class="dim">(${entry.count})</span></span>
      <input type="color" data-mcolor="${i}" value="${materialColor(m)}" style="width:42px;min-height:32px;padding:1px" aria-label="Farbe">
    </div>
    <div style="padding:6px 0 8px 26px;display:flex;flex-direction:column;gap:6px">
      <label class="inline" style="font-size:11px;color:var(--muted)">Metall
        <input type="range" data-mnum="metalness" data-mat="${i}" min="0" max="1" step="0.05" value="${m.metalness ?? 0}">
        <b style="font-variant-numeric:tabular-nums">${(m.metalness ?? 0).toFixed(2)}</b>
      </label>
      <label class="inline" style="font-size:11px;color:var(--muted)">Rauheit
        <input type="range" data-mnum="roughness" data-mat="${i}" min="0" max="1" step="0.05" value="${m.roughness ?? 1}">
        <b style="font-variant-numeric:tabular-nums">${(m.roughness ?? 1).toFixed(2)}</b>
      </label>
      <label class="inline" style="font-size:11px;color:var(--muted)">Deckkraft
        <input type="range" data-mnum="opacity" data-mat="${i}" min="0" max="1" step="0.05" value="${m.opacity ?? 1}">
        <b style="font-variant-numeric:tabular-nums">${(m.opacity ?? 1).toFixed(2)}</b>
      </label>
      <div class="inline" style="flex-wrap:wrap">
        <label class="inline" style="font-size:11px;color:var(--muted)"><input type="checkbox" data-mtrans="${i}" ${m.transparent ? 'checked' : ''}> transparent</label>
        <button class="mini" data-mtex="${i}">${m.map ? 'Textur ersetzen' : 'Textur laden'}</button>
        ${m.map ? `<button class="mini" data-mtexdel="${i}">Textur weg</button><img class="tex-preview" alt="Texturvorschau" src="${preview || ''}">` : ''}
        <button class="mini" data-mdup="${i}">Duplizieren</button>
      </div>
      <div class="swatches">${SWATCHES.slice(0, 8).map(hex => `<button class="swatch" data-mswatch="${i}" data-hex="${hex}" style="background:${hex}" aria-label="Farbe ${hex}"></button>`).join('')}</div>
    </div>`;
  }).join('');
}

function colliderHtml(obj, col) {
  if (col) {
    const ud = col.userData || {};
    const isBox = ud.collider === 'box';
    return `
      <div class="prop-section">
        <h3 class="prop-title">Collider <span class="badge">${isBox ? 'Box' : 'Mesh'}</span></h3>
        <div class="inline" style="flex-wrap:wrap;gap:14px;margin-bottom:6px">
          <label class="inline" style="font-size:12px"><input type="checkbox" data-col="walkable" ${ud.walkable ? 'checked' : ''}> begehbar</label>
          <label class="inline" style="font-size:12px">blockt
            <select data-colblocks style="width:120px">
              <option value="player" ${ud.blocks === 'player' ? 'selected' : ''}>Spieler</option>
              <option value="player,npc" ${ud.blocks === 'player,npc' ? 'selected' : ''}>Spieler + NPC</option>
              <option value="none" ${ud.blocks === 'none' ? 'selected' : ''}>nichts</option>
            </select>
          </label>
        </div>
        ${isBox && col.geometry && col.geometry.parameters ? `
          <div class="grid3">
            <div class="field"><span class="lab">Breite</span><input type="number" data-colsize="x" value="${+col.geometry.parameters.width.toFixed(2)}" step="0.05" min="0.02"></div>
            <div class="field"><span class="lab">Höhe</span><input type="number" data-colsize="y" value="${+col.geometry.parameters.height.toFixed(2)}" step="0.05" min="0.02"></div>
            <div class="field"><span class="lab">Tiefe</span><input type="number" data-colsize="z" value="${+col.geometry.parameters.depth.toFixed(2)}" step="0.05" min="0.02"></div>
          </div>` : '<p class="dim" style="font-size:11.5px">Mesh-Collider folgt der Geometrie. Größe über Skalieren ändern.</p>'}
        <div class="warnbox">Export: Material mit Deckkraft 0, Name ${escapeHtml(col.name)}, extras ${escapeHtml(JSON.stringify({ collider: ud.collider, walkable: !!ud.walkable, blocks: ud.blocks }))}</div>
      </div>`;
  }
  return `
    <div class="prop-section">
      <h3 class="prop-title">Kollision</h3>
      <div class="actions">
        <button class="mini" data-act="col-box">Box-Collider</button>
        <button class="mini" data-act="col-mesh">Mesh-Collider</button>
        <button class="mini" data-act="col-hide">${state.collidersVisible ? 'Collider ausblenden' : 'Collider zeigen'}</button>
      </div>
      <p class="dim" style="font-size:11.5px;margin:7px 0 0">Collider liegen als Kind-Nodes im GLB. Die Spiel-Physik muss diese Namen noch lesen.</p>
    </div>`;
}

function objectPanel() {
  const obj = primary();
  const col = isCollider(obj);
  const s = countObject(obj);
  const parentPath = (() => {
    const names = [];
    let p = obj.parent;
    while (p && p !== state.root) { if (p.name) names.unshift(p.name); p = p.parent; }
    return names.join(' / ') || 'Szene';
  })();
  const isMesh = obj.isMesh;
  return `
    <div class="prop-section">
      <div class="field"><span class="lab">Name</span>
        <input type="text" id="obj-name" value="${escapeHtml(obj.name)}" maxlength="60">
      </div>
      <div class="prop-type">${obj.type} · ${escapeHtml(parentPath)}</div>
    </div>
    <div class="prop-section">
      <h3 class="prop-title">Transform <span class="badge">${state.selection.length > 1 ? state.selection.length + ' gewählt' : 'lokal'}</span></h3>
      ${transformFields(obj)}
      <div class="prop-type" style="margin-top:5px">Zahlen gelten für das Hauptobjekt. Ziehen wirkt auf alle gewählten.</div>
    </div>
    ${colliderHtml(obj, col)}
    ${!col ? `<div class="prop-section"><h3 class="prop-title">Aktionen</h3>${actionButtons(obj, false)}</div>` : ''}
    ${!col ? `<div class="prop-section">
      <h3 class="prop-title">Statistik</h3>
      ${statLine('Dreiecke', fmt(s.triangles))}
      ${statLine('Vertices', fmt(s.vertices))}
      ${statLine('Meshes', fmt(s.meshes))}
      ${statLine('Materialien', fmt(s.materialCount))}
    </div>` : ''}
    ${!col ? `<div class="prop-section">
      <h3 class="prop-title">Material</h3>
      ${materialHtml(obj)}
    </div>` : ''}`;
}

export function renderProperties() {
  const box = host();
  if (!box || !state.root) return;
  const obj = primary();
  if (!obj) box.innerHTML = scenePanel() + '';
  else box.innerHTML = objectPanel();
  if (!obj) bindScenePanel(); else bindObjectPanel(obj);
}

function bindObjectPanel(obj) {
  const name = document.getElementById('obj-name');
  if (name) name.addEventListener('change', () => { rename(obj, name.value); });

  const numIds = ['tr-px', 'tr-py', 'tr-pz', 'tr-rx', 'tr-ry', 'tr-rz', 'tr-sx', 'tr-sy', 'tr-sz'];
  const commit = () => {
    if (state.selection.length > 1) { syncProperties(); return; }
    const val = id => Number(document.getElementById(id).value) || 0;
    const before = { p: obj.position.clone(), q: obj.quaternion.clone(), s: obj.scale.clone() };
    obj.position.set(val('tr-px'), val('tr-py'), val('tr-pz'));
    const e = new THREE.Euler(val('tr-rx') * Math.PI / 180, val('tr-ry') * Math.PI / 180, val('tr-rz') * Math.PI / 180, 'YXZ');
    obj.quaternion.setFromEuler(e);
    obj.scale.set(val('tr-sx') || 0.001, val('tr-sy') || 0.001, val('tr-sz') || 0.001);
    const after = { p: obj.position.clone(), q: obj.quaternion.clone(), s: obj.scale.clone() };
    push('Transform',
      () => { obj.position.copy(before.p); obj.quaternion.copy(before.q); obj.scale.copy(before.s); emit('transform'); invalidate(); },
      () => { obj.position.copy(after.p); obj.quaternion.copy(after.q); obj.scale.copy(after.s); emit('transform'); invalidate(); });
    invalidate();
    renderProperties();
    emit('transform');
  };
  for (const id of numIds) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', commit);
  }

  const act = (name, fn) => {
    const b = document.querySelector(`[data-act="${name}"]`);
    if (b) b.addEventListener('click', fn);
  };
  act('duplicate', () => { duplicateSelection(); renderProperties(); });
  act('delete', async () => {
    if (await confirmDialog('Löschen', `„${obj.name}“ und alle Kinder werden gelöscht.`, 'Löschen', true)) {
      removeObjects(state.selection);
      renderProperties();
    }
  });
  act('mirror-x', () => mirrorSelection('x'));
  act('mirror-z', () => mirrorSelection('z'));
  act('group', () => groupSelection());
  act('ungroup', () => ungroupSelection());
  act('center', () => centerSelection());
  act('reset', async () => {
    if (await confirmDialog('Ursprung zurücksetzen', 'Position, Drehung und Skalierung werden auf den Ursprung gesetzt. Das Modell kann dadurch springen.', 'Zurücksetzen', true)) resetTransforms();
  });
  act('pivot-center', () => setPivot('center'));
  act('pivot-origin', () => setPivot('origin'));
  act('focus', () => focusObject(obj));
  act('export', async () => {
    const { exportNow } = await import('./export-flow.js');
    exportNow(true);
  });
  act('parent', () => { if (obj.parent && obj.parent !== state.root) select([obj.parent]); });
  act('col-box', () => { addBoxCollider(state.selection); renderProperties(); });
  act('col-mesh', () => { addMeshCollider(obj); renderProperties(); });
  act('col-hide', () => { setCollidersVisible(!state.collidersVisible); renderProperties(); });
  act('collider-remove', async () => {
    if (await confirmDialog('Collider löschen', 'Der Collider wird aus dem Modell entfernt.', 'Löschen', true)) { removeCollider(obj); renderProperties(); }
  });

  // Collider-Felder
  const col = isCollider(obj);
  if (col) {
    const walk = document.querySelector('[data-col="walkable"]');
    if (walk) walk.addEventListener('change', () => setColliderFlag(col, 'walkable', walk.checked));
    const blocks = document.querySelector('[data-colblocks]');
    if (blocks) blocks.addEventListener('change', () => setColliderFlag(col, 'blocks', blocks.value));
    document.querySelectorAll('[data-colsize]').forEach(inp => inp.addEventListener('change', () => {
      resizeBoxCollider(col, inp.dataset.colsize, Number(inp.value));
      renderProperties();
    }));
  }

  // Material
  document.querySelectorAll('[data-mcolor]').forEach(inp => inp.addEventListener('change', () => {
    const entry = matEntries[Number(inp.dataset.mcolor)];
    if (entry) setMaterialColor(entry.material, inp.value);
  }));
  document.querySelectorAll('[data-mswatch]').forEach(b => b.addEventListener('click', () => {
    const entry = matEntries[Number(b.dataset.mswatch)];
    if (entry) setMaterialColor(entry.material, b.dataset.hex);
  }));
  document.querySelectorAll('[data-mnum]').forEach(sl => {
    sl.addEventListener('input', () => {
      const b = sl.parentElement.querySelector('b');
      if (b) b.textContent = Number(sl.value).toFixed(2);
    });
    sl.addEventListener('change', () => {
      const entry = matEntries[Number(sl.dataset.mat)];
      if (entry) setMaterialNumber(entry.material, sl.dataset.mnum, Number(sl.value));
    });
  });
  document.querySelectorAll('[data-mtrans]').forEach(chk => chk.addEventListener('change', () => {
    const entry = matEntries[Number(chk.dataset.mtrans)];
    if (entry) setTransparent(entry.material, chk.checked);
  }));
  document.querySelectorAll('[data-mtex]').forEach(b => b.addEventListener('click', () => {
    pendingTexture = matEntries[Number(b.dataset.mtex)].material;
    const input = document.getElementById('texture-input');
    if (input) { input.value = ''; input.click(); }
  }));
  document.querySelectorAll('[data-mtexdel]').forEach(b => b.addEventListener('click', () => {
    const entry = matEntries[Number(b.dataset.mtexdel)];
    if (entry) { clearTexture(entry.material); renderProperties(); }
  }));
  document.querySelectorAll('[data-mdup]').forEach(b => b.addEventListener('click', () => {
    const entry = matEntries[Number(b.dataset.mdup)];
    if (entry) { duplicateMaterialFor(obj, entry.material); renderProperties(); }
  }));
}

export function syncProperties() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    const obj = primary();
    if (!obj) return;
    const setVal = (id, value) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) el.value = value;
    };
    const e = new THREE.Euler().setFromQuaternion(obj.quaternion, 'YXZ');
    setVal('tr-px', +obj.position.x.toFixed(3));
    setVal('tr-py', +obj.position.y.toFixed(3));
    setVal('tr-pz', +obj.position.z.toFixed(3));
    setVal('tr-rx', +(e.x * 180 / Math.PI).toFixed(1));
    setVal('tr-ry', +(e.y * 180 / Math.PI).toFixed(1));
    setVal('tr-rz', +(e.z * 180 / Math.PI).toFixed(1));
    setVal('tr-sx', +obj.scale.x.toFixed(3));
    setVal('tr-sy', +obj.scale.y.toFixed(3));
    setVal('tr-sz', +obj.scale.z.toFixed(3));
    const s = countObject(obj);
    const lines = document.querySelectorAll('.prop-section .statline b');
    if (lines.length >= 4) {
      lines[0].textContent = fmt(s.triangles);
      lines[1].textContent = fmt(s.vertices);
      lines[2].textContent = fmt(s.meshes);
      lines[3].textContent = fmt(s.materialCount);
    }
  });
}

export function openHelp() {
  openModal({
    title: 'Werkstatt – kurze Hilfe',
    body: `<div style="font-size:12.5px;line-height:1.7;color:var(--text)">
      <p><b>Ansicht:</b> ein Finger dreht, zwei Finger zoomen und drehen. Maus: Rad zoomt, rechte Taste verschiebt.</p>
      <p><b>Auswahl:</b> antippen. <b>Mehrfach</b> in der Hierarchie einschalten.</p>
      <p><b>Bewegen / Drehen / Skalieren:</b> Werkzeug wählen, Objekt mit einem Finger ziehen. Y-Höhe und genaue Werte stehen rechts.</p>
      <p><b>Bauteile:</b> Bauen oder Bibliothek öffnen, Bauteil wählen, auf den Boden tippen. <span class="kbd">R</span> dreht, <b>+</b>/<b>−</b> hebt an (0,5 m).</p>
      <p><b>Trennen:</b> lose Teile, Materialgruppen, Ebene oder einzelne Flächen.</p>
      <p><b>Export:</b> erzeugt GLB und liest es sofort wieder ein. Erst bei bestandener Prüfung gilt der Export als erfolgreich.</p>
      <p class="warn">Grenzen: keine automatische perfekte Trennung, kein Knochen-/Animationsimport, keine Physik-Engine im Editor.</p>
    </div>`
  });
}
