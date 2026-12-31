import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, addPalm, addPuff, hash2D, useDiorama, type DioramaProps, type Kit,
} from './dioramaKit';

export interface PirateSkullCoveProps extends DioramaProps {}

const H = 6.0;
const RC = 0.28;
const WY = 0.0;
const sm = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// water polygon (top view, x right, z toward viewer) — interior = sea
// a left cove lobe, a sand tongue that carries the beached ship, and a wide bay opening to
// the front-right face that narrows into the inner lagoon below the tavern
const WATER: Array<[number, number]> = [
  // left lobe: back edge, then down to the front edge along the sand tongue
  [-6.1, 2.95], [-4.6, 3.15], [-3.5, 3.55], [-2.85, 4.05], [-2.75, 4.9], [-2.7, 6.1],
  // tongue right side, then up along the ship beach to the big bay
  [-1.6, 6.1], [-1.45, 5.3], [-0.95, 4.8], [-0.25, 4.45], [0.55, 4.15], [1.2, 3.75],
  // bay / lagoon left shore going back
  [1.35, 3.0], [1.3, 2.2], [1.15, 1.4], [1.0, 0.6], [0.9, -0.2], [0.95, -0.95], [1.35, -1.4],
  // lagoon head
  [1.95, -1.6], [2.5, -1.5],
  // right shore going toward the viewer
  [3.3, -1.2], [3.9, -0.85], [4.1, -0.3], [4.3, 0.5], [4.55, 1.4], [5.0, 2.3], [5.6, 2.95], [6.1, 3.35],
  // block edges (front-right face, front edge, left edge)
  [6.1, 6.1], [-6.1, 6.1],
];

const inPoly = (x: number, z: number) => {
  let c = false;
  for (let i = 0, j = WATER.length - 1; i < WATER.length; j = i++) {
    const xi = WATER[i][0], zi = WATER[i][1], xj = WATER[j][0], zj = WATER[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)) c = !c;
  }
  return c;
};
const distPoly = (x: number, z: number) => {
  let d = 1e9;
  for (let i = 0, j = WATER.length - 1; i < WATER.length; j = i++) {
    const ax = WATER[j][0], az = WATER[j][1], bx = WATER[i][0], bz = WATER[i][1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return d;
};
// distance to the real shoreline (block-edge segments ignored) — drives water depth + foam
const distShore = (x: number, z: number) => {
  let d = 1e9;
  for (let i = 0, j = WATER.length - 1; i < WATER.length; j = i++) {
    const ax = WATER[j][0], az = WATER[j][1], bx = WATER[i][0], bz = WATER[i][1];
    if (Math.abs(ax) > 6.0 || Math.abs(az) > 6.0 || Math.abs(bx) > 6.0 || Math.abs(bz) > 6.0) continue;
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return d;
};
const sdf = (x: number, z: number) => {
  const qx = Math.abs(x) - (H - RC), qz = Math.abs(z) - (H - RC);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - RC;
};

function buildPirateCove(k: Kit) {
  const col = (hex: string) => new THREE.Color(hex);

  // ------------------------------------------------------------------
  // terrain functions
  // ------------------------------------------------------------------
  const landH = (x: number, z: number) => {
    let h = 0.14 + 0.26 * sm((1.2 - z) / 2.6);
    // lower shelf + right plateau
    const sh = 0.80 * sm((-1.15 - z) / 0.85) * sm((x + 0.5) / 0.8)
      * (1 - 0.30 * sm((x - 4.0) / 1.2)) * (1 - 0.72 * sm((x - 4.9) / 0.9)) * (1 - 0.30 * sm((-4.2 - z) / 1.5));
    h = Math.max(h, sh);
    // upper terrace
    const terr = 2.0 * sm((-1.72 - z) / 0.62) * sm((x + 2.6) / 0.8) * sm((3.85 - x) / 0.7);
    h = Math.max(h, terr);
    // pond mound (source of the waterfall)
    h = Math.max(h, 2.62 * sm((1.5 - Math.hypot((x + 1.0) * 0.9, (z + 2.55) * 1.3)) / 0.7));
    // waterfall towers flanking the fall
    const dL = Math.hypot(x + 1.52, (z + 1.95) * 1.0);
    const dR = Math.hypot(x - 0.30, (z + 1.98) * 1.0);
    h = Math.max(h, 2.5 * sm((0.62 - dL) / 0.22), 2.66 * sm((0.62 - dR) / 0.22));
    // pond basin behind the lip
    const du = Math.hypot((x + 0.92) * 0.95, (z + 2.45) * 1.45);
    h = mix(h, Math.min(h, 2.42), sm((0.66 - du) / 0.2));
    // stream channel from the pond to the lip
    h = mix(h, Math.min(h, 2.44), sm((0.30 - Math.abs(x + 0.62)) / 0.08) * sm((z + 2.12) / 0.08) * sm((-1.90 - z) / 0.06));
    // fall notch: open slot through the terrace edge
    const notch = sm((0.40 - Math.abs(x + 0.62)) / 0.10) * sm((z + 2.16) / 0.08) * sm((-1.36 - z) / 0.10);
    h = mix(h, Math.min(h, 0.86), notch);
    // pool at the fall base
    const dp = Math.hypot((x + 0.62) * 0.95, (z + 1.55) * 0.85);
    h = mix(h, Math.min(h, 0.6), sm((0.74 - dp) / 0.24));
    // skull cliff (broad rock plateau on the left)
    h = Math.max(h, 2.32 * sm((1.0 - Math.hypot((x + 3.9) / 2.3, (z + 0.35) / 1.62)) / 0.26));
    // tree hill
    h = Math.max(h, 2.55 * sm((2.3 - Math.hypot(x + 2.7, z + 5.0)) / 1.2));
    // beach slopes into the water along the real shoreline
    if (!inPoly(x, z)) {
      const dw = distShore(x, z);
      h = mix(-0.05, h, sm(dw / 0.3));
    }
    return h;
  };
  const seabed = (x: number, z: number) => {
    const d = distShore(x, z);
    return WY - 0.04 - 0.98 * sm(d / 1.5);
  };
  const surf = (x: number, z: number) => (inPoly(x, z) ? seabed(x, z) : landH(x, z));
  const bottomY = (x: number, z: number) =>
    -1.44 - 0.26 * sm((2.0 - x) / 6.0) - 0.08 * sm((-2.0 - z) / 4.0);

  // ------------------------------------------------------------------
  // 1. top surface (land + seabed) vertex-coloured grid
  // ------------------------------------------------------------------
  {
    const pos: number[] = [], cols: number[] = [];
    const STEP = 0.09;
    const n = Math.round((2 * H) / STEP);
    const cSand = [col('#eccb8e'), col('#e2c083'), col('#f2d29a')];
    const cWet = col('#c39c62');
    const cGrass = [col('#7fa444'), col('#6f9038'), col('#8eb04e'), col('#5f8532')];
    const cDry = col('#b0b26a');
    const cRock = [col('#948875'), col('#827665'), col('#a2967f'), col('#776c5d')];
    const cSea = [col('#dcc28c'), col('#d0b47e'), col('#e4cb96')];
    const cCoralBed = col('#b3b089');
    const Hh = (x: number, z: number) => surf(x, z);
    const grid: number[][] = [];
    for (let iz = 0; iz <= n; iz++) {
      grid.push([]);
      for (let ix = 0; ix <= n; ix++) grid[iz].push(Hh(-H + ix * STEP, -H + iz * STEP));
    }
    for (let iz = 0; iz < n; iz++) {
      for (let ix = 0; ix < n; ix++) {
        const x0 = -H + ix * STEP, x1 = x0 + STEP, z0 = -H + iz * STEP, z1 = z0 + STEP;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (sdf(cx, cz) > 0.02) continue;
        const h00 = grid[iz][ix], h10 = grid[iz][ix + 1], h01 = grid[iz + 1][ix], h11 = grid[iz + 1][ix + 1];
        const j = hash2D(ix * 1.37, iz * 2.11);
        const j2 = hash2D(ix * 0.71 + 3.3, iz * 1.93 + 1.7);
        let c: THREE.Color;
        if (inPoly(cx, cz)) {
          const d = distPoly(cx, cz);
          c = cSea[Math.floor(j * 3)].clone();
          c.lerp(cCoralBed, sm((d - 0.6) / 1.3) * 0.5 * j2);
          c.multiplyScalar(0.93 + 0.1 * j2);
        } else {
          const h = (h00 + h10 + h01 + h11) / 4;
          const gx = (h10 - h00) / STEP, gz = (h01 - h00) / STEP;
          const slope = Math.hypot(gx, gz);
          const wet = inPoly(cx + 0.1, cz) || inPoly(cx, cz + 0.1) || inPoly(cx - 0.1, cz) || inPoly(cx, cz - 0.1);
          if (h < 0.62 && slope < 0.5) {
            c = cSand[Math.floor(j * 3)].clone();
            if (wet) c.lerp(cWet, 0.5);
            c.multiplyScalar(0.95 + 0.08 * j2);
          } else {
            c = cGrass[Math.floor(j * 4)].clone();
            c.lerp(cDry, 0.35 * sm((j2 - 0.45) / 0.4));
            const rk = sm((slope - 0.42) / 0.35);
            if (rk > 0) {
              const steep = slope > 0.85;
              const jr = steep ? hash2D(Math.floor(cx * 1.4) + 7.7, Math.floor(cz * 1.4) + 3.1) : j;
              const jr2 = steep ? hash2D(Math.floor(cx * 1.4) + 2.2, Math.floor(cz * 1.4) + 5.9) : j2;
              c.lerp(cRock[Math.floor(jr * 4)], rk * (0.68 + 0.3 * jr2));
              if (h < 2.1 && jr2 > 0.74) c.lerp(cGrass[Math.floor(jr * 4)], 0.32 * rk);
              c.multiplyScalar(0.92 + 0.13 * jr2);
            }
            if (h > 2.25) c.lerp(cRock[Math.floor(j2 * 4)], 0.3);
            c.multiplyScalar(0.93 + 0.12 * j2);
          }
        }
        k.pushQuadUp(pos, cols,
          [x0, h00, z0], [x1, h10, z0], [x1, h11, z1], [x0, h01, z1], c);
      }
    }
    const mesh = new THREE.Mesh(k.finishGeo(pos, cols), k.vcMat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    k.root.add(mesh);
  }

  // ------------------------------------------------------------------
  // 2. translucent water surface
  // ------------------------------------------------------------------
  {
    const pos: number[] = [], cols: number[] = [];
    const STEP = 0.1;
    const n = Math.round((2 * H) / STEP);
    const cShore = col('#a2ece2'), cMid = col('#55cdd2'), cDeep = col('#25a6bc'), cDeep2 = col('#1a8ea8');
    const cFoam = col('#eafcf9');
    for (let iz = 0; iz < n; iz++) {
      for (let ix = 0; ix < n; ix++) {
        const x0 = -H + ix * STEP, x1 = x0 + STEP, z0 = -H + iz * STEP, z1 = z0 + STEP;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (!inPoly(cx, cz) || sdf(cx, cz) > 0.02) continue;
        const d = distShore(cx, cz);
        const depth = WY - seabed(cx, cz);
        const j = hash2D(ix * 1.7, iz * 2.3);
        let c: THREE.Color;
        if (d < 0.1) {
          c = cFoam.clone();
        } else {
          c = cShore.clone().lerp(cMid, sm(d / 0.45));
          c.lerp(cDeep, sm((depth - 0.28) / 0.55) * 0.92);
          c.lerp(cDeep2, sm((depth - 0.78) / 0.25) * 0.5);
          c.multiplyScalar(0.93 + 0.12 * j);
        }
        k.pushQuadUp(pos, cols, [x0, WY, z0], [x1, WY, z0], [x1, WY, z1], [x0, WY, z1], c);
      }
    }
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.6,
      flatShading: true, depthWrite: false,
    });
    const mesh = new THREE.Mesh(k.finishGeo(pos, cols), mat);
    mesh.renderOrder = 3;
    k.root.add(mesh);
  }

  // ------------------------------------------------------------------
  // 3. skirt (soil strata / cliff) + translucent water walls
  // ------------------------------------------------------------------
  {
    const N = 128;
    const pts: Array<{ x: number; z: number; top: number; bot: number; water: boolean }> = [];
    for (let i = 0; i < N; i++) {
      const th = (i / N) * Math.PI * 2;
      const cx = Math.cos(th), cz = Math.sin(th);
      let lo = 0, hi = 9;
      for (let it = 0; it < 26; it++) {
        const mid = (lo + hi) / 2;
        if (sdf(mid * cx, mid * cz) < 0) lo = mid; else hi = mid;
      }
      const r = (lo + hi) / 2;
      const x = r * cx, z = r * cz;
      const water = inPoly(x * 0.985, z * 0.985);
      pts.push({ x, z, top: water ? seabed(x, z) : landH(x, z), bot: bottomY(x, z), water });
    }
    const sPos: number[] = [], sCol: number[] = [];
    const wPos: number[] = [], wCol: number[] = [];
    const landRows: [number, string][] = [
      [0.0, '#c9a877'], [0.07, '#8f8f52'], [0.13, '#c08f5c'], [0.32, '#a5714a'], [0.46, '#7a5a3c'],
      [0.68, '#6a4e34'], [0.86, '#4f3a26'], [1.0, '#3b2c1e'],
    ];
    const seaRows: [number, string][] = [
      [0.0, '#b99b6c'], [0.12, '#a3855c'], [0.3, '#8a6a48'], [0.5, '#75573a'], [0.7, '#63482f'],
      [0.88, '#4d3824'], [1.0, '#3a2b1c'],
    ];
    const rockRows: [number, string][] = [
      [0.0, '#7fa046'], [0.05, '#8a9a4e'], [0.11, '#6b5a44'], [0.22, '#a08f78'], [0.4, '#8d7f6c'],
      [0.58, '#7b6f5f'], [0.78, '#665c50'], [1.0, '#554c42'],
    ];
    for (let i = 0; i < N; i++) {
      const a = pts[i], b = pts[(i + 1) % N];
      const j = hash2D(i * 1.9, 4.4);
      const j2 = hash2D(i * 0.6 + 1.1, 7.3);
      const cliffFace = (a.x > H - 0.3) && (b.x > H - 0.3) && !a.water;
      const rows = cliffFace ? rockRows : (a.water && b.water ? seaRows : landRows);
      for (let r = 0; r < rows.length - 1; r++) {
        const t0 = rows[r][0], t1 = rows[r + 1][0];
        const ca = rows[r][1], cb = rows[r + 1][1];
        const c1 = col(ca).multiplyScalar(0.92 + 0.16 * j);
        const c2 = col(cb).multiplyScalar(0.92 + 0.16 * j2);
        const ya0 = mix(a.top, a.bot, t0), ya1 = mix(a.top, a.bot, t1);
        const yb0 = mix(b.top, b.bot, t0), yb1 = mix(b.top, b.bot, t1);
        const ins = (r === 3 || r === 5) ? 0.035 : 0;
        const ax = a.x * (1 - ins / H), az = a.z * (1 - ins / H), bx = b.x * (1 - ins / H), bz = b.z * (1 - ins / H);
        k.pushQuadUp(sPos, sCol, [ax, ya0, az], [bx, yb0, bz], [bx, yb1, bz], [ax, ya1, az], c1);
        k.pushQuadUp(sPos, sCol, [ax, ya0, az], [ax, ya1, az], [bx, yb1, bz], [bx, yb0, bz], c2);
      }
      // bottom cap fan
      k.pushTri(sPos, sCol, [a.x, a.bot, a.z], [b.x, b.bot, b.z], [0, -1.55, 0], col('#2e2318'));
      // translucent water wall on the visible faces (z=+H and x=+H)
      if (a.water && b.water && (a.z > H - 0.2 || a.x > H - 0.2)) {
        const depthA = Math.max(0.05, WY - a.top), depthB = Math.max(0.05, WY - b.top);
        const cTop = col('#8fe4e4'), cBot = col('#157a94');
        const cA = cTop.clone().lerp(cBot, sm(depthA / 0.95));
        const cB = cTop.clone().lerp(cBot, sm(depthB / 0.95));
        k.pushQuadUp(wPos, wCol, [a.x, a.top, a.z], [b.x, b.top, b.z], [b.x, WY, b.z], [a.x, WY, a.z], cA);
        k.pushQuadUp(wPos, wCol, [a.x, a.top, a.z], [a.x, WY, a.z], [b.x, WY, b.z], [b.x, b.top, b.z], cB);
        const cLip = col('#e8fbfa');
        k.pushQuadUp(wPos, wCol, [a.x, WY - 0.035, a.z], [b.x, WY - 0.035, b.z], [b.x, WY, b.z], [a.x, WY, a.z], cLip);
        k.pushQuadUp(wPos, wCol, [a.x, WY - 0.035, a.z], [a.x, WY, a.z], [b.x, WY, b.z], [b.x, WY - 0.035, b.z], cLip);
      }
    }
    const skirt = new THREE.Mesh(k.finishGeo(sPos, sCol), k.vcMatDS);
    skirt.castShadow = true; skirt.receiveShadow = true;
    k.root.add(skirt);
    const wmat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.12, transparent: true, opacity: 0.62, flatShading: true,
      depthWrite: false, side: THREE.DoubleSide,
    });
    const wall = new THREE.Mesh(k.finishGeo(wPos, wCol), wmat);
    wall.renderOrder = 2;
    k.root.add(wall);
  }

  // ------------------------------------------------------------------
  // rock / coral helpers
  // ------------------------------------------------------------------
  const rock = (x: number, y: number, z: number, r: number, c: string, sx = 1, sy = 0.85, sz = 1, ry = 0) =>
    k.addRock(k.root, r, x, y, z, c, sx, sy, sz, ry);
  const coral = (x: number, z: number, c: string, s = 1) => {
    const y = seabed(x, z);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + x;
      const rr = 0.08 * s + 0.035 * s * (i % 2);
      const h = (0.2 + 0.14 * hash2D(x + i, z)) * s;
      k.addCyl(k.root, rr * 0.4, rr, h, 5, x + Math.cos(a) * 0.13 * s, y + h / 2, z + Math.sin(a) * 0.13 * s,
        c, { rz: Math.cos(a) * 0.35, rx: Math.sin(a) * 0.35, cast: false });
    }
    k.addRock(k.root, 0.11 * s, x, y + 0.04, z, c, 1.1, 0.7, 1.1).castShadow = false;
  };
  const weed = (x: number, z: number, s = 1) => {
    const y = seabed(x, z);
    for (let i = 0; i < 3; i++) {
      k.addCyl(k.root, 0.014, 0.045, (0.3 + 0.12 * i) * s, 4, x + (i - 1) * 0.08 * s, y + 0.15 * s, z + i * 0.05, i % 2 ? '#4e9a6a' : '#3f8a5c', { rz: (i - 1) * 0.25, cast: false });
    }
  };

  // underwater coral gardens, rocks, seaweed (left cove + bay + channel + inner lagoon)
  const coralSpots: Array<[number, number, string, number]> = [
    [-5.3, 5.0, '#d97a9a', 1.25], [-4.6, 5.55, '#8a6fb8', 1.1], [-5.6, 5.7, '#3fa89a', 1.0], [-3.8, 5.2, '#e08a4a', 1.05],
    [-3.1, 5.6, '#d97a9a', 0.95], [-4.3, 4.35, '#c85a48', 0.9], [-3.4, 4.2, '#8a6fb8', 0.85], [-1.0, 5.6, '#d97a9a', 0.95],
    [0.2, 5.5, '#8a6fb8', 0.9], [1.4, 5.6, '#d97a9a', 1.0], [2.6, 5.3, '#3fa89a', 1.0], [3.4, 5.6, '#e08a4a', 1.0],
    [4.4, 5.3, '#d97a9a', 1.1], [5.2, 4.6, '#8a6fb8', 1.0], [5.4, 5.5, '#3fa89a', 0.9], [1.2, 4.4, '#d97a9a', 0.8],
    [0.5, 4.0, '#3fa89a', 0.75], [3.9, 4.4, '#e08a4a', 0.95], [4.9, 3.8, '#d97a9a', 0.95], [2.6, 3.4, '#8a6fb8', 0.8],
    [1.4, 2.6, '#3fa89a', 0.8], [2.2, 1.6, '#c85a48', 0.8], [3.4, 2.6, '#8a6fb8', 0.85], [0.9, 0.4, '#d97a9a', 0.75],
    [2.6, 0.4, '#3fa89a', 0.75], [4.6, 2.0, '#e08a4a', 0.85], [1.8, -0.5, '#8a6fb8', 0.7], [-5.7, 4.2, '#d97a9a', 0.9],
    [5.6, 3.6, '#8a6fb8', 0.9], [3.6, 5.4, '#c85a48', 0.9],
  ];
  for (const [x, z, c, s] of coralSpots) coral(x, z, c, s);
  for (const [x, z, s] of [[-5.0, 4.5, 1], [-3.6, 5.0, 1], [-1.0, 5.8, 1.1], [0.8, 5.6, 1], [2.0, 5.0, 0.9], [3.9, 4.6, 1], [4.9, 3.4, 0.9], [1.2, 2.0, 0.8], [3.4, 1.9, 0.8], [2.2, -0.4, 0.7], [4.4, 2.3, 0.8], [-3.3, 5.7, 0.9]] as Array<[number, number, number]>) {
    weed(x, z, s);
  }
  const seaRocks: Array<[number, number, number, string]> = [
    [-5.2, 3.9, 0.3, '#8a8478'], [-5.6, 4.6, 0.26, '#7a7468'], [-4.2, 5.0, 0.22, '#948d80'],
    [-3.4, 4.5, 0.2, '#857f73'], [-0.9, 5.2, 0.24, '#8a8478'], [0.6, 5.2, 0.22, '#7a7468'],
    [1.9, 5.4, 0.2, '#948d80'], [3.1, 4.9, 0.26, '#8a8478'], [3.9, 5.0, 0.22, '#7a7468'],
    [4.7, 4.4, 0.24, '#857f73'], [5.3, 3.4, 0.2, '#8a8478'], [2.8, 3.0, 0.18, '#948d80'],
    [1.4, 2.2, 0.16, '#857f73'], [3.8, 1.0, 0.18, '#8a8478'], [2.0, -0.2, 0.14, '#7a7468'],
    [5.2, 5.2, 0.26, '#8a8478'], [0.4, 4.6, 0.16, '#948d80'], [4.2, 2.2, 0.2, '#7a7468'],
  ];
  for (const [x, z, r, c] of seaRocks) {
    const y = seabed(x, z);
    rock(x, y + r * 0.35, z, r, c, 1.15, 0.8, 1.0, x * 1.3).castShadow = false;
  }
  // rocks breaking the surface (left cove stack + bay rocks)
  rock(-4.55, 0.28, 4.95, 0.46, '#8e887b', 1.0, 1.5, 0.95, 0.4);
  rock(-4.95, 0.02, 4.35, 0.34, '#7d776b', 1.0, 1.05, 1.0, 1.2);
  rock(-3.5, 0.1, 4.75, 0.26, '#98917f', 1.1, 0.9, 1.0, 2.1);
  rock(-3.15, 0.02, 5.25, 0.22, '#8e887b', 1.1, 0.8, 1.0, 0.8);
  rock(4.9, 0.1, 3.4, 0.26, '#8e887b', 1.1, 0.95, 1.0, 0.8);
  rock(3.9, 0.02, 4.4, 0.2, '#8a8478', 1.0, 0.85, 1.0, 1.5);

  // ------------------------------------------------------------------
  // 4. props helpers
  // ------------------------------------------------------------------
  const barrel = (x: number, y: number, z: number, s = 1, c = '#9a663a') => {
    k.addCyl(k.root, 0.13 * s, 0.15 * s, 0.34 * s, 8, x, y + 0.17 * s, z, c);
    k.addCyl(k.root, 0.15 * s, 0.15 * s, 0.04 * s, 8, x, y + 0.1 * s, z, '#5e3d23', { cast: false });
    k.addCyl(k.root, 0.15 * s, 0.15 * s, 0.04 * s, 8, x, y + 0.26 * s, z, '#5e3d23', { cast: false });
    k.addCyl(k.root, 0.14 * s, 0.14 * s, 0.03 * s, 8, x, y + 0.34 * s, z, '#b8834c', { cast: false });
  };
  const crate = (x: number, y: number, z: number, s = 1, ry = 0, c = '#c9975a') => {
    k.addBox(k.root, 0.3 * s, 0.28 * s, 0.3 * s, x, y + 0.14 * s, z, c, { ry });
    k.addBox(k.root, 0.32 * s, 0.04 * s, 0.32 * s, x, y + 0.26 * s, z, '#a57442', { ry, cast: false });
    k.addBox(k.root, 0.32 * s, 0.04 * s, 0.32 * s, x, y + 0.03 * s, z, '#8a5f34', { ry, cast: false });
  };
  const torch = (x: number, y: number, z: number, s = 1) => {
    k.addCyl(k.root, 0.035 * s, 0.05 * s, 0.8 * s, 6, x, y + 0.4 * s, z, '#6b4729');
    k.addCyl(k.root, 0.09 * s, 0.06 * s, 0.12 * s, 6, x, y + 0.84 * s, z, '#3a2c22');
    k.addCyl(k.root, 0.02, 0.07 * s, 0.2 * s, 6, x, y + 0.98 * s, z, '#ffb43c', { emissive: 0.7, cast: false });
    k.addGlow(x, y + 0.98 * s, z, 0.9 * s, 0.5, '#ffb050');
  };
  const ropeCoil = (x: number, y: number, z: number, s = 1) => {
    for (let i = 0; i < 3; i++) k.addCyl(k.root, 0.13 * s, 0.14 * s, 0.035 * s, 9, x, y + 0.02 + i * 0.035, z, i % 2 ? '#c9a468' : '#b8925a', { cast: false });
  };
  const chest = (x: number, y: number, z: number, ry = 0, s = 1, open = true) => {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s);
    k.root.add(g);
    k.addBox(g, 0.5, 0.26, 0.34, 0, 0.13, 0, '#8a5a34');
    k.addBox(g, 0.52, 0.05, 0.36, 0, 0.08, 0, '#c9975a', { cast: false });
    k.addBox(g, 0.52, 0.05, 0.36, 0, 0.24, 0, '#c9975a', { cast: false });
    if (open) {
      k.addBox(g, 0.5, 0.16, 0.34, 0, 0.36, -0.14, '#9a663a', { rx: -0.9 });
      k.addBox(g, 0.42, 0.1, 0.26, 0, 0.3, 0.0, '#f0c64a', { cast: false });
      k.addGlow(x, y + 0.4 * s, z, 0.8 * s, 0.45, '#ffcf55');
    } else {
      k.addBox(g, 0.5, 0.14, 0.34, 0, 0.34, 0, '#9a663a', { rx: 0.1 });
    }
    return g;
  };

  // ------------------------------------------------------------------
  // 5. beach / spit / terrace props
  // ------------------------------------------------------------------
  barrel(-0.72, landH(-0.72, 4.55), 4.55); barrel(-0.38, landH(-0.38, 4.72), 4.72, 0.9, '#8a5a34');
  crate(-1.12, landH(-1.12, 4.32), 4.32, 0.95, 0.3); crate(-0.55, landH(-0.55, 4.22), 4.22, 0.8, -0.2);
  crate(-0.88, landH(-0.88, 4.48) + 0.26, 4.48, 0.7, 0.5);
  ropeCoil(-0.22, landH(-0.22, 4.95), 4.95, 0.85);
  // treasure chest on the skull cliff ledge + small palm-side crate
  chest(-5.2, 2.3, 0.45, 0.6, 0.9, true);
  crate(-4.55, 2.3, 0.75, 0.7, 0.25);
  // campfire, crane, winch, anchor on the right beach
  {
    const fx = 4.7, fz = -1.35, fy = landH(fx, fz);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      rock(fx + Math.cos(a) * 0.3, fy + 0.05, fz + Math.sin(a) * 0.3, 0.09, i % 2 ? '#8a8478' : '#6f6a60', 1.1, 0.8, 1.0, a);
    }
    k.addCyl(k.root, 0.05, 0.06, 0.5, 6, fx - 0.06, fy + 0.14, fz, '#5a3d24', { rz: 1.2, ry: 0.4 });
    k.addCyl(k.root, 0.05, 0.06, 0.5, 6, fx + 0.06, fy + 0.14, fz + 0.05, '#4a321e', { rz: 1.1, ry: -0.6 });
    k.addCyl(k.root, 0.02, 0.15, 0.42, 6, fx, fy + 0.44, fz, '#ffb43c', { emissive: 0.8, cast: false });
    k.addCyl(k.root, 0.015, 0.09, 0.28, 6, fx + 0.04, fy + 0.48, fz - 0.02, '#ffe08a', { emissive: 0.9, cast: false });
    k.addGlow(fx, fy + 0.52, fz, 1.5, 0.55, '#ff9a3c');
  }
  {
    const cx = 3.55, cz = -2.35, cy = landH(cx, cz);
    k.addCyl(k.root, 0.05, 0.07, 1.45, 6, cx, cy + 0.72, cz, '#6b4729');
    k.addRod(k.root, cx, cy + 1.38, cz, cx - 0.62, cy + 1.46, cz - 0.05, 0.045, '#6b4729');
    k.addRod(k.root, cx, cy + 1.38, cz, cx + 0.04, cy + 1.15, cz + 0.52, 0.035, '#7a5330');
    k.addRod(k.root, cx - 0.58, cy + 1.45, cz - 0.04, cx - 0.58, cy + 0.95, cz - 0.04, 0.014, '#c9a468', false);
    k.addBox(k.root, 0.24, 0.26, 0.24, cx - 0.58, cy + 0.82, cz - 0.04, '#3a3a36', { ry: 0.5, cast: false });
    k.addBox(k.root, 0.17, 0.18, 0.17, cx - 0.58, cy + 0.82, cz - 0.04, '#ffb43c', { emissive: 0.8, ry: 0.5, cast: false });
    k.addGlow(cx - 0.58, cy + 0.82, cz - 0.04, 0.9, 0.5, '#ffb050');
  }
  {
    const wx = 4.9, wz = -2.05, wy = landH(wx, wz);
    k.addBox(k.root, 0.42, 0.08, 0.3, wx, wy + 0.2, wz, '#7a5330');
    k.addCyl(k.root, 0.1, 0.1, 0.4, 8, wx, wy + 0.28, wz, '#9a663a', { rz: Math.PI / 2, ry: 0.3 });
    k.addBox(k.root, 0.06, 0.26, 0.28, wx - 0.19, wy + 0.14, wz, '#6b4729');
    k.addBox(k.root, 0.06, 0.26, 0.28, wx + 0.19, wy + 0.14, wz, '#6b4729');
  }
  {
    const ax = 4.75, az = -0.95, ay = landH(ax, az);
    k.addCyl(k.root, 0.03, 0.03, 0.5, 6, ax, ay + 0.06, az, '#5a5a60', { rz: 1.2, ry: 0.5 });
    k.addBox(k.root, 0.34, 0.05, 0.05, ax - 0.13, ay + 0.05, az - 0.05, '#5a5a60', { ry: 0.5, cast: false });
    k.addBox(k.root, 0.05, 0.26, 0.05, ax + 0.25, ay + 0.07, az + 0.07, '#5a5a60', { rz: 0.5, cast: false });
  }
  ropeCoil(4.25, landH(4.25, -0.9), -0.9, 0.9);
  // scattered beach props on the right-hand sand
  crate(5.25, landH(5.25, 0.95), 0.95, 0.9, 0.4);
  barrel(5.55, landH(5.55, 0.35), 0.35, 0.95);
  ropeCoil(5.05, landH(5.05, 1.75), 1.75, 0.8);
  crate(5.62, landH(5.62, 1.95), 1.95, 0.75, -0.3);
  for (const [sx, sz, sr] of [[5.35, 2.55, 0.16], [5.0, 2.95, 0.13], [5.6, 3.05, 0.14], [4.9, 2.1, 0.12]] as Array<[number, number, number]>) {
    rock(sx, landH(sx, sz) + sr * 0.3, sz, sr, '#a39a88', 1.2, 0.6, 1.0, sx * 1.7);
  }
  // barrels / crates around the right hut and near the top hut
  barrel(4.55, landH(4.55, -3.2), -3.2, 1.0); barrel(4.82, landH(4.82, -3.1), -3.1, 0.9, '#8a5a34');
  crate(4.95, landH(4.95, -3.55), -3.55, 0.95, 0.25); crate(4.45, landH(4.45, -3.6), -3.6, 0.8, -0.3);
  crate(1.55, 2.05, -5.25, 0.85, 0.3); crate(1.82, 2.05, -5.4, 0.7, -0.2);
  crate(3.05, 2.05, -4.55, 0.75, 0.4);
  // torches
  torch(4.25, landH(4.25, -1.0), -1.0, 0.85);
  torch(-1.35, landH(-1.35, -0.35), -0.35, 0.85);
  torch(3.3, landH(3.3, -2.15), -2.15, 0.8);
  torch(0.4, landH(0.4, 3.2), 3.2, 0.8);

  // ------------------------------------------------------------------
  // 6. piers, dock, walkways
  // ------------------------------------------------------------------
  const pier = (x0: number, z0: number, x1: number, z1: number, w: number, y: number, postTo = true) => {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
    const ux = dx / L, uz = dz / L;
    const n = Math.round(L / 0.17);
    const ang = Math.atan2(dx, dz);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const px = x0 + dx * t, pz = z0 + dz * t;
      k.addBox(k.root, w, 0.05, 0.14, px, y + (i % 2) * 0.008, pz, i % 3 === 0 ? '#b5834e' : i % 3 === 1 ? '#a57442' : '#c08a52', { ry: ang, cast: true });
    }
    for (const s of [-1, 1]) {
      k.addBox(k.root, 0.07, 0.07, L, x0 + (w / 2 - 0.06) * -uz * s, y - 0.045, z0 + (w / 2 - 0.06) * ux * s, '#7a5330', { ry: ang, cast: false });
    }
    const np = Math.max(2, Math.round(L / 0.75));
    for (let i = 0; i <= np; i++) {
      const t = i / np;
      const px = x0 + dx * t, pz = z0 + dz * t;
      for (const s of [-1, 1]) {
        const qx = px + s * (w / 2 - 0.02) * -uz, qz = pz + s * (w / 2 - 0.02) * ux;
        const gy = postTo ? Math.min(seabed(qx, qz), -0.05) - 0.06 : y - 0.25;
        const h = y + 0.2 - gy;
        k.addCyl(k.root, 0.045, 0.055, h, 6, qx, gy + h / 2, qz, '#6b4729');
      }
    }
  };
  // sloped plank walkway between two points
  const walkway = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w = 0.44) => {
    const dx = x1 - x0, dz = z1 - z0, dy = y1 - y0;
    const L = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const n = Math.max(2, Math.round(L / 0.17));
    const tilt = Math.atan2(dy, L);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      k.addBox(k.root, w, 0.05, 0.14, x0 + dx * t, y0 + dy * t, z0 + dz * t,
        i % 3 === 0 ? '#b5834e' : i % 3 === 1 ? '#a57442' : '#c08a52', { ry: ang, rx: -tilt });
    }
    for (const s of [-1, 1]) {
      const ox = Math.cos(ang) * s * (w / 2 - 0.05), oz = -Math.sin(ang) * s * (w / 2 - 0.05);
      k.addRod(k.root, x0 + ox, y0 - 0.05, z0 + oz, x1 + ox, y1 - 0.05, z1 + oz, 0.035, '#7a5330', false);
      k.addRod(k.root, x0 + ox, y0 + 0.3, z0 + oz, x1 + ox, y1 + 0.3, z1 + oz, 0.025, '#96633a', false);
    }
  };
  pier(0.55, 4.25, 2.15, 4.05, 0.46, 0.30);            // pier from the ship beach into the bay
  pier(4.05, -0.95, 2.35, 0.05, 0.5, 0.24);              // dock from the right beach into the lagoon
  // boardwalk + plank bridge over the cascade
  walkway(0.45, 0.74, -0.98, 1.75, 1.22, -1.42, 0.46);
  walkway(-0.6, 0.74, -0.62, 0.45, 0.74, -0.98, 0.44);
  for (const [px, pz] of [[-0.45, -0.72], [0.1, -0.88], [0.6, -1.05]] as Array<[number, number]>) {
    k.addCyl(k.root, 0.045, 0.055, 0.8, 6, px, 0.42, pz, '#6b4729');
  }

  // ------------------------------------------------------------------
  // 7. pirate ship (beached on the sand spit, bow toward the channel)
  // ------------------------------------------------------------------
  {
    const ship = new THREE.Group();
    ship.position.set(-1.2, 0.12, 3.7);
    ship.rotation.y = 2.66;
    ship.scale.setScalar(0.94);
    k.root.add(ship);
    const hPos: number[] = [], hCol: number[] = [];
    const sec: Array<[number, number, number, number]> = [
      [-1.72, 0.34, 0.98, -0.2], [-1.3, 0.5, 0.9, -0.32], [-0.55, 0.55, 0.7, -0.36],
      [0.25, 0.52, 0.64, -0.36], [0.95, 0.44, 0.68, -0.32], [1.45, 0.28, 0.8, -0.18], [1.78, 0.08, 0.92, 0.06],
    ];
    const hullA = ['#a06c3e', '#96633a', '#a87446', '#96633a', '#9e6a3c'];
    const hullB = ['#7a4e2c', '#6f4626', '#7a4e2c', '#6b4426'];
    for (let i = 0; i < sec.length - 1; i++) {
      const [z0, w0, d0, k0] = sec[i], [z1, w1, d1, k1] = sec[i + 1];
      for (const s of [-1, 1]) {
        const midY0 = mix(k0, d0, 0.45), midY1 = mix(k1, d1, 0.45);
        const mw0 = w0 * 0.86, mw1 = w1 * 0.86;
        k.pushQuadUp(hPos, hCol, [s * w0, d0, z0], [s * w1, d1, z1], [s * mw1, midY1, z1], [s * mw0, midY0, z0], col(hullA[i % 5]));
        k.pushQuadUp(hPos, hCol, [s * mw0, midY0, z0], [s * mw1, midY1, z1], [s * w1 * 0.56, k1, z1], [s * w0 * 0.56, k0, z0], col(hullB[i % 4]));
        k.pushQuadUp(hPos, hCol, [s * w0, d0, z0], [s * w1, d1, z1], [s * (w1 + 0.05), d1 + 0.06, z1], [s * (w0 + 0.05), d0 + 0.06, z0], col('#c9955a'));
      }
      k.pushQuadUp(hPos, hCol, [-w0 * 0.9, d0 - 0.02, z0], [w0 * 0.9, d0 - 0.02, z0], [w1 * 0.9, d1 - 0.02, z1], [-w1 * 0.9, d1 - 0.02, z1], col(i % 2 ? '#c9975a' : '#b9864c'));
      k.pushQuadUp(hPos, hCol, [-w0 * 0.56, k0, z0], [w0 * 0.56, k0, z0], [w1 * 0.56, k1, z1], [-w1 * 0.56, k1, z1], col('#5a3a20'));
    }
    k.pushQuadUp(hPos, hCol, [-0.34, 0.98, -1.72], [0.34, 0.98, -1.72], [0.19, -0.2, -1.72], [-0.19, -0.2, -1.72], col('#7a4e2c'));
    const hull = new THREE.Mesh(k.finishGeo(hPos, hCol), k.vcMatDS);
    hull.castShadow = true; hull.receiveShadow = true;
    ship.add(hull);
    // stern castle with lit gallery windows + red trim
    k.addBox(ship, 0.78, 0.46, 0.64, 0, 1.16, -1.42, '#96633a');
    k.addBox(ship, 0.84, 0.07, 0.7, 0, 1.42, -1.42, '#c9955a');
    k.addBox(ship, 0.86, 0.06, 0.76, 0, 1.33, -1.42, '#b5533c', { cast: false });
    for (const wx of [-0.22, 0.0, 0.22]) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.17, 0.05), k.glassMat);
      pane.position.set(wx, 1.17, -1.1); ship.add(pane);
      k.addBox(ship, 0.19, 0.03, 0.06, wx, 1.28, -1.1, '#e0c48c', { cast: false });
      k.addBox(ship, 0.19, 0.03, 0.06, wx, 1.06, -1.1, '#e0c48c', { cast: false });
    }
    for (const wx of [-0.24, 0.0, 0.24]) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.17, 0.05), k.glassMat);
      pane.position.set(wx, 1.17, -1.745); pane.rotation.y = Math.PI; ship.add(pane);
    }
    k.addBox(ship, 0.7, 0.06, 0.06, 0, 1.47, -1.75, '#7a5330');
    k.addCyl(ship, 0.05, 0.06, 0.12, 6, 0, 1.62, -1.7, '#ffb43c', { emissive: 0.8, cast: false });
    // gun ports
    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) {
        k.addBox(ship, 0.04, 0.1, 0.12, s * 0.545, 0.52, -0.95 + i * 0.48, '#2e2318', { cast: false });
      }
    }
    // bowsprit
    k.addRod(ship, 0, 0.92, 1.6, 0, 1.44, 2.78, 0.05, '#6b4729');
    // masts: [z, mastHeight, yardY, sailHalfW, sailBotY]
    const masts: Array<[number, number, number, number, number]> = [
      [-1.02, 2.15, 1.98, 0.62, 1.34], [0.08, 2.68, 2.48, 0.86, 1.62], [1.05, 2.25, 2.10, 0.68, 1.44],
    ];
    for (let mi = 0; mi < masts.length; mi++) {
      const [mz, mh, yardY, sw, botY] = masts[mi];
      k.addCyl(ship, 0.045, 0.068, mh, 7, 0, mh / 2 + 0.55, mz, '#6b4729');
      // braced yard + sail (swung round the mast so the canvas faces the viewer)
      const sg = new THREE.Group();
      sg.position.set(0, 0, mz);
      sg.rotation.y = [-1.95, -1.8, -1.72][mi];
      ship.add(sg);
      k.addBox(sg, sw * 2 + 0.22, 0.055, 0.055, 0, yardY, 0.06, '#5a3d24');
      const sp: number[] = [], sc: number[] = [];
      const topY = yardY - 0.05;
      const cS = col(mi === 1 ? '#ecdfc4' : '#e4d6ba');
      const bz = 0.17;
      k.pushQuadUp(sp, sc, [-sw, topY, 0.07], [sw, topY, 0.07], [sw * 0.98, (topY + botY) / 2 + 0.05, bz + 0.04], [-sw * 0.98, (topY + botY) / 2 + 0.05, bz + 0.04], cS);
      k.pushQuadUp(sp, sc, [-sw * 0.98, (topY + botY) / 2 + 0.05, bz + 0.04], [sw * 0.98, (topY + botY) / 2 + 0.05, bz + 0.04], [sw * 0.9, botY, 0.12], [-sw * 0.9, botY, 0.12], cS.clone().multiplyScalar(0.95));
      const sail = new THREE.Mesh(k.finishGeo(sp, sc), k.vcMatDS);
      sail.castShadow = true;
      sg.add(sail);
      // red cross emblem on main and fore sails
      if (mi === 1 || mi === 2) {
        const cy = (topY + botY) / 2;
        k.addBox(sg, 0.13, topY - botY - 0.12, 0.03, 0, cy, bz + 0.075, '#c2553a', { cast: false });
        k.addBox(sg, sw * 1.25, 0.13, 0.03, 0, cy + 0.06, bz + 0.075, '#c2553a', { cast: false });
      }
      // mizzen gaff sail
      if (mi === 0) {
        k.addRod(ship, 0, 2.62, -1.02, 0, 2.05, -0.55, 0.03, '#5a3d24', false);
        k.addBox(ship, 0.2, 0.2, 0.03, 0, 2.25, -0.83, '#e08a4a', { cast: false, ry: 0.6 });
      }
      // crow's nest + pirate flag on main
      if (mi === 1) {
        k.addCyl(ship, 0.13, 0.1, 0.11, 7, 0, mh + 0.42, mz, '#7a5330');
        k.addBox(ship, 0.44, 0.27, 0.03, 0.21, mh + 0.94, mz, '#2a2a2e', { cast: false });
        k.addBox(ship, 0.06, 0.06, 0.035, 0.21, mh + 0.94, mz + 0.03, '#efe8d8', { cast: false });
        k.addBox(ship, 0.2, 0.05, 0.035, 0.21, mh + 1.05, mz + 0.03, '#efe8d8', { cast: false });
      }
    }
    // jib sail (triangle between foremast and bowsprit)
    {
      const jp: number[] = [], jc: number[] = [];
      k.pushTri(jp, jc, [0, 2.6, 1.1], [0, 1.2, 2.62], [0, 1.12, 1.28], col('#e6d9bd'));
      ship.add(new THREE.Mesh(k.finishGeo(jp, jc), k.vcMatDS));
    }
    // rigging
    k.addRod(ship, 0, 3.23, 0.08, 0, 1.44, 2.75, 0.012, '#4a3526', false);
    k.addRod(ship, 0, 3.23, 0.08, 0, 1.5, -1.72, 0.012, '#4a3526', false);
    k.addRod(ship, 0, 3.23, 0.08, 0.56, 0.7, -0.3, 0.012, '#4a3526', false);
    k.addRod(ship, 0, 3.23, 0.08, -0.56, 0.7, -0.3, 0.012, '#4a3526', false);
    k.addRod(ship, 0, 2.6, 1.05, 0, 1.0, 1.75, 0.012, '#4a3526', false);
    k.addRod(ship, 0, 2.6, -1.02, 0, 1.45, -1.7, 0.012, '#4a3526', false);
    // ratlines (rope ladders) either side of the main mast
    for (const s of [-1, 1]) {
      const zA = 0.08 + s * 0.34;
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const y = mix(0.62, 2.5, t);
        const w = mix(0.5, 0.14, t);
        k.addRod(ship, s * w, y, zA, -s * 0.05, y, zA + s * 0.12, 0.011, '#c9a468', false);
      }
      k.addRod(ship, s * 0.5, 0.62, zA, s * 0.14, 2.5, zA + s * 0.1, 0.014, '#b8925a', false);
      k.addRod(ship, -s * 0.05, 0.62, zA + s * 0.12, s * 0.0, 2.5, zA + s * 0.02, 0.014, '#b8925a', false);
    }
    // boarding ladder on the port side
    for (let i = 0; i < 6; i++) {
      k.addBox(ship, 0.06, 0.035, 0.22, -0.56, 0.16 + i * 0.16, 0.35 + i * 0.05, '#c9955a', { cast: false });
    }
    k.addRod(ship, -0.56, 0.1, 0.32, -0.56, 1.05, 0.62, 0.02, '#a57442', false);
    k.addRod(ship, -0.56, 0.1, 0.62, -0.56, 1.05, 0.92, 0.02, '#a57442', false);
  }

  // ------------------------------------------------------------------
  // 8. small sailboat (dinghy) and rowboat
  // ------------------------------------------------------------------
  {
    const boat = (x: number, z: number, ry: number, scale: number, withSail: boolean) => {
      const g = new THREE.Group();
      g.position.set(x, WY, z);
      g.rotation.y = ry;
      g.scale.setScalar(scale);
      k.root.add(g);
      const p: number[] = [], c: number[] = [];
      const sec: Array<[number, number, number, number]> = [
        [-0.75, 0.2, 0.34, -0.02], [-0.45, 0.3, 0.32, -0.14], [0, 0.32, 0.3, -0.16], [0.45, 0.27, 0.32, -0.12], [0.8, 0.06, 0.4, 0.02],
      ];
      for (let i = 0; i < sec.length - 1; i++) {
        const [z0, w0, d0, k0] = sec[i], [z1, w1, d1, k1] = sec[i + 1];
        for (const s of [-1, 1]) {
          k.pushQuadUp(p, c, [s * w0, d0, z0], [s * w1, d1, z1], [s * w1 * 0.6, k1, z1], [s * w0 * 0.6, k0, z0], col(i % 2 ? '#a06c3e' : '#96633a'));
          k.pushQuadUp(p, c, [s * w0, d0, z0], [s * w1, d1, z1], [s * (w1 + 0.03), d1 + 0.05, z1], [s * (w0 + 0.03), d0 + 0.05, z0], col('#c9955a'));
        }
        k.pushQuadUp(p, c, [-w0 * 0.6, k0, z0], [w0 * 0.6, k0, z0], [w1 * 0.6, k1, z1], [-w1 * 0.6, k1, z1], col('#6b4426'));
      }
      const hull = new THREE.Mesh(k.finishGeo(p, c), k.vcMatDS);
      hull.castShadow = true;
      g.add(hull);
      k.addBox(g, 0.44, 0.05, 0.9, 0, 0.3, -0.1, '#c9975a', { cast: false });
      if (withSail) {
        k.addCyl(g, 0.03, 0.045, 1.9, 6, 0, 1.2, 0.0, '#6b4729');
        const sp: number[] = [], sc: number[] = [];
        k.pushTri(sp, sc, [0, 2.05, 0.02], [0, 0.55, 1.0], [0, 0.55, 0.02], col('#f0e7d0'));
        k.pushTri(sp, sc, [0, 2.05, 0.02], [0, 0.5, -0.95], [0, 0.55, 0.02], col('#e9dec5'));
        const sail = new THREE.Mesh(k.finishGeo(sp, sc), k.vcMatDS);
        sail.castShadow = true;
        g.add(sail);
        k.addRod(g, 0, 2.06, 0.02, 0, 0.5, 1.02, 0.02, '#5a3d24', false);
        k.addRod(g, 0, 2.06, 0.02, 0, 0.5, -0.97, 0.02, '#5a3d24', false);
      } else {
        k.addRod(g, -0.36, 0.38, 0.1, 0.3, 0.5, 0.55, 0.02, '#b8925a', false);
        k.addRod(g, 0.36, 0.38, 0.1, -0.3, 0.5, 0.55, 0.02, '#b8925a', false);
        k.addBox(g, 0.34, 0.04, 0.1, 0, 0.32, -0.25, '#a57442', { cast: false });
        k.addBox(g, 0.34, 0.04, 0.1, 0, 0.32, 0.18, '#a57442', { cast: false });
      }
      k.ticks.push(({ t }) => {
        g.position.y = WY + Math.sin(t * 1.4 + x) * 0.025;
        g.rotation.z = Math.sin(t * 1.1 + z) * 0.04;
      });
      return g;
    };
    boat(1.6, -0.15, -0.95, 0.8, true);
    boat(3.05, 1.45, -0.5, 0.85, false);
  }

  // ------------------------------------------------------------------
  // 9. giant skull on the cliff
  // ------------------------------------------------------------------
  {
    const skull = new THREE.Group();
    skull.position.set(-3.3, 2.3, -0.1);
    skull.rotation.y = 0.95;
    skull.scale.setScalar(1.04);
    k.root.add(skull);
    const bone = k.mat('#c2a883', 0.92);
    const boneD = k.mat('#b0956e', 0.92);
    const dark = k.mat('#33281f', 0.95);
    const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), bone);
    cranium.position.set(0, 1.86, 0);
    cranium.scale.set(1.02, 1.08, 1.0);
    cranium.castShadow = true; cranium.receiveShadow = true;
    skull.add(cranium);
    // cheek + upper jaw mass
    k.addBox(skull, 1.5, 0.72, 0.95, 0, 0.62, 0.5, boneD);
    k.addBox(skull, 1.12, 0.4, 0.8, 0, 0.42, 0.68, boneD, { rx: 0.12 });
    // brow ridge
    k.addBox(skull, 1.86, 0.26, 0.5, 0, 2.18, 1.12, bone, { rx: 0.45 });
    // eye sockets with rims + cheekbones
    for (const s of [-1, 1]) {
      const er = s < 0 ? 0.47 : 0.4;
      k.addCyl(skull, er + 0.13, er + 0.15, 0.16, 10, s * 0.6, 1.7, 1.32, boneD, { rx: Math.PI / 2, ry: s * -0.22 });
      k.addCyl(skull, er, er * 0.92, 0.24, 10, s * 0.6, 1.7, 1.38, dark, { rx: Math.PI / 2, ry: s * -0.22 });
      k.addBox(skull, 0.5, 0.22, 0.46, s * 0.94, 1.1, 0.78, bone, { rz: s * -0.28, ry: s * -0.25 });
    }
    // nose hole
    k.addBox(skull, 0.14, 0.34, 0.16, -0.11, 1.1, 1.34, dark, { rz: 0.34 });
    k.addBox(skull, 0.14, 0.34, 0.16, 0.11, 1.1, 1.34, dark, { rz: -0.34 });
    // dark mouth cavity + teeth row
    k.addBox(skull, 1.56, 0.3, 0.18, 0, 0.2, 0.5, '#3a2d22');
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.24;
      const tx = Math.sin(a) * 0.86, tz = Math.cos(a) * 0.78 + 0.24;
      k.addBox(skull, 0.185, 0.3 + (i % 2 === 0 ? 0.03 : 0), 0.2, tx, 0.14, tz, i % 2 ? '#efe5d0' : '#e6dac2', { ry: a });
    }
    // temple facets
    k.addBox(skull, 0.5, 0.34, 0.3, -1.24, 2.34, 0.35, boneD, { rz: 0.5, ry: 0.4 });
    k.addBox(skull, 0.42, 0.3, 0.28, 1.28, 2.3, 0.3, boneD, { rz: -0.5, ry: -0.4 });
  }
  // cliff rocks around the skull base
  const cliffRocks: Array<[number, number, number, string]> = [
    [-2.35, 1.15, 0.55, '#93866f'], [-4.6, 1.0, 0.6, '#80745f'], [-3.7, 1.12, 0.66, '#a3967f'],
    [-1.85, 0.75, 0.42, '#80745f'], [-3.0, 1.05, 0.55, '#93866f'], [-5.3, 0.9, 0.56, '#a3967f'],
    [-2.2, -0.75, 0.45, '#93866f'], [-5.3, -0.5, 0.5, '#80745f'], [-4.2, 1.25, 0.5, '#80745f'],
    [-1.65, 0.15, 0.4, '#a3967f'], [-3.6, 1.3, 0.4, '#93866f'], [-5.55, 0.3, 0.45, '#80745f'],
    [-2.9, 1.3, 0.46, '#80745f'], [-4.95, 1.25, 0.42, '#93866f'],
  ];
  for (const [x, z, r, c] of cliffRocks) {
    const y = Math.max(0.1, landH(x, z));
    rock(x, y + r * 0.25, z, r, c, 1.1, 0.95, 1.0, x * 2.1);
  }
  // chunky rock blocks covering the skull cliff face
  const faceRocks: Array<[number, number, number, number, string]> = [
    [-5.0, 0.72, 1.1, 0.62, '#8b7f6d'], [-4.3, 0.78, 1.15, 0.66, '#9c907c'], [-3.6, 0.74, 1.18, 0.64, '#857968'],
    [-2.9, 0.78, 1.15, 0.62, '#968a76'], [-2.3, 0.7, 1.08, 0.56, '#8b7f6d'], [-1.85, 0.62, 0.95, 0.48, '#9c907c'],
    [-4.7, 1.5, 1.05, 0.58, '#857968'], [-4.0, 1.56, 1.1, 0.6, '#968a76'], [-3.3, 1.52, 1.12, 0.58, '#8b7f6d'],
    [-2.6, 1.45, 1.05, 0.54, '#9c907c'], [-2.05, 1.3, 0.95, 0.48, '#857968'],
  ];
  for (const [x, y, z, r, c] of faceRocks) rock(x, y, z, r, c, 1.1, 0.95, 1.0, x * 1.9);
  // rock ledges breaking up the terrace cliff face
  const wallRocks: Array<[number, number, number, number, string]> = [
    [-2.2, 1.55, -1.75, 0.42, '#8d8171'], [-1.75, 1.15, -1.45, 0.34, '#9a8d7a'],
    [0.75, 1.6, -1.72, 0.4, '#877b69'], [1.25, 1.25, -1.5, 0.34, '#9a8d7a'],
    [2.05, 1.7, -1.78, 0.44, '#8d8171'], [2.75, 1.45, -1.7, 0.38, '#7b7060'],
    [3.4, 1.75, -1.8, 0.4, '#9a8d7a'], [1.7, 1.05, -1.35, 0.3, '#877b69'],
  ];
  for (const [x, y, z, r, c] of wallRocks) rock(x, y, z, r, c, 1.25, 0.75, 1.0, x * 1.7);

  // ------------------------------------------------------------------
  // 10. waterfall: pond, stream, fall, pool, cascade
  // ------------------------------------------------------------------
  {
    // pond on the upper ground behind the lip
    const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 18), k.mat('#4fb6c4', 0.12, 0.08));
    pond.rotation.x = -Math.PI / 2;
    pond.scale.set(1.15, 0.7, 1);
    pond.rotation.z = 0.35;
    pond.position.set(-0.92, 2.46, -2.45);
    k.root.add(pond);
    // stream from pond to the fall lip
    const st: number[] = [], sc2: number[] = [];
    k.pushQuadUp(st, sc2, [-0.94, 2.46, -2.25], [-0.3, 2.46, -2.2], [-0.28, 2.46, -1.84], [-0.96, 2.46, -1.84], col('#5cc2cc'));
    const smesh = new THREE.Mesh(k.finishGeo(st, sc2), k.mat('#5cc2cc', 0.1, 0.08));
    k.root.add(smesh);
    // waterfall ribbon (wide sheet falling toward the viewer)
    const wf: number[] = [], wc: number[] = [];
    const fx = -0.62;
    const rows = 12;
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows, t1 = (i + 1) / rows;
      const y0 = mix(2.48, 0.66, t0), y1 = mix(2.48, 0.66, t1);
      const z0 = mix(-1.92, -1.56, t0), z1 = mix(-1.92, -1.56, t1);
      const w0 = 0.27 + 0.08 * t0, w1 = 0.27 + 0.08 * t1;
      const cA = col(t0 < 0.4 ? '#fbfefe' : t0 < 0.7 ? '#e6f7f8' : '#c2e9ee');
      const cB = col(t0 < 0.5 ? '#b6e4ea' : '#7fc6d4');
      k.pushQuadUp(wf, wc, [fx - w0, y0, z0], [fx + w0, y0, z0], [fx + w1, y1, z1], [fx - w1, y1, z1], cA);
      k.pushQuadUp(wf, wc, [fx - w1, y1, z1], [fx + w1, y1, z1], [fx + w1, y1, z1 - 0.06], [fx - w1, y1, z1 - 0.06], cB);
    }
    const wmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, side: THREE.DoubleSide, flatShading: true, emissive: new THREE.Color('#4a95a2'), emissiveIntensity: 0.4 });
    const wmesh = new THREE.Mesh(k.finishGeo(wf, wc), wmat);
    wmesh.renderOrder = 4;
    k.root.add(wmesh);
    // pool at the fall base
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.74, 18), k.mat('#63c3cc', 0.1, 0.1));
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(1.0, 0.86, 1);
    pool.position.set(-0.62, 0.64, -1.55);
    k.root.add(pool);
    // foam at the base
    for (const [dx, dz, r] of [[0, 0.06, 0.2], [-0.24, 0.08, 0.15], [0.26, 0.06, 0.16], [0.03, 0.22, 0.14], [-0.1, -0.06, 0.14], [0.18, 0.26, 0.11], [-0.32, 0.24, 0.11]] as Array<[number, number, number]>) {
      const foam = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), k.mat('#f2fbfb', 0.9));
      foam.position.set(fx + dx, 0.69, -1.68 + dz);
      k.root.add(foam);
    }
    // cascade from pool into the lagoon
    const cp: number[] = [], cc: number[] = [];
    k.pushQuadUp(cp, cc, [fx - 0.36, 0.63, -0.98], [fx + 0.36, 0.63, -1.02], [0.62, 0.02, -0.45], [-0.06, 0.02, -0.38], col('#c9edf0'));
    k.pushQuadUp(cp, cc, [fx - 0.12, 0.61, -0.94], [fx + 0.24, 0.61, -0.96], [0.36, 0.02, -0.42], [0.04, 0.02, -0.4], col('#8fd0da'));
    const cmesh = new THREE.Mesh(k.finishGeo(cp, cc), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
    k.root.add(cmesh);
    // flank rocks
    rock(-1.25, 2.0, -1.55, 0.3, '#8d8171', 0.85, 1.5, 0.95, 0.4);
    rock(0.0, 2.0, -1.58, 0.3, '#9a8d7a', 0.85, 1.55, 0.95, 1.2);
    rock(-1.25, 0.5, -1.3, 0.24, '#8d8171', 1.0, 0.9, 1.0, 0.6);
    rock(0.02, 0.45, -1.25, 0.22, '#9a8d7a', 1.0, 0.9, 1.0, 1.6);
    rock(0.45, 0.32, -1.0, 0.2, '#7b7060', 1.1, 0.8, 1.0, 2.4);
  }
  // cannons on the cliff towers flanking the waterfall
  const cannon = (x: number, z: number, ry: number, s = 1) => {
    const y = landH(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s);
    k.root.add(g);
    k.addBox(g, 0.34, 0.09, 0.42, 0, 0.11, 0, '#6b4729');
    for (const s2 of [-1, 1]) {
      k.addCyl(g, 0.1, 0.1, 0.06, 8, s2 * 0.18, 0.11, 0, '#5a3d24', { rz: Math.PI / 2 });
    }
    k.addCyl(g, 0.07, 0.1, 0.5, 8, 0, 0.24, 0.08, '#3a3a40', { rx: Math.PI / 2 - 0.2 });
    k.addCyl(g, 0.082, 0.082, 0.06, 8, 0, 0.3, 0.33, '#2c2c30', { rx: Math.PI / 2 - 0.2 });
  };
  cannon(-1.52, -1.9, -0.6, 0.95);
  cannon(0.30, -1.92, -0.45, 0.9);

  // ------------------------------------------------------------------
  // 11. treehouse watchtower + rope bridge
  // ------------------------------------------------------------------
  {
    const tx = -2.7, tz = -5.0, ty = landH(tx, tz);
    const tree = new THREE.Group();
    tree.position.set(tx, ty, tz);
    k.root.add(tree);
    // trunk + roots
    k.addCyl(tree, 0.19, 0.34, 1.75, 8, 0, 0.87, 0, '#7a5330');
    k.addCyl(tree, 0.15, 0.19, 0.95, 8, 0.05, 2.2, 0.02, '#6b4729');
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + 0.3;
      k.addCyl(tree, 0.07, 0.14, 0.5, 6, Math.cos(a) * 0.38, 0.14, Math.sin(a) * 0.38, '#6b4729', { rz: Math.cos(a) * 0.75, rx: -Math.sin(a) * 0.75 });
    }
    // platform
    k.addBox(tree, 1.5, 0.1, 1.5, 0, 1.5, 0, '#a57442');
    k.addBox(tree, 1.56, 0.06, 1.56, 0, 1.43, 0, '#6b4729', { cast: false });
    // railing
    for (const [px, pz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7], [0, 0.7], [0, -0.7], [0.7, 0], [-0.7, 0]] as Array<[number, number]>) {
      k.addBox(tree, 0.07, 0.44, 0.07, px, 1.77, pz, '#7a5330');
    }
    for (const [x0, z0, x1, z1] of [[-0.7, -0.7, 0.7, -0.7], [0.7, -0.7, 0.7, 0.7], [-0.7, 0.7, -0.7, 0.3], [0.7, 0.7, 0.7, 0.35], [-0.7, 0.3, 0.7, 0.3]] as Array<[number, number, number, number]>) {
      k.addRod(tree, x0, 1.92, z0, x1, 1.92, z1, 0.03, '#96633a', false);
      k.addRod(tree, x0, 1.74, z0, x1, 1.74, z1, 0.025, '#96633a', false);
    }
    // ladder
    for (const s of [-1, 1]) k.addRod(tree, s * 0.17, 0.1, 0.78, s * 0.17, 1.5, 0.78, 0.024, '#8a5f37', false);
    for (let i = 0; i < 6; i++) k.addBox(tree, 0.36, 0.035, 0.05, 0, 0.3 + i * 0.22, 0.78, '#a57442', { cast: false });
    // canopy (multi-lobed)
    addPuff(k, tx, ty + 2.72, tz, 0.54, '#67993f', 3, 0.8);
    addPuff(k, tx - 0.58, ty + 2.46, tz + 0.22, 0.4, '#74a548', 5, 0.8);
    addPuff(k, tx + 0.6, ty + 2.48, tz + 0.14, 0.4, '#7fb050', 7, 0.8);
    addPuff(k, tx + 0.06, ty + 2.36, tz + 0.48, 0.32, '#6fa246', 9, 0.8);
    addPuff(k, tx - 0.24, ty + 3.0, tz + 0.34, 0.32, '#86b658', 11, 0.8);
    // flag pole + pirate flag
    k.addCyl(tree, 0.025, 0.03, 1.5, 6, 0.5, 2.4, -0.5, '#4a3526');
    k.addBox(tree, 0.64, 0.4, 0.03, 0.84, 2.95, -0.5, '#26262a', { cast: false });
    k.addBox(tree, 0.21, 0.21, 0.035, 0.84, 2.95, -0.5, '#efe8d8', { cast: false });
    k.addBox(tree, 0.06, 0.06, 0.04, 0.84, 2.95, -0.5, '#26262a', { cast: false });
    k.addBox(tree, 0.21, 0.05, 0.04, 0.84, 3.07, -0.5, '#efe8d8', { cast: false });
    // hanging lantern under the platform
    k.addCyl(tree, 0.04, 0.05, 0.1, 6, -0.55, 1.2, 0.55, '#ffb43c', { emissive: 0.7, cast: false });
    k.addGlow(tx - 0.55, ty + 1.2, tz + 0.55, 0.8, 0.45, '#ffb050');

    // rope bridge from the platform to the skull's right cheek
    const A = new THREE.Vector3(-3.1, 4.08, -4.22);
    const B = new THREE.Vector3(-2.3, 3.5, -0.55);
    const segs = 16;
    const curve = (t: number) => {
      const p = A.clone().lerp(B, t);
      p.y -= Math.sin(t * Math.PI) * 0.42;
      return p;
    };
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const p0 = curve(t0), p1 = curve(t1);
      const dir = p1.clone().sub(p0);
      const len = dir.length();
      const ang = Math.atan2(dir.x, dir.z);
      k.addBox(k.root, 0.58, 0.05, len * 0.96, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2, i % 2 ? '#b5834e' : '#a57442', { ry: ang });
      for (const s of [-1, 1]) {
        const ox = Math.cos(ang) * s * 0.3, oz = -Math.sin(ang) * s * 0.3;
        k.addRod(k.root, p0.x + ox, p0.y + 0.36, p0.z + oz, p1.x + ox, p1.y + 0.36, p1.z + oz, 0.022, '#c9a468', false);
        k.addRod(k.root, p0.x + ox, p0.y - 0.02, p0.z + oz, p1.x + ox, p1.y - 0.02, p1.z + oz, 0.02, '#b8925a', false);
        if (i % 2 === 0) k.addRod(k.root, p0.x + ox, p0.y, p0.z + oz, p0.x + ox, p0.y + 0.36, p0.z + oz, 0.016, '#c9a468', false);
      }
    }
    k.addCyl(k.root, 0.055, 0.065, 0.6, 6, A.x - 0.3, A.y + 0.2, A.z, '#6b4729');
    k.addCyl(k.root, 0.055, 0.065, 0.6, 6, A.x + 0.3, A.y + 0.2, A.z, '#6b4729');
    k.addCyl(k.root, 0.055, 0.065, 0.6, 6, B.x, B.y + 0.22, B.z + 0.25, '#6b4729');
  }

  // ------------------------------------------------------------------
  // 12. stilt huts with thatched roofs
  // ------------------------------------------------------------------
  const smoke: Array<{ m: THREE.Mesh; ph: number }> = [];
  const stiltHut = (x: number, z: number, deckY: number, ry: number, w: number, d: number, h: number, opts: { smoke?: boolean; awning?: boolean; sign?: boolean } = {}) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    k.root.add(g);
    const g0 = Math.min(landH(x, z), deckY - 0.1);
    for (const [sx, sz] of [[-w / 2 + 0.06, -d / 2 + 0.06], [w / 2 - 0.06, -d / 2 + 0.06], [-w / 2 + 0.06, d / 2 - 0.06], [w / 2 - 0.06, d / 2 - 0.06], [0, d / 2 - 0.06]] as Array<[number, number]>) {
      const hh = deckY - g0 + 0.1;
      k.addBox(g, 0.1, hh, 0.1, sx, deckY - hh / 2, sz, '#6b4729');
    }
    k.addBox(g, w + 0.34, 0.09, d + 0.4, 0, deckY - 0.045, 0, '#a57442');
    k.addBox(g, w + 0.38, 0.05, 0.08, 0, deckY - 0.1, d / 2 + 0.12, '#6b4729', { cast: false });
    k.addBox(g, w + 0.38, 0.05, 0.08, 0, deckY - 0.1, -d / 2 - 0.12, '#6b4729', { cast: false });
    const wallC = ['#b9864c', '#a87840', '#c08a52', '#a06f3c'];
    const nb = 4;
    for (let i = 0; i < nb; i++) {
      k.addBox(g, w, h / nb, d, 0, deckY + (i + 0.5) * (h / nb), 0, wallC[i % 4]);
    }
    for (const [sx, sz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]] as Array<[number, number]>) {
      k.addBox(g, 0.09, h + 0.05, 0.09, sx, deckY + h / 2, sz, '#7a5330');
    }
    // thatched roof (two thick slabs + ridge)
    const ridge = 0.46;
    const slopeLen = Math.hypot(d / 2 + 0.28, ridge);
    const slopeAng = Math.atan2(ridge, d / 2 + 0.28);
    for (const sz of [-1, 1]) {
      k.addBox(g, w + 0.44, 0.12, slopeLen, 0, deckY + h + ridge / 2 + 0.03, sz * (d / 4 + 0.12), sz > 0 ? '#a5854d' : '#96783f', { rx: sz * slopeAng });
      k.addBox(g, w + 0.48, 0.08, 0.18, 0, deckY + h + 0.02, sz * (d / 2 + 0.3), '#806538', { rx: sz * slopeAng, cast: false });
      k.addBox(g, w + 0.34, 0.05, 0.14, 0, deckY + h + ridge * 0.62, sz * (d / 4 + 0.05), '#8c6f3e', { rx: sz * slopeAng, cast: false });
    }
    k.addBox(g, w + 0.5, 0.11, 0.18, 0, deckY + h + ridge + 0.06, 0, '#7b6135');
    const gp: number[] = [], gc: number[] = [];
    for (const sx of [-1, 1]) {
      k.pushTri(gp, gc, [sx * w / 2, deckY + h, -d / 2], [sx * w / 2, deckY + h, d / 2], [sx * w / 2, deckY + h + ridge - 0.02, 0], col('#b9864c'));
    }
    g.add(new THREE.Mesh(k.finishGeo(gp, gc), k.vcMatDS));
    // door + windows on the front (+z)
    const dh = Math.min(0.62, h * 0.72);
    k.addBox(g, 0.3, dh, 0.05, -w * 0.18, deckY + dh / 2, d / 2 + 0.03, '#5a3d24');
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.06), k.glassMat);
    pane.position.set(w * 0.2, deckY + h * 0.56, d / 2 + 0.03);
    g.add(pane);
    k.addBox(g, 0.3, 0.04, 0.08, w * 0.2, deckY + h * 0.56, d / 2 + 0.05, '#efe6d4', { cast: false });
    k.addBox(g, 0.04, 0.3, 0.08, w * 0.2, deckY + h * 0.56, d / 2 + 0.05, '#efe6d4', { cast: false });
    const pane2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.22), k.glassMat);
    pane2.position.set(w / 2 + 0.03, deckY + h * 0.56, 0);
    g.add(pane2);
    k.addGlow(x, deckY + h * 0.56, z + d / 2 + 0.12, 0.7, 0.3, '#ffb050');
    // railing around the deck
    for (const [px, pz] of [[-w / 2 - 0.12, d / 2 + 0.14], [w / 2 + 0.12, d / 2 + 0.14], [-w / 2 - 0.12, -d / 2 - 0.14], [w / 2 + 0.12, -d / 2 - 0.14]] as Array<[number, number]>) {
      k.addBox(g, 0.06, 0.34, 0.06, px, deckY + 0.17, pz, '#7a5330');
    }
    k.addRod(g, -w / 2 - 0.12, deckY + 0.32, d / 2 + 0.14, -w * 0.16, deckY + 0.32, d / 2 + 0.14, 0.025, '#96633a', false);
    k.addRod(g, w * 0.16, deckY + 0.32, d / 2 + 0.14, w / 2 + 0.12, deckY + 0.32, d / 2 + 0.14, 0.025, '#96633a', false);
    // chimney + smoke
    if (opts.smoke) {
      k.addCyl(g, 0.05, 0.06, 0.55, 6, w * 0.22, deckY + h + ridge + 0.14, -d * 0.12, '#5a5a60');
      const base = new THREE.Vector3(w * 0.22, deckY + h + ridge + 0.46, -d * 0.12);
      for (let i = 0; i < 4; i++) {
        const pm = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11 + i * 0.035, 0), k.mat('#eef0ee', 0.95, 0.35));
        g.add(pm);
        smoke.push({ m: pm, ph: i * 0.25 });
        pm.position.copy(base);
        pm.userData.base = base;
      }
    }
    // striped awning on the right side
    if (opts.awning) {
      for (let i = 0; i < 5; i++) {
        k.addBox(g, 0.17, 0.04, 0.55, w / 2 + 0.1 + i * 0.17, deckY + h * 0.82 - i * 0.01, d / 2 + 0.26, i % 2 ? '#efe6d4' : '#c8553f', { rz: -0.22 });
      }
      k.addCyl(g, 0.02, 0.02, h * 0.82, 5, w / 2 + 0.92, deckY + h * 0.41, d / 2 + 0.5, '#7a5330');
    }
    // hanging sign board
    if (opts.sign) {
      k.addBox(g, 0.06, 0.5, 0.06, -w / 2 - 0.16, deckY + 0.25, d / 2 + 0.3, '#7a5330');
      k.addRod(g, -w / 2 - 0.16, deckY + 0.46, d / 2 + 0.3, -w / 2 + 0.12, deckY + 0.46, d / 2 + 0.3, 0.025, '#7a5330', false);
      k.addBox(g, 0.26, 0.2, 0.04, -w / 2 + 0.02, deckY + 0.34, d / 2 + 0.3, '#d9b06a', { cast: false });
      k.addBox(g, 0.14, 0.06, 0.05, -w / 2 + 0.02, deckY + 0.36, d / 2 + 0.31, '#3a2c22', { cast: false });
    }
    return g;
  };
  const stairs = (x: number, z: number, ry: number, topY: number, botY: number, steps: number, w = 0.62) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = ry;
    k.root.add(g);
    const run = 0.22;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const y = mix(botY, topY, t);
      k.addBox(g, w, 0.06, run + 0.04, 0, y, -i * run, i % 2 ? '#b5834e' : '#a57442');
      k.addBox(g, 0.06, 0.34, 0.06, -w / 2 + 0.04, y + 0.16, -i * run, '#6b4729', { cast: false });
      k.addBox(g, 0.06, 0.34, 0.06, w / 2 - 0.04, y + 0.16, -i * run, '#6b4729', { cast: false });
    }
    for (const s of [-1, 1]) {
      k.addRod(g, s * (w / 2 - 0.04), botY + 0.3, 0.06, s * (w / 2 - 0.04), topY + 0.3, -(steps - 1) * run, 0.028, '#96633a', false);
      k.addRod(g, s * (w / 2 - 0.04), botY - 0.02, 0.06, s * (w / 2 - 0.04), topY - 0.02, -(steps - 1) * run, 0.045, '#7a5330', false);
    }
    return g;
  };

  // mid tavern (sign + awning)
  stiltHut(2.45, -1.45, 1.24, 0.05, 1.35, 1.12, 0.9, { smoke: true, awning: true, sign: true });
  stairs(3.3, -1.85, -1.1, 1.72, 1.24, 4, 0.55);
  stairs(3.55, -0.8, 1.35, 1.24, 0.45, 5, 0.55);
  // right hut on the plateau
  stiltHut(5.2, -3.45, 1.30, -0.35, 1.3, 1.12, 0.9, { smoke: true });
  stairs(4.4, -3.05, 1.25, 1.30, 0.45, 5, 0.55);
  // top hut on the upper terrace
  stiltHut(0.62, -5.66, 2.15, 0.15, 0.86, 0.8, 0.68, {});
  stairs(0.25, -5.15, 0.45, 2.15, 2.0, 3, 0.42);
  // smoke animation
  k.ticks.push(({ t }) => {
    for (const s of smoke) {
      const base = s.m.userData.base as THREE.Vector3 | undefined;
      if (!base) continue;
      const ph = (t * 0.22 + s.ph) % 1;
      s.m.position.set(base.x + Math.sin(ph * 6 + s.ph * 9) * 0.1, base.y + ph * 0.75, base.z - ph * 0.25);
      const sc = 0.5 + ph * 1.4;
      s.m.scale.setScalar(sc * (1 - ph * 0.45));
    }
  });

  // lamp post with hanging lantern by the tavern boardwalk
  {
    const lx = 1.0, lz = -1.72, ly = landH(lx, lz);
    k.addCyl(k.root, 0.045, 0.06, 1.55, 6, lx, ly + 0.78, lz, '#6b4729');
    k.addRod(k.root, lx, ly + 1.5, lz, lx - 0.42, ly + 1.58, lz, 0.035, '#7a5330');
    k.addRod(k.root, lx, ly + 1.34, lz, lx - 0.34, ly + 1.54, lz, 0.028, '#7a5330', false);
    k.addRod(k.root, lx - 0.38, ly + 1.56, lz, lx - 0.38, ly + 1.36, lz, 0.012, '#4a3526', false);
    k.addCyl(k.root, 0.07, 0.08, 0.18, 6, lx - 0.38, ly + 1.26, lz, '#ffb43c', { emissive: 0.85, cast: false });
    k.addBox(k.root, 0.2, 0.04, 0.2, lx - 0.38, ly + 1.37, lz, '#3a2c22', { cast: false });
    k.addGlow(lx - 0.38, ly + 1.26, lz, 1.1, 0.5, '#ffb050');
  }

  // ------------------------------------------------------------------
  // 13. fences, palms, plants
  // ------------------------------------------------------------------
  const fenceRun = (pts: Array<[number, number]>, h = 0.34) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
      const L = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.max(1, Math.round(L / 0.5));
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        const px = mix(x0, x1, t), pz = mix(z0, z1, t);
        const y = landH(px, pz);
        k.addBox(k.root, 0.07, h + 0.08, 0.07, px, y + (h + 0.08) / 2, pz, '#7a5330');
      }
      for (const ry of [0.15, 0.28]) {
        const ya = landH(x0, z0) + ry, yb = landH(x1, z1) + ry;
        k.addRod(k.root, x0, ya, z0, x1, yb, z1, 0.028, '#96633a', false);
      }
    }
  };
  fenceRun([[0.95, -2.4], [1.75, -2.34], [2.55, -2.3]]);
  fenceRun([[3.1, -2.5], [3.45, -2.9]]);
  fenceRun([[0.7, -3.35], [1.1, -4.1], [1.7, -4.75]]);
  fenceRun([[1.5, -4.95], [2.05, -4.5], [2.55, -4.05], [3.0, -3.65]]);
  fenceRun([[3.55, -3.4], [4.1, -3.0], [4.6, -2.8]]);
  fenceRun([[-2.0, -2.1], [-1.35, -2.2]]);

  const palms: Array<[number, number, number, number]> = [
    [-4.7, 2.05, 0.6, 0.1], [-3.75, 2.5, 0.62, -0.08], [-5.35, 1.0, 0.58, 0.12], [-5.1, -0.4, 0.55, 0.05],
    [-1.35, -0.85, 0.62, 0.06], [3.05, -4.75, 0.66, 0.08], [3.55, -4.35, 0.6, -0.05], [5.65, -4.4, 0.64, 0.1],
    [5.85, -2.1, 0.58, -0.08], [4.35, -4.95, 0.6, 0.05], [2.5, -5.2, 0.56, 0.0], [-5.2, -1.6, 0.58, 0.08],
    [5.55, 0.35, 0.54, 0.1], [0.2, -3.1, 0.56, -0.06],
  ];
  for (const [x, z, s, lean] of palms) {
    const y = landH(x, z) - 0.03;
    addPalm(k, x, y, z, s, lean);
  }
  // small plants on the plateau & beach
  for (const [x, z] of [[2.3, -4.35], [3.6, -2.2], [5.9, -2.9], [5.95, -1.5], [1.5, -3.5], [4.4, -3.3], [-2.1, 5.3], [-1.0, 5.35], [4.35, -0.7], [0.3, -2.6], [-1.2, -3.6], [5.2, 0.1], [-3.3, -2.4], [5.8, 2.0], [-0.4, -3.4], [2.6, -2.7]] as Array<[number, number]>) {
    const y = landH(x, z);
    const c = hash2D(x, z) > 0.5 ? '#6f9a48' : '#84ac52';
    for (let i = 0; i < 4; i++) {
      k.addCyl(k.root, 0.015, 0.05, 0.2 + 0.08 * i, 4, x + Math.cos(i * 1.6) * 0.06, y + 0.1, z + Math.sin(i * 1.6) * 0.06, c, { rz: Math.cos(i * 1.6) * 0.4, rx: Math.sin(i * 1.6) * 0.4, cast: false });
    }
  }

  // ------------------------------------------------------------------
  // 14. treasure caves in the right cliff face (x = +H)
  // ------------------------------------------------------------------
  const cave = (zc: number, cy: number, w = 0.9, h = 0.6) => {
    const x = H - 0.02;
    // dark recess panel sitting flush on the cliff face
    k.addBox(k.root, 0.08, h, w, x + 0.03, cy, zc, '#241a12', { cast: false });
    k.addCyl(k.root, w / 2, w / 2, 0.08, 10, x + 0.03, cy + h / 2, zc, '#241a12', { rz: Math.PI / 2, cast: false });
    // rock arch framing the opening
    rock(x + 0.05, cy + h / 2 + 0.2, zc, 0.36, '#877b69', 0.75, 0.62, 1.15, 0.2);
    rock(x + 0.05, cy + h / 2 + 0.08, zc - w / 2 - 0.1, 0.3, '#9a8d7a', 0.8, 1.15, 0.82, 0.6);
    rock(x + 0.05, cy + h / 2 + 0.08, zc + w / 2 + 0.1, 0.3, '#7b7060', 0.8, 1.15, 0.82, 1.1);
    k.addBox(k.root, 0.12, 0.09, w * 0.66, x + 0.07, cy - h / 2 + 0.08, zc, '#e8b53e', { cast: false });
    for (let i = 0; i < 7; i++) {
      k.addRock(k.root, 0.065, x + 0.1 + (i % 2) * 0.03, cy - h / 2 + 0.08 + (i % 3) * 0.015, zc - w * 0.32 + i * w * 0.1, i % 2 ? '#f2c94c' : '#e0a832', 1.2, 0.5, 1.2, i).castShadow = false;
    }
    const g = new THREE.Group();
    g.position.set(x + 0.06, cy - h / 2 + 0.1, zc + 0.06);
    g.rotation.y = Math.PI / 2 + 0.15;
    k.root.add(g);
    k.addBox(g, 0.36, 0.2, 0.28, 0, 0.1, 0, '#8a5a34');
    k.addBox(g, 0.38, 0.05, 0.3, 0, 0.06, 0, '#d9a94e', { cast: false });
    k.addBox(g, 0.38, 0.05, 0.3, 0, 0.19, 0, '#d9a94e', { cast: false });
    k.addBox(g, 0.36, 0.13, 0.28, 0, 0.29, -0.12, '#9a663a', { rx: -0.85 });
    k.addBox(g, 0.3, 0.08, 0.22, 0, 0.24, 0.01, '#f0c64a', { cast: false });
    k.addGlow(x + 0.12, cy + 0.02, zc, 1.3, 0.55, '#ffb238');
    k.addGlow(x + 0.02, cy, zc, 2.0, 0.24, '#ff9a30');
  };
  cave(-0.25, -0.62, 0.9, 0.58);
  cave(-3.55, -0.8, 0.9, 0.58);
  for (const [zc, cy, r, c] of [[-4.9, 0.0, 0.3, '#877b69'], [-4.4, -0.5, 0.24, '#9a8d7a'], [-2.6, 0.1, 0.3, '#7b7060'], [-1.75, -0.45, 0.26, '#877b69'], [1.0, 0.0, 0.28, '#9a8d7a'], [1.9, -0.35, 0.24, '#7b7060'], [-5.6, -0.3, 0.26, '#877b69'], [2.9, 0.0, 0.22, '#9a8d7a'], [-1.1, -0.3, 0.2, '#7b7060']] as Array<[number, number, number, string]>) {
    rock(H - 0.02, cy, zc, r, c, 0.55, 0.9, 1.1, zc);
  }

  // gulls
  {
    const gulls: THREE.Group[] = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      k.addBox(g, 0.46, 0.028, 0.11, -0.18, 0.02, 0, '#f7f8f5', { cast: false, rz: 0.28 });
      k.addBox(g, 0.46, 0.028, 0.11, 0.18, 0.02, 0, '#f7f8f5', { cast: false, rz: -0.28 });
      k.addBox(g, 0.13, 0.075, 0.22, 0, 0, 0, '#eef0ee', { cast: false });
      k.root.add(g);
      gulls.push(g);
    }
    k.ticks.push(({ t }) => {
      for (let i = 0; i < gulls.length; i++) {
        const a = t * 0.42 + i * 1.05;
        const R = 4.5 + (i % 3) * 0.9;
        gulls[i].position.set(-0.4 + Math.cos(a) * R, 5.2 + (i % 3) * 0.7 + Math.sin(a * 2 + i) * 0.25, -0.8 + Math.sin(a) * R * 0.75);
        gulls[i].rotation.y = -a;
        gulls[i].rotation.z = Math.sin(t * 2.2 + i) * 0.12;
      }
    });
  }

  k.addShadow(0.55, 26);
}

export function PirateSkullCove({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: PirateSkullCoveProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [26.08, 9.55, 25.92], target: [0, 1.08, 0], fov: 18, bg: '#e3e8ec' },
    buildPirateCove,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Pirate Skull Cove diorama" />;
}

export default PirateSkullCove;
