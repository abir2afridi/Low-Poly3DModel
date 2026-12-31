import * as THREE from 'three';
import { addPalm, hash2D, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface BaseOpts {
  top?: string;
  soil?: string;
  rock?: string;
  waterZ?: number;
  water?: string;
  ghat?: boolean;
  waterfalls?: boolean;
  boatCount?: number;
  palms?: number;
}

export function addGhatBase(k: Kit, opts: BaseOpts = {}) {
  L.addLandSlab(k, {
    top: opts.top ?? '#8fb05c',
    soil: opts.soil ?? '#a8704c',
    rock: opts.rock ?? '#8c6148',
    deep: '#664a3b',
  });
  const wz = opts.waterZ ?? 1.55;
  const wpos: number[] = [];
  const wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-5.65, 0.07, wz], [5.65, 0.07, wz], [5.65, 0.07, 5.65], [-5.65, 0.07, 5.65], new THREE.Color(opts.water ?? '#3fa9b9'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  if (opts.ghat !== false) {
    for (let i = 0; i < 4; i++) {
      k.addBox(k.root, 10.2 - i * 0.2, 0.09, 0.24, 0, 0.12 - i * 0.06, wz - 0.18 + i * 0.24, i % 2 ? '#c7a984' : '#b99770', { cast: false });
    }
  }
  if (opts.waterfalls !== false) {
    F.addWaterfall(k, -3.6, 0.08, 5.7, 0.34, 1.25);
    F.addWaterfall(k, 2.8, 0.08, 5.7, 0.3, 1.15);
  }
  const boats = opts.boatCount ?? 2;
  for (let i = 0; i < boats; i++) {
    const x = -3.4 + i * (6.2 / Math.max(1, boats - 1)) + (boats === 1 ? 1.5 : 0);
    F.addBoat(k, x, 0.11, wz + 1.0 + (i % 2) * 1.3, (i % 2 ? 0.3 : -0.25), '#a57442', 0.85);
  }
  for (let i = 0; i < 6; i++) {
    const x = -4.2 + (i % 3) * 3.9, z = wz + 0.8 + Math.floor(i / 3) * 1.6;
    k.addCyl(k.root, 0.14, 0.14, 0.02, 7, x, 0.1, z, '#6ba957', { cast: false });
  }
  const palms = opts.palms ?? 2;
  for (let i = 0; i < palms; i++) {
    const x = i % 2 ? 4.8 : -4.8;
    const z = -3.2 + Math.floor(i / 2) * 2.2;
    addPalm(k, x, 0.08, z, 0.85);
  }
}

export function addOnionDome(k: Kit, parent: THREE.Object3D, x: number, y: number, z: number, r: number, color = '#e6e2d8') {
  k.addCyl(parent, r * 0.72, r * 0.82, r * 0.28, 10, x, y + r * 0.14, z, color);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 7), k.mat(color, 0.78));
  dome.position.set(x, y + r * 0.72, z);
  dome.scale.y = 1.12;
  dome.castShadow = true;
  parent.add(dome);
  k.addCyl(parent, 0.015, 0.045, r * 0.45, 6, x, y + r * 1.88, z, '#d8b052');
  return dome;
}

export function addChhatri(k: Kit, parent: THREE.Object3D, x: number, y: number, z: number, s = 1, color = '#e6e2d8', domeC?: string) {
  for (const sx of [-0.18, 0.18]) for (const sz of [-0.18, 0.18]) {
    k.addCyl(parent, 0.03 * s, 0.035 * s, 0.42 * s, 6, x + sx * s, y + 0.21 * s, z + sz * s, color);
  }
  addOnionDome(k, parent, x, y + 0.4 * s, z, 0.24 * s, domeC ?? color);
}

export interface MughalOpts {
  x?: number; y?: number; z?: number; w?: number; h?: number; d?: number;
  wall?: string; trim?: string; dome?: string; domes?: number; chhatris?: boolean;
  stairs?: boolean; ry?: number;
}

export function addMughalBuilding(k: Kit, opts: MughalOpts = {}) {
  const { x = 0, y = 0.08, z = -2.3, w = 4.4, h = 2.0, d = 2.4, wall = '#e6e2d8',
    trim = '#c3b5a0', dome = '#e6e2d8', domes = 1, chhatris = true, stairs = true, ry = 0 } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  k.addBox(g, w, h, d, 0, h / 2, 0, wall);
  k.addBox(g, w + 0.16, 0.09, d + 0.16, 0, h + 0.04, 0, trim);
  k.addBox(g, w + 0.06, 0.08, d + 0.06, 0, h * 0.52, 0, trim, { cast: false });
  // arched facade bays
  const bays = Math.max(3, Math.floor(w / 0.72));
  for (let i = 0; i < bays; i++) {
    const bx = -w / 2 + (i + 0.5) * (w / bays);
    for (const sz of [1, -1]) {
      k.addBox(g, w / bays * 0.52, h * 0.56, 0.06, bx, h * 0.36, sz * (d / 2 + 0.02), '#5a4c42', { cast: false });
      k.addCyl(g, w / bays * 0.26, w / bays * 0.26, 0.06, 8, bx, h * 0.64, sz * (d / 2 + 0.03), trim, { rx: Math.PI / 2, cast: false });
    }
  }
  // central iwan arch
  k.addBox(g, w * 0.24, h * 0.74, 0.1, 0, h * 0.42, d / 2 + 0.05, '#4c4038', { cast: false });
  k.addBox(g, w * 0.3, 0.12, 0.16, 0, h * 0.83, d / 2 + 0.06, trim, { cast: false });
  if (domes >= 1) addOnionDome(k, g, 0, h + 0.08, 0, Math.min(w, d) * 0.3, dome);
  if (domes >= 3) {
    addOnionDome(k, g, -w * 0.32, h + 0.08, 0, Math.min(w, d) * 0.18, dome);
    addOnionDome(k, g, w * 0.32, h + 0.08, 0, Math.min(w, d) * 0.18, dome);
  }
  if (domes >= 5) {
    addOnionDome(k, g, -w * 0.16, h + 0.08, -d * 0.2, Math.min(w, d) * 0.13, dome);
    addOnionDome(k, g, w * 0.16, h + 0.08, -d * 0.2, Math.min(w, d) * 0.13, dome);
  }
  if (chhatris) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addChhatri(k, g, sx * (w / 2 - 0.28), h + 0.08, sz * (d / 2 - 0.26), 0.85, wall, trim);
    }
  }
  if (stairs) F.addStairRun(k, x, y, z + d / 2 + 0.05, x, y + h * 0.22, z + d / 2 + 0.85, 6, w * 0.34, '#c9b394');
  return g;
}

export interface TerracottaOpts {
  x?: number; y?: number; z?: number; w?: number; h?: number; d?: number;
  wall?: string; dome?: string; domeRows?: number; domeCols?: number; turret?: boolean;
}

export function addTerracottaHall(k: Kit, opts: TerracottaOpts = {}) {
  const { x = -0.6, y = 0.08, z = -2.0, w = 3.8, h = 1.65, d = 2.4,
    wall = '#b76a4b', dome = '#c78160', domeRows = 2, domeCols = 4, turret = true } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  k.root.add(g);
  k.addBox(g, w, h, d, 0, h / 2, 0, wall);
  k.addBox(g, w + 0.2, 0.12, d + 0.2, 0, h + 0.04, 0, '#8f5139');
  const bays = Math.max(3, Math.floor(w / 0.68));
  for (let i = 0; i < bays; i++) {
    const bx = -w / 2 + (i + 0.5) * (w / bays);
    k.addBox(g, w / bays * 0.56, h * 0.58, 0.06, bx, h * 0.38, d / 2 + 0.02, '#5b3427', { cast: false });
  }
  for (let r = 0; r < domeRows; r++) {
    for (let c = 0; c < domeCols; c++) {
      const dx = -w * 0.38 + (c / Math.max(1, domeCols - 1)) * w * 0.76;
      const dz = -d * 0.22 + r * d * 0.44;
      addOnionDome(k, g, dx, h + 0.08, dz, Math.min(w / domeCols, d / domeRows) * 0.48, dome);
    }
  }
  if (turret) {
    const tw = 0.72, th = h + 0.75;
    k.addBox(g, tw, th, tw, w / 2 + 0.15, th / 2, -d / 2 + 0.2, wall);
    addOnionDome(k, g, w / 2 + 0.15, th, -d / 2 + 0.2, 0.34, dome);
  }
  F.addStairRun(k, x, y, z + d / 2 + 0.05, x, y + 0.32, z + d / 2 + 0.7, 5, 0.85, '#a67a5b');
  return g;
}

export interface StepwellOpts {
  x?: number; y?: number; z?: number; half?: number;
  wall?: string; tiers?: number; pyramid?: boolean; courtyard?: boolean;
}

export function addStepwell(k: Kit, opts: StepwellOpts = {}) {
  const { x = 0, y = 0.08, z = -0.6, half = 3.9, wall = '#b66c4c', tiers = 5, pyramid = true, courtyard = true } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  k.root.add(g);
  if (courtyard) {
    // outer colonnaded perimeter
    for (const s of [-1, 1]) {
      k.addBox(g, half * 2, 0.85, 0.24, 0, 0.43, s * half, wall);
      k.addBox(g, 0.24, 0.85, half * 2, s * half, 0.43, 0, wall);
      for (let i = -3; i <= 3; i++) {
        k.addBox(g, 0.1, 0.9, 0.1, i * (half * 0.28), 0.45, s * (half - 0.22), '#8d4e37');
        k.addBox(g, 0.1, 0.9, 0.1, s * (half - 0.22), 0.45, i * (half * 0.28), '#8d4e37');
      }
    }
  }
  // nested stepped terraces (pyramid rises; baori descends as concentric ring walls)
  for (let i = 0; i < tiers; i++) {
    const h = half * (0.78 - i * 0.13);
    const yy = 0.14 + i * 0.26;
    if (pyramid) {
      k.addBox(g, h * 2, 0.24, h * 2, 0, yy, 0, i % 2 ? wall : '#c77d58');
      for (const s of [-1, 1]) {
        k.addBox(g, h * 2, 0.12, 0.08, 0, yy + 0.14, s * h, '#8f513a');
        k.addBox(g, 0.08, 0.12, h * 2, s * h, yy + 0.14, 0, '#8f513a');
      }
    } else {
      const ringY = 0.72 - i * 0.13;
      const wallH = 0.16;
      for (const s of [-1, 1]) {
        k.addBox(g, h * 2, wallH, 0.12, 0, ringY, s * h, i % 2 ? wall : '#c77d58');
        k.addBox(g, 0.12, wallH, h * 2, s * h, ringY, 0, i % 2 ? wall : '#c77d58');
      }
    }
  }
  if (pyramid) {
    const topH = half * (0.78 - tiers * 0.13);
    k.addBox(g, topH * 1.4, 0.12, topH * 1.4, 0, 0.14 + tiers * 0.26, 0, '#d08a62');
    addChhatri(k, g, 0, 0.14 + tiers * 0.26, 0, 0.9, wall, '#d08a62');
  } else {
    k.addBox(g, half * 0.2, 0.03, half * 0.2, 0, 0.06, 0, '#3da5b6', { cast: false });
    addChhatri(k, g, 0, 0.72, -half * 0.55, 0.9, wall, '#c77d58');
  }
  // corner staircases
  for (const sx of [-1, 1]) F.addStairRun(k, x + sx * (half - 0.35), y, z + half + 0.15, x + sx * (half - 0.35), y + 0.75, z + half - 0.6, 5, 0.55, '#c98d68');
  return g;
}

export function addShikharaTemple(k: Kit, x: number, y: number, z: number, scale = 1, wall = '#b66b4a') {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  k.root.add(g);
  k.addBox(g, 2.0, 0.28, 1.9, 0, 0.14, 0, '#c39a74');
  k.addBox(g, 1.5, 1.3, 1.4, 0, 0.93, -0.1, wall);
  k.addBox(g, 1.62, 0.1, 1.52, 0, 1.62, -0.1, '#8f4e36');
  // tall curved shikhara
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const r = 0.72 * (1 - i * 0.11);
    k.addCyl(g, r * 0.92, r, 0.32, 8, 0, 1.75 + i * 0.29, -0.1, i % 2 ? wall : '#c27c57');
  }
  k.addCyl(g, 0.02, 0.09, 0.42, 6, 0, 1.75 + tiers * 0.29 + 0.1, -0.1, '#d9ae57');
  // corner urushringa turrets
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.addCyl(g, 0.1, 0.18, 1.1, 6, sx * 0.72, 1.1, -0.1 + sz * 0.68, wall);
    k.addCyl(g, 0.02, 0.18, 0.3, 6, sx * 0.72, 1.8, -0.1 + sz * 0.68, '#d9ae57');
  }
  // front mandapa
  k.addBox(g, 1.25, 0.85, 0.9, 0, 0.42, 1.0, wall);
  k.addBox(g, 1.38, 0.09, 1.02, 0, 0.9, 1.0, '#8f4e36');
  for (const sx of [-0.42, 0, 0.42]) k.addBox(g, 0.2, 0.5, 0.06, sx, 0.35, 1.46, '#5b3328', { cast: false });
  F.addStairRun(k, x, y, z + 1.6 * scale, x, y + 0.28 * scale, z + 2.2 * scale, 5, 0.9 * scale, '#c8a37e');
  return g;
}

export function addHaveli(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, wall = '#b86448', trim = '#e8dfcd', floors = 2, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  k.addBox(g, w, h, d, 0, h / 2, 0, wall);
  k.addBox(g, w + 0.16, 0.1, d + 0.16, 0, h + 0.04, 0, trim);
  for (let f = 0; f < floors; f++) {
    const fy = 0.3 + f * (h / floors);
    const n = Math.max(3, Math.floor(w / 0.7));
    for (let i = 0; i < n; i++) {
      const bx = -w / 2 + (i + 0.5) * (w / n);
      k.addBox(g, w / n * 0.46, h / floors * 0.55, 0.06, bx, fy + h / floors * 0.24, d / 2 + 0.02, '#4e3a32', { cast: false });
      k.addBox(g, w / n * 0.56, 0.05, 0.1, bx, fy - h / floors * 0.12, d / 2 + 0.05, trim, { cast: false });
    }
    k.addBox(g, w + 0.08, 0.06, d + 0.08, 0, fy + h / floors * 0.56, 0, trim, { cast: false });
  }
  // balcony + parapet
  k.addBox(g, w * 0.45, 0.06, 0.36, 0, h * 0.56, d / 2 + 0.18, trim);
  for (const sx of [-1, 1]) addChhatri(k, g, sx * (w / 2 - 0.3), h + 0.08, 0, 0.75, wall, trim);
  F.addStairRun(k, x, y, z + d / 2 + 0.05, x, y + 0.26, z + d / 2 + 0.6, 5, w * 0.32, '#c9a482');
  return g;
}

export function addCharbagh(k: Kit, cx: number, cz: number, half = 4.3, green = '#79a654', path = '#c8a27c') {
  k.addBox(k.root, half * 2, 0.06, half * 2, cx, 0.09, cz, path, { cast: false });
  const q = half * 0.44;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const bx = cx + sx * half * 0.5, bz = cz + sz * half * 0.5;
    k.addBox(k.root, q, 0.05, q, bx, 0.13, bz, green, { cast: false });
    for (let i = 0; i < 3; i++) {
      k.addBox(k.root, q * 0.78, 0.03, 0.06, bx, 0.17, bz - q * 0.28 + i * q * 0.28, '#5a8f4b', { cast: false });
    }
    k.addRock(k.root, 0.1, bx, 0.22, bz, '#e06b46', 0.8, 0.7, 0.8, bx);
  }
  k.addBox(k.root, 0.44, 0.02, half * 2, cx, 0.14, cz, '#49b4c2', { cast: false });
  k.addBox(k.root, half * 2, 0.02, 0.44, cx, 0.14, cz, '#49b4c2', { cast: false });
  k.addCyl(k.root, 0.42, 0.48, 0.14, 10, cx, 0.19, cz, '#dcd5c5');
  k.addCyl(k.root, 0.32, 0.32, 0.04, 10, cx, 0.27, cz, '#48b8c8', { cast: false });
}

export function addCrowd(k: Kit, n = 10, zMin = -2, zMax = 4) {
  const colors = ['#d64a38', '#e8b944', '#3d7ca8', '#e8e3d8', '#6a9c57', '#9b5ba8'];
  for (let i = 0; i < n; i++) {
    const x = (hash2D(i * 3.1, 1.7) - 0.5) * 9.2;
    const z = zMin + hash2D(i * 1.9, 5.3) * (zMax - zMin);
    k.addCyl(k.root, 0.04, 0.065, 0.19, 6, x, 0.18, z, colors[i % colors.length], { cast: false });
    k.addRock(k.root, 0.045, x, 0.32, z, '#d8a17c', 0.9, 1, 0.9, i);
  }
}

export function addTreesAndPalms(k: Kit, seed = 1, palms = 3, greens = 3, zMin = -4.5, zMax = 1.2) {
  for (let i = 0; i < palms; i++) {
    const x = (i % 2 ? 1 : -1) * (4.2 + hash2D(i + seed, 2.3) * 0.9);
    const z = zMin + hash2D(i * 2.1 + seed, 3.4) * (zMax - zMin);
    addPalm(k, x, 0.08, z, 0.85);
  }
  for (let i = 0; i < greens; i++) {
    const x = (i % 2 ? -1 : 1) * (4.0 + hash2D(i + seed * 2, 6.1) * 1.0);
    const z = zMin + hash2D(i * 1.7 + seed, 8.2) * (zMax - zMin);
    L.addTree(k, x, 0.08, z, 'green', 0.75);
  }
}
