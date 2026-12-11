// Farben für Samurai Wanderer: dunkles Holz, helle Wandflächen,
// dunkelblaue Ziegeldächer, Stein und warmes Laternenlicht.
import * as THREE from 'three';

export const PALETTE = [
  { key: 'wood_dark', name: 'Dunkles Holz', hex: '#3a2a20', rough: 0.82, metal: 0.02 },
  { key: 'wood', name: 'Holz', hex: '#6b4a32', rough: 0.78, metal: 0.02 },
  { key: 'plaster', name: 'Wandputz', hex: '#e6ddc9', rough: 0.94, metal: 0.0 },
  { key: 'roof', name: 'Ziegeldach', hex: '#27374f', rough: 0.7, metal: 0.05 },
  { key: 'stone', name: 'Stein', hex: '#8a857b', rough: 0.92, metal: 0.0 },
  { key: 'paper', name: 'Papier', hex: '#f1e4c6', rough: 0.9, metal: 0.0 },
  { key: 'metal', name: 'Eisen', hex: '#4a4a4a', rough: 0.45, metal: 0.75 },
  { key: 'tatami', name: 'Tatami', hex: '#b7a86a', rough: 0.95, metal: 0.0 },
  { key: 'fabric', name: 'Stoff rot', hex: '#7e3328', rough: 0.9, metal: 0.0 },
  { key: 'lamp', name: 'Laternenlicht', hex: '#ffcf9a', rough: 0.6, metal: 0.0, emissive: '#ff9f4a', emissiveIntensity: 1.1 }
];

export const SWATCHES = [
  '#3a2a20', '#6b4a32', '#e6ddc9', '#27374f', '#8a857b', '#f1e4c6', '#4a4a4a', '#b7a86a',
  '#7e3328', '#c8543a', '#c9a227', '#5c7ea8', '#2f5d50', '#e8d8b0', '#8c6b4f', '#1c1a17'
];

const cache = new Map();

export function mat(key) {
  const def = PALETTE.find(p => p.key === key) || PALETTE[0];
  if (cache.has(def.key)) return cache.get(def.key);
  const m = new THREE.MeshStandardMaterial({
    name: def.name,
    color: new THREE.Color(def.hex),
    roughness: def.rough,
    metalness: def.metal
  });
  if (def.emissive) {
    m.emissive = new THREE.Color(def.emissive);
    m.emissiveIntensity = def.emissiveIntensity || 0.8;
  }
  m.userData.shared = true;
  cache.set(def.key, m);
  return m;
}

export function paletteColor(hex) {
  const def = PALETTE.find(p => p.hex.toLowerCase() === String(hex).toLowerCase());
  return def ? def.name : hex;
}
