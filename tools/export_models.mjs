// GLB-Export der neuen Modelle (Phase 5). Nur Bauwerkzeug, laeuft nicht im Spiel.
//   node tools/export_models.mjs
// Schreibt 3d/assets/models/shrine.glb, windmill.glb und prueft beide Dateien
// anschliessend roh (glTF 2.0, keine Animation, kein Skelett, kein Draco).
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const THREE = await import(path.join(root, 'editor/vendor/three.module.min.js'));
globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.THREE = THREE;
globalThis.SW = { SCALE: { charU: 1.5, tree: { pine: 6, broad: 5.6, sakura: 4.8, dead: 4, bamboo: 4.6, birch: 5.6, maple: 4.8 } }, TEXT: { en: {}, de: {} } };

// FileReader fehlt in Node; GLTFExporter braucht ihn fuer den BIN-Teil.
globalThis.FileReader = class {
  readAsArrayBuffer(b) { b.arrayBuffer().then(a => { this.result = a; this.onloadend && this.onloadend(); }); }
  readAsDataURL(b) {
    b.arrayBuffer().then(a => {
      this.result = 'data:' + (b.type || 'application/octet-stream') + ';base64,' + Buffer.from(a).toString('base64');
      this.onloadend && this.onloadend();
    });
  }
};

const src = fs.readFileSync(path.join(root, 'editor/vendor/addons/exporters/GLTFExporter.js'), 'utf8')
  .replace(/from 'three'/, "from '" + path.join(root, 'editor/vendor/three.module.min.js').replace(/\\/g, '/') + "'")
  // Texturen kommen in diesen Modellen nicht vor; der Import zoege einen zweiten
  // Three-Pfad und Browser-Code nach. Nie aufgerufen, darum reicht ein Platzhalter.
  .replace(/import \{ decompress \} from '.\/\.\.\/utils\/TextureUtils\.js';/, 'const decompress = () => Promise.reject(new Error("no textures"));');
const tmp = path.join(root, 'tools/.gltfexporter.mjs');
fs.writeFileSync(tmp, src);
const { GLTFExporter } = await import(tmp);

await import(path.join(root, '3d/js/models.js'));
const M = globalThis.SW.Models;

function exportKind(kind, v) {
  const geo = M.prop(kind, { v: v || 0 });
  geo.computeBoundingBox();
  // Fuss exakt auf y=0: der GLB-Leser setzt Modelle so in die Welt.
  if (Math.abs(geo.boundingBox.min.y) > .0001) { geo.translate(0, -geo.boundingBox.min.y, 0); geo.computeBoundingBox(); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = kind;
  const scene = new THREE.Scene(); scene.add(mesh);
  const ex = new GLTFExporter();
  return new Promise((resolve, reject) => {
    ex.parse(scene, buf => {
      const file = path.join(root, '3d/assets/models', kind + '.glb');
      fs.writeFileSync(file, Buffer.from(buf));
      resolve({ kind, file, bytes: buf.byteLength, box: geo.boundingBox });
    }, reject, { binary: true, onlyVisible: true });
  });
}

function check(file, kind) {
  const b = fs.readFileSync(file);
  const magic = b.readUInt32LE(0), ver = b.readUInt32LE(4), len = b.readUInt32LE(8);
  const jlen = b.readUInt32LE(12), jtype = b.readUInt32LE(16);
  const json = JSON.parse(b.subarray(20, 20 + jlen).toString('utf8'));
  const tris = (json.meshes || []).reduce((n, m) => n + m.primitives.reduce((k, p) => k + (p.indices != null
    ? json.accessors[p.indices].count / 3
    : json.accessors[p.attributes.POSITION].count / 3), 0), 0);
  const pos = json.meshes[0].primitives[0].attributes.POSITION;
  const acc = json.accessors[pos], min = acc.min, max = acc.max;
  const out = {
    kind, file: path.basename(file), bytes: b.length,
    magic: magic === 0x46546c67, version: ver === 2, glbLength: len === b.length,
    jsonChunk: jtype === 0x4e4f534a,
    nodes: (json.nodes || []).length, meshes: (json.meshes || []).length,
    materials: (json.materials || []).length, tris,
    animation: (json.animations || []).length, skins: (json.skins || []).length,
    extensions: (json.extensionsUsed || []).length,
    foot: Math.abs(min[1]) < .02, height: +(max[1] - min[1]).toFixed(3),
    width: +(max[0] - min[0]).toFixed(3), depth: +(max[2] - min[2]).toFixed(3)
  };
  out.ok = out.magic && out.version && out.glbLength && out.jsonChunk && out.nodes >= 1 &&
    out.meshes === 1 && out.materials === 1 && out.tris > 0 && out.tris < 2000 &&
    out.animation === 0 && out.skins === 0 && out.extensions === 0 && out.foot;
  return out;
}

const jobs = [['shrine', 1], ['windmill', 0]];
const report = [];
for (const [kind, v] of jobs) {
  const ex = await exportKind(kind, v);
  report.push({ export: { kind, bytes: ex.bytes }, check: check(ex.file, kind) });
}
fs.unlinkSync(tmp);
for (const r of report) console.log(JSON.stringify(r));
const ok = report.every(r => r.check.ok);
console.log('RESULT', ok ? 'OK' : 'FAIL');
process.exit(ok ? 0 : 1);
