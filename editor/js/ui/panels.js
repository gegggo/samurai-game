// Kleine UI-Bausteine: Meldungen, Dialoge, Schubladen.
let modal = null;

export function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function formatBytes(n) {
  if (!Number.isFinite(n)) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

export function toast(message, kind = '', ms = 2800) {
  const host = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  host.appendChild(el);
  if (ms > 0) setTimeout(() => el.remove(), ms);
  return el;
}

export function openModal({ title, body = '', actions = [], wide = false, onClose = null }) {
  closeModal();
  const root = document.getElementById('modal-root');
  root.classList.add('open');
  root.innerHTML = '';

  const back = document.createElement('div');
  back.className = 'modal-backdrop';
  back.addEventListener('click', closeModal);
  root.appendChild(back);

  const box = document.createElement('div');
  box.className = `modal${wide ? ' wide' : ''}`;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', title);

  const head = document.createElement('div');
  head.className = 'modal-head';
  const h = document.createElement('h2');
  h.textContent = title;
  const x = document.createElement('button');
  x.className = 'x';
  x.type = 'button';
  x.setAttribute('aria-label', 'Schließen');
  x.textContent = '✕';
  x.addEventListener('click', closeModal);
  head.append(h, x);

  const bodyEl = document.createElement('div');
  bodyEl.className = 'modal-body';
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body) bodyEl.appendChild(body);

  const foot = document.createElement('div');
  foot.className = 'modal-foot';
  for (const action of actions) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn ${action.kind || ''}`;
    b.textContent = action.label;
    b.addEventListener('click', () => action.onClick ? action.onClick(closeModal) : closeModal());
    foot.appendChild(b);
  }
  if (!actions.length) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn primary';
    b.textContent = 'Schließen';
    b.addEventListener('click', closeModal);
    foot.appendChild(b);
  }

  box.append(head, bodyEl, foot);
  root.appendChild(box);
  modal = { root, box, onClose };
  setTimeout(() => {
    const first = box.querySelector('button, input, select');
    if (first && !matchMedia('(pointer: coarse)').matches) first.focus();
  }, 30);
  return { close: closeModal, body: bodyEl, box };
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root || !root.classList.contains('open')) return;
  const cb = modal && modal.onClose;
  root.classList.remove('open');
  root.innerHTML = '';
  modal = null;
  if (cb) cb();
}

export function confirmDialog(title, text, okLabel = 'Bestätigen', danger = false) {
  return new Promise(resolve => {
    let done = false;
    openModal({
      title,
      body: `<p style="margin:0;line-height:1.55">${escapeHtml(text)}</p>`,
      onClose: () => { if (!done) { done = true; resolve(false); } }
    });
    const { box } = { box: document.querySelector('#modal-root .modal') };
    const foot = box && box.querySelector('.modal-foot');
    if (!foot) { resolve(false); return; }
    foot.innerHTML = '';
    const cancel = document.createElement('button');
    cancel.className = 'btn ghost';
    cancel.textContent = 'Abbrechen';
    cancel.addEventListener('click', () => { done = true; resolve(false); closeModal(); });
    const ok = document.createElement('button');
    ok.className = `btn ${danger ? 'danger' : 'primary'}`;
    ok.textContent = okLabel;
    ok.addEventListener('click', () => { done = true; resolve(true); closeModal(); });
    foot.append(cancel, ok);
  });
}

export function openDrawer(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('open');
  const other = document.getElementById(id === 'panel-left' ? 'panel-right' : 'panel-left');
  if (other && innerWidth < 1000) other.classList.remove('open');
}

export function closeDrawer(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

export function toggleDrawer(id) {
  const el = document.getElementById(id);
  if (!el) return;
  if (el.classList.contains('open')) closeDrawer(id);
  else openDrawer(id);
}

export function closeDrawers() {
  closeDrawer('panel-left');
  closeDrawer('panel-right');
}

export function isNarrow() { return innerWidth < 760; }
