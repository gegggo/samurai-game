// Baukasten und Asset-Bibliothek. Wird erst beim Öffnen geladen.
import * as THREE from 'three';
import { state, addObject, emit, ensureUniqueNames, primary } from '../core/scene-state.js';
import { view } from '../core/viewport.js';
import { MODULES, startPlacement, cancelPlacement, placement } from '../building/modules.js';
import { openModal, closeModal, toast, confirmDialog, escapeHtml, formatBytes } from '../ui/panels.js';
import { listAssets, saveAsset, deleteAsset, getAsset, persist } from './asset-db.js';
import { importFiles } from '../io/import-gltf.js';

let bar = null;

function placementPoint() {
  return new THREE.Vector3(view.target.x, 0, view.target.z);
}

function showPlacementBar() {
  if (bar) bar.remove();
  bar = document.createElement('div');
  bar.className = 'placebar';
  bar.innerHTML = '<span class="pb-info"></span><button class="mini" data-act="down" aria-label="Höhe minus">−</button><span class="pb-h">0,0 m</span><button class="mini" data-act="up" aria-label="Höhe plus">+</button><button class="mini" data-act="rot">Drehen</button><button class="mini" data-act="done">Fertig</button>';
  document.getElementById('stage').appendChild(bar);
  const update = () => {
    if (!placement.active) { hidePlacementBar(); return; }
    const def = MODULES.find(m => m.id === placement.kind);
    const info = bar.querySelector('.pb-info');
    if (info) info.textContent = `${def ? def.name : 'Bauteil'} setzen · Tippe auf den Boden`;
    const h = bar.querySelector('.pb-h');
    if (h) h.textContent = `${placement.height.toFixed(1).replace('.', ',')} m`;
  };
  bar.querySelector('[data-act="down"]').addEventListener('click', () => { placement.setHeight(-0.5); update(); });
  bar.querySelector('[data-act="up"]').addEventListener('click', () => { placement.setHeight(0.5); update(); });
  bar.querySelector('[data-act="rot"]').addEventListener('click', () => { placement.rotate(); update(); });
  bar.querySelector('[data-act="done"]').addEventListener('click', () => { cancelPlacement(); hidePlacementBar(); });
  update();
}

function hidePlacementBar() {
  if (bar) { bar.remove(); bar = null; }
}

window.addEventListener('editor-escape', () => {
  if (placement.active) { cancelPlacement(); hidePlacementBar(); }
});

function place(kind) {
  closeModal();
  startPlacement(kind, placementPoint());
  showPlacementBar();
  toast('Tippe auf den Boden, um das Bauteil zu setzen.', 'ok', 3200);
}

function moduleCards(cat) {
  return MODULES.filter(m => m.cat === cat).map(m =>
    `<button class="card" data-kind="${m.id}"><span class="cg">${m.icon}</span><span class="cn">${m.name}</span><span class="cd">${m.cat}</span></button>`
  ).join('');
}

export function openBuildDialog(cat = 'Bauteile') {
  const body = document.createElement('div');
  body.innerHTML = `
    <div class="lib-tabs">
      <button class="mini" data-cat="Bauteile" aria-pressed="${cat === 'Bauteile'}">Bauteile</button>
      <button class="mini" data-cat="Möbel" aria-pressed="${cat === 'Möbel'}">Möbel</button>
    </div>
    <div class="cards" id="build-cards">${moduleCards(cat)}</div>
    <div class="warnbox">Bauteile rasten auf 0,5 m ein. Der Ursprung liegt unten in der Mitte. <span class="kbd">R</span> dreht um 90°.</div>
  `;
  const modal = openModal({ title: 'Bauen', body, wide: true, onClose: hidePlacementBar });
  body.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
    const c = b.dataset.cat;
    body.querySelectorAll('[data-cat]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const cards = body.querySelector('#build-cards');
    cards.innerHTML = moduleCards(c);
    bindCards(cards);
  }));
  const bindCards = host => {
    host.querySelectorAll('[data-kind]').forEach(card => card.addEventListener('click', () => place(card.dataset.kind)));
  };
  bindCards(body);
  return modal;
}

export async function openAssetLibrary(startCat = 'Bauteile') {
  const body = document.createElement('div');
  body.innerHTML = `
    <div class="lib-tabs">
      <button class="mini" data-tab="Bauteile">Bauteile</button>
      <button class="mini" data-tab="Möbel">Möbel</button>
      <button class="mini" data-tab="Eigene">Eigene Assets</button>
    </div>
    <div id="library-list" class="cards"></div>
    <div class="lib-actions">
      <button class="mini" id="lib-save-selection">Auswahl speichern</button>
      <button class="mini" id="lib-import">GLB importieren und speichern</button>
    </div>
    <p class="dim" style="font-size:11.5px;margin:8px 0 0">Eigene Dateien liegen in IndexedDB auf diesem Gerät. Kein Base64, nur Blobs.</p>
  `;
  const modal = openModal({ title: 'Bibliothek', body, wide: true, onClose: hidePlacementBar });
  const list = body.querySelector('#library-list');
  body.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => render(b.dataset.tab)));

  const render = async tab => {
    body.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    if (tab !== 'Eigene') {
      list.innerHTML = moduleCards(tab);
      list.querySelectorAll('[data-kind]').forEach(card => card.addEventListener('click', () => place(card.dataset.kind)));
      return;
    }
    list.innerHTML = '<p class="dim" style="font-size:12px">Lade Bibliothek…</p>';
    try {
      const assets = await listAssets();
      if (!assets.length) {
        list.innerHTML = '<div class="emptybox"><span class="big">▤</span>Noch keine eigenen Assets.<br>Speichere eine Auswahl als GLB.</div>';
        return;
      }
      list.innerHTML = assets.map(a => `
        <div class="card asset" data-id="${a.id}">
          <span class="cg">▣</span>
          <span class="cn">${escapeHtml(a.name)}</span>
          <span class="cd">${formatBytes(a.size)}</span>
          <span class="inline" style="margin-top:auto;gap:4px">
            <button class="mini" data-insert="${a.id}">Einfügen</button>
            <button class="mini" data-del="${a.id}" aria-label="Löschen">✕</button>
          </span>
        </div>`).join('');
      list.querySelectorAll('[data-insert]').forEach(b => b.addEventListener('click', () => insertAsset(b.dataset.insert)));
      list.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async ev => {
        ev.stopPropagation();
        const ok = await confirmDialog('Asset löschen', 'Diese Datei wird dauerhaft aus der Bibliothek entfernt.', 'Löschen', true);
        if (!ok) return;
        await deleteAsset(b.dataset.del);
        toast('Asset gelöscht.', 'ok');
        render('Eigene');
      }));
    } catch (err) {
      list.innerHTML = `<div class="warnbox">Bibliothek nicht verfügbar: ${escapeHtml(err.message)}</div>`;
    }
  };

  const insertAsset = async id => {
    try {
      const rec = await getAsset(id);
      if (!rec || !rec.blob) throw new Error('Asset nicht gefunden.');
      const file = new File([rec.blob], rec.name.endsWith('.glb') ? rec.name : `${rec.name}.glb`, { type: rec.blob.type || 'model/gltf-binary' });
      const res = await importFiles([file]);
      ensureUniqueNames(state.root);
      addObject(res.root, { label: 'Asset einfügen' });
      closeModal();
      toast(`${res.root.name} eingefügt.`, 'ok');
    } catch (err) {
      toast(`Einfügen fehlgeschlagen: ${err.message}`, 'bad', 4500);
    }
  };

  body.querySelector('#lib-save-selection').addEventListener('click', async () => {
    const obj = primary();
    if (!obj) { toast('Zuerst ein Bauteil auswählen.', 'bad'); return; }
    try {
      const { exportSource, exportGLB } = await import('../io/export-gltf.js');
      const { validateExport } = await import('../io/validate-export.js');
      const source = exportSource(true);
      const buffer = await exportGLB(source, { maxTextureSize: state.textureCap });
      const report = await validateExport(source, buffer);
      if (!report.ok) {
        const failed = report.checks.filter(c => !c.ok).map(c => c.label).join(', ');
        toast(`Nicht gespeichert: Prüfung fehlgeschlagen (${failed}).`, 'bad', 5000);
        return;
      }
      await persist();
      await saveAsset({
        name: obj.name || 'Bauteil',
        category: 'Eigene',
        blob: new Blob([buffer], { type: 'model/gltf-binary' }),
        type: 'model/gltf-binary',
        meta: { triangles: report.stats.reimport.triangles }
      });
      toast('Auswahl in der Bibliothek gespeichert.', 'ok');
      render('Eigene');
    } catch (err) {
      toast(`Speichern fehlgeschlagen: ${err.message}`, 'bad', 4500);
    }
  });

  body.querySelector('#lib-import').addEventListener('click', () => {
    const input = document.getElementById('library-input');
    input.value = '';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        const res = await importFiles([file]);
        ensureUniqueNames(state.root);
        addObject(res.root, { label: 'Asset importieren' });
        await persist();
        await saveAsset({ name: file.name.replace(/\.[^.]+$/, ''), category: 'Eigene', blob: file, type: file.type, meta: { source: file.name } });
        toast('Importiert und gespeichert.', 'ok');
        render('Eigene');
      } catch (err) {
        toast(`Import fehlgeschlagen: ${err.message}`, 'bad', 4500);
      }
    };
    input.click();
  });

  await render(startCat);
  return modal;
}
