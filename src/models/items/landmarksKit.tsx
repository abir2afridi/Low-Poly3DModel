import * as THREE from 'three';
import { hash2D, varyColor, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SlabOpts {
  half?: number;
  top?: string;
  soil?: string;
  rock?: string;
  deep?: string;
  water?: string;
  waterDeep?: string;
  snow?: boolean;
  crystals?: boolean;
  undersideGlow?: boolean;
}

function octagon(half: number, c = 0.9): Array<[number, number]> {
  return [
    [-half + c, -half], [half - c, -half], [half, -half + c], [half, half - c],
    [half - c, half], [-half + c, half], [-half, half - c], [-half, -half + c],
  ];
}

function rockSides(k: Kit, half: number, colors: { soil: string; rock: string; deep: string }, yTop = 0) {
  const poly = octagon(half);
  const rows: Array<[number, number, string]> = [
    [yTop, 1.0, colors.soil],
    [yTop - 0.32, 1.015, colors.soil],
    [yTop - 0.95, 1.02, colors.rock],
    [yTop - 1.62, 0.96, colors.deep],
    [yTop - 2.2, 0.72, colors.deep],
  ];
  const pos: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const [ya, fa, ca] = rows[i];
    const [yb, fb, cb] = rows[i + 1];
    for (let e = 0; e < poly.length; e++) {
      const p0 = poly[e], p1 = poly[(e + 1) % poly.length];
      for (let s = 0; s < 3; s++) {
        const t0 = s / 3, t1 = (s + 1) / 3;
        const A = [p0[0] + (p1[0] - p0[0]) * t0, ya, p0[1] + (p1[1] - p0[1]) * t0].map((v, ix) => ix === 0 || ix === 2 ? v * fa : v);
        const B = [p0[0] + (p1[0] - p0[0]) * t1, ya, p0[1] + (p1[1] - p0[1]) * t1].map((v, ix) => ix === 0 || ix === 2 ? v * fa : v);
        const C = [p0[0] + (p1[0] - p0[0]) * t1, yb, p0[1] + (p1[1] - p0[1]) * t1].map((v, ix) => ix === 0 || ix === 2 ? v * fb : v);
        const D = [p0[0] + (p1[0] - p0[0]) * t0, yb, p0[1] + (p1[1] - p0[1]) * t0].map((v, ix) => ix === 0 || ix === 2 ? v * fb : v);
        const j = hash2D(e * 3.1 + s, i * 2.3);
        const cc = varyColor(new THREE.Color(i === 0 ? ca : cb), 0.09, j);
        k.pushTri(pos, col, A, B, C, cc);
        k.pushTri(pos, col, A, C, D, varyColor(cc, 0.05, j + 0.4));
      }
    }
  }
  for (let e = 0; e < poly.length; e++) {
    const p0 = poly[e], p1 = poly[(e + 1) % poly.length];
    k.pushTri(pos, col, [p0[0] * 0.72, yTop - 2.2, p0[1] * 0.72], [p1[0] * 0.72, yTop - 2.2, p1[1] * 0.72], [0.2, yTop - 3.0, -0.1], new THREE.Color(colors.deep));
  }
  const mesh = new THREE.Mesh(k.finishGeo(pos, col), k.vcMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  k.root.add(mesh);
  k.addShadow(0.55, half * 3.4);
  return poly;
}

function topGrid(k: Kit, half: number, y: number, color: string, accent?: string, n = 12, mat?: THREE.Material) {
  const pos: number[] = [];
  const col: number[] = [];
  const poly = octagon(half);
  const ring = (r: number): Array<[number, number, number]> =>
    poly.map(([px, pz]) => [px * r, y, pz * r]);
  for (let ri = 0; ri < n; ri++) {
    const r0 = ri / n, r1 = (ri + 1) / n;
    const inner = ring(r0), outer = ring(r1);
    for (let e = 0; e < poly.length; e++) {
      const e1 = (e + 1) % poly.length;
      const j = hash2D(e * 2.3 + ri * 0.7 + 0.7, ri * 1.9 + 1.3);
      const cc = varyColor(new THREE.Color(j > 0.82 && accent ? accent : color), 0.055, j);
      k.pushQuadUp(pos, col, inner[e], inner[e1], outer[e1], outer[e], cc);
    }
  }
  const m = new THREE.Mesh(k.finishGeo(pos, col), mat ?? k.vcMatDS);
  m.receiveShadow = true;
  k.root.add(m);
  return m;
}

export function addLandSlab(k: Kit, opts: SlabOpts = {}) {
  const H = opts.half ?? 5.8;
  rockSides(k, H, {
    soil: opts.soil ?? '#a6825b',
    rock: opts.rock ?? '#8a7b6b',
    deep: opts.deep ?? '#65564b',
  });
  topGrid(k, H, 0.04, opts.top ?? '#88ab58', opts.snow ? '#eaf2f5' : undefined);
  if (opts.undersideGlow !== false) {
    for (const [x, z, col] of [[-H * 0.55, H * 0.55, '#ffb63c'], [H * 0.55, H * 0.5, '#ffb63c'], [-H * 0.35, -H * 0.6, '#48d8c8']] as Array<[number, number, string]>) {
      F.addCrystal(k, x, -1.95, z, 0.42, col);
      k.addGlow(x, -1.8, z, 0.65, 0.3, col);
    }
  }
  return H;
}

export function addWaterSlab(k: Kit, opts: SlabOpts = {}) {
  const H = opts.half ?? 5.8;
  const poly = rockSides(k, H, {
    soil: opts.soil ?? '#9c815f',
    rock: opts.rock ?? '#7d7366',
    deep: opts.deep ?? '#5d544b',
  });
  const waterC = opts.water ?? '#2d98a8';
  // translucent water side band
  const sidePos: number[] = [];
  const sideCol: number[] = [];
  for (let e = 0; e < poly.length; e++) {
    const p0 = poly[e], p1 = poly[(e + 1) % poly.length];
    const A = [p0[0], 0.08, p0[1]], B = [p1[0], 0.08, p1[1]];
    const C = [p1[0] * 0.99, -0.85, p1[1] * 0.99], D = [p0[0] * 0.99, -0.85, p0[1] * 0.99];
    const cc = new THREE.Color(waterC);
    k.pushTri(sidePos, sideCol, A, B, C, cc);
    k.pushTri(sidePos, sideCol, A, C, D, cc.clone().multiplyScalar(0.78));
  }
  const waterSide = new THREE.Mesh(k.finishGeo(sidePos, sideCol), new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0.62, roughness: 0.18, side: THREE.DoubleSide,
  }));
  k.root.add(waterSide);
  topGrid(k, H, 0.06, waterC, opts.waterDeep ?? '#49bcc7', 16, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.22, metalness: 0.05, side: THREE.DoubleSide,
  }));
  if (opts.crystals !== false) {
    for (const [x, z, col] of [[-H * 0.55, H * 0.55, '#ffbe45'], [H * 0.55, H * 0.55, '#48d8c8'], [-H * 0.4, -H * 0.55, '#58d8e8']] as Array<[number, number, string]>) {
      F.addCrystal(k, x, -1.6, z, 0.48, col);
    }
  }
  return H;
}

export function addIslandPatch(k: Kit, x: number, y: number, z: number, rx: number, rz: number, top = '#8ab35a', rock = '#9a8568', h = 0.34) {
  k.addCyl(k.root, rx, rx * 1.04, h, 12, x, y + h / 2, z, rock, { rough: 0.94 });
  const land = k.addCyl(k.root, rx * 0.96, rx * 0.99, 0.09, 12, x, y + h + 0.02, z, top);
  land.scale.z = rz / rx;
  k.addCyl(k.root, rx * 1.04, rx * 1.04, h, 12, x, y + h / 2, z, rock, { rough: 0.94 }).scale.z = rz / rx;
  return land;
}

export function addPagoda(k: Kit, x: number, y: number, z: number, tiers = 5, baseW = 1.8, wall = '#b84532', roof = '#353b40', ry = 0, gold = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  let cy = 0;
  for (let i = 0; i < tiers; i++) {
    const w = baseW * (1 - i * 0.11);
    const h = 0.46 - i * 0.02;
    k.addBox(g, w, h, w, 0, cy + h / 2, 0, wall);
    const rw = w + 0.52 - i * 0.04;
    k.addCyl(g, rw * 0.42, rw * 0.72, 0.22, 4, 0, cy + h + 0.1, 0, roof, { ry: Math.PI / 4 });
    k.addBox(g, rw * 0.94, 0.05, rw * 0.94, 0, cy + h + 0.02, 0, roof, { cast: false });
    if (gold) k.addBox(g, w * 0.5, 0.2, 0.04, 0, cy + h * 0.5, w / 2 + 0.02, '#f6c54a', { cast: false });
    cy += h + 0.24;
  }
  k.addCyl(g, 0.04, 0.07, 0.55, 6, 0, cy + 0.25, 0, gold ? '#f4c542' : '#6b625a');
  return g;
}

export function addTorii(k: Kit, x: number, y: number, z: number, s = 1, color = '#d4462c', ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.scale.setScalar(s);
  k.root.add(g);
  for (const sx of [-1, 1]) {
    k.addCyl(g, 0.09, 0.11, 1.9, 7, sx * 0.72, 0.95, 0, color);
    k.addCyl(g, 0.13, 0.14, 0.12, 7, sx * 0.72, 0.06, 0, '#4b4340');
  }
  k.addBox(g, 2.05, 0.13, 0.22, 0, 1.9, 0, color);
  k.addBox(g, 2.22, 0.09, 0.26, 0, 2.06, 0, '#2f3336');
  k.addBox(g, 1.65, 0.12, 0.14, 0, 1.5, 0, color);
  k.addBox(g, 0.24, 0.3, 0.08, 0, 1.7, 0, '#2f3336', { cast: false });
  return g;
}

export function addArchBridge(k: Kit, ax: number, ay: number, az: number, bx: number, by: number, bz: number, width = 0.75, color = '#c74a34', arch = 0.35, rail = true) {
  const N = 10;
  const ry = Math.atan2(bx - ax, bz - az);
  const segLen = Math.hypot(bx - ax, bz - az) / N;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    const y = ay + (by - ay) * t + Math.sin(t * Math.PI) * arch;
    k.addBox(k.root, width, 0.08, segLen * 1.02, x, y, z, color, { ry });
    if (rail) {
      const nx = -(bz - az), nz = bx - ax;
      const nl = Math.hypot(nx, nz) || 1;
      for (const s of [-1, 1]) {
        k.addBox(k.root, 0.05, 0.28, segLen * 1.02, x + (nx / nl) * width * 0.48 * s, y + 0.17, z + (nz / nl) * width * 0.48 * s, color, { ry, cast: false });
      }
    }
  }
}

export function addTower(k: Kit, x: number, y: number, z: number, w: number, d: number, h: number, wall = '#949ba4', glass = '#4f6e82', spire = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  k.addBox(g, w, h, d, 0, h / 2, 0, wall);
  const floors = Math.max(2, Math.floor(h / 0.38));
  for (let i = 0; i < floors; i++) {
    const fy = 0.22 + (i / floors) * (h - 0.34);
    k.addBox(g, w + 0.03, 0.14, d + 0.03, 0, fy, 0, glass, { cast: false });
  }
  k.addBox(g, w + 0.08, 0.08, d + 0.08, 0, h + 0.03, 0, '#c9cdd2');
  if (spire > 0) {
    k.addCyl(g, 0.03, 0.11, spire, 6, 0, h + spire / 2, 0, '#aeb6bf');
  }
  return g;
}

export function addCableBridge(k: Kit, ax: number, az: number, bx: number, bz: number, deckY: number, towerH: number, color = '#d3573c', w = 0.85) {
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const ry = Math.atan2(dx, dz);
  const nx = -dz / len, nz = dx / len;
  k.addBox(k.root, w, 0.11, len, (ax + bx) / 2, deckY, (az + bz) / 2, color, { ry });
  for (const t of [0.25, 0.75]) {
    const tx = ax + dx * t, tz = az + dz * t;
    for (const s of [-1, 1]) {
      k.addBox(k.root, 0.12, towerH, 0.12, tx + nx * w * 0.55 * s, deckY + towerH / 2, tz + nz * w * 0.55 * s, color);
    }
    k.addBox(k.root, w * 1.2, 0.1, 0.12, tx, deckY + towerH * 0.85, tz, color, { ry });
    k.addBox(k.root, w * 1.2, 0.1, 0.12, tx, deckY + towerH * 0.52, tz, color, { ry });
  }
  // main cable catenary + hangers
  const seg = 16;
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg, t1 = (i + 1) / seg;
    const sag = (t: number) => Math.sin(t * Math.PI) * towerH * 0.72;
    for (const s of [-1, 1]) {
      const p0 = [ax + dx * t0 + nx * w * 0.55 * s, deckY + towerH - sag(t0), az + dz * t0 + nz * w * 0.55 * s];
      const p1 = [ax + dx * t1 + nx * w * 0.55 * s, deckY + towerH - sag(t1), az + dz * t1 + nz * w * 0.55 * s];
      k.addRod(k.root, p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.022, color, false);
      if (i % 2 === 0) {
        const hy = deckY + towerH - sag(t0);
        if (hy > deckY + 0.12) k.addRod(k.root, p0[0], deckY, p0[2], p0[0], hy, p0[2], 0.012, color, false);
      }
    }
  }
}

export type TreeKind = 'cherry' | 'maple' | 'willow' | 'bamboo' | 'green' | 'autumn' | 'snow';

export function addTree(k: Kit, x: number, y: number, z: number, kind: TreeKind, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  k.root.add(g);
  if (kind === 'bamboo') {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.4;
      const px = Math.cos(a) * 0.16, pz = Math.sin(a) * 0.16;
      const h = 1.4 + (i % 3) * 0.25;
      k.addCyl(g, 0.032, 0.04, h, 5, px, h / 2, pz, '#6a9a46');
      for (let j = 0; j < 3; j++) {
        k.addBox(g, 0.03, 0.03, 0.28, px + 0.1 * (j % 2 ? 1 : -1), h * (0.6 + j * 0.14), pz, '#7eb053', { cast: false, ry: a + j });
      }
    }
    return g;
  }
  const trunkC = kind === 'willow' ? '#6b5035' : '#6b4a32';
  k.addCyl(g, 0.055, 0.085, 0.85, 6, 0, 0.42, 0, trunkC);
  const canopyC = kind === 'cherry' ? '#f2a9c2'
    : kind === 'maple' ? '#d95736'
      : kind === 'autumn' ? '#e3a441'
        : kind === 'willow' ? '#76ab52'
          : kind === 'snow' ? '#dcebf2'
            : '#4e944a';
  if (kind === 'willow') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.addRock(g, 0.3, Math.cos(a) * 0.3, 0.92, Math.sin(a) * 0.3, canopyC, 1.2, 0.6, 1.2, a);
      for (let j = 0; j < 2; j++) {
        k.addCyl(g, 0.015, 0.025, 0.8, 4, Math.cos(a) * (0.42 + j * 0.12), 0.52, Math.sin(a) * (0.42 + j * 0.12), '#78ad56', { cast: false });
      }
    }
  } else {
    const puffs: Array<[number, number, number, number]> = [[0, 1.1, 0, 0.42], [-0.28, 0.95, 0.14, 0.3], [0.28, 0.98, -0.1, 0.32], [0.02, 1.3, 0.04, 0.26]];
    for (let i = 0; i < puffs.length; i++) {
      const [px, py, pz, r] = puffs[i];
      k.addRock(g, r, px, py, pz, i % 2 ? canopyC : new THREE.Color(canopyC).multiplyScalar(0.92).getHex(), 1.1, 0.85, 1.0, i);
    }
  }
  return g;
}

export type AnimalKind = 'bison' | 'deer' | 'camel' | 'horse';

export function addAnimal(k: Kit, x: number, y: number, z: number, kind: AnimalKind, s = 1, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.scale.setScalar(s);
  k.root.add(g);
  const bodyC = kind === 'bison' ? '#6a4c38' : kind === 'deer' ? '#b07c4e' : kind === 'camel' ? '#c99b62' : '#8c5e3c';
  const bw = kind === 'bison' ? 0.46 : 0.3;
  const bh = kind === 'bison' ? 0.34 : 0.24;
  const legH = kind === 'camel' ? 0.36 : kind === 'deer' ? 0.32 : 0.2;
  k.addBox(g, bw, bh, 0.56, 0, legH + bh / 2, 0, bodyC);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.addBox(g, 0.06, legH, 0.06, sx * bw * 0.36, legH / 2, sz * 0.2, '#5d412f');
  }
  const neckH = kind === 'camel' ? 0.32 : 0.18;
  k.addBox(g, 0.16, neckH, 0.16, 0, legH + bh + neckH * 0.35, 0.28, bodyC, { rx: kind === 'camel' ? -0.35 : -0.15 });
  k.addBox(g, 0.16, 0.15, 0.22, 0, legH + bh + neckH * 0.75, 0.4, bodyC);
  if (kind === 'bison') {
    k.addBox(g, 0.42, 0.32, 0.24, 0, legH + bh + 0.12, 0.14, '#5a3d2b');
    for (const sx of [-1, 1]) k.addCyl(g, 0.01, 0.04, 0.16, 5, sx * 0.16, legH + bh + 0.3, 0.42, '#ded4bd');
  }
  if (kind === 'deer') {
    for (const sx of [-1, 1]) k.addRod(k.root, x, y + s * (legH + bh + 0.3), z + s * 0.4, x + sx * s * 0.1, y + s * (legH + bh + 0.48), z + s * 0.36, 0.014 * s, '#7a583a', false);
  }
  return g;
}

export function addCactus(k: Kit, x: number, y: number, z: number, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  k.root.add(g);
  k.addCyl(g, 0.08, 0.1, 0.95, 7, 0, 0.47, 0, '#4c8c4a');
  for (const sx of [-1, 1]) {
    k.addCyl(g, 0.05, 0.06, 0.34, 6, sx * 0.16, 0.48, 0, '#4c8c4a', { rz: sx * 0.25 });
    k.addCyl(g, 0.05, 0.055, 0.32, 6, sx * 0.23, 0.68, 0, '#4c8c4a');
  }
  return g;
}

export function addSportsField(k: Kit, x: number, y: number, z: number, w: number, d: number, track = true) {
  if (track) {
    k.addBox(k.root, w + 0.5, 0.03, d + 0.5, x, y + 0.01, z, '#bc5b45', { cast: false });
  }
  k.addBox(k.root, w, 0.04, d, x, y + 0.03, z, '#5aa84f', { cast: false });
  k.addBox(k.root, 0.03, 0.01, d * 0.76, x, y + 0.056, z, '#e9efe2', { cast: false });
  k.addCyl(k.root, d * 0.13, d * 0.13, 0.012, 14, x, y + 0.058, z, '#5aa84f', { cast: false });
  for (const sz of [-1, 1]) k.addBox(k.root, w * 0.38, 0.012, 0.03, x, y + 0.056, z + sz * d * 0.38, '#e9efe2', { cast: false });
}

export function addCampusBlock(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, wall = '#a95b3c', glass = '#4c6f82', greenRoof = true, solar = false, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  k.addBox(g, w, h, d, 0, h / 2, 0, wall);
  const floors = Math.max(2, Math.floor(h / 0.42));
  for (let i = 0; i < floors; i++) {
    const fy = 0.25 + (i / floors) * (h - 0.35);
    k.addBox(g, w + 0.03, 0.16, d + 0.03, 0, fy, 0, glass, { cast: false });
  }
  k.addBox(g, w + 0.12, 0.07, d + 0.12, 0, h + 0.03, 0, '#c8cdd2');
  if (greenRoof) {
    k.addBox(g, w * 0.84, 0.05, d * 0.82, 0, h + 0.09, 0, '#64a552', { cast: false });
    for (const [px, pz] of [[-w * 0.25, -d * 0.2], [w * 0.22, d * 0.18]]) k.addRock(g, 0.12, px, h + 0.18, pz, '#4e944a', 1.1, 0.6, 1.1, px * 4);
  }
  if (solar) k.addBox(g, w * 0.35, 0.03, d * 0.35, w * 0.2, h + 0.13, -d * 0.18, '#2f4f73', { cast: false, rx: 0.12 });
  return g;
}

export function addLamp(k: Kit, x: number, y: number, z: number, h = 0.8) {
  k.addCyl(k.root, 0.02, 0.025, h, 5, x, y + h / 2, z, '#4b4b4a', { cast: false });
  k.addBox(k.root, 0.14, 0.09, 0.14, x, y + h + 0.02, z, k.glassMat, { cast: false });
}

export function addWaterwheel(k: Kit, x: number, y: number, z: number, r = 0.42, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  const wheel = k.addCyl(g, r, r, 0.09, 10, 0, 0, 0, '#9a6c40', { rx: Math.PI / 2 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.addBox(g, 0.06, r * 1.9, 0.13, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, 0, '#b58452', { rz: -a + Math.PI / 2 });
  }
  k.ticks.push(({ t }) => { wheel.rotation.z = -t * 0.65; });
  return g;
}

export function addGiantTree(k: Kit, x: number, y: number, z: number, s = 1, treehouse = true) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  k.root.add(g);
  // flared gnarled trunk + roots
  k.addCyl(g, 0.5, 0.95, 2.6, 8, 0, 1.3, 0, '#7c5436');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.addRod(g, Math.cos(a) * 0.45, 0.75, Math.sin(a) * 0.45, Math.cos(a) * 1.15, 0.08, Math.sin(a) * 1.15, 0.14, '#6c492f');
  }
  for (const [bx, by, bz, tx, ty, tz] of [[-0.3, 2.0, 0, -1.2, 2.9, 0.3], [0.3, 2.2, 0, 1.25, 3.0, -0.2], [0, 2.4, -0.3, 0.2, 3.2, -1.2]] as Array<[number, number, number, number, number, number]>) {
    k.addRod(g, bx, by, bz, tx, ty, tz, 0.16, '#7c5436');
  }
  // canopy puffs
  for (const [px, py, pz, r, c] of [[0, 3.6, 0, 1.25, '#4f9148'], [-1.1, 3.25, 0.3, 0.85, '#5ba052'], [1.1, 3.35, -0.2, 0.9, '#4b8b46'], [0.1, 4.15, 0.1, 0.8, '#63aa58'], [-0.3, 3.3, -1.0, 0.8, '#4e9349']] as Array<[number, number, number, number, string]>) {
    k.addRock(g, r, px, py, pz, c, 1.2, 0.85, 1.1, px * 3);
  }
  if (treehouse) {
    k.addBox(g, 1.5, 0.1, 1.35, 0, 1.85, 0.35, '#8c623e');
    k.addBox(g, 1.2, 0.85, 1.05, 0, 2.32, 0.35, '#b98d5c');
    k.addCyl(g, 0.03, 0.95, 0.48, 4, 0, 2.98, 0.35, '#6b4b34', { ry: Math.PI / 4 });
    k.addBox(g, 0.3, 0.3, 0.06, 0, 2.35, 0.9, k.glassMat, { cast: false });
    for (const sx of [-0.6, 0.6]) k.addRod(g, sx, 1.85, 0.95, sx, 2.85, 0.95, 0.02, '#6b4729', false);
  }
  return g;
}
