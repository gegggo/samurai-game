// Export mit Pflichtprüfung: GLB schreiben, wieder einlesen, vergleichen.
// Erst bei bestandener Prüfung wird die Datei als Erfolg heruntergeladen.
import { state } from '../core/scene-state.js';
import { hasAnimation } from '../anim-preview.js';
import { toast, openModal, escapeHtml, formatBytes } from './panels.js';

let last = null;
let busy = false;

export async function exportNow(selectionOnly = false) {
  if (busy) { toast('Export läuft noch.', 'wait'); return null; }
  busy = true;
  const wait = toast('Export läuft. GLB wird geprüft…', 'wait', 0);
  try {
    const { exportSource, exportGLB, download, exportFileName } = await import('../io/export-gltf.js');
    const { validateExport } = await import('../io/validate-export.js');
    const source = exportSource(selectionOnly);
    // Geriggte Modelle sind Vorschau: der Export wuerde Skelett und Clips verlieren.
    if (hasAnimation(source)) {
      wait.remove();
      toast('Geriggtes Modell: Export gesperrt.', 'bad', 5200);
      openModal({
        title: 'Export gesperrt',
        body: '<div class="warnbox">Das Modell hat ein Skelett oder Animationen. Die Werkstatt kann Rigs nur ansehen und Clips abspielen. Ein Re-Export wuerde Skelettbindung und Animationen zerstoeren und ist deshalb gesperrt. Statische Modelle lassen sich wie bisher exportieren.</div>'
      });
      return null;
    }
    const fileName = exportFileName(selectionOnly ? source.name : state.projectName, selectionOnly);
    const buffer = await exportGLB(source, { maxTextureSize: state.textureCap });
    const report = await validateExport(source, buffer);
    last = { report, buffer, fileName, selectionOnly, date: new Date() };
    window.__lastValidation = report;
    window.__lastExport = { ok: report.ok, fileName, bytes: buffer.byteLength, selectionOnly };
    wait.remove();
    showReport(report, fileName, buffer);
    if (report.ok) {
      download(buffer, fileName);
      toast('Export bestanden und heruntergeladen.', 'ok', 3600);
    } else {
      toast('Export fehlgeschlagen. Prüfbericht ansehen.', 'bad', 4200);
    }
    return report;
  } catch (err) {
    wait.remove();
    console.error('[Editor] Export', err);
    toast(`Export fehlgeschlagen: ${err.message}`, 'bad', 5000);
    openModal({
      title: 'Export fehlgeschlagen',
      body: `<div class="warnbox">${escapeHtml(err.message)}</div><p class="dim" style="font-size:12px">Die Datei wurde nicht als erfolgreich markiert.</p>`
    });
    return null;
  } finally {
    busy = false;
  }
}

function checkRow(c) {
  return `<li class="check ${c.ok ? 'pass' : 'fail'}"><span class="ci">${c.ok ? '✓' : '✕'}</span><span>${escapeHtml(c.label)}<span class="cd">${escapeHtml(c.detail)}</span></span></li>`;
}

export function showReport(report, fileName, buffer) {
  const s = report.stats;
  const body = `
    <div class="verdict ${report.ok ? 'pass' : 'fail'}">
      <span style="font-size:20px">${report.ok ? '✓' : '✕'}</span>
      <span>${report.ok ? 'Export bestanden' : 'Export nicht bestanden'}<br><span style="font-weight:400;font-size:11.5px;opacity:.85">${escapeHtml(fileName)} · ${formatBytes(buffer.byteLength)}</span></span>
    </div>
    <ul class="checklist">${report.checks.map(checkRow).join('')}</ul>
    ${s ? `<div class="prop-section" style="margin-top:10px">
      <h3 class="prop-title">Vergleich</h3>
      <div class="statline"><span>Dreiecke</span><b>${s.source.triangles.toLocaleString('de-DE')} → ${s.reimport.triangles.toLocaleString('de-DE')}</b></div>
      <div class="statline"><span>Meshes</span><b>${s.source.meshes} → ${s.reimport.meshes}</b></div>
      <div class="statline"><span>Knoten</span><b>${s.source.objects} → ${s.reimport.objects}</b></div>
      <div class="statline"><span>Materialien</span><b>${s.source.materials} → ${s.reimport.materials}</b></div>
      <div class="statline"><span>Collider</span><b>${s.source.colliders}</b></div>
    </div>` : ''}
    <div class="warnbox">Der Export gilt erst als erfolgreich, wenn das zurückgelesene GLB alle Prüfungen besteht. Abweichungen zuerst beheben, dann erneut exportieren.</div>
  `;
  const actions = [];
  if (!report.ok) {
    actions.push({
      label: 'Trotzdem herunterladen', kind: 'danger',
      onClick: close => { downloadBuffer(buffer, fileName); close(); }
    });
  } else {
    actions.push({ label: 'Erneut herunterladen', onClick: () => downloadBuffer(buffer, fileName) });
  }
  actions.push({ label: 'Schließen', kind: 'primary' });
  openModal({ title: 'Export-Prüfung', body, actions, wide: true });
}

async function downloadBuffer(buffer, fileName) {
  const { download } = await import('../io/export-gltf.js');
  download(buffer, fileName);
}

export function lastExport() { return last; }

// Kurzfassung für Statusdatei und Konsole.
export function lastSummary() {
  if (!last) return 'kein Export';
  const failed = last.report.checks.filter(c => !c.ok).map(c => c.label);
  return `${last.report.ok ? 'bestanden' : 'fehlgeschlagen'} (${last.fileName}, ${last.buffer.byteLength} B)${failed.length ? ' · ' + failed.join(', ') : ''}`;
}
