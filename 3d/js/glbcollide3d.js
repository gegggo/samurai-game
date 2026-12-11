'use strict';
// Liest Collider aus GLB-Modellen (Editor-Export) und meldet sie bei SW.Collide3D an.
// Der Editor schreibt Kind-Knoten COL_box_* / COL_mesh_* mit extras:
//   collider: 'box' | 'mesh', walkable: bool, blocks: 'player' | false, editorOnly: bool
// Die Knoten sind im Export unsichtbar (Deckkraft 0); hier zaehlt nur ihre Geometrie.
//
//   SW.GLBCollide3D.register(root, 'glb')  -> Anzahl gemeldeter Collider
//   SW.GLBCollide3D.clear('glb')           -> 'glb' und 'glb-floor' entfernen
//   SW.GLBCollide3D.has(proto)             -> hat das Modell eigene Collider?
//
// Keine Szene, kein Renderer: die Funktionen lesen nur Object3D-Matrizen und
// schreiben in die reine Rechnung von SW.Collide3D. Fehlt ein Teil, bleibt das
// Spiel ohne GLB-Collider spielbar.
SW.GLBCollide3D = (function () {
  const V = { version: '0.99.9' };
  const MAX_TRIS = 2000; // darueber wird die AABB-Box genommen (iPhone-Kosten)

  const T = () => window.THREE;
  function extrasOf(o) {
    const u = (o && o.userData) || {};
    return (u.extras && typeof u.extras === 'object') ? u.extras : u;
  }
  function isCollider(o) {
    if (!o) return false;
    const ex = extrasOf(o);
    return /^COL_/.test(o.name || '') || ex.collider === 'box' || ex.collider === 'mesh' || ex.collider === true;
  }
  function walkableOf(ex) {
    return ex.walkable === true || ex.walkable === 'true' || ex.walkable === 1;
  }
  // Aktiv = nicht als Editor-Hilfe oder reine Deko markiert. Ein begehbarer
  // Collider mit blocks 'none' bleibt aktiv: er traegt den Spieler, blockt aber nicht.
  function activeCollider(o) {
    if (!isCollider(o)) return false;
    const ex = extrasOf(o);
    if (ex.collider === false || ex.editorOnly === true) return false;
    if (!walkableOf(ex) && (ex.blocks === false || ex.blocks === 'none')) return false;
    return true;
  }
  // Die Gruppe traegt die extras; ihre Kinder nicht doppelt zaehlen.
  function topCollider(o) {
    return activeCollider(o) && !(o.parent && isCollider(o.parent));
  }
  function firstMesh(o) {
    if (o.isMesh && o.geometry) return o;
    let found = null;
    o.traverse(m => { if (!found && m.isMesh && m.geometry) found = m; });
    return found;
  }
  // Weltkoordinaten der Dreiecke; nur x/z, die Hoehe kommt aus der AABB.
  function collectTris(o) {
    const out = [];
    let tooMany = false;
    o.updateMatrixWorld(true);
    o.traverse(m => {
      if (tooMany || !m.isMesh || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position) return;
      const g = m.geometry, pos = g.attributes.position, idx = g.index;
      const count = idx ? idx.count : pos.count;
      const v = new (T().Vector3)();
      for (let i = 0; i + 2 < count; i += 3) {
        if (out.length / 6 >= MAX_TRIS) { tooMany = true; return; }
        for (let k = 0; k < 3; k++) {
          const vi = idx ? idx.getX(i + k) : i + k;
          v.fromBufferAttribute(pos, vi).applyMatrix4(m.matrixWorld);
          out.push(v.x, v.z);
        }
      }
    });
    // Zu viele Dreiecke: lieber die ganze AABB-Box als ein halbes Mesh.
    return tooMany ? [] : out;
  }
  function boxOf(o) {
    const b = new (T().Box3)().setFromObject(o);
    return b.isEmpty() ? null : b;
  }
  // Einmal je Prototyp scannen; clone(true) kopiert das Ergebnis in userData.
  V.has = function (proto) {
    if (!proto) return false;
    if (proto.userData && proto.userData.__hasColliders !== undefined) return !!proto.userData.__hasColliders;
    let found = false;
    proto.traverse(o => { if (!found && topCollider(o)) found = true; });
    proto.userData.__hasColliders = found;
    return found;
  };
  V.register = function (root, tag) {
    const C = SW.Collide3D, Tn = T();
    if (!root || !C || !Tn) return 0;
    root.updateMatrixWorld(true);
    const baseTag = String(tag || 'glb');
    let n = 0;
    root.traverse(o => {
      if (!topCollider(o)) return;
      const ex = extrasOf(o);
      const b = boxOf(o);
      if (!b) return;
      const walkable = walkableOf(ex);
      const t = baseTag + (walkable ? '-floor' : '');
      const mesh = firstMesh(o);
      const isMesh = ex.collider === 'mesh' || /^COL_mesh_/i.test(o.name || '');
      if (isMesh) {
        const tris = collectTris(o);
        if (tris.length >= 6 && C.addMesh && C.addMesh(tris, b.min.y, b.max.y, t)) { n++; return; }
        // Zu gross oder keine Dreiecke: die ganze AABB-Box weiterreichen.
      }
      if (!isMesh && mesh && mesh.geometry) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const lb = mesh.geometry.boundingBox;
        if (lb) {
          const pos = new Tn.Vector3(), q = new Tn.Quaternion(), s = new Tn.Vector3();
          mesh.getWorldPosition(pos); mesh.getWorldQuaternion(q); mesh.getWorldScale(s);
          const yaw = new Tn.Euler().setFromQuaternion(q, 'YXZ').y;
          const w = (lb.max.x - lb.min.x) * Math.abs(s.x);
          const d = (lb.max.z - lb.min.z) * Math.abs(s.z);
          if (w > .01 && d > .01 && C.addBox(pos.x, pos.z, w, d, yaw, b.min.y, b.max.y, t)) { n++; return; }
        }
      }
      const c = b.getCenter(new Tn.Vector3()), size = b.getSize(new Tn.Vector3());
      if (size.x > .01 && size.z > .01 && C.addBox(c.x, c.z, size.x, size.z, 0, b.min.y, b.max.y, t)) n++;
    });
    return n;
  };
  V.clear = function (tag) {
    const C = SW.Collide3D;
    if (!C || !C.clear) return false;
    const t = String(tag || 'glb');
    C.clear(t); C.clear(t + '-floor');
    return true;
  };
  V.debug = function () {
    const d = SW.Collide3D ? SW.Collide3D.debug() : null;
    return { version: V.version, count: d ? d.count : 0, tags: d ? d.tags : {} };
  };
  return V;
})();
