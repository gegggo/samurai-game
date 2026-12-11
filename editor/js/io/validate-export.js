// Pflichtprüfung nach jedem Export: GLB wieder einlesen und mit der Quelle
// vergleichen. Ein Export gilt nur als bestanden, wenn alle Prüfungen grün sind.
import * as THREE from 'three';
import { triangles } from '../core/dispose.js';

const EPS_T = 0.002;
const EPS_S = 0.002;
const EPS_C = 0.02;

function cleanUserData(ud) {
  const out = {};
  for (const k of Object.keys(ud || {})) {
    const v = ud[k];
    if (v == null) continue;
    if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') out[k] = v;
    else if (Array.isArray(v) && v.every(x => typeof x === 'number' || typeof x === 'string')) out[k] = v;
  }
  return out;
}

function materialInfo(mat) {
  if (!mat) return [];
  const list = Array.isArray(mat) ? mat : [mat];
  return list.map(m => ({
    name: m.name || '',
    color: m.color ? m.color.getHexString() : '',
    metalness: m.metalness != null ? m.metalness : 0,
    roughness: m.roughness != null ? m.roughness : 1,
    opacity: m.opacity != null ? m.opacity : 1,
    transparent: !!m.transparent,
    hasMap: !!m.map,
    side: m.side
  }));
}

function nearestName(obj) {
  let p = obj.parent;
  while (p) { if (p.name) return p.name; p = p.parent; }
  return '';
}

function snapshot(root) {
  root.updateMatrixWorld(true);
  const nodes = [];
  let totalTri = 0;
  const materials = new Map();

  root.traverse(o => {
    const world = o.matrixWorld.clone();
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    world.decompose(p, q, s);
    const entry = {
      obj: o,
      name: o.name || '',
      type: o.type,
      isMesh: !!o.isMesh,
      isGroup: !!o.isGroup,
      p: p.toArray(),
      q: q.toArray(),
      s: s.toArray(),
      parentName: nearestName(o),
      tri: 0,
      mat: materialInfo(o.material),
      ud: cleanUserData(o.userData),
      children: o.children.length
    };
    if (o.isMesh) {
      entry.tri = triangles(o.geometry);
      totalTri += entry.tri;
      // Collider tragen im Editor ein oranges Hilfsmaterial. Es wird beim
      // Export absichtlich durch ein unsichtbares Material ersetzt und darf
      // den Materialvergleich nicht stören.
      if (!/^COL_/.test(o.name)) {
        for (const m of entry.mat) {
          if (!materials.has(m.name)) materials.set(m.name, m);
        }
      }
    }
    nodes.push(entry);
  });

  // Dreiecke je Teilbaum, damit ein Multi-Material-Mesh als Gruppe erkannt wird.
  for (const n of nodes) {
    n.subTri = n.tri;
    n.subMeshes = n.isMesh ? 1 : 0;
  }
  const byObject = new Map(nodes.map(n => [n.obj, n]));
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    const parent = n.obj.parent;
    if (!parent) continue;
    const pn = byObject.get(parent);
    if (pn) { pn.subTri += n.subTri; pn.subMeshes += n.subMeshes; }
  }

  const byName = new Map();
  for (const n of nodes) {
    if (!n.name) continue;
    if (!byName.has(n.name)) byName.set(n.name, []);
    byName.get(n.name).push(n);
  }
  return { nodes, byName, totalTri, materials, meshCount: nodes.filter(n => n.isMesh).length, objects: nodes.length };
}

function near(a, b, eps = EPS_T) {
  return Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
}
function vecClose(a, b, eps = EPS_T) {
  return a.every((v, i) => near(v, b[i], eps));
}
function quatClose(a, b) {
  const d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  return d > 0.9999;
}

function check(id, label, ok, detail = '') {
  return { id, label, ok: !!ok, detail: ok ? (detail || 'in Ordnung') : detail };
}

export async function validateExport(sourceRoot, buffer) {
  const checks = [];
  let destRoot = null;
  try {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const gltf = await loader.parseAsync(buffer, '');
    const scene = gltf.scene || gltf.scenes[0];
    destRoot = scene.children.find(c => c.name === sourceRoot.name) || scene.children[0] || scene;
    checks.push(check('read', 'GLB wieder gelesen', true, `${scene.children.length} Wurzelknoten`));
  } catch (err) {
    checks.push(check('read', 'GLB wieder gelesen', false, String(err && err.message || err)));
    return { ok: false, checks, destRoot: null };
  }

  const src = snapshot(sourceRoot);
  const dst = snapshot(destRoot);
  const fails = [];
  const note = (list, text) => { if (list.length < 4) list.push(text); };

  // 1. Hierarchie: jeder benannte Knoten muss wieder da sein.
  const nameProblems = [];
  for (const [name, list] of src.byName) {
    const other = dst.byName.get(name);
    if (!other) { note(nameProblems, `fehlt: ${name}`); continue; }
    if (other.length !== list.length) note(nameProblems, `${name}: ${list.length} → ${other.length}`);
    const a = list[0];
    const b = other[0];
    if (a.parentName && a.parentName !== sourceRoot.name && b.parentName !== a.parentName) {
      note(nameProblems, `${name}: Eltern ${a.parentName} → ${b.parentName || '—'}`);
    }
  }
  checks.push(check('hierarchy', 'Hierarchie und Namen', nameProblems.length === 0, nameProblems.join(' · ') || `${src.byName.size} benannte Knoten`));

  // 2. Geometrie: Dreiecke und Meshes.
  checks.push(check('geometry', 'Geometrie und Dreiecke', src.totalTri === dst.totalTri,
    `${src.totalTri.toLocaleString('de-DE')} → ${dst.totalTri.toLocaleString('de-DE')} Dreiecke`));
  // Ein Multi-Material-Mesh wird beim Export in mehrere Primitive geteilt und
  // beim Reimport als Gruppe mit mehreren Meshes gelesen. Deshalb zaehlt die
  // Struktur, nicht die rohe Knotenzahl: gleiche Dreiecke und mindestens so
  // viele Meshes. Namen und Teilbaeume prueft danach die Modularitaet.
  const structureOk = src.totalTri === dst.totalTri && dst.meshCount >= src.meshCount;
  checks.push(check('meshes', 'Meshes und Gruppen', structureOk,
    `${src.objects} → ${dst.objects} Knoten (${src.meshCount} → ${dst.meshCount} Meshes)${dst.meshCount > src.meshCount ? ' · Multi-Material getrennt' : ''}`));

  // 3. Transformationen (Weltkoordinaten).
  const trProblems = [];
  for (const [name, list] of src.byName) {
    const b = (dst.byName.get(name) || [])[0];
    if (!b) continue;
    const a = list[0];
    if (!vecClose(a.p, b.p) || !quatClose(a.q, b.q) || !vecClose(a.s, b.s)) {
      note(trProblems, `${name}: Position/Rotation/Skalierung weicht ab`);
    }
  }
  checks.push(check('transforms', 'Position, Rotation, Skalierung', trProblems.length === 0,
    trProblems.join(' · ') || 'Weltmatrizen stimmen'));

  // 4. Materialien.
  const matProblems = [];
  for (const [name, a] of src.materials) {
    const b = dst.materials.get(name);
    if (!b) { note(matProblems, `Material fehlt: ${name || '(ohne Namen)'}`); continue; }
    if (a.color !== b.color) note(matProblems, `${name}: Farbe ${a.color} → ${b.color}`);
    if (!near(a.roughness, b.roughness, EPS_C) || !near(a.metalness, b.metalness, EPS_C)) note(matProblems, `${name}: Rauheit/Metall weicht ab`);
    if (!near(a.opacity, b.opacity, EPS_C)) note(matProblems, `${name}: Deckkraft weicht ab`);
    if (a.hasMap !== b.hasMap) note(matProblems, `${name}: Textur ${a.hasMap ? 'verloren' : 'unerwartet'}`);
  }
  checks.push(check('materials', 'Materialien und Texturen', matProblems.length === 0,
    matProblems.join(' · ') || `${src.materials.size} Materialien`));

  // 5. Collider samt extras.
  const colProblems = [];
  let colCount = 0;
  for (const n of src.nodes) {
    if (!/^COL_/.test(n.name)) continue;
    if (n.ud.collider) colCount++;
    const b = (dst.byName.get(n.name) || [])[0];
    if (!b) { note(colProblems, `Collider fehlt: ${n.name}`); continue; }
    if (b.ud.collider !== n.ud.collider) note(colProblems, `${n.name}: collider-Merkmal fehlt`);
    if (String(b.ud.walkable) !== String(n.ud.walkable)) note(colProblems, `${n.name}: walkable fehlt`);
    if (String(b.ud.blocks) !== String(n.ud.blocks)) note(colProblems, `${n.name}: blocks fehlt`);
    const m = b.mat[0];
    if (m && !(m.transparent && m.opacity <= 0.01)) note(colProblems, `${n.name}: nicht unsichtbar`);
  }
  checks.push(check('colliders', 'Collider und Metadaten', colProblems.length === 0,
    colProblems.join(' · ') || (colCount ? `${colCount} Collider` : 'keine Collider vorhanden')));

  // 6. Modularität: jedes benannte Mesh bleibt einzeln bearbeitbar.
  const modProblems = [];
  let namedMeshes = 0;
  for (const n of src.nodes) {
    if (!n.isMesh || !n.name) continue;
    namedMeshes++;
    const b = (dst.byName.get(n.name) || [])[0];
    if (!b) { note(modProblems, `${n.name} fehlt`); continue; }
    if (b.subMeshes < 1) note(modProblems, `${n.name} ist kein Mesh mehr`);
    if (b.subTri !== n.subTri) note(modProblems, `${n.name}: ${n.subTri} → ${b.subTri} Dreiecke`);
  }
  checks.push(check('modularity', 'Bauteile einzeln erhalten', modProblems.length === 0,
    modProblems.join(' · ') || `${namedMeshes} benannte Meshes`));

  const ok = checks.every(c => c.ok);
  return {
    ok,
    checks,
    stats: {
      source: { objects: src.objects, meshes: src.meshCount, triangles: src.totalTri, materials: src.materials.size, colliders: colCount },
      reimport: { objects: dst.objects, meshes: dst.meshCount, triangles: dst.totalTri, materials: dst.materials.size }
    }
  };
}

export function summary(report) {
  if (!report) return 'Keine Prüfung.';
  const failed = report.checks.filter(c => !c.ok);
  return report.ok ? 'Alle Prüfungen bestanden.' : `${failed.length} Prüfung(en) fehlgeschlagen.`;
}
