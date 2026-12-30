import * as THREE from 'three';
import {
  hash2D, mixC, varyColor, type DioramaProps, type Kit,
} from './dioramaKit';

export type { DioramaProps };

export interface FloatingBaseOpts {
  half?: number;
  top?: string;
  topAccent?: string;
  soil?: string;
  rock?: string;
  deep?: string;
  snow?: boolean;
  waterfalls?: Array<[number, number, number, number]>; // [x, z, width, height]
  roots?: boolean;
  clouds?: boolean;
  underside?: number;
  crystals?: boolean;
}

export function addFloatingBase(k: Kit, opts: FloatingBaseOpts = {}) {
  const H = opts.half ?? 5.8;
  const c = 1.0;
  const poly: Array<[number, number]> = [
    [-H + c, -H], [H - c, -H], [H, -H + c], [H, H - c],
    [H - c, H], [-H + c, H], [-H, H - c], [-H, -H + c],
  ];
  const topC = opts.top ?? '#7ea852';
  const soilC = opts.soil ?? '#9c7754';
  const rockC = opts.rock ?? '#7c7368';
  const deepC = opts.deep ?? '#5a5148';
  const bottomY = -(opts.underside ?? 2.95);

  const pos: number[] = [];
  const col: number[] = [];
  const rows: Array<[number, number, string, string]> = [
    [0.0, 1.0, topC, topC],
    [-0.26, 1.015, opts.snow ? '#e6eff5' : soilC, opts.snow ? '#dce8f0' : soilC],
    [-0.78, 1.02, soilC, rockC],
    [-1.45, 0.96, rockC, deepC],
    [-2.15, 0.74, deepC, deepC],
  ];
  for (let i = 0; i < rows.length - 1; i++) {
    const [ya, fa, ca, cb] = rows[i];
    const [yb, fb, cc, cd] = rows[i + 1];
    for (let e = 0; e < poly.length; e++) {
      const p0 = poly[e];
      const p1 = poly[(e + 1) % poly.length];
      for (let s = 0; s < 4; s++) {
        const t0 = s / 4, t1 = (s + 1) / 4;
        const ax = p0[0] + (p1[0] - p0[0]) * t0;
        const az = p0[1] + (p1[1] - p0[1]) * t0;
        const bx = p0[0] + (p1[0] - p0[0]) * t1;
        const bz = p0[1] + (p1[1] - p0[1]) * t1;
        const j = hash2D(e * 3.7 + s * 1.9, i * 2.3 + 0.4);
        const cA = varyColor(new THREE.Color(i === 0 ? ca : cc), 0.09, j);
        const cB = varyColor(new THREE.Color(i <= 1 ? cb : cd), 0.09, hash2D(e * 2.1 + s, i + 3));
        k.pushTri(pos, col, [ax * fa, ya, az * fa], [bx * fa, ya, bz * fa], [bx * fb, yb, bz * fb], cA);
        k.pushTri(pos, col, [ax * fa, ya, az * fa], [bx * fb, yb, bz * fb], [ax * fb, yb, az * fb], cB);
      }
    }
  }
  // tapered rocky underside to a jagged point
  for (let e = 0; e < poly.length; e++) {
    const p0 = poly[e];
    const p1 = poly[(e + 1) % poly.length];
    const j = hash2D(e * 2.3, 5.7);
    const cc = varyColor(new THREE.Color(deepC), 0.07, j);
    k.pushTri(pos, col, [p0[0] * 0.74, -2.15, p0[1] * 0.74], [p1[0] * 0.74, -2.15, p1[1] * 0.74], [0.15, bottomY, -0.1], cc);
    k.pushTri(pos, col, [p1[0] * 0.74, -2.15, p1[1] * 0.74], [0.15, bottomY, -0.1], [p0[0] * 0.74, -2.15, p0[1] * 0.74], cc);
  }
  const side = new THREE.Mesh(k.finishGeo(pos, col), k.vcMat);
  side.castShadow = true;
  side.receiveShadow = true;
  k.root.add(side);

  // faceted top surface
  const tPos: number[] = [];
  const tCol: number[] = [];
  const N = 14;
  const grid: number[][] = [];
  for (let iz = 0; iz <= N; iz++) {
    for (let ix = 0; ix <= N; ix++) {
      const x = -H + (2 * H * ix) / N;
      const z = -H + (2 * H * iz) / N;
      const j = hash2D(ix * 1.7, iz * 2.3);
      const y = 0.03 + 0.06 * Math.sin(x * 0.9) * Math.cos(z * 0.8) * (opts.snow ? 0.5 : 1);
      grid.push([x, y, z]);
    }
  }
  const idx = (ix: number, iz: number) => grid[iz * (N + 1) + ix];
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const j = hash2D(ix * 2.1 + 0.7, iz * 1.9 + 3.1);
      const base = new THREE.Color(j > 0.78 && opts.topAccent ? opts.topAccent : topC);
      const cc = varyColor(base, 0.06, j);
      k.pushQuadUp(tPos, tCol, idx(ix, iz), idx(ix + 1, iz), idx(ix + 1, iz + 1), idx(ix, iz + 1), cc);
    }
  }
  k.root.add(new THREE.Mesh(k.finishGeo(tPos, tCol), k.vcMatDS));
  k.addShadow(0.55, 20);

  // hanging roots under the rim
  if (opts.roots !== false) {
    for (let i = 0; i < 10; i++) {
      const e = i % poly.length;
      const t = 0.25 + ((i * 0.37) % 0.6);
      const p0 = poly[e];
      const p1 = poly[(e + 1) % poly.length];
      const x = (p0[0] + (p1[0] - p0[0]) * t) * 0.94;
      const z = (p0[1] + (p1[1] - p0[1]) * t) * 0.94;
      const len = 0.55 + hash2D(i, 7.7) * 0.85;
      k.addRod(k.root, x, -0.9, z, x + 0.18, -0.9 - len, z + 0.12, 0.035, '#5e422e');
    }
  }
  // embedded rock chunks / glowing crystals on underside
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const R = H * 0.68;
    k.addRock(k.root, 0.22 + hash2D(i, 2.2) * 0.16, Math.cos(a) * R, -1.7 - hash2D(i, 3.3) * 0.55, Math.sin(a) * R, rockC, 1.2, 0.8, 1.0, a);
  }
  if (opts.crystals) {
    for (const [x, y, z, col] of [[-3.2, -1.7, 3.4, '#a95be8'], [3.0, -2.0, 2.6, '#4cd8e8'], [-1.8, -2.4, 0.8, '#b967f0'], [2.2, -1.6, -3.0, '#58d8e6']] as Array<[number, number, number, string]>) {
      addCrystal(k, x, y, z, 0.55, col);
    }
  }
  if (opts.clouds !== false) {
    addCloud(k, -H - 0.9, -1.35, 2.5, 0.85);
    addCloud(k, H + 0.9, -1.5, 1.4, 0.75);
    addCloud(k, 1.2, -2.5, H + 0.8, 0.6);
  }
  if (opts.waterfalls) {
    for (const [x, z, w, h] of opts.waterfalls) addWaterfall(k, x, 0.04, z, w, h);
  }
  return { H, poly };
}

export function addCloud(k: Kit, x: number, y: number, z: number, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  k.root.add(g);
  for (const [px, py, pz, r] of [[0, 0, 0, 0.42], [-0.36, -0.06, 0.1, 0.3], [0.36, -0.04, -0.05, 0.32], [0.05, 0.18, 0.08, 0.28]]) {
    k.addRock(g, r, px, py, pz, '#eef3f7', 1.15, 0.72, 1.0, px * 3);
  }
  return g;
}

export function addWaterfall(k: Kit, x: number, yTop: number, z: number, w = 0.7, h = 2.1, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, yTop, z);
  g.rotation.y = ry;
  k.root.add(g);
  const p: number[] = [];
  const c: number[] = [];
  for (let i = 0; i < 8; i++) {
    const ya = -(i / 8) * h;
    const yb = -((i + 1) / 8) * h;
    const cc = i % 2 ? new THREE.Color('#dcf5f7') : new THREE.Color('#6ec8d8');
    k.pushQuadUp(p, c, [-w / 2, ya, 0], [w / 2, ya, 0], [w / 2, yb, 0.12], [-w / 2, yb, 0.12], cc);
  }
  const m = new THREE.Mesh(k.finishGeo(p, c), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.88, side: THREE.DoubleSide, roughness: 0.18 }));
  g.add(m);
  addCloud(k, 0, -h - 0.05, 0.15, w * 0.55);
  return g;
}

export function addRopeBridge(k: Kit, ax: number, ay: number, az: number, bx: number, by: number, bz: number, width = 0.75, color = '#a57442') {
  const N = 12;
  const sag = 0.28;
  const point = (t: number, sx: number) => {
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    const y = ay + (by - ay) * t - Math.sin(t * Math.PI) * sag;
    let tx = bx - ax, tz = bz - az;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l; tz /= l;
    return [x - tz * width * 0.5 * sx, y, z + tx * width * 0.5 * sx];
  };
  for (let i = 0; i < N; i++) {
    const a = point(i / N, 0);
    const b = point((i + 1) / N, 0);
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const ang = Math.atan2(b[0] - a[0], b[2] - a[2]);
    k.addBox(k.root, width, 0.05, len * 0.96, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, i % 2 ? color : '#b88452', { ry: ang });
    for (const sx of [-1, 1]) {
      const p0 = point(i / N, sx);
      const p1 = point((i + 1) / N, sx);
      k.addRod(k.root, p0[0], p0[1] + 0.42, p0[2], p1[0], p1[1] + 0.42, p1[2], 0.018, '#6b4729', false);
      if (i % 3 === 0) k.addRod(k.root, p0[0], p0[1], p0[2], p0[0], p0[1] + 0.42, p0[2], 0.025, '#6b4729', false);
    }
  }
  for (const [x, y, z] of [[ax, ay, az], [bx, by, bz]]) {
    for (const sx of [-1, 1]) {
      const p = [x, y, z];
      k.addBox(k.root, 0.08, 0.7, 0.08, p[0] + sx * width * 0.5, p[1] + 0.35, p[2], '#6b4729');
    }
  }
}

export function addCrystal(k: Kit, x: number, y: number, z: number, h: number, color: string) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  k.root.add(g);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, h * 0.28, h, 5), k.mat(color, 0.3, 0.5));
  body.position.y = h / 2;
  body.castShadow = true;
  g.add(body);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(h * 0.28, h * 0.42, 5), k.mat(color, 0.3, 0.55));
  tip.position.y = h + h * 0.2;
  g.add(tip);
  return g;
}

export function addPool(k: Kit, x: number, y: number, z: number, rx: number, rz: number, color = '#48b9c6', rim = '#9aa08f') {
  k.addCyl(k.root, rx + 0.16, rx + 0.16, 0.06, 14, x, y - 0.02, z, rim, { rough: 0.92 });
  const water = k.addCyl(k.root, rx, rx, 0.05, 14, x, y + 0.03, z, color, { rough: 0.16 });
  water.scale.z = rz / rx;
  return water;
}

export function addWindmill(k: Kit, x: number, y: number, z: number, h: number, sail = '#efe6d0', tower = '#9c7a55', ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  k.addCyl(g, 0.24, 0.52, h, 8, 0, h / 2, 0, tower);
  k.addCyl(g, 0.3, 0.3, 0.28, 8, 0, h, 0, '#6b4c34');
  k.addCyl(g, 0.08, 0.1, 0.3, 6, 0, h + 0.24, 0, '#6b4c34');
  const sails = new THREE.Group();
  sails.position.set(0, h + 0.02, 0.35);
  g.add(sails);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 4) * Math.PI * 2;
    sails.add(arm);
    k.addBox(arm, 0.07, h * 0.68, 0.06, 0, h * 0.34, 0, '#7c5634', { cast: false });
    k.addBox(arm, 0.26, h * 0.48, 0.03, 0.16, h * 0.4, 0.03, sail, { cast: false });
  }
  k.ticks.push(({ t }) => { sails.rotation.z = -t * 0.55; });
  return g;
}

export function addLantern(k: Kit, parent: THREE.Object3D, x: number, y: number, z: number, s = 1) {
  k.addBox(parent, 0.03, 0.24 * s, 0.03, x, y + 0.18 * s, z, '#4a4238', { cast: false });
  k.addCyl(parent, 0.09 * s, 0.09 * s, 0.18 * s, 6, x, y, z, k.glassMat);
  k.addBox(parent, 0.11 * s, 0.03, 0.11 * s, x, y - 0.11 * s, z, '#4a4238', { cast: false });
}

export function addBoat(k: Kit, x: number, y: number, z: number, ry = 0, hull = '#a57442', s = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.scale.setScalar(s);
  k.root.add(g);
  k.addBox(g, 0.5, 0.2, 1.15, 0, 0.04, 0, hull);
  k.addBox(g, 0.42, 0.05, 0.95, 0, 0.12, 0.05, '#6b4729', { cast: false });
  k.addBox(g, 0.42, 0.05, 0.24, 0, 0.14, -0.38, '#b88452', { cast: false });
  k.addBox(g, 0.42, 0.05, 0.24, 0, 0.14, 0.38, '#b88452', { cast: false });
  k.ticks.push(({ t }) => {
    g.position.y = y + Math.sin(t * 1.4 + x) * 0.02;
    g.rotation.z = Math.sin(t * 1.1 + z) * 0.03;
  });
  return g;
}

export function addBarrelCrate(k: Kit, x: number, y: number, z: number, crate = false) {
  if (crate) {
    k.addBox(k.root, 0.34, 0.3, 0.32, x, y + 0.15, z, '#b5834e');
    k.addBox(k.root, 0.36, 0.04, 0.34, x, y + 0.15, z, '#8a6238', { cast: false });
  } else {
    k.addCyl(k.root, 0.13, 0.15, 0.3, 7, x, y + 0.15, z, '#9a6c40');
    k.addCyl(k.root, 0.145, 0.145, 0.04, 7, x, y + 0.24, z, '#5e4028', { cast: false });
  }
}

export function addFence(k: Kit, ax: number, az: number, bx: number, bz: number, y = 0.05, color = '#a57442') {
  const len = Math.hypot(bx - ax, bz - az);
  const ry = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
  k.addBox(k.root, 0.05, 0.05, len, (ax + bx) / 2, y + 0.34, (az + bz) / 2, color, { ry, cast: false });
  const n = Math.max(2, Math.round(len / 0.45));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    k.addBox(k.root, 0.05, 0.4, 0.05, ax + (bx - ax) * t, y + 0.2, az + (bz - az) * t, color, { cast: false });
  }
}

export function addStairRun(k: Kit, ax: number, ay: number, az: number, bx: number, by: number, bz: number, steps = 8, width = 0.65, color = '#a8a095') {
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    k.addBox(k.root, width, 0.1, Math.hypot(bx - ax, bz - az) / steps * 0.96,
      ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t,
      i % 2 ? color : new THREE.Color(color).multiplyScalar(0.9).getHex(),
      { ry: Math.atan2(bx - ax, bz - az) });
  }
}

export function addMarketStall(k: Kit, x: number, y: number, z: number, awning = '#d65a40', ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  for (const sx of [-0.55, 0.55]) for (const sz of [-0.35, 0.35]) {
    k.addBox(g, 0.05, 0.95, 0.05, sx, 0.48, sz, '#8a5f37');
  }
  k.addBox(g, 1.35, 0.06, 0.95, 0, 0.98, 0, awning, { rx: 0.18 });
  k.addBox(g, 1.15, 0.08, 0.6, 0, 0.52, 0, '#b5834e');
  for (const px of [-0.3, 0, 0.3]) k.addBox(g, 0.2, 0.12, 0.18, px, 0.62, 0, '#e0b24f', { cast: false });
  return g;
}

export function addCampfire(k: Kit, x: number, y: number, z: number, s = 1) {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    k.addRock(k.root, 0.1 * s, x + Math.cos(a) * 0.36 * s, y + 0.08 * s, z + Math.sin(a) * 0.36 * s, '#9c9a93');
  }
  k.addCyl(k.root, 0.02 * s, 0.16 * s, 0.34 * s, 6, x, y + 0.2 * s, z, '#ff9b2c', { emissive: 0.45 });
  k.addGlow(x, y + 0.3 * s, z, 0.8 * s, 0.35);
}

export function addRoundBase(k: Kit, opts: FloatingBaseOpts = {}) {
  const R = opts.half ?? 5.7;
  const SEG = 28;
  const topC = opts.top ?? '#84ac56';
  const soilC = opts.soil ?? '#a47c55';
  const rockC = opts.rock ?? '#7a7168';
  const deepC = opts.deep ?? '#5a514a';
  const bottomY = -(opts.underside ?? 2.9);
  const pos: number[] = [];
  const col: number[] = [];
  const rows: Array<[number, number, string, string]> = [
    [0.0, 1.0, topC, topC],
    [-0.25, 1.015, opts.snow ? '#e6eff5' : soilC, opts.snow ? '#dce8f0' : soilC],
    [-0.72, 1.02, soilC, rockC],
    [-1.32, 0.95, rockC, deepC],
    [-1.95, 0.72, deepC, deepC],
  ];
  for (let i = 0; i < rows.length - 1; i++) {
    const [ya, fa, ca, cb] = rows[i];
    const [yb, fb, cc, cd] = rows[i + 1];
    for (let e = 0; e < SEG; e++) {
      const a0 = (e / SEG) * Math.PI * 2;
      const a1 = ((e + 1) / SEG) * Math.PI * 2;
      const j = hash2D(e * 2.3 + i * 1.7, i * 3.1);
      const cA = varyColor(new THREE.Color(i === 0 ? ca : cc), 0.07, j);
      const cB = varyColor(new THREE.Color(i <= 1 ? cb : cd), 0.07, j + 0.4);
      const A = [Math.cos(a0) * R * fa, ya, Math.sin(a0) * R * fa];
      const B = [Math.cos(a1) * R * fa, ya, Math.sin(a1) * R * fa];
      const Cc = [Math.cos(a1) * R * fb, yb, Math.sin(a1) * R * fb];
      const D = [Math.cos(a0) * R * fb, yb, Math.sin(a0) * R * fb];
      k.pushTri(pos, col, A, B, Cc, cA);
      k.pushTri(pos, col, A, Cc, D, cB);
    }
  }
  for (let e = 0; e < SEG; e++) {
    const a0 = (e / SEG) * Math.PI * 2;
    const a1 = ((e + 1) / SEG) * Math.PI * 2;
    k.pushTri(pos, col, [Math.cos(a0) * R * 0.72, -1.95, Math.sin(a0) * R * 0.72], [Math.cos(a1) * R * 0.72, -1.95, Math.sin(a1) * R * 0.72], [0.12, bottomY, -0.1], new THREE.Color(deepC));
  }
  const side = new THREE.Mesh(k.finishGeo(pos, col), k.vcMat);
  side.castShadow = true; side.receiveShadow = true; k.root.add(side);
  // faceted top disk
  const tPos: number[] = [];
  const tCol: number[] = [];
  const NR = 6;
  for (let r = 0; r < NR; r++) {
    for (let e = 0; e < SEG; e++) {
      const a0 = (e / SEG) * Math.PI * 2;
      const a1 = ((e + 1) / SEG) * Math.PI * 2;
      const r0 = (r / NR) * R;
      const r1 = ((r + 1) / NR) * R;
      const j = hash2D(r * 2.1 + 0.3, e * 1.7);
      const cc = varyColor(new THREE.Color(j > 0.8 && opts.topAccent ? opts.topAccent : topC), 0.055, j);
      k.pushQuadUp(tPos, tCol,
        [Math.cos(a0) * r0, 0.03, Math.sin(a0) * r0],
        [Math.cos(a1) * r0, 0.03, Math.sin(a1) * r0],
        [Math.cos(a1) * r1, 0.03, Math.sin(a1) * r1],
        [Math.cos(a0) * r1, 0.03, Math.sin(a0) * r1], cc);
    }
  }
  k.root.add(new THREE.Mesh(k.finishGeo(tPos, tCol), k.vcMatDS));
  k.addShadow(0.55, 20);
  if (opts.roots !== false) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2;
      const len = 0.5 + hash2D(i, 7.1) * 0.8;
      k.addRod(k.root, Math.cos(a) * R * 0.94, -0.85, Math.sin(a) * R * 0.94, Math.cos(a) * R * 0.9 + 0.12, -0.85 - len, Math.sin(a) * R * 0.9, 0.03, '#5e422e');
    }
  }
  if (opts.waterfalls) {
    for (const [x, z, w, h] of opts.waterfalls) {
      const a = Math.atan2(z, x);
      addWaterfall(k, Math.cos(a) * R * 0.99, 0.04, Math.sin(a) * R * 0.99, w, h, -a - Math.PI / 2);
    }
  }
  if (opts.clouds !== false) {
    addCloud(k, -R - 0.5, -1.25, 2.3, 0.8);
    addCloud(k, R + 0.5, -1.35, 1.6, 0.75);
    addCloud(k, 0.8, -2.3, R + 0.4, 0.6);
  }
  return { R };
}
