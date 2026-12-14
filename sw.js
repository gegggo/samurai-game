'use strict';
// Service Worker (Phase 19). Netz zuerst: online immer frische Dateien (kein veralteter Code);
// offline kommt der Zwischenspeicher. Der Cache-Name kommt aus der Version in js/config.js -
// nicht mehr aus ?v= am Skript-Link. Neue Version = neuer Cache, alter wird geloescht.
// Spielstaende liegen NICHT hier (localStorage).
const CACHE = 'sw-app-';
const CV = (async () => {
  try {
    const t = await (await fetch('js/config.js', { cache: 'no-cache' })).text();
    const m = t.match(/version:\s*'([^']+)'/);
    if (m) return CACHE + m[1];
  } catch (e) { /* offline beim Installieren */ }
  return CACHE + '0';
})();
const PRE = ['assets/images/world/world-tiles-full.png','assets/images/world/world-plain-tiles.png','assets/images/world/world-props.png','assets/images/world/world-actors.png','assets/images/world/world-biome-overlays.png','assets/images/world/world-water-cliffs.png','assets/images/world/world-region-transitions.svg','assets/images/world/world-extra-tiles.png','assets/images/world/world-pickups.png','assets/images/items/icons/berry.png','assets/images/sprites/props-atlas.json','assets/images/sprites/props-atlas-1.webp','assets/images/sprites/props-atlas-2.webp','assets/images/sprites/props-atlas-3.webp','assets/images/sprites/props-atlas-4.webp','assets/images/sprites/props-atlas-5.webp','assets/images/sprites/final-portal.svg','assets/images/sprites/gem-altar.svg','data/bundle.js','3d/loader.js','3d/vendor/three.min.js','3d/js/placeholders.js','3d/js/perf-overlay.js','3d/js/glb3d.js','3d/js/assets3d.js','3d/js/rig3d.js','3d/js/rigvariants.js','3d/js/buildings.js','3d/js/animals3d.js','3d/js/three-global.js','3d/assets/models/torii.glb','3d/assets/models/shrine.glb','3d/assets/models/windmill.glb','3d/assets/models/models.json','3d/assets/models/pilot_npc.glb','3d/assets/models/pilot_bandit.glb','3d/assets/models/pilot_oni.glb','3d/assets/models/pilot_player.glb','editor/vendor/addons/loaders/GLTFLoader.js','editor/vendor/addons/utils/BufferGeometryUtils.js','3d/js/models.js','3d/js/lod3d.js','3d/js/collide3d.js','3d/js/glbcollide3d.js','3d/js/scene.js','3d/js/world3d.js','3d/js/fx3d.js','3d/js/nav3d.js','3d/js/phys3d.js','3d/js/particles3d.js','js/particles2d.js','js/ricefields.js'];
self.addEventListener('install', e => {
  e.waitUntil((async () => { // Dateien aus index.html lesen und vorab sichern; fehlende Datei darf nicht abbrechen
    const C = await CV;
    const c = await caches.open(C);
    try {
      const html = await (await fetch('index.html', { cache: 'no-cache' })).text(), urls = new Set(['./', 'index.html', 'manifest.webmanifest']);
      for (const m of html.matchAll(/(?:src|href)="([^"#]+)"|url\(([^)]+)\)/g)) { const u = (m[1] || m[2] || '').replace(/['"]/g, '').split('?')[0]; if (u && !/^(https?:|data:|\/\/)/.test(u)) urls.add(u); }
      PRE.forEach(u => urls.add(u));
      try { const ix = await (await fetch('data/index.json', { cache: 'no-cache' })).json(); urls.add('data/index.json'); ix.files.forEach(f => urls.add('data/' + f)); } catch (e2) { /* Datenliste fehlt: Laufzeit-Zwischenspeicher */ }
      await Promise.allSettled([...urls].map(u => c.add(u)));
    } catch (err) { /* offline beim Installieren: Laufzeit-Zwischenspeicher fuellt sich spaeter */ }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const C = await CV;
  const ks = await caches.keys();
  await Promise.all(ks.filter(k => k.startsWith(CACHE) && k !== C).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(fetch(new Request(r, { cache: 'no-cache' })).then(res => {
    if (res && res.ok && res.type === 'basic') { const cp = res.clone(); CV.then(C => caches.open(C).then(c => c.put(r, cp))); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('index.html', { ignoreSearch: true }) : Response.error()))));
});
