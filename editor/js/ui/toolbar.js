// Werkzeugleiste: Werkzeugwahl, Undo/Redo, Wireframe, Raster, Dialoge.
import { state, select, emit, onState } from '../core/scene-state.js';
import { setTool } from '../tools/transform.js';
import { setGrid } from '../core/viewport.js';
import { setWireframeAll } from '../materials/material-editor.js';
import { undo, redo, onHistory } from '../core/history.js';
import { openDrawer, toast } from './panels.js';

const TOOL_HINTS = {
  select: 'Tippen wählt · Ziehen dreht die Ansicht · Zwei Finger: Zoom und Drehen',
  move: 'Objekt mit einem Finger über den Boden ziehen · Y-Wert rechts',
  rotate: 'Waagerecht ziehen dreht um die Hochachse · 15°-Raster',
  scale: 'Ziehen skaliert gleichmäßig · Zwei Finger: Ansicht'
};

export function initToolbar() {
  document.querySelectorAll('[data-tool]').forEach(btn => btn.addEventListener('click', () => {
    setTool(btn.dataset.tool);
  }));

  document.querySelectorAll('[data-action]').forEach(btn => {
    const action = btn.dataset.action;
    if (['undo', 'redo', 'wireframe', 'grid', 'settings', 'build', 'library', 'separate', 'collider'].includes(action)) {
      btn.addEventListener('click', () => runAction(action));
    }
  });

  onState(reason => {
    if (['select', 'tool', 'init', 'structure', 'placement', 'wireframe'].includes(reason)) syncBar();
  });
  onHistory(({ undo: u, redo: r }) => {
    const bu = document.getElementById('btn-undo');
    const br = document.getElementById('btn-redo');
    if (bu) { bu.disabled = !u; bu.title = u ? 'Rückgängig' : 'Nichts rückgängig'; }
    if (br) { br.disabled = !r; br.title = r ? 'Wiederholen' : 'Nichts zu wiederholen'; }
  });
  syncBar();
}

function syncBar() {
  document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(state.tool === b.dataset.tool)));
  const hint = document.getElementById('st-hint');
  const mode = document.getElementById('st-mode');
  if (hint) hint.textContent = TOOL_HINTS[state.tool] || TOOL_HINTS.select;
  if (mode) mode.textContent = state.tool === 'select' ? 'Auswahl' : state.tool === 'move' ? 'Bewegen' : state.tool === 'rotate' ? 'Drehen' : 'Skalieren';
  const wf = document.querySelector('[data-action="wireframe"]');
  if (wf) wf.setAttribute('aria-pressed', String(!!state.wireframe));
  const gr = document.querySelector('[data-action="grid"]');
  if (gr) gr.setAttribute('aria-pressed', String(!!state.grid));
}

async function runAction(action) {
  if (action === 'undo') {
    const label = undo();
    if (!label) toast('Nichts rückgängig.', 'wait', 1200);
    return;
  }
  if (action === 'redo') {
    const label = redo();
    if (!label) toast('Nichts zu wiederholen.', 'wait', 1200);
    return;
  }
  if (action === 'wireframe') {
    state.wireframe = !state.wireframe;
    if (state.root) setWireframeAll(state.root, state.wireframe);
    emit('wireframe');
    return;
  }
  if (action === 'grid') {
    state.grid = !state.grid;
    setGrid(state.grid);
    emit('wireframe');
    return;
  }
  if (action === 'settings') {
    select([]);
    openDrawer('panel-right');
    return;
  }
  if (action === 'build') {
    const { openBuildDialog } = await import('./tools-ui.js');
    openBuildDialog();
    return;
  }
  if (action === 'library') {
    const { openLibraryDialog } = await import('./tools-ui.js');
    openLibraryDialog();
    return;
  }
  if (action === 'separate') {
    const { openSeparateDialog } = await import('./tools-ui.js');
    openSeparateDialog();
    return;
  }
  if (action === 'collider') {
    const { openColliderDialog } = await import('./tools-ui.js');
    openColliderDialog();
  }
}

