'use strict';
// GLB-Loader fuer eigene Modelle (0.99.9). Kein CDN, kein neuer Vendor-Code:
// liest glTF 2.0 im GLB-Format (JSON + BIN) und baut daraus eine THREE-Gruppe.
//
// Unterstuetzt: POSITION, NORMAL, TEXCOORD_0, COLOR_0, Indizes, Knoten mit TRS
// oder Matrix, PBR-Grundfarbe, eingebettete PNG/JPEG-Texturen, doppelseitig,
// Alpha-Maske/-Mischung, Emissionsfarbe.
// Nicht unterstuetzt: Draco, Meshopt-Kompression, Skinning, Animation. Solche
// Dateien werden mit klarem Grund abgelehnt; die Welt nimmt das prozedurale Modell.
//
//   SW.GLB3D.load(url, {height: 4.5, rotate: 90})  -> Promise<Group|null>
//   SW.GLB3D.reason(url)                            -> Grund des letzten Fehlers
//   SW.GLB3D.debug()                                -> {loaded, errors}
//
// Die Gruppe steht mittig auf y = 0 (Fuss auf dem Boden) und ist auf `height`
// Welteinheiten gebracht. Clonen teilt Geometrie und Material (clone(true)).
SW.GLB3D = (function () {
  const L = { version: '0.99.9' };
  const cache = new Map();     // Schluessel -> Promise<Group|null>
  const errors = [];           // {url, reason}
  const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
  const WRAP = { 33071: 1001, 33648: 1002, 10497: 1000 }; // glTF -> THREE (Clamp, Mirror, Repeat)

  function fail(url, reason) {
    errors.push({ url: String(url), reason: String(reason) });
    if (typeof console !== 'undefined' && console.warn) console.warn('[GLB3D] ' + url + ': ' + reason);
    return null;
  }
  L.reason = function (url) {
    const u = String(url);
    for (let i = errors.length - 1; i >= 0; i--) if (errors[i].url === u) return errors[i].reason;
    return '';
  };

  // ---- Puffer und Zugriffe ----------------------------------------------
  function dataBuffer(uri) {
    const s = String(uri), comma = s.indexOf(',');
    const head = s.slice(0, comma), body = s.slice(comma + 1);
    if (/;base64/i.test(head)) {
      const bin = atob(body), a = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
      return a.buffer;
    }
    return new TextEncoder().encode(decodeURIComponent(body)).buffer;
  }
  function buffersOf(json, bin, url) {
    const base = new URL(url, location.href);
    return Promise.all((json.buffers || []).map(b => {
      if (!b.uri) return Promise.resolve(bin || new ArrayBuffer(0));
      if (/^data:/i.test(b.uri)) return Promise.resolve(dataBuffer(b.uri));
      return fetch(new URL(b.uri, base), { cache: 'no-cache' }).then(r => {
        if (!r.ok) throw new Error('buffer http ' + r.status);
        return r.arrayBuffer();
      });
    }));
  }
  // Liest einen Accessor. byteStride und schiefe Offsets werden umkopiert,
  // gerade ausgerichtete Daten bleiben eine Sicht auf den Puffer (kein Kopieren).
  function accessor(json, bufs, index) {
    const a = json.accessors && json.accessors[index];
    if (!a || a.sparse) return null;
    const bv = json.bufferViews && json.bufferViews[a.bufferView];
    const T = CT[a.componentType], n = NC[a.type];
    if (!bv || !T || !n) return null;
    const buf = bufs[bv.buffer];
    if (!buf) return null;
    const base = (bv.byteOffset || 0) + (a.byteOffset || 0), bytes = T.BYTES_PER_ELEMENT, elem = n * bytes;
    const stride = bv.byteStride || elem, count = a.count;
    if (stride === elem && base % bytes === 0) return { arr: new T(buf, base, count * n), n: n, norm: !!a.normalized };
    const out = new T(count * n), dv = new DataView(buf);
    for (let k = 0; k < count; k++) {
      const o = base + k * stride;
      for (let c = 0; c < n; c++) {
        let v;
        switch (a.componentType) {
          case 5120: v = dv.getInt8(o + c); break;
          case 5121: v = dv.getUint8(o + c); break;
          case 5122: v = dv.getInt16(o + c, true); break;
          case 5123: v = dv.getUint16(o + c, true); break;
          case 5125: v = dv.getUint32(o + c, true); break;
          default: v = dv.getFloat32(o + c * 4, true);
        }
        out[k * n + c] = v;
      }
    }
    return { arr: out, n: n, norm: !!a.normalized };
  }

  function makeGeometry(T, json, bufs, prim, hasColor) {
    const pos = accessor(json, bufs, prim.attributes.POSITION);
    if (!pos) return null;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos.arr, 3));
    const nor = prim.attributes.NORMAL != null ? accessor(json, bufs, prim.attributes.NORMAL) : null;
    if (nor && nor.n === 3) g.setAttribute('normal', new T.BufferAttribute(nor.arr, 3));
    else g.computeVertexNormals();
    if (prim.attributes.TEXCOORD_0 != null) {
      const uv = accessor(json, bufs, prim.attributes.TEXCOORD_0);
      if (uv && uv.n === 2) g.setAttribute('uv', new T.BufferAttribute(uv.arr, 2));
    }
    if (hasColor && prim.attributes.COLOR_0 != null) {
      const c = accessor(json, bufs, prim.attributes.COLOR_0);
      if (c) g.setAttribute('color', new T.BufferAttribute(c.arr, c.n, c.norm));
    }
    if (prim.indices != null) {
      const ix = accessor(json, bufs, prim.indices);
      if (ix) {
        const a = ix.arr instanceof Uint8Array ? new Uint16Array(ix.arr) : ix.arr;
        g.setIndex(new T.BufferAttribute(a, 1));
      }
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    // Dreiecke von Hand zeichnen: Points/Linien kommen in der Welt nicht vor.
    if (prim.mode != null && prim.mode !== 4) { g.dispose(); return null; }
    return g;
  }

  // ---- Texturen und Materialien ----------------------------------------
  function makeTexture(T, json, bufs, texIndex, base) {
    const tex = json.textures && json.textures[texIndex];
    if (!tex) return null;
    const img = json.images && json.images[tex.source];
    if (!img) return null;
    const out = new T.Texture();
    out.flipY = false;
    out.colorSpace = T.SRGBColorSpace || out.colorSpace;
    const sm = tex.sampler != null && json.samplers ? json.samplers[tex.sampler] : null;
    if (sm) {
      out.wrapS = WRAP[sm.wrapS] || 1000;
      out.wrapT = WRAP[sm.wrapT] || 1000;
    }
    if (img.bufferView != null) {
      const bv = json.bufferViews[img.bufferView];
      const blob = new Blob([new Uint8Array(bufs[bv.buffer], bv.byteOffset || 0, bv.byteLength)], { type: img.mimeType || 'image/png' });
      const url = URL.createObjectURL(blob), im = new Image();
      im.onload = () => { out.image = im; out.needsUpdate = true; URL.revokeObjectURL(url); };
      im.onerror = () => { URL.revokeObjectURL(url); fail(base, 'texture failed'); };
      im.src = url;
      return out;
    }
    if (img.uri) {
      const src = /^data:/i.test(img.uri) ? img.uri : new URL(img.uri, base).href;
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => { out.image = im; out.needsUpdate = true; };
      im.src = src;
      return out;
    }
    return null;
  }
  function makeMaterial(T, json, bufs, index, hasColor, base, def) {
    const md = index != null && json.materials ? json.materials[index] : null;
    if (!md) return def;
    const pbr = md.pbrMetallicRoughness || {};
    const m = new T.MeshLambertMaterial();
    const bc = pbr.baseColorFactor;
    if (bc) m.color.setRGB(bc[0], bc[1], bc[2]);
    if (bc && bc.length > 3 && bc[3] < 1) { m.transparent = true; m.opacity = bc[3]; }
    if (md.alphaMode === 'BLEND') m.transparent = true;
    if (md.alphaMode === 'MASK') { m.alphaTest = md.alphaCutoff == null ? .5 : md.alphaCutoff; m.transparent = false; }
    if (md.doubleSided) m.side = T.DoubleSide;
    if (md.emissiveFactor) m.emissive = new T.Color().setRGB(md.emissiveFactor[0], md.emissiveFactor[1], md.emissiveFactor[2]);
    if (pbr.baseColorTexture) {
      const t = makeTexture(T, json, bufs, pbr.baseColorTexture.index, base);
      if (t) { m.map = t; m.color.setRGB(1, 1, 1); }
    }
    m.vertexColors = !!hasColor;
    m.name = md.name || 'glb';
    return m;
  }

  // ---- Knoten ------------------------------------------------------------
  function nodeObject(T, json, bufs, index, mats, seen, base, def) {
    if (seen.has(index)) return null;
    seen.add(index);
    const nd = json.nodes && json.nodes[index];
    if (!nd) return null;
    const obj = new T.Group();
    if (nd.name) obj.name = nd.name;
    // Editor-Collider und andere Metadaten stehen in glTF `extras`.
    if (nd.extras && typeof nd.extras === 'object') Object.assign(obj.userData, nd.extras);
    if (nd.matrix) {
      obj.matrix.fromArray(nd.matrix);
      obj.matrix.decompose(obj.position, obj.quaternion, obj.scale);
    } else {
      if (nd.translation) obj.position.fromArray(nd.translation);
      if (nd.rotation) obj.quaternion.fromArray(nd.rotation);
      if (nd.scale) obj.scale.fromArray(nd.scale);
    }
    if (nd.mesh != null && json.meshes && json.meshes[nd.mesh]) {
      const md = json.meshes[nd.mesh];
      for (const prim of md.primitives || []) {
        if (!prim.attributes || prim.attributes.POSITION == null) continue;
        const hasColor = prim.attributes.COLOR_0 != null;
        const g = makeGeometry(T, json, bufs, prim, hasColor);
        if (!g) continue;
        const key = String(prim.material != null ? prim.material : '-') + '|' + (hasColor ? 1 : 0);
        let m = mats.get(key);
        if (!m) { m = makeMaterial(T, json, bufs, prim.material, hasColor, base, def); mats.set(key, m); }
        const mesh = new T.Mesh(g, m);
        mesh.name = (md.name || 'mesh') + (hasColor ? '' : '');
        if (md.extras && typeof md.extras === 'object') Object.assign(mesh.userData, md.extras);
        if (prim.extras && typeof prim.extras === 'object') Object.assign(mesh.userData, prim.extras);
        obj.add(mesh);
      }
    }
    for (const ch of nd.children || []) {
      const o = nodeObject(T, json, bufs, ch, mats, seen, base, def);
      if (o) obj.add(o);
    }
    return obj;
  }

  // Mittig auf x/z, Fuss auf y=0, Hoehe = opts.height (Welteinheiten).
  function prepare(T, root, opts, url) {
    root.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(root);
    if (!isFinite(box.min.x) || !isFinite(box.max.y)) return null;
    const size = box.getSize(new T.Vector3());
    const h = opts && opts.height > 0 ? opts.height : size.y;
    const s = (opts && opts.scale > 0 ? opts.scale : 1) * (h / Math.max(.00001, size.y));
    root.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    const wrap = new T.Group();
    wrap.add(root);
    wrap.scale.setScalar(s);
    if (opts && opts.rotate) wrap.rotation.y = opts.rotate * Math.PI / 180;
    let meshes = 0, tris = 0;
    wrap.traverse(o => {
      if (!o.isMesh) return;
      meshes++;
      o.castShadow = true; o.receiveShadow = true;
      // Unsichtbare Editor-Collider sollen keinen Schatten werfen.
      for (let p = o; p; p = p.parent) {
        if (/^COL_/.test(p.name || '')) { o.castShadow = false; o.receiveShadow = false; break; }
      }
      const g = o.geometry;
      if (g) tris += g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
    });
    // size = Rohmasse im Datei-Koordinatensystem; normalizedY = Zielhoehe nach prepare.
    // Beides zusammen erlaubt Welt-Berechnung ohne doppelte Skalierung (SCALE_GUIDE.md).
    wrap.userData.glb = { url: String(url), meshes: meshes, tris: Math.round(tris), size: [size.x, size.y, size.z], scale: s, normalizedY: h };
    return meshes ? wrap : null;
  }

  // ---- Einstieg ----------------------------------------------------------
  function parse(T, buf, url, opts) {
    const dv = new DataView(buf);
    if (dv.byteLength < 20 || dv.getUint32(0, true) !== 0x46546C67) return Promise.resolve(fail(url, 'kein GLB (Kennung fehlt)'));
    if (dv.getUint32(4, true) !== 2) return Promise.resolve(fail(url, 'GLB-Version ' + dv.getUint32(4, true)));
    let off = 12, json = null, bin = null;
    while (off + 8 <= dv.byteLength) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      if (type === 0x4E4F534A && !json) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
      else if (type === 0x004E4942 && !bin) bin = buf.slice(off + 8, off + 8 + len);
      off += 8 + len;
    }
    if (!json) return Promise.resolve(fail(url, 'JSON-Teil fehlt'));
    const req = json.extensionsRequired || [];
    if (req.indexOf('KHR_draco_mesh_compression') >= 0) return Promise.resolve(fail(url, 'Draco nicht unterstuetzt'));
    if (req.indexOf('EXT_meshopt_compression') >= 0) return Promise.resolve(fail(url, 'Meshopt nicht unterstuetzt'));
    return buffersOf(json, bin, url).then(bufs => {
      const def = new T.MeshLambertMaterial({ color: 0xcccccc });
      const mats = new Map();
      const root = new T.Group();
      const scenes = json.scenes || [];
      const sc = json.scene != null ? scenes[json.scene] : scenes[0];
      const list = sc && sc.nodes ? sc.nodes : (json.nodes || []).map((_, i) => i);
      for (const ni of list) {
        const o = nodeObject(T, json, bufs, ni, mats, new Set(), url, def);
        if (o) root.add(o);
      }
      const out = prepare(T, root, opts, url);
      if (!out) return fail(url, 'keine Dreiecke');
      return out;
    }).catch(e => fail(url, e && e.message ? e.message : e));
  }

  L.load = function (url, opt) {
    const key = String(url) + '|' + (opt ? JSON.stringify([opt.height || 0, opt.scale || 0, opt.rotate || 0]) : '');
    if (cache.has(key)) return cache.get(key);
    const T = window.THREE;
    let job;
    if (!T) job = Promise.resolve(fail(url, 'THREE fehlt'));
    else job = fetch(url, { cache: 'no-cache' })
      .then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
      .then(buf => parse(T, buf, url, opt))
      .catch(e => fail(url, e && e.message ? e.message : e));
    cache.set(key, job);
    return job;
  };
  L.clear = function () { cache.clear(); errors.length = 0; };
  L.debug = function () { return { version: L.version, files: cache.size, errors: errors.slice(0, 20), errorCount: errors.length }; };
  return L;
})();
