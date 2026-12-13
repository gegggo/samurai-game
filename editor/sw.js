// Offline-Grundfunktion nach dem ersten Laden. Nur der Editor-Bereich.
const CACHE = 'werkstatt-0.1.7';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/base.css',
  './css/panels.css',
  './js/main.js',
  './js/anim-preview.js',
  './js/core/viewport.js',
  './js/core/touch.js',
  './js/core/scene-state.js',
  './js/core/history.js',
  './js/core/dispose.js',
  './js/io/import-gltf.js',
  './js/io/export-gltf.js',
  './js/io/validate-export.js',
  './js/tools/transform.js',
  './js/tools/separate.js',
  './js/tools/group.js',
  './js/tools/grid-snap.js',
  './js/tools/collider.js',
  './js/building/modules.js',
  './js/library/asset-db.js',
  './js/library/library-ui.js',
  './js/materials/material-editor.js',
  './js/materials/palette.js',
  './js/ui/panels.js',
  './js/ui/toolbar.js',
  './js/ui/hierarchy.js',
  './js/ui/properties.js',
  './js/ui/export-flow.js',
  './js/ui/tools-ui.js',
  './vendor/three.module.min.js',
  './vendor/addons/loaders/GLTFLoader.js',
  './vendor/addons/loaders/OBJLoader.js',
  './vendor/addons/loaders/FBXLoader.js',
  './vendor/addons/exporters/GLTFExporter.js',
  './vendor/addons/utils/BufferGeometryUtils.js',
  './vendor/addons/utils/TextureUtils.js',
  './vendor/addons/libs/fflate.module.js',
  './vendor/addons/curves/NURBSCurve.js',
  './vendor/addons/curves/NURBSUtils.js'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('werkstatt-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req)
        .then(res => {
          if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        })
        .catch(() => cached);
      return cached || net;
    })
  );
});
