'use strict';
// Platzhalter-Figuren fuer den 3D-Prototyp: Kapsel statt Modell.
// Spaeter ersetzen GLB-Dateien aus 3d/assets/models/ diese Figuren; die Ansicht bleibt gleich.
(function () {
  const P = SW.View3D.placeholders = {};
  const mat = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness: roughness === undefined ? .82 : roughness, metalness: .05 });

  // Menschliche Figur: Kapsel-Koerper, Kopf, Nase als Blickrichtung, optional Hoerner und Bodenschatten.
  P.fighter = function (o) {
    o = o || {};
    const g = new THREE.Group(), h = o.height || 1.8, r = h * .2, body = Math.max(.2, h - 2 * r);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(r, body, 6, 14), mat(o.color === undefined ? 0x8a2f28 : o.color));
    torso.position.y = h / 2; torso.castShadow = true; g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(r * .8, 14, 10), mat(o.skin === undefined ? 0xc9a07a : o.skin, .9));
    head.position.y = h - r * .5; head.castShadow = true; g.add(head);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(r * .28, r * .28, r * .5), mat(0x14100e, 1));
    nose.position.set(0, h - r * .55, r * .72); g.add(nose);
    if (o.horns) [-1, 1].forEach(s => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(r * .15, r * .85, 8), mat(0xe8dcc0, .55));
      horn.position.set(s * r * .45, h - r * .35, 0); horn.rotation.z = -s * .4; horn.castShadow = true; g.add(horn);
    });
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(r * 1.05, 22),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = .015; g.add(shadow);
    return g;
  };
})();
