// Speicher freigeben: Geometrie, Material und Texturen. Nur einmal je Objekt,
// auch wenn mehrere Meshes dasselbe Material teilen.
const seen = new Set();

export function disposeMaterial(mat) {
  if (!mat || seen.has(mat)) return;
  seen.add(mat);
  for (const key of Object.keys(mat)) {
    const val = mat[key];
    if (val && val.isTexture && !seen.has(val)) {
      seen.add(val);
      val.dispose();
    }
  }
  if (mat.dispose) mat.dispose();
}

export function disposeObject(root, keepRoot = null) {
  if (!root) return;
  const geoms = new Set();
  const mats = new Set();
  const liveGeo = new Set();
  const liveMat = new Set();
  if (keepRoot) {
    keepRoot.traverse(o => {
      if (o.geometry) liveGeo.add(o.geometry);
      if (Array.isArray(o.material)) o.material.forEach(m => liveMat.add(m));
      else if (o.material) liveMat.add(o.material);
    });
  }
  root.traverse(obj => {
    if (obj.geometry) geoms.add(obj.geometry);
    if (Array.isArray(obj.material)) obj.material.forEach(m => mats.add(m));
    else if (obj.material) mats.add(obj.material);
  });
  // Geteilte Geometrie (Duplikate) und Paletten-Material nicht freigeben.
  geoms.forEach(g => { if (!liveGeo.has(g) && !(g.userData && g.userData.shared)) g.dispose(); });
  mats.forEach(m => {
    if (liveMat.has(m)) return;
    if (m.userData && m.userData.shared) return;
    disposeMaterial(m);
  });
  if (root.parent) root.parent.remove(root);
}

export function triangles(geometry) {
  if (!geometry) return 0;
  if (geometry.index) return Math.floor(geometry.index.count / 3);
  const pos = geometry.attributes && geometry.attributes.position;
  return pos ? Math.floor(pos.count / 3) : 0;
}

export function countObject(root) {
  const out = { meshes: 0, colliders: 0, triangles: 0, vertices: 0, materials: new Set(), groups: 0 };
  if (!root) return out;
  root.traverse(obj => {
    if (obj.isMesh) {
      const isCol = /^COL_/.test(obj.name);
      if (isCol) out.colliders++; else { out.meshes++; out.triangles += triangles(obj.geometry); }
      const pos = obj.geometry && obj.geometry.attributes.position;
      if (pos && !isCol) out.vertices += pos.count;
      const m = obj.material;
      if (Array.isArray(m)) m.forEach(x => out.materials.add(x));
      else if (m) out.materials.add(m);
    } else if (obj.isGroup) out.groups++;
  });
  out.materialCount = out.materials.size;
  delete out.materials;
  return out;
}
