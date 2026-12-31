import * as THREE from 'three';
import {
  addGableHouse, addPalm, addPuff, addSquarePlinth, hash2D,
  type Kit,
} from './dioramaKit';
import { addBoat, addCampfire, addFloatingBase, addLantern, addMarketStall } from './floatingKit';

export type VillageVariant =
  | 'canal' | 'palm' | 'farm' | 'reed' | 'jetty' | 'cottage'
  | 'market' | 'riverside-market' | 'bus' | 'fair' | 'timber' | 'docks' | 'moonlit' | 'starlit';

export function addFishingVillage(k: Kit, variant: VillageVariant, night = false) {
  const H = 5.9;
  addSquarePlinth(k, H, {
    top: night ? '#5e7c52' : '#86ad58',
    soil: '#a37d55',
    deep: '#78604b',
  });
  k.addShadow(0.55, 20);
  // turquoise harbor occupying the front half
  const p: number[] = [];
  const c: number[] = [];
  for (let iz = 0; iz < 14; iz++) {
    for (let ix = 0; ix < 14; ix++) {
      const x0 = -H + (2 * H * ix) / 14, x1 = -H + (2 * H * (ix + 1)) / 14;
      const z0 = -0.2 + ((H + 0.2) * iz) / 14, z1 = -0.2 + ((H + 0.2) * (iz + 1)) / 14;
      const j = hash2D(ix * 1.7, iz * 2.3);
      const col = j > 0.9 ? new THREE.Color('#bce8ea') : j > 0.45 ? new THREE.Color(night ? '#2a7c96' : '#48b8c6') : new THREE.Color(night ? '#1f6580' : '#35a2b6');
      k.pushQuadUp(p, c, [x0, 0.05, z0], [x1, 0.05, z0], [x1, 0.05, z1], [x0, 0.05, z1], col);
    }
  }
  k.root.add(new THREE.Mesh(k.finishGeo(p, c), k.vcMatDS));
  // sandy bank separating land and harbor
  k.addBox(k.root, 11.4, 0.05, 0.55, 0, 0.05, -0.2, '#d9be92', { cast: false });
  // central cottage(s) on the upper bank
  addGableHouse(k, -1.4, 0.08, -2.3, 1.55, 1.1, 1.25, '#d9c39b', variant === 'canal' || variant === 'bus' ? '#4f6f8c' : '#8a5f37', 0.15);
  addGableHouse(k, 1.5, 0.08, -2.6, 1.4, 1.0, 1.15, '#e4d5b6', '#9c6b3f', -0.2);
  if (variant === 'docks' || variant === 'farm' || variant === 'fair') {
    addGableHouse(k, 3.8, 0.08, -1.0, 1.2, 0.9, 1.05, '#cf9e6a', '#8a5f37', 0.3);
  }
  // wooden piers
  const pierCount = variant === 'docks' || variant === 'jetty' ? 3 : 2;
  for (let i = 0; i < pierCount; i++) {
    const px = -3.1 + i * 3.1;
    const len = variant === 'jetty' && i === 1 ? 3.2 : 2.2;
    for (let j = 0; j < Math.round(len / 0.22); j++) {
      k.addBox(k.root, 0.2, 0.06, 0.95, px - 0.5 + j * 0.22, 0.2, 0.9 + len / 2, j % 2 ? '#b5834e' : '#a57442');
    }
    for (const sx of [-0.6, 0.6]) for (const sz of [0.9, 0.9 + len]) {
      k.addCyl(k.root, 0.05, 0.06, 0.65, 6, px + sx, -0.13, sz, '#6b4729');
    }
  }
  // fishing boats
  const boatC = variant === 'starlit' || variant === 'moonlit' ? '#5a4c3e' : '#a57442';
  addBoat(k, -2.5, 0.1, 2.9, -0.35, boatC, 1.05);
  addBoat(k, 0.2, 0.1, 3.4, 0.3, '#efe4ce', 1.0);
  addBoat(k, 2.6, 0.1, 2.5, -0.5, boatC, 0.95);
  if (variant === 'reed' || variant === 'docks') addBoat(k, 4.1, 0.1, 3.8, 0.4, '#c9543e', 0.8);
  // palms & broadleaf trees
  for (const [x, z, s] of [[-4.8, -2.0, 0.85], [-4.7, 0.9, 0.8], [4.6, -2.2, 0.85], [4.7, 0.8, 0.8]] as Array<[number,number,number]>) {
    addPalm(k, x, 0.06, z, s, 0.07);
  }
  for (const [x, z, s] of [[-0.2, -4.5, 0.6], [3.4, -3.9, 0.55]]) addPuff(k, x, 0.65, z, s, '#5e9c4a', x + z, 0.85);
  // variant-specific details
  if (variant === 'canal') {
    k.addBox(k.root, 0.55, 1.25, 0.55, -3.7, 0.62, -3.4, '#8d9aa8');
    k.addCyl(k.root, 0.12, 0.4, 0.5, 4, -3.7, 1.48, -3.4, '#4f6f8c', { ry: Math.PI / 4 });
  }
  if (variant === 'farm' || variant === 'reed' || variant === 'palm') {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      k.addCyl(k.root, 0.02, 0.03, variant === 'reed' ? 0.5 : 0.28, 4, -3.8 + c * 0.32, 0.16, -0.9 + r * 0.3, r % 2 ? '#d9b555' : '#5a9c48', { cast: false });
    }
  }
  if (variant === 'reed' || variant === 'starlit' || variant === 'moonlit') {
    for (const [x, z] of [[-3.8, 1.1], [-3.3, 1.7], [3.6, 0.9], [4.1, 1.5], [-0.5, 0.4]] as Array<[number,number]>) {
      for (let i = 0; i < 3; i++) k.addCyl(k.root, 0.02, 0.03, 0.65, 4, x + i * 0.12, 0.35, z, '#6f9c52', { cast: false });
    }
  }
  if (variant === 'market' || variant === 'fair' || variant === 'riverside-market') {
    addMarketStall(k, -3.2, 0.06, -0.8, '#d65a40', 0.2);
    addMarketStall(k, 3.2, 0.06, -0.6, '#4f8fa8', -0.2);
  }
  if (variant === 'bus') {
    k.addBox(k.root, 1.3, 0.62, 0.6, -0.4, 0.36, -0.7, '#4f8fa8');
    k.addBox(k.root, 1.32, 0.18, 0.62, -0.4, 0.62, -0.7, '#f0e8d8');
    for (const sx of [-0.4, 0, 0.4]) k.addBox(k.root, 0.26, 0.2, 0.03, -0.4 + sx, 0.42, -0.38, '#cde4f0', { cast: false });
    for (const sx of [-0.42, 0.42]) k.addCyl(k.root, 0.13, 0.13, 0.1, 7, -0.4 + sx, 0.14, -0.7, '#30353a', { rz: Math.PI / 2 });
  }
  for (const [x, z] of [[-3.6, 0.1], [2.3, -0.2], [0.6, -1.2]] as Array<[number,number]>) {
    k.addBox(k.root, 0.34, 0.28, 0.32, x, 0.2, z, '#b5834e');
    k.addCyl(k.root, 0.12, 0.14, 0.28, 7, x + 0.45, 0.18, z, '#9a6c40');
  }
  addCampfire(k, 0.4, 0.06, -0.9, 0.65);
  if (night) {
    for (const [x, y, z] of [[-4.6, 2.2, -1.9], [4.5, 2.2, -2.1], [-2.5, 0.7, 1.0], [2.4, 0.7, 1.0]] as Array<[number,number,number]>) {
      addLantern(k, k.root, x, y, z, 1.15);
    }
  }
}
