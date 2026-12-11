// Objekt-Hierarchie: auswählen, ein-/ausblenden, aufklappen, suchen.
import { state, select, toggleSelect, toggleVisibility } from '../core/scene-state.js';
import { view } from '../core/viewport.js';
import { escapeHtml } from './panels.js';

const host = () => document.getElementById('hierarchy');
const collapsed = new WeakSet();
let filter = '';

export function initHierarchy() {
  const box = host();
  const search = document.getElementById('hierarchy-filter');
  if (search) search.addEventListener('input', () => { filter = search.value.trim().toLowerCase(); renderHierarchy(); });

  box.addEventListener('click', e => {
    const eye = e.target.closest('[data-eye]');
    if (eye) {
      const obj = findObject(eye.closest('[data-id]'));
      if (obj) { toggleVisibility(obj); }
      return;
    }
    const caret = e.target.closest('[data-caret]');
    if (caret) {
      const obj = findObject(caret.closest('[data-id]'));
      if (obj) {
        if (collapsed.has(obj)) collapsed.delete(obj); else collapsed.add(obj);
        renderHierarchy();
      }
      return;
    }
    const label = e.target.closest('[data-select]');
    if (label) {
      const obj = findObject(label.closest('[data-id]'));
      if (!obj) return;
      if (state.multiSelect) toggleSelect(obj); else select([obj]);
      view.updateSelectionBoxes(state.selection);
    }
  });

  const multi = document.getElementById('btn-multi');
  if (multi) multi.addEventListener('click', () => {
    state.multiSelect = !state.multiSelect;
    multi.setAttribute('aria-pressed', String(state.multiSelect));
  });

  renderHierarchy();
}

const ids = new WeakMap();
let nextId = 1;
function idOf(obj) {
  if (!ids.has(obj)) ids.set(obj, `n${nextId++}`);
  return ids.get(obj);
}
const objects = new Map();
function findObject(row) {
  return row ? objects.get(row.dataset.id) : null;
}

function matches(obj) {
  if (!filter) return true;
  if ((obj.name || '').toLowerCase().includes(filter)) return true;
  return obj.children.some(c => matches(c));
}

function row(obj, depth) {
  if (!obj || obj.name === '__ghost' || obj.name.startsWith('__')) return '';
  if (!matches(obj)) return '';
  const id = idOf(obj);
  objects.set(id, obj);
  const isCol = /^COL_/.test(obj.name || '');
  const hasKids = obj.children.length > 0;
  const expanded = filter ? true : !collapsed.has(obj);
  const selected = state.selection.includes(obj);
  const icon = isCol ? '⬚' : obj.isMesh ? '◈' : obj.isGroup ? '▤' : '•';
  const name = obj.name || obj.type;
  let html = `<div class="hnode" data-id="${id}">
    <div class="hrow${selected ? ' sel' : ''}${obj.visible ? '' : ' hidden-node'}${isCol ? ' collider-node' : ''}" style="padding-left:${Math.min(depth, 8) * 2}px">
      <button class="hcaret${hasKids ? '' : ' leaf'}" data-caret aria-label="Aufklappen">${hasKids ? (expanded ? '▼' : '▶') : '·'}</button>
      <span class="hicon">${icon}</span>
      <button class="hn" data-select title="${escapeHtml(name)}">${escapeHtml(name)}</button>
      <button class="eye${obj.visible ? '' : ' off'}" data-eye aria-label="Sichtbarkeit">${obj.visible ? '◉' : '○'}</button>
    </div>`;
  if (hasKids && expanded) {
    html += '<div class="hkids">';
    for (const child of obj.children) html += row(child, depth + 1);
    html += '</div>';
  }
  html += '</div>';
  return html;
}

export function renderHierarchy() {
  const box = host();
  if (!box || !state.root) return;
  objects.clear();
  const kids = state.root.children;
  if (!kids.length) {
    box.innerHTML = '<div class="hinvite"><b>Kein Modell.</b><br>Importiere eine GLB-Datei oder lade das Beispiel.<br><br>Bauteile und Möbel kommen über <b>Bauen</b>.</div>';
    return;
  }
  let html = '';
  for (const child of kids) html += row(child, 0);
  box.innerHTML = html || '<div class="hinvite">Kein Treffer.</div>';
}

export function clearHierarchySearch() {
  filter = '';
  const el = document.getElementById('hierarchy-filter');
  if (el) el.value = '';
}
