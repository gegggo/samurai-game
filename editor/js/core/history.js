// Undo/Redo als Befehlsmuster: nur die geänderten Objekte werden gehalten,
// nie die ganze Szene. Alte Einträge geben ihre Objekte frei.
const LIMIT = 40;
const undoStack = [];
const redoStack = [];
let listener = null;

export function onHistory(fn) { listener = fn; fire(); }
function fire() { if (listener) listener({ undo: undoStack.length, redo: redoStack.length }); }

export function push(label, undo, redo, onDrop) {
  undoStack.push({ label, undo, redo, onDrop });
  while (undoStack.length > LIMIT) {
    const old = undoStack.shift();
    if (old.onDrop) old.onDrop();
  }
  redoStack.length = 0;
  fire();
}

export function undo() {
  const cmd = undoStack.pop();
  if (!cmd) return false;
  cmd.undo();
  redoStack.push(cmd);
  fire();
  return cmd.label || true;
}

export function redo() {
  const cmd = redoStack.pop();
  if (!cmd) return false;
  cmd.redo();
  undoStack.push(cmd);
  fire();
  return cmd.label || true;
}

export function clear() {
  for (const cmd of undoStack.concat(redoStack)) if (cmd.onDrop) cmd.onDrop();
  undoStack.length = 0;
  redoStack.length = 0;
  fire();
}

export function labels() {
  return {
    undo: undoStack.length ? undoStack[undoStack.length - 1].label : '',
    redo: redoStack.length ? redoStack[redoStack.length - 1].label : ''
  };
}
