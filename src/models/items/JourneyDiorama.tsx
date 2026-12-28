import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface JourneyDioramaProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

type V3 = [number, number, number];
type Point2 = { x: number; z: number; y: number };

const TAU = Math.PI * 2;
const FOOT_RX = 7.2;
const FOOT_RZ = 6.0;
const ROAD_Y = 0.185;
const POOL = { x: 3.7, z: -1.45, rx: 2.0, rz: 1.55, bowlRx: 2.12, bowlRz: 1.68, depth: 0.58, waterY: 0.105 };
const PORTAL = { x: -2.55, z: 3.25, y: 0.13, yaw: 0.92 };

/* ------------------------------------------------------------------ */
/* Generic math + geometry helpers                                     */
/* ------------------------------------------------------------------ */

function hash(x: number, y = 0, z = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function pick<T>(list: T[], seed: number): T {
  return list[Math.floor(hash(seed, 1.7, 4.3) * list.length) % list.length];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hexLerp(a: number, b: number, t: number): THREE.Color {
  return new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1));
}

function displaceIndexed(
  geometry: THREE.BufferGeometry,
  amount: number,
  verticalScale = 1,
  seed = 0,
): THREE.BufferGeometry {
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const dir = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = (hash(x * 3.1 + seed, y * 2.3 + seed, z * 4.7) - 0.5) * 2 * amount;
    dir.set(x, y, z);
    if (dir.lengthSq() < 1e-8) continue;
    dir.normalize();
    pos.setXYZ(i, x + dir.x * r, y + dir.y * r * verticalScale, z + dir.z * r);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function paintFaces(
  geometry: THREE.BufferGeometry,
  colorFn: (
    cx: number,
    cy: number,
    cz: number,
    nx: number,
    ny: number,
    nz: number,
    faceIndex: number,
  ) => THREE.Color,
): THREE.BufferGeometry {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
  nonIndexed.computeVertexNormals();
  const pos = nonIndexed.attributes.position as THREE.BufferAttribute;
  const norm = nonIndexed.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const c = colorFn(cx, cy, cz, norm.getX(i), norm.getY(i), norm.getZ(i), i / 3);
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIndexed;
}

function orientedTri(a: V3, b: V3, c: V3, mode: 'up' | 'out' | 'down' = 'up'): [V3, V3, V3] {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abz = b[2] - a[2];
  const acx = c[0] - a[0];
  const acy = c[1] - a[1];
  const acz = c[2] - a[2];
  const nx = aby * acz - abz * acy;
  const ny = abz * acx - abx * acz;
  const nz = abx * acy - aby * acx;
  let flip = false;
  if (mode === 'up') flip = ny < 0;
  else if (mode === 'down') flip = ny > 0;
  else {
    const cx = (a[0] + b[0] + c[0]) / 3;
    const cz = (a[2] + b[2] + c[2]) / 3;
    flip = nx * cx + nz * cz < 0;
  }
  return flip ? [a, c, b] : [a, b, c];
}

function triGeometry(tris: Array<[V3, V3, V3]>): THREE.BufferGeometry {
  const positions = new Float32Array(tris.length * 9);
  tris.forEach((tri, i) => {
    tri.forEach((p, j) => {
      positions[i * 9 + j * 3] = p[0];
      positions[i * 9 + j * 3 + 1] = p[1];
      positions[i * 9 + j * 3 + 2] = p[2];
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function facetedMaterial(extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.92,
    metalness: 0,
    ...extra,
  });
}

function delaunay2D(points: Point2[]): Array<[number, number, number]> {
  const n = points.length;
  const coords: Array<[number, number]> = points.map((p) => [p.x, p.z]);
  coords.push([-100, -100], [100, -100], [0, 100]);
  let triangles: Array<[number, number, number]> = [[n, n + 1, n + 2]];

  const inCircumcircle = (tri: [number, number, number], px: number, pz: number): boolean => {
    const [ia, ib, ic] = tri;
    const a = coords[ia];
    const b = coords[ib];
    const c = coords[ic];
    const ax = a[0] - px;
    const ay = a[1] - pz;
    const bx = b[0] - px;
    const by = b[1] - pz;
    const cx = c[0] - px;
    const cy = c[1] - pz;
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const det = a2 * (bx * cy - cx * by) - b2 * (ax * cy - cx * ay) + c2 * (ax * by - bx * ay);
    const orient = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return orient > 0 ? det > 0 : det < 0;
  };

  for (let i = 0; i < n; i++) {
    const [px, pz] = coords[i];
    const kept: Array<[number, number, number]> = [];
    const edges = new Map<string, [number, number]>();
    for (const tri of triangles) {
      if (!inCircumcircle(tri, px, pz)) {
        kept.push(tri);
        continue;
      }
      const pairs: Array<[number, number]> = [
        [tri[0], tri[1]],
        [tri[1], tri[2]],
        [tri[2], tri[0]],
      ];
      for (const [a, b] of pairs) {
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (edges.has(key)) edges.delete(key);
        else edges.set(key, [a, b]);
      }
    }
    for (const [a, b] of edges.values()) kept.push([a, b, i]);
    triangles = kept;
  }
  return triangles.filter((tri) => tri.every((v) => v < n));
}

function addLimb(
  parent: THREE.Object3D,
  from: THREE.Vector3,
  to: THREE.Vector3,
  rFrom: number,
  rTo: number,
  mat: THREE.Material,
  segments = 6,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const limb = new THREE.Mesh(new THREE.CylinderGeometry(rTo, rFrom, len, segments), mat);
  limb.position.copy(from).addScaledVector(dir, 0.5);
  limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  limb.castShadow = true;
  parent.add(limb);
  return limb;
}

/* ------------------------------------------------------------------ */
/* Footprint, road and terrain                                         */
/* ------------------------------------------------------------------ */

/** Rounded-square footprint shared by the grass cap, soil band and rock slab. */
function boundary(angle: number, scale = 1): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const wobble =
    1 +
    0.026 * Math.sin(3 * angle + 0.5) +
    0.02 * Math.cos(5 * angle + 1.3) +
    0.012 * Math.sin(7 * angle + 0.2);
  const px = Math.sign(c) * Math.pow(Math.abs(c), 0.52) * FOOT_RX * scale * wobble;
  const pz = Math.sign(s) * Math.pow(Math.abs(s), 0.52) * FOOT_RZ * scale * wobble;
  return [px, pz];
}

const BOUNDARY_SEGMENTS = 36;
const BOUNDARY_ANGLES = Array.from({ length: BOUNDARY_SEGMENTS }, (_, i) => (i / BOUNDARY_SEGMENTS) * TAU + 0.04);

const ROAD_WIDTH = 1.72;

// Closed loop: flat S-curve road (left tunnel -> right underpass), a ramp diving under
// the island edge, and an underground return that reconnects inside the left tunnel.
const LOOP_POINTS: V3[] = [
  // --- visible road: left tunnel -> across the back -> right bend -> second terminal ---
  [-4.05, ROAD_Y, 2.02],
  [-3.32, ROAD_Y, 2.66],
  [-2.55, ROAD_Y, 3.25],
  [-1.7, ROAD_Y, 3.62],
  [-0.7, ROAD_Y, 3.9],
  [0.4, ROAD_Y, 4.12],
  [1.4, ROAD_Y, 4.12],
  [2.45, ROAD_Y, 3.85],
  [3.5, ROAD_Y, 3.6],
  [4.4, ROAD_Y, 3.25],
  [5.0, ROAD_Y, 2.8],
  [5.35, ROAD_Y, 2.15],
  [5.42, ROAD_Y, 1.4],
  [5.4, ROAD_Y, 0.72],
  [5.36, ROAD_Y, 0.05],
  [5.34, ROAD_Y, -0.55],
  // --- dive steeply only after the vehicle is hidden inside the dark tunnel ---
  [5.15, -0.85, -0.95],
  [4.7, -1.35, -1.4],
  [4.1, -1.68, -1.65],
  [3.2, -1.85, -1.85],
  [2.0, -1.9, -1.75],
  [0.6, -1.82, -1.4],
  [-0.9, -1.62, -0.85],
  [-2.5, -1.3, -0.15],
  [-3.8, -0.88, 0.6],
  [-4.65, -0.38, 1.35],
  [-4.95, -0.05, 1.88],
  [-4.6, 0.12, 2.0],
  [-4.05, ROAD_Y, 2.02],
];
const LOOP_CURVE = new THREE.CatmullRomCurve3(
  LOOP_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  true,
  'catmullrom',
  0.5,
);
LOOP_CURVE.arcLengthDivisions = 800;
const LOOP_LENGTH = LOOP_CURVE.getLength();

// Find where the flat road ends and where the ramp drops fully underground.
let FLAT_END_T = 0.46;
let RAMP_END_T = 0.56;
{
  let exitedFlat = false;
  for (let i = 0; i <= 800; i++) {
    const t = i / 800;
    const y = LOOP_CURVE.getPointAt(t).y;
    if (!exitedFlat && t > 0.15 && y < 0.17) {
      exitedFlat = true;
      FLAT_END_T = t;
    }
    if (exitedFlat && y < -0.58) {
      RAMP_END_T = t;
      break;
    }
  }
}

const ROAD_SAMPLES: Array<{ x: number; z: number; t: number }> = Array.from({ length: 44 }, (_, i) => {
  const t = (i / 43) * FLAT_END_T;
  const p = LOOP_CURVE.getPointAt(t);
  return { x: p.x, z: p.z, t };
});

function nearestRoad(x: number, z: number): { dist: number; t: number } {
  let best = 1e9;
  let bestT = 0;
  for (let i = 0; i < ROAD_SAMPLES.length - 1; i++) {
    const a = ROAD_SAMPLES[i];
    const b = ROAD_SAMPLES[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz || 1;
    const u = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / len2, 0, 1);
    const px = a.x + dx * u;
    const pz = a.z + dz * u;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) {
      best = d;
      bestT = a.t + (b.t - a.t) * u;
    }
  }
  return { dist: best, t: bestT };
}

function nearestRoadT(x: number, z: number): number {
  return nearestRoad(x, z).t;
}

/** Places a vehicle on the loop at arc-length parameter t with a lateral lane offset. */
function placeOnLoop(
  obj: THREE.Object3D,
  t: number,
  lane: number,
  dir: 1 | -1,
  lift = 0,
): THREE.Vector3 {
  const p = LOOP_CURVE.getPointAt(t);
  const tan = LOOP_CURVE.getTangentAt(t);
  const hl = Math.hypot(tan.x, tan.z) || 1;
  const tx = tan.x / hl;
  const tz = tan.z / hl;
  obj.position.set(p.x - tz * lane, p.y + lift, p.z + tx * lane);
  obj.rotation.y = Math.atan2(dir * tx, dir * tz);
  obj.visible = p.y > -0.58;
  return p;
}

function edgeFade(x: number, z: number): number {
  const rn = Math.pow((Math.abs(x) / FOOT_RX) ** 4 + (Math.abs(z) / FOOT_RZ) ** 4, 0.25);
  return 1 - smoothstep(0.88, 1.0, rn);
}

function terrainHeight(x: number, z: number): number {
  const g = (dx: number, dz: number, sx: number, sz: number) =>
    Math.exp(-((dx / sx) ** 2 + (dz / sz) ** 2));
  const hills =
    1.8 * g(x + 2.2, z + 2.6, 3.0, 1.9) +
    1.0 * g(x + 3.2, z + 1.8, 1.8, 1.6) +
    1.5 * g(x + 0.85, z + 4.3, 1.9, 1.5) +
    3.0 * g(x + 5.0, z - 2.3, 1.6, 1.6) +
    0.65 * g(x + 0.9, z + 0.5, 2.0, 1.5) +
    1.05 * g(x - 5.0, z + 3.3, 1.45, 1.35);
  const fade = edgeFade(x, z);
  const pr = Math.hypot((x - POOL.x) / POOL.bowlRx, (z - POOL.z) / POOL.bowlRz);
  const bowl = 1 - smoothstep(0.72, 1.16, pr);
  let h = 0.13 + (hills * fade - POOL.depth * bowl);
  const roadDist = nearestRoad(x, z).dist;
  if (roadDist < 1.95) {
    const t = smoothstep(1.95, 1.08, roadDist);
    h = h * (1 - t) + 0.13 * t;
  }
  return h + 0.015 * Math.sin(x * 1.7) * Math.cos(z * 1.4) * fade;
}

/* ------------------------------------------------------------------ */
/* Island top, soil band and rock slab                                 */
/* ------------------------------------------------------------------ */

function buildTopSurface(): THREE.BufferGeometry {
  const points: Point2[] = BOUNDARY_ANGLES.map((a) => {
    const [x, z] = boundary(a, 1);
    return { x, z, y: terrainHeight(x, z) };
  });

  // Explicit pond-bowl vertices keep the low-poly shoreline crisp.
  const poolPts: Array<[number, number]> = [
    [POOL.x, POOL.z],
    [POOL.x - 0.85, POOL.z + 0.05],
    [POOL.x + 0.85, POOL.z + 0.05],
    [POOL.x, POOL.z - 0.72],
    [POOL.x, POOL.z + 0.72],
    [POOL.x - 0.58, POOL.z + 0.55],
    [POOL.x + 0.62, POOL.z + 0.55],
    [POOL.x - 0.6, POOL.z - 0.5],
    [POOL.x + 0.65, POOL.z - 0.48],
  ];
  for (const [px, pz] of poolPts) points.push({ x: px, z: pz, y: terrainHeight(px, pz) });

  // Jittered hex grid of interior points.
  const stepX = 0.84;
  const stepZ = 0.74;
  let row = 0;
  for (let z = -4.9; z <= 4.9; z += stepZ, row++) {
    const offset = row % 2 === 0 ? 0 : stepX * 0.5;
    for (let x = -5.6; x <= 5.6; x += stepX) {
      const seed = row * 11.3 + x * 3.7 + 4.1;
      const px = x + offset + (hash(seed, 1.3, 2.1) - 0.5) * 0.36;
      const pz = z + (hash(seed, 4.7, 3.3) - 0.5) * 0.34;
      const rn = Math.pow((Math.abs(px) / FOOT_RX) ** 4 + (Math.abs(pz) / FOOT_RZ) ** 4, 0.25);
      if (rn > 0.9) continue;
      const pr = Math.hypot((px - POOL.x) / (POOL.bowlRx * 0.95), (pz - POOL.z) / (POOL.bowlRz * 0.95));
      if (pr < 0.95) continue;
      points.push({ x: px, z: pz, y: terrainHeight(px, pz) });
    }
  }

  const tris2d = delaunay2D(points);
  const tris: Array<[V3, V3, V3]> = [];
  for (const [ia, ib, ic] of tris2d) {
    const a = points[ia];
    const b = points[ib];
    const c = points[ic];
    const cx = (a.x + b.x + c.x) / 3;
    const cz = (a.z + b.z + c.z) / 3;
    const rn = Math.pow((Math.abs(cx) / FOOT_RX) ** 4 + (Math.abs(cz) / FOOT_RZ) ** 4, 0.25);
    if (rn > 0.995) continue;
    tris.push(orientedTri([a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z], 'up'));
  }

  const geo = triGeometry(tris);
  const palette = [0x7dbb2c, 0x8bc637, 0x71b026, 0x96d043, 0x68a622, 0x84c033, 0x79b72a, 0x8fcb3c];
  return paintFaces(geo, (cx, cy, cz, _nx, _ny, _nz, fi) => {
    const c = new THREE.Color(pick(palette, fi * 1.43 + 3.2));
    c.offsetHSL(
      (hash(fi, 4.1, 2.2) - 0.5) * 0.014,
      0.02,
      (hash(fi, 8.3, 1.1) - 0.5) * 0.055 + THREE.MathUtils.clamp((cy - 0.8) * 0.018, -0.02, 0.05),
    );
    return c;
  });
}

function buildBaseGeometry(): THREE.BufferGeometry {
  const segments = BOUNDARY_SEGMENTS;
  const ringDefs = [
    { scale: 1.0, y: 0, jr: 0, jy: 0, kind: 'top' },
    { scale: 1.008, y: -0.12, jr: 0.002, jy: 0.01, kind: 'grass' },
    { scale: 0.998, y: -0.42, jr: 0.006, jy: 0.02, kind: 'soil' },
    { scale: 0.97, y: -1.4, jr: 0.024, jy: 0.1, kind: 'rock' },
    { scale: 0.92, y: -2.35, jr: 0.032, jy: 0.11, kind: 'rock' },
    { scale: 0.86, y: -2.88, jr: 0.03, jy: 0.06, kind: 'rock' },
  ];

  const rings: V3[][] = ringDefs.map((ring, ri) =>
    BOUNDARY_ANGLES.map((baseAngle, i) => {
      const angle = baseAngle + (hash(ri * 3.1, i * 2.3, 1.7) - 0.5) * (ri < 3 ? 0.01 : 0.035);
      const scale = ring.scale * (1 + (hash(ri * 4.7, i * 5.1, 8.3) - 0.5) * 2 * ring.jr);
      const [x, z] = boundary(angle, scale);
      let y = ring.y + (hash(ri * 1.9, i * 3.7, 6.1) - 0.5) * 2 * ring.jy;
      if (ring.kind === 'top') y = terrainHeight(x, z);
      return [x, y, z];
    }),
  );

  const tris: Array<[V3, V3, V3]> = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      const a = rings[r][i];
      const b = rings[r][j];
      const c = rings[r + 1][j];
      const d = rings[r + 1][i];
      if ((i + r) % 2 === 0) {
        tris.push(orientedTri(a, b, c, 'out'), orientedTri(a, c, d, 'out'));
      } else {
        tris.push(orientedTri(a, b, d, 'out'), orientedTri(b, c, d, 'out'));
      }
    }
  }
  const bottomCenter: V3 = [0, -2.98, 0];
  const lastRing = rings[rings.length - 1];
  for (let i = 0; i < segments; i++) {
    tris.push(orientedTri(lastRing[i], lastRing[(i + 1) % segments], bottomCenter, 'out'));
  }

  const geo = triGeometry(tris);
  const grassLip = [0x5f9f24, 0x6eac2c, 0x548f1f, 0x7ab833];
  const soil = [0xac6333, 0x9f582b, 0xb76e3c, 0x955025, 0xa65e2f];
  const rockWarm = [0xd6c09a, 0xcdb58f, 0xe0caa4, 0xc2aa88, 0xd2ba96, 0xc1ab89];
  const rockCool = [0xc0b19e, 0xb2a493, 0xcdbca8, 0xa79a8b, 0xc2b3a0];
  const rockGray = [0xb6aa9c, 0xa79d92, 0xc3b7a8, 0x9d9489];

  return paintFaces(geo, (cx, cy, cz, _nx, _ny, _nz, fi) => {
    if (cy > -0.12) {
      return new THREE.Color(pick(grassLip, fi * 1.7 + 1.2)).offsetHSL(0, 0.02, (hash(fi, 2.2, 5.1) - 0.5) * 0.05);
    }
    if (cy > -0.42) {
      return new THREE.Color(pick(soil, fi * 1.9 + 3.4)).offsetHSL(0, 0, (hash(fi, 4.4, 1.8) - 0.5) * 0.05);
    }
    // Front-left faces lean warm beige; right side turns cooler gray.
    const warm = THREE.MathUtils.clamp(0.86 + (cx * 0.38 - cz * 0.28) * 0.05, 0, 1);
    const roll = hash(fi * 2.3, 3.3, 7.1);
    let list = rockWarm;
    if (warm > 0.68) list = roll < 0.84 ? rockWarm : rockCool;
    else if (warm > 0.52) list = roll < 0.55 ? rockWarm : roll < 0.88 ? rockCool : rockGray;
    else list = roll < 0.55 ? rockCool : rockGray;
    const c = new THREE.Color(pick(list, fi * 1.61 + 5.2));
    const depth = THREE.MathUtils.clamp((-cy - 0.6) / 2.0, 0, 1);
    c.offsetHSL(0, 0, (hash(fi, 6.2, 3.3) - 0.5) * 0.05 - depth * 0.035);
    return c;
  });
}

/* ------------------------------------------------------------------ */
/* Water: pond surface + waterfall ribbon                              */
/* ------------------------------------------------------------------ */

function buildPoolWater(): THREE.BufferGeometry {
  const y = POOL.waterY;
  const points: Point2[] = [];
  const rimCount = 20;
  const rimScale = 1.28;
  for (let i = 0; i < rimCount; i++) {
    const a = (i / rimCount) * TAU + 0.14;
    const wob = 1 + 0.045 * Math.sin(3 * a + 0.6) + 0.03 * Math.cos(5 * a + 1.2);
    points.push({
      x: POOL.x + Math.cos(a) * POOL.rx * rimScale * wob,
      z: POOL.z + Math.sin(a) * POOL.rz * rimScale * wob,
      y,
    });
  }
  let row = 0;
  for (let z = POOL.z - POOL.rz * 1.1; z <= POOL.z + POOL.rz * 1.1; z += 0.44, row++) {
    const offset = row % 2 === 0 ? 0 : 0.21;
    for (let x = POOL.x - POOL.rx * 1.12; x <= POOL.x + POOL.rx * 1.12; x += 0.42) {
      const seed = row * 9.3 + x * 4.1 + 2.7;
      const px = x + offset + (hash(seed, 1.3, 2.1) - 0.5) * 0.26;
      const pz = z + (hash(seed, 4.7, 3.3) - 0.5) * 0.24;
      const rn = Math.hypot((px - POOL.x) / (POOL.rx * 1.14), (pz - POOL.z) / (POOL.rz * 1.14));
      if (rn > 0.94) continue;
      points.push({ x: px, z: pz, y });
    }
  }
  const tris2d = delaunay2D(points);
  const tris: Array<[V3, V3, V3]> = [];
  for (const [ia, ib, ic] of tris2d) {
    const a = points[ia];
    const b = points[ib];
    const c = points[ic];
    tris.push(orientedTri([a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], 'up'));
  }
  const geo = triGeometry(tris);
  const light = [0x67e2d8, 0x59d8d0, 0x74e6dc, 0x50d0ca];
  const mid = [0x43cbc7, 0x39c0c0, 0x4fd3ce, 0x31b5b8];
  const deep = [0x2ab1b6, 0x24a4ac, 0x35b9be, 0x2099a2];

  return paintFaces(geo, (cx, cy, cz, _nx, _ny, _nz, fi) => {
    let c: THREE.Color;
    if (cx < POOL.x - 0.3 && cz < POOL.z - 0.35) c = new THREE.Color(pick(light, fi * 1.7 + 2.2));
    else if (cz > POOL.z + 0.25 || cx > POOL.x + 0.6) c = new THREE.Color(pick(deep, fi * 2.1 + 4.4));
    else c = new THREE.Color(pick(mid, fi * 1.9 + 1.3));
    const reflectionRoll = hash(fi * 1.37, 4.2, 8.1);
    if (reflectionRoll < 0.21) c.lerp(new THREE.Color(0x9bf1e7), 0.62);
    else if (reflectionRoll > 0.86) c.lerp(new THREE.Color(0x78e6dc), 0.4);
    c.offsetHSL(0, 0.02, (hash(fi, 5.6, 3.2) - 0.5) * 0.05);
    return c;
  });
}

function buildWaterfallGeometry(): { geometry: THREE.BufferGeometry; foams: V3[] } {
  const widthTop = 1.6;
  const widthMid = 1.32;
  const widthBottom = 1.54;
  const height = 3.25;
  const rows = 7;
  const cols = 3;
  const verts: V3[][] = [];
  for (let r = 0; r <= rows; r++) {
    const s = r / rows;
    const w = s < 0.5 ? THREE.MathUtils.lerp(widthTop, widthMid, s * 2) : THREE.MathUtils.lerp(widthMid, widthBottom, (s - 0.5) * 2);
    const kink = 0.1 * Math.sin(s * Math.PI * 2.1) + 0.05 * s;
    const rowPts: V3[] = [];
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1) - 0.5;
      const jitter = (hash(r * 3.1, c * 2.7, 4.2) - 0.5) * 0.12;
      const x = u * w + kink + (c === 1 ? 0.02 * Math.sin(s * 9) : 0);
      const y = -s * height;
      const z = 0.1 * Math.sin(s * Math.PI * 1.6) + (c === 1 ? 0.09 : -0.03) + jitter * 0.35;
      rowPts.push([x, y, z]);
    }
    verts.push(rowPts);
  }
  const tris: Array<[V3, V3, V3]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = verts[r][c];
      const b = verts[r][c + 1];
      const d = verts[r + 1][c];
      const e = verts[r + 1][c + 1];
      if ((r + c) % 2 === 0) tris.push([a, b, e], [a, e, d]);
      else tris.push([a, b, d], [b, e, d]);
    }
  }
  const geo = triGeometry(tris);
  const palette = [0x41d8d2, 0x2fc8c8, 0x5fe3db, 0x27b9bc, 0x6fe9e0, 0x39cfcc, 0x4ddcd5];
  const painted = paintFaces(geo, (cx, cy, cz, _nx, _ny, _nz, fi) => {
    const c = new THREE.Color(pick(palette, fi * 1.63 + 2.4));
    // lighter central ribbon, deeper teal edges
    const edge = Math.min(1, Math.abs(cx) / 0.62);
    c.offsetHSL(0, 0.02, (hash(fi, 3.3, 7.7) - 0.5) * 0.07 + (0.5 - edge) * 0.08 + (cy / height + 0.5) * 0.04);
    return c;
  });

  const foams: V3[] = [];
  for (let i = 0; i < 6; i++) {
    const u = (i / 5 - 0.5) * 1.2;
    foams.push([u, -height + 0.04, 0.14 + (i % 2) * 0.12]);
  }
  return { geometry: painted, foams };
}

/* ------------------------------------------------------------------ */
/* Reusable low-poly prop builders                                     */
/* ------------------------------------------------------------------ */

const ROCK_PALETTE = [0xbfb2a0, 0xab9e8e, 0xcabca9, 0x998d80, 0xb3a694];

function createRock(radius: number, seed: number, palette = ROCK_PALETTE): THREE.Mesh {
  const geo = new THREE.DodecahedronGeometry(radius, 0);
  displaceIndexed(geo, radius * 0.16, 0.85, seed);
  geo.rotateY(seed * 1.7);
  const painted = paintFaces(geo, (_cx, _cy, _cz, _nx, ny, _nz, fi) => {
    const c = new THREE.Color(pick(palette, fi * 1.9 + seed));
    c.offsetHSL(0, 0, (hash(fi, seed, 3.1) - 0.5) * 0.07 + ny * 0.035);
    return c;
  });
  const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.95 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createRockTower(radius: number, height: number, seed: number, palette: number[]): THREE.Mesh {
  const segments = 7;
  const ringDefs = [
    { y: -0.15, r: 1.0, jr: 0.1, jy: 0.06 },
    { y: height * 0.42, r: 0.9, jr: 0.1, jy: 0.12 },
    { y: height * 0.78, r: 0.74, jr: 0.12, jy: 0.12 },
    { y: height, r: 0.46, jr: 0.14, jy: 0.08 },
  ];
  const rings: V3[][] = ringDefs.map((ring, ri) =>
    Array.from({ length: segments }, (_, i) => {
      const a = (i / segments) * TAU + ri * 0.35 + (hash(ri * 2.3, i * 3.1, seed) - 0.5) * 0.32;
      const rr = radius * ring.r * (1 + (hash(ri * 4.1, i * 5.7, seed + 1) - 0.5) * 2 * ring.jr);
      return [
        Math.cos(a) * rr + (hash(ri, i, seed + 2) - 0.5) * 0.12,
        ring.y + (hash(ri * 1.7, i * 2.9, seed + 3) - 0.5) * 2 * ring.jy,
        Math.sin(a) * rr + (hash(ri, i, seed + 4) - 0.5) * 0.12,
      ];
    }),
  );
  const apex: V3 = [
    (hash(seed, 1.1, 2.2) - 0.5) * radius * 0.35,
    height + 0.12,
    (hash(seed, 3.3, 4.4) - 0.5) * radius * 0.35,
  ];
  const tris: Array<[V3, V3, V3]> = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      const a = rings[r][i];
      const b = rings[r][j];
      const c = rings[r + 1][j];
      const d = rings[r + 1][i];
      if ((i + r) % 2 === 0) tris.push(orientedTri(a, b, c, 'out'), orientedTri(a, c, d, 'out'));
      else tris.push(orientedTri(a, b, d, 'out'), orientedTri(b, c, d, 'out'));
    }
  }
  const top = rings[rings.length - 1];
  for (let i = 0; i < segments; i++) tris.push(orientedTri(top[i], top[(i + 1) % segments], apex, 'out'));
  const geo = triGeometry(tris);
  const painted = paintFaces(geo, (cx, cy, cz, _nx, ny, _nz, fi) => {
    const c = new THREE.Color(pick(palette, fi * 1.71 + seed));
    c.offsetHSL(0, 0, (hash(fi, seed, 5.3) - 0.5) * 0.07 + ny * 0.03 + (cy / height) * 0.03);
    return c;
  });
  const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.95 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createPeak(radius: number, height: number, seed: number): THREE.Mesh {
  const segments = 8;
  const ringsDef = [
    { y: -0.25, r: 1.0, jr: 0.08 },
    { y: height * 0.46, r: 0.62, jr: 0.1 },
  ];
  const rings: V3[][] = ringsDef.map((ring, ri) =>
    Array.from({ length: segments }, (_, i) => {
      const a = (i / segments) * TAU + ri * 0.38 + (hash(ri * 2.1, i * 3.3, seed) - 0.5) * 0.28;
      const rr = radius * ring.r * (1 + (hash(ri * 4.3, i * 2.7, seed + 1) - 0.5) * 2 * ring.jr);
      return [
        Math.cos(a) * rr,
        ring.y + (hash(ri, i, seed + 2) - 0.5) * 0.16,
        Math.sin(a) * rr,
      ];
    }),
  );
  const apex: V3 = [(hash(seed, 1.7, 2.3) - 0.5) * 0.28, height, (hash(seed, 4.1, 5.2) - 0.5) * 0.28];
  const tris: Array<[V3, V3, V3]> = [];
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;
    const a = rings[0][i];
    const b = rings[0][j];
    const c = rings[1][j];
    const d = rings[1][i];
    if (i % 2 === 0) tris.push(orientedTri(a, b, c, 'out'), orientedTri(a, c, d, 'out'));
    else tris.push(orientedTri(a, b, d, 'out'), orientedTri(b, c, d, 'out'));
    tris.push(orientedTri(rings[1][i], rings[1][j], apex, 'out'));
  }
  const geo = triGeometry(tris);
  const palette = [0x86c23a, 0x79b631, 0x6eab2b, 0x8fcb43, 0x63a025, 0x7dbb34, 0x94d04a];
  const painted = paintFaces(geo, (cx, cy, cz, _nx, ny, _nz, fi) => {
    const c = new THREE.Color(pick(palette, fi * 1.57 + seed * 2.2));
    c.offsetHSL(0, 0.02, (hash(fi, seed, 6.1) - 0.5) * 0.06 + ny * 0.03 + (cy / height) * 0.035);
    return c;
  });
  const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.86 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createPine(scale: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.15, 0.85, 6),
    new THREE.MeshStandardMaterial({ color: 0x6f4a2c, flatShading: true, roughness: 0.95 }),
  );
  trunk.position.y = 0.42;
  trunk.castShadow = true;
  group.add(trunk);
  const tiers = [
    { r: 0.82, h: 0.9, y: 0.88 },
    { r: 0.66, h: 0.82, y: 1.34 },
    { r: 0.5, h: 0.74, y: 1.78 },
    { r: 0.33, h: 0.64, y: 2.18 },
  ];
  const palette = [0x2f6b28, 0x3a7a2d, 0x285d21, 0x458a33, 0x356f27, 0x24541d];
  tiers.forEach((tier, ti) => {
    const cone = new THREE.ConeGeometry(tier.r, tier.h, 6, 1, false);
    cone.rotateY(ti * 0.5 + seed);
    displaceIndexed(cone, 0.045 * (1 - ti * 0.1), 0.3, seed + ti * 2.7);
    const painted = paintFaces(cone, (_cx, cy, _cz, _nx, _ny, _nz, fi) => {
      const c = new THREE.Color(pick(palette, seed + ti * 2.3 + fi * 1.4));
      c.offsetHSL(0, 0.02, (hash(fi, seed, ti + 1.9) - 0.5) * 0.06 + ti * 0.012 + cy * 0.006);
      return c;
    });
    const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.85 }));
    mesh.position.y = tier.y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  group.scale.setScalar(scale);
  return group;
}

function createLeafyTree(scale: number, seed: number, lean = 0.5): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x8a5a30, flatShading: true, roughness: 0.94 });
  const barkDark = new THREE.MeshStandardMaterial({ color: 0x6d4525, flatShading: true, roughness: 0.94 });
  const p0 = new THREE.Vector3(0, 0, 0);
  const p1 = new THREE.Vector3(lean * 0.14, 1.0, 0);
  const p2 = new THREE.Vector3(lean * 0.34, 1.86, 0.02);
  addLimb(group, p0, p1, 0.19, 0.15, barkDark);
  addLimb(group, p1, p2, 0.15, 0.11, barkMat);
  addLimb(group, new THREE.Vector3(lean * 0.16, 1.25, 0), new THREE.Vector3(-0.55, 2.12, 0.06), 0.09, 0.05, barkMat);
  addLimb(group, new THREE.Vector3(lean * 0.24, 1.48, 0), new THREE.Vector3(0.6, 2.08, 0.05), 0.09, 0.05, barkMat);
  addLimb(group, p2, new THREE.Vector3(lean * 0.24, 2.46, 0.02), 0.105, 0.07, barkMat);

  const puffs: Array<{ p: [number, number, number]; r: number }> = [
    { p: [0.0, 2.78, 0.0], r: 0.64 },
    { p: [-0.56, 2.54, 0.05], r: 0.5 },
    { p: [-0.86, 2.2, 0.06], r: 0.43 },
    { p: [0.66, 2.44, 0.05], r: 0.52 },
    { p: [0.42, 2.02, 0.24], r: 0.37 },
    { p: [-0.38, 2.02, 0.28], r: 0.34 },
    { p: [0.06, 2.44, -0.42], r: 0.44 },
  ];
  const palette = [0x98cf42, 0x87c336, 0x76b52c, 0xa6d950, 0x6ca828, 0x91cb3d];
  puffs.forEach((puff, pi) => {
    const geo = displaceIndexed(new THREE.IcosahedronGeometry(puff.r, 1), puff.r * 0.16, 0.95, seed + pi * 2.5);
    geo.rotateY(seed * 0.7 + pi * 0.8);
    const painted = paintFaces(geo, (_cx, cy, _cz, _nx, _ny, _nz, fi) => {
      const c = new THREE.Color(pick(palette, seed + pi * 2.9 + fi * 1.6));
      c.offsetHSL(0, 0.02, (hash(fi, seed + pi, 4.2) - 0.5) * 0.07 + (cy / puff.r) * 0.02);
      return c;
    });
    const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.8 }));
    mesh.position.set(puff.p[0], puff.p[1], puff.p[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  group.scale.setScalar(scale);
  return group;
}

function createBush(scale: number, seed: number, palette = [0x74b43a, 0x5f9e2e, 0x86c448, 0x4f8d27, 0x6aa834]): THREE.Group {
  const group = new THREE.Group();
  const puffs: Array<[number, number, number, number]> = [
    [0, 0.3, 0, 0.4],
    [-0.36, 0.22, 0.06, 0.3],
    [0.34, 0.24, -0.05, 0.31],
    [0.08, 0.2, 0.3, 0.27],
    [-0.16, 0.2, -0.28, 0.26],
  ];
  puffs.forEach(([px, py, pz, r], i) => {
    const geo = displaceIndexed(new THREE.IcosahedronGeometry(r * scale, 1), r * scale * 0.14, 1, seed + i * 2.2);
    const painted = paintFaces(geo, (_cx, _cy, _cz, _nx, _ny, _nz, fi) => {
      return new THREE.Color(pick(palette, seed + i * 3.1 + fi * 1.7)).offsetHSL(
        0,
        0.02,
        (hash(fi, seed, i + 1.1) - 0.5) * 0.07,
      );
    });
    const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.84 }));
    mesh.position.set(px * scale, py * scale, pz * scale);
    mesh.rotation.y = seed + i;
    mesh.castShadow = true;
    group.add(mesh);
  });
  return group;
}

function buildFrondGeometry(
  length: number,
  width: number,
  lift: number,
  droop: number,
  seed: number,
  palette: number[],
): THREE.BufferGeometry {
  const rows = 7;
  const verts: V3[][] = [];
  for (let r = 0; r <= rows; r++) {
    const s = r / rows;
    const y = lift * Math.sin(Math.PI * s * 0.9) - droop * Math.pow(s, 1.8);
    const z = s * length;
    const w = width * Math.sin(Math.PI * Math.pow(s, 0.72));
    const edgeDrop = w * 0.28;
    verts.push([
      [-w, y - edgeDrop, z],
      [0, y + 0.03, z],
      [w, y - edgeDrop, z],
    ]);
  }
  const tris: Array<[V3, V3, V3]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      const a = verts[r][c];
      const b = verts[r][c + 1];
      const d = verts[r + 1][c];
      const e = verts[r + 1][c + 1];
      tris.push([a, b, e], [a, e, d]);
    }
  }
  const geo = triGeometry(tris);
  return paintFaces(geo, (cx, cy, cz, _nx, _ny, _nz, fi) => {
    const s = THREE.MathUtils.clamp(cz / length, 0, 1);
    const c = new THREE.Color(pick(palette, seed + fi * 1.7 + s * 2.1));
    c.offsetHSL(0, 0.02, (hash(fi, seed, 4.4) - 0.5) * 0.07 + (0.5 - Math.abs(cx) / Math.max(width, 0.01)) * 0.05);
    return c;
  });
}

function createBroadLeafPlant(scale: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const palette = [0x3f8130, 0x4e923b, 0x337029, 0x5aa143, 0x468936];
  const count = 7;
  for (let i = 0; i < count; i++) {
    const pivot = new THREE.Group();
    const len = (0.72 + hash(seed, i, 1.4) * 0.32) * scale;
    const geo = buildFrondGeometry(len, len * 0.26, len * 0.34, len * 0.42, seed + i * 2.3, palette);
    const mesh = new THREE.Mesh(
      geo,
      facetedMaterial({ roughness: 0.82, side: THREE.DoubleSide }),
    );
    mesh.castShadow = true;
    pivot.add(mesh);
    pivot.rotation.y = (i / count) * TAU + seed * 0.7;
    pivot.rotation.x = -(0.32 + hash(seed, i, 6.1) * 0.38);
    group.add(pivot);
  }
  return group;
}

function createGrassTuft(scale: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const palette = [0x4f9c20, 0x69b52a, 0x7fc432, 0x3f8919, 0x5daa25];
  const count = 5;
  for (let i = 0; i < count; i++) {
    const h = (0.28 + hash(seed, i, 2.4) * 0.22) * scale;
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.045 * scale, h, 3),
      new THREE.MeshStandardMaterial({ color: pick(palette, seed + i * 2.1), flatShading: true, roughness: 0.88 }),
    );
    const a = (i / count) * TAU + seed;
    const lean = 0.25 + hash(seed, i, 5.2) * 0.35;
    blade.position.set(Math.cos(a) * 0.07 * scale, h * 0.46, Math.sin(a) * 0.07 * scale);
    blade.rotation.set(Math.sin(a) * lean, a, -Math.cos(a) * lean);
    blade.castShadow = true;
    group.add(blade);
  }
  return group;
}

function createFlowerCluster(colors: number[], seed: number): THREE.Group {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4d8f26, flatShading: true, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5da32c, flatShading: true, roughness: 0.88 });
  const count = 3 + Math.floor(hash(seed, 2.2, 1.3) * 2);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + seed;
    const h = 0.18 + hash(seed, i, 3.1) * 0.14;
    const bx = Math.cos(a) * 0.12;
    const bz = Math.sin(a) * 0.12;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, h, 4), stemMat);
    stem.position.set(bx, h * 0.5, bz);
    stem.rotation.z = -Math.cos(a) * 0.2;
    const blossom = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.075, 0),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], flatShading: true, roughness: 0.7 }),
    );
    blossom.position.set(bx + Math.cos(a) * 0.04, h + 0.03, bz + Math.sin(a) * 0.04);
    const center = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.032, 0),
      new THREE.MeshStandardMaterial({ color: 0xffd84a, flatShading: true, roughness: 0.7 }),
    );
    center.position.copy(blossom.position);
    center.position.y += 0.04;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 3), leafMat);
    leaf.position.set(bx * 1.2, 0.07, bz * 1.2);
    leaf.rotation.set(Math.sin(a) * 0.8, a, -Math.cos(a) * 0.8);
    group.add(stem, blossom, center, leaf);
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* Tunnel portal                                                       */
/* ------------------------------------------------------------------ */

function createTunnelPortal(): THREE.Group {
  const group = new THREE.Group();
  const stoneColors = [0xc6b59e, 0xd2c2ab, 0xb8a791, 0xdacbb4, 0xad9c88, 0xc1b09a];
  const matCache = new Map<number, THREE.MeshStandardMaterial>();
  const getStoneMat = (hex: number) => {
    if (!matCache.has(hex)) {
      matCache.set(hex, new THREE.MeshStandardMaterial({ color: hex, flatShading: true, roughness: 0.95 }));
    }
    return matCache.get(hex)!;
  };
  const addBlock = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rotZ = 0,
    hex = pick(stoneColors, x * 3.1 + y * 5.2 + z * 2.3),
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), getStoneMat(hex));
    mesh.position.set(x, y, z);
    mesh.rotation.z = rotZ;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Dark tunnel tube behind the arch (floor, walls, ceiling, back wall)
  const tunnelDark = new THREE.MeshStandardMaterial({ color: 0x1d1e20, flatShading: true, roughness: 1 });
  const tunnelFloor = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.04, 2.3), new THREE.MeshStandardMaterial({ color: 0x242426, roughness: 1 }));
  tunnelFloor.position.set(0, 0.03, -1.1);
  group.add(tunnelFloor);
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 2.3), tunnelDark);
  wallL.position.set(-0.96, 1.12, -1.1);
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 2.3), tunnelDark);
  wallR.position.set(0.96, 1.12, -1.1);
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.12, 2.3), tunnelDark);
  ceiling.position.set(0, 2.18, -1.1);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.4, 0.12), new THREE.MeshBasicMaterial({ color: 0x070809 }));
  backWall.position.set(0, 1.12, -2.26);
  group.add(wallL, wallR, ceiling, backWall);

  const r = 0.96;
  const jambH = 1.2;
  const depth = 0.7;

  // Dark arch-shaped mouth set slightly back so nothing shows through the tunnel.
  const mouthShape = new THREE.Shape();
  mouthShape.moveTo(-1.12, 0);
  mouthShape.lineTo(1.12, 0);
  mouthShape.lineTo(1.12, jambH);
  mouthShape.absarc(0, jambH, 1.12, 0, Math.PI, false);
  mouthShape.closePath();
  const mouth = new THREE.Mesh(
    new THREE.ShapeGeometry(mouthShape, 16),
    new THREE.MeshBasicMaterial({ color: 0x08090b, side: THREE.DoubleSide }),
  );
  mouth.position.set(0, 0, 0.0);
  group.add(mouth);

  // Jamb piers (3 blocks each side)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      addBlock(0.68, 0.4, depth, side * (r + 0.34), 0.2 + i * 0.4, 0.03, 0, pick(stoneColors, side * 3 + i * 2.7));
    }
  }

  // Arch voussoirs, slightly proud of the wall so the arch reads clearly
  const archCount = 9;
  for (let i = 0; i < archCount; i++) {
    const a = ((i + 0.5) / archCount) * Math.PI;
    const rad = r + 0.25;
    addBlock(
      0.56,
      0.5,
      depth + 0.08,
      Math.cos(a) * rad,
      jambH + Math.sin(a) * rad,
      0.07,
      a - Math.PI / 2,
      pick(stoneColors, i * 2.3 + 1.1),
    );
  }

  // Corner fillers above the arch shoulders
  addBlock(0.62, 0.52, depth, -1.31, 2.03, 0.0, 0, 0xbaa992);
  addBlock(0.62, 0.52, depth, 1.31, 2.03, 0.0, 0, 0xc8b7a0);
  addBlock(0.66, 0.4, depth, -1.33, 2.45, 0.0, 0, 0xaf9e8a);
  addBlock(0.66, 0.4, depth, 1.33, 2.45, 0.0, 0, 0xbdac95);

  // Top cornice slabs
  addBlock(3.5, 0.26, 0.88, 0, 2.73, 0.08, 0, 0xc6b59f);
  addBlock(3.78, 0.16, 1.0, 0, 2.95, 0.12, 0, 0xd2c2ab);

  // Rough stone buttress stepping down on the right shoulder
  addBlock(0.74, 0.68, 0.8, 1.98, 0.42, -0.02, 0.04, 0xa89883);
  addBlock(0.68, 0.62, 0.76, 2.04, 0.98, -0.08, -0.06, 0xb4a38d);
  addBlock(0.64, 0.58, 0.74, 1.98, 1.52, -0.14, 0.08, 0xbfae97);
  addBlock(0.62, 0.52, 0.72, 1.76, 2.04, -0.2, -0.1, 0xac9b86);

  return group;
}

/* ------------------------------------------------------------------ */
/* Palm, monkey, sign, vehicles, foxes                                  */
/* ------------------------------------------------------------------ */

/**
 * A grass-covered hill with a stone-arched tunnel bored through it.
 * Local +Z is the outward-facing mouth (what you see from the road approach);
 * the bore runs toward local -Z. Vehicles drive in, vanish inside, and the
 * grassy roof hides the whole seam.
 */
function createHillPortal(): THREE.Group {
  const group = new THREE.Group();
  const stoneColors = [0xc6b59e, 0xd2c2ab, 0xb8a791, 0xdacbb4, 0xad9c88, 0xc1b09a];
  const matCache = new Map<number, THREE.MeshStandardMaterial>();
  const getStoneMat = (hex: number) => {
    if (!matCache.has(hex)) {
      matCache.set(hex, new THREE.MeshStandardMaterial({ color: hex, flatShading: true, roughness: 0.95 }));
    }
    return matCache.get(hex)!;
  };
  const addBlock = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rotZ = 0,
    hex = pick(stoneColors, x * 3.1 + y * 5.2 + z * 2.3),
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), getStoneMat(hex));
    mesh.position.set(x, y, z);
    mesh.rotation.z = rotZ;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Opening radius / jamb height define the arch the vehicles drive through.
  const r = 0.95;
  const jambH = 0.85;
  const boreDepth = 2.5;
  const boreCenterZ = -1.1;

  /* ---------- Dark tunnel bore (floor, walls, ceiling, back) ---------- */
  const tunnelDark = new THREE.MeshStandardMaterial({ color: 0x1d1e21, flatShading: true, roughness: 1 });
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.06, boreDepth),
    new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 1 }),
  );
  floor.position.set(0, 0.04, boreCenterZ);
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, boreDepth), tunnelDark);
  wallL.position.set(-0.98, 1.02, boreCenterZ);
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, boreDepth), tunnelDark);
  wallR.position.set(0.98, 1.02, boreCenterZ);
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, boreDepth), tunnelDark);
  ceiling.position.set(0, 2.02, boreCenterZ);
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 2.1, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x070809 }),
  );
  backWall.position.set(0, 1.0, boreCenterZ - boreDepth / 2 - 0.08);
  group.add(floor, wallL, wallR, ceiling, backWall);

  /* ---------- Dark arch-shaped mouth (hides the hill behind the opening) ---------- */
  const mouthShape = new THREE.Shape();
  mouthShape.moveTo(-r, 0);
  mouthShape.lineTo(r, 0);
  mouthShape.lineTo(r, jambH);
  mouthShape.absarc(0, jambH, r, 0, Math.PI, false);
  mouthShape.closePath();
  const mouth = new THREE.Mesh(
    new THREE.ShapeGeometry(mouthShape, 16),
    new THREE.MeshBasicMaterial({ color: 0x060709, side: THREE.DoubleSide }),
  );
  mouth.position.set(0, 0, -0.16);
  group.add(mouth);

  /* ---------- Stone shell around the bore so no dark leaks out ---------- */
  const shellWarm = new THREE.MeshStandardMaterial({ color: 0xb9a78e, flatShading: true, roughness: 0.95 });
  const shellCool = new THREE.MeshStandardMaterial({ color: 0xa89783, flatShading: true, roughness: 0.95 });
  const shellL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.1, boreDepth), shellWarm);
  shellL.position.set(-1.26, 1.02, boreCenterZ);
  const shellR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.1, boreDepth), shellCool);
  shellR.position.set(1.26, 1.02, boreCenterZ);
  const shellRoof = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.22, boreDepth), shellWarm);
  shellRoof.position.set(0, 2.08, boreCenterZ);
  shellL.castShadow = shellR.castShadow = shellRoof.castShadow = true;
  group.add(shellL, shellR, shellRoof);

  /* ---------- Stone jamb piers flanking the opening ---------- */
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      addBlock(
        0.58,
        0.42,
        0.72,
        side * (r + 0.29),
        0.21 + i * 0.42,
        0.02,
        0,
        pick(stoneColors, side * 3 + i * 2.7),
      );
    }
  }

  /* ---------- Voussoir arch spanning the opening ---------- */
  const archCount = 7;
  for (let i = 0; i < archCount; i++) {
    const a = ((i + 0.5) / archCount) * Math.PI;
    const rad = r + 0.23;
    addBlock(
      0.58,
      0.48,
      0.78,
      Math.cos(a) * rad,
      jambH + Math.sin(a) * rad,
      0.06,
      a - Math.PI / 2,
      pick(stoneColors, i * 2.3 + 1.1),
    );
  }

  /* ---------- Keystone + lintel capping the portal face ---------- */
  addBlock(0.5, 0.42, 0.8, 0, jambH + r + 0.3, 0.06, 0, 0xdacbb4);
  addBlock(2.42, 0.2, 0.86, 0, jambH + r + 0.62, 0.08, 0, 0xc6b59f);
  addBlock(2.62, 0.13, 0.94, 0, jambH + r + 0.78, 0.1, 0, 0xd2c2ab);

  return group;
}

function createGrassMound(radius: number, height: number, seed: number): THREE.Mesh {
  const segments = 11;
  const ringDefs = [
    { y: -0.35, r: 1.0, jr: 0.07 },
    { y: height * 0.34, r: 0.87, jr: 0.09 },
    { y: height * 0.64, r: 0.64, jr: 0.1 },
    { y: height * 0.86, r: 0.34, jr: 0.12 },
  ];
  const rings: V3[][] = ringDefs.map((ring, ri) =>
    Array.from({ length: segments }, (_, i) => {
      const a = (i / segments) * TAU + ri * 0.3 + (hash(ri * 2.3, i * 3.1, seed) - 0.5) * 0.25;
      const rr = radius * ring.r * (1 + (hash(ri * 4.1, i * 5.7, seed + 1) - 0.5) * 2 * ring.jr);
      return [
        Math.cos(a) * rr,
        ring.y + (hash(ri, i, seed + 2) - 0.5) * 0.14,
        Math.sin(a) * rr,
      ];
    }),
  );
  const apex: V3 = [(hash(seed, 1.1, 2.2) - 0.5) * 0.4, height, (hash(seed, 3.3, 4.4) - 0.5) * 0.4];
  const tris: Array<[V3, V3, V3]> = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      const a = rings[r][i];
      const b = rings[r][j];
      const c = rings[r + 1][j];
      const d = rings[r + 1][i];
      if ((i + r) % 2 === 0) tris.push(orientedTri(a, b, c, 'out'), orientedTri(a, c, d, 'out'));
      else tris.push(orientedTri(a, b, d, 'out'), orientedTri(b, c, d, 'out'));
    }
  }
  const top = rings[rings.length - 1];
  for (let i = 0; i < segments; i++) tris.push(orientedTri(top[i], top[(i + 1) % segments], apex, 'out'));
  const geo = triGeometry(tris);
  const palette = [0x7dbb2c, 0x8bc637, 0x71b026, 0x96d043, 0x68a622, 0x84c033, 0x79b72a, 0x8fcb3c];
  const painted = paintFaces(geo, (cx, cy, cz, _nx, ny, _nz, fi) => {
    const c = new THREE.Color(pick(palette, fi * 1.53 + seed * 1.9));
    c.offsetHSL(0, 0.02, (hash(fi, seed, 5.3) - 0.5) * 0.055 + ny * 0.025 + (cy / height) * 0.025);
    return c;
  });
  const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.88 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createPalmTree(): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0xa87948, flatShading: true, roughness: 0.9 });
  const trunkDark = new THREE.MeshStandardMaterial({ color: 0x8d6238, flatShading: true, roughness: 0.9 });

  const trunkPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 1.15, 0.02),
    new THREE.Vector3(0.16, 2.3, 0.03),
    new THREE.Vector3(0.34, 3.45, 0.02),
  ];
  const radii = [0.26, 0.22, 0.18, 0.15];
  for (let i = 0; i < trunkPts.length - 1; i++) {
    addLimb(tree, trunkPts[i], trunkPts[i + 1], radii[i], radii[i + 1], i % 2 === 0 ? trunkMat : trunkDark, 6);
  }

  const crown = new THREE.Group();
  crown.position.set(0.34, 3.5, 0.02);
  tree.add(crown);

  const frondPalette = [0x8fcc3e, 0x7dbb34, 0xa4d955, 0x6fad2c, 0x98d34a, 0x84c238];
  const frondCount = 9;
  for (let i = 0; i < frondCount; i++) {
    const pivot = new THREE.Group();
    const len = 2.15 + hash(3.1, i, 1.7) * 0.5;
    const geo = buildFrondGeometry(len, 0.64 + hash(i, 2.2, 4.1) * 0.1, 0.58, 0.72 + hash(i, 5.1, 2.3) * 0.2, 2.4 + i * 2.3, frondPalette);
    const frond = new THREE.Mesh(geo, facetedMaterial({ roughness: 0.8, side: THREE.DoubleSide }));
    frond.castShadow = true;
    pivot.add(frond);
    pivot.rotation.y = (i / frondCount) * TAU + 0.25;
    pivot.rotation.x = -(0.3 + hash(i, 7.2, 1.9) * 0.42);
    crown.add(pivot);
  }

  const fruitMat = new THREE.MeshStandardMaterial({ color: 0xd9c84a, flatShading: true, roughness: 0.6 });
  const fruitMat2 = new THREE.MeshStandardMaterial({ color: 0xb8c23e, flatShading: true, roughness: 0.6 });
  for (let i = 0; i < 4; i++) {
    const fruit = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), i % 2 === 0 ? fruitMat : fruitMat2);
    fruit.position.set(Math.cos(i * 1.57 + 0.4) * 0.2, -0.12 - (i % 2) * 0.08, Math.sin(i * 1.57 + 0.4) * 0.2);
    crown.add(fruit);
  }
  return tree;
}

function createMonkey(): { group: THREE.Group; head: THREE.Group; armR: THREE.Group; tail: THREE.Group } {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const fur = new THREE.MeshStandardMaterial({ color: 0x8f532b, flatShading: true, roughness: 0.9 });
  const furDark = new THREE.MeshStandardMaterial({ color: 0x73401f, flatShading: true, roughness: 0.9 });
  const tan = new THREE.MeshStandardMaterial({ color: 0xe8c39a, flatShading: true, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b1c13, flatShading: true, roughness: 0.8 });

  // Hunched sitting torso
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), fur);
  body.position.set(0, 0.46, -0.04);
  body.scale.set(0.9, 1.12, 0.84);
  body.rotation.x = 0.22;
  body.castShadow = true;
  const hump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), furDark);
  hump.position.set(0, 0.58, -0.14);
  hump.scale.set(0.95, 1.0, 0.9);
  const belly = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), tan);
  belly.position.set(0, 0.42, 0.18);
  belly.scale.set(0.72, 0.92, 0.42);
  rig.add(body, hump, belly);

  // Head group so it can look around
  const head = new THREE.Group();
  head.position.set(0, 0.84, 0.18);
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), fur);
  skull.scale.set(1.0, 0.96, 0.95);
  skull.castShadow = true;
  const face = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), tan);
  face.position.set(0, -0.02, 0.14);
  face.scale.set(0.98, 0.9, 0.5);
  const muzzle = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 1), tan);
  muzzle.position.set(0, -0.08, 0.22);
  muzzle.scale.set(1.05, 0.8, 0.85);
  const nose = new THREE.Mesh(new THREE.IcosahedronGeometry(0.028, 0), dark);
  nose.position.set(0, -0.04, 0.31);
  head.add(skull, face, muzzle, nose);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), fur);
    ear.position.set(side * 0.23, 0.02, -0.02);
    ear.scale.set(0.5, 1.0, 0.9);
    const innerEar = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), tan);
    innerEar.position.set(side * 0.245, 0.02, 0.03);
    innerEar.scale.set(0.4, 0.9, 0.75);
    const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), dark);
    eye.position.set(side * 0.075, 0.03, 0.275);
    head.add(ear, innerEar, eye);
  }
  rig.add(head);

  // Left arm planted on the ground
  addLimb(rig, new THREE.Vector3(-0.26, 0.62, 0.1), new THREE.Vector3(-0.3, 0.08, 0.34), 0.08, 0.065, fur, 5);
  const handL = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), tan);
  handL.position.set(-0.31, 0.05, 0.37);
  handL.scale.set(0.9, 0.65, 1.1);
  rig.add(handL);

  // Right arm in a pivot group (raises to scratch its head)
  const armR = new THREE.Group();
  armR.position.set(0.26, 0.62, 0.1);
  addLimb(armR, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.04, -0.54, 0.22), 0.08, 0.065, fur, 5);
  const handR = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), tan);
  handR.position.set(0.05, -0.58, 0.25);
  handR.scale.set(0.9, 0.65, 1.1);
  armR.add(handR);
  rig.add(armR);

  // Bent sitting legs + feet
  for (const side of [-1, 1]) {
    addLimb(
      rig,
      new THREE.Vector3(side * 0.18, 0.3, 0.0),
      new THREE.Vector3(side * 0.27, 0.2, 0.28),
      0.1,
      0.085,
      furDark,
      5,
    );
    addLimb(
      rig,
      new THREE.Vector3(side * 0.27, 0.2, 0.28),
      new THREE.Vector3(side * 0.26, 0.07, 0.34),
      0.075,
      0.06,
      fur,
      5,
    );
    const foot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), tan);
    foot.position.set(side * 0.27, 0.05, 0.4);
    foot.scale.set(0.9, 0.6, 1.25);
    rig.add(foot);
  }

  // Long tail trailing along the ground behind
  const tail = new THREE.Group();
  tail.position.set(0, 0.26, -0.2);
  const tailPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.12, -0.15, -0.28),
    new THREE.Vector3(0.32, -0.2, -0.58),
    new THREE.Vector3(0.55, -0.2, -0.82),
    new THREE.Vector3(0.72, -0.19, -1.02),
  ];
  for (let i = 0; i < tailPts.length - 1; i++) {
    addLimb(tail, tailPts[i], tailPts[i + 1], 0.055 - i * 0.005, 0.048 - i * 0.005, fur, 5);
  }
  rig.add(tail);

  root.scale.setScalar(1.06);
  return { group: root, head, armR, tail };
}

function createSignPost(): THREE.Group {
  const group = new THREE.Group();
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x6e4a2c, flatShading: true, roughness: 0.95 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xb88955, flatShading: true, roughness: 0.9 });
  const woodLight = new THREE.MeshStandardMaterial({ color: 0xc89a64, flatShading: true, roughness: 0.9 });

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.28, 0.12), woodDark);
  post.position.y = 0.64;
  post.castShadow = true;
  group.add(post);

  const makeArrow = (y: number, len: number, mat: THREE.Material, tilt: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.11);
    shape.lineTo(len - 0.2, 0.11);
    shape.lineTo(len, 0);
    shape.lineTo(len - 0.2, -0.11);
    shape.lineTo(0, -0.11);
    shape.lineTo(0.08, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: false });
    geo.translate(-0.1, 0, -0.045);
    const board = new THREE.Mesh(geo, mat);
    board.position.set(0.02, y, 0.05);
    board.rotation.z = tilt;
    board.castShadow = true;
    group.add(board);
  };
  makeArrow(1.08, 0.72, woodLight, 0.03);
  makeArrow(0.78, 0.62, wood, -0.05);
  return group;
}

function createSchoolBus(): THREE.Group {
  const bus = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2bd16, flatShading: true, roughness: 0.55 });
  const yellowDark = new THREE.MeshStandardMaterial({ color: 0xdba60f, flatShading: true, roughness: 0.6 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, flatShading: true, roughness: 0.8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x2b3842, flatShading: true, roughness: 0.2, metalness: 0.15 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xcfcdc2, flatShading: true, roughness: 0.45, metalness: 0.25 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xfdf3c4, emissive: 0xf5d76a, emissiveIntensity: 0.35, flatShading: true });
  const red = new THREE.MeshStandardMaterial({ color: 0xd9382a, emissive: 0x8f1b12, emissiveIntensity: 0.3, flatShading: true });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xa9a69c, flatShading: true, roughness: 0.5, metalness: 0.2 });

  // Main rear body + roof
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.68, 2.5), yellow);
  body.position.set(0, 0.82, -0.28);
  body.castShadow = true;
  bus.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.12, 2.46), yellow);
  roof.position.set(0, 1.42, -0.28);
  roof.castShadow = true;
  bus.add(roof);
  const roofEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 2.42), yellowDark);
  roofEdgeL.position.set(-0.53, 1.36, -0.28);
  const roofEdgeR = roofEdgeL.clone();
  roofEdgeR.position.x = 0.53;
  bus.add(roofEdgeL, roofEdgeR);

  // Hood + front grille + bumper
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.54, 0.82), yellow);
  hood.position.set(0, 0.78, 1.38);
  hood.castShadow = true;
  bus.add(hood);
  const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.1, 0.72), yellowDark);
  hoodTop.position.set(0, 1.06, 1.36);
  bus.add(hoodTop);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.34, 0.07), chrome);
  grille.position.set(0, 0.76, 1.8);
  bus.add(grille);
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.025), black);
    slat.position.set(0, 0.65 + i * 0.075, 1.84);
    bus.add(slat);
  }
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 0.14), black);
  bumperF.position.set(0, 0.42, 1.84);
  const bumperR = bumperF.clone();
  bumperR.position.set(0, 0.42, -1.56);
  bus.add(bumperF, bumperR);

  // Headlights
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), cream);
    hl.position.set(side * 0.39, 0.82, 1.81);
    bus.add(hl);
    const amber = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.06), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.4, flatShading: true }));
    amber.position.set(side * 0.45, 0.62, 1.81);
    bus.add(amber);
  }

  // Black side stripes
  for (const side of [-1, 1]) {
    for (const y of [0.88, 1.02]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.07, 2.46), black);
      stripe.position.set(side * 0.552, y, -0.28);
      bus.add(stripe);
    }
  }

  // Side windows (right side +X faces the camera)
  const windowZ = [-1.18, -0.78, -0.38, 0.02, 0.42, 0.82];
  for (const side of [-1, 1]) {
    for (let i = 0; i < windowZ.length; i++) {
      if (side === 1 && i >= 4) continue; // door area on the right side
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.32), glass);
      win.position.set(side * 0.552, 1.17, windowZ[i]);
      bus.add(win);
    }
  }

  // Windshield + wipers area
  const windshieldL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.05), glass);
  windshieldL.position.set(-0.24, 1.15, 1.0);
  windshieldL.rotation.x = -0.12;
  const windshieldR = windshieldL.clone();
  windshieldR.position.x = 0.24;
  bus.add(windshieldL, windshieldR);
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.07), yellowDark);
  divider.position.set(0, 1.15, 1.0);
  divider.rotation.x = -0.12;
  bus.add(divider);

  // Folding door on the right side
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.52), yellowDark);
  doorFrame.position.set(0.56, 0.98, 1.02);
  bus.add(doorFrame);
  for (const dz of [0.9, 1.14]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.56, 0.19), glass);
    pane.position.set(0.565, 1.05, dz);
    bus.add(pane);
  }
  const doorLine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.035), black);
  doorLine.position.set(0.57, 0.98, 1.02);
  bus.add(doorLine);

  // Roof marker lights + front warning lights
  for (const side of [-1, 1]) {
    for (const z of [0.86, 0.92]) {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.08), z > 0.88 ? red : cream);
      marker.position.set(side * 0.36, 1.52, z);
      bus.add(marker);
    }
    const stopArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.2), red);
    stopArm.position.set(side * 0.58, 1.1, 0.52);
    bus.add(stopArm);
  }

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.17, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8);
  hubGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.55, 1.02],
    [0.55, 1.02],
    [-0.55, -0.92],
    [0.55, -0.92],
  ]) {
    const wheel = new THREE.Mesh(wheelGeo, black);
    wheel.position.set(wx, 0.25, wz);
    wheel.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.set(wx, 0.25, wz);
    bus.add(wheel, hub);
  }
  // Side mirror
  const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.04), black);
  mirrorArm.position.set(0.66, 1.22, 0.98);
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.12), black);
  mirror.position.set(0.76, 1.18, 0.98);
  bus.add(mirrorArm, mirror);

  return bus;
}

function createColorfulCar(): THREE.Group {
  const car = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xe2534d, flatShading: true, roughness: 0.5 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x2e8fd8, flatShading: true, roughness: 0.5 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf0c11d, flatShading: true, roughness: 0.5 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x2fb6a4, flatShading: true, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x3a4a55, flatShading: true, roughness: 0.25, metalness: 0.15 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1e1e20, flatShading: true, roughness: 0.85 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc9c8c0, flatShading: true, roughness: 0.5 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xfdf1bd, emissive: 0xf5d76a, emissiveIntensity: 0.3, flatShading: true });

  // Patchwork lower body: yellow front, blue middle, red rear, teal skirt
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.34, 0.46), yellow);
  front.position.set(0, 0.48, 0.46);
  const middle = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.34, 0.46), blue);
  middle.position.set(0, 0.48, 0.0);
  const rear = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.34, 0.46), red);
  rear.position.set(0, 0.48, -0.46);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.12, 1.36), teal);
  skirt.position.set(0, 0.3, 0.0);
  car.add(front, middle, rear, skirt);

  // Cabin: red roof, blue/yellow pillars, dark glass
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.36, 0.72), glass);
  cabin.position.set(0, 0.82, -0.06);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.76), red);
  roof.position.set(0, 1.02, -0.06);
  const roofHighlight = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.04, 0.6), new THREE.MeshStandardMaterial({ color: 0xf07a78, flatShading: true, roughness: 0.5 }));
  roofHighlight.position.set(0, 1.08, -0.06);
  car.add(cabin, roof, roofHighlight);

  // Pillars
  for (const side of [-1, 1]) {
    const pillarA = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.1), side === 1 ? blue : yellow);
    pillarA.position.set(side * 0.38, 0.82, 0.3);
    const pillarB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.1), red);
    pillarB.position.set(side * 0.38, 0.82, -0.42);
    const windowSide = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.56), glass);
    windowSide.position.set(side * 0.382, 0.84, -0.06);
    car.add(pillarA, pillarB, windowSide);
  }
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.04), glass);
  windshield.position.set(0, 0.84, 0.32);
  windshield.rotation.x = -0.2;
  const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.04), glass);
  rearWindow.position.set(0, 0.84, -0.44);
  car.add(windshield, rearWindow);

  // Bumpers + lights
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.1), black);
  bumperF.position.set(0, 0.3, 0.72);
  const bumperR = bumperF.clone();
  bumperR.position.z = -0.72;
  car.add(bumperF, bumperR);
  for (const side of [-1, 1]) {
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.05), cream);
    headlight.position.set(side * 0.28, 0.5, 0.7);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.05), new THREE.MeshStandardMaterial({ color: 0xb91c1c, flatShading: true }));
    tail.position.set(side * 0.3, 0.52, -0.7);
    car.add(headlight, tail);
  }

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.13, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.14, 8);
  hubGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.4, 0.44],
    [0.4, 0.44],
    [-0.4, -0.44],
    [0.4, -0.44],
  ]) {
    const wheel = new THREE.Mesh(wheelGeo, black);
    wheel.position.set(wx, 0.18, wz);
    wheel.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, chrome);
    hub.position.set(wx, 0.18, wz);
    car.add(wheel, hub);
  }
  return car;
}

function createFox(): { group: THREE.Group; tail: THREE.Group } {
  const fox = new THREE.Group();
  const orange = new THREE.MeshStandardMaterial({ color: 0xe8751f, flatShading: true, roughness: 0.8 });
  const orangeDark = new THREE.MeshStandardMaterial({ color: 0xc95c12, flatShading: true, roughness: 0.82 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf8e9d3, flatShading: true, roughness: 0.82 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2e2118, flatShading: true, roughness: 0.85 });

  // ---- Body: slim barrel running along +Z ----
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), orange);
  body.position.set(0, 0.5, 0);
  body.scale.set(0.78, 0.72, 1.28);
  body.castShadow = true;
  fox.add(body);

  // ---- Hindquarters: bigger rounded haunches ----
  const rump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 1), orange);
  rump.position.set(0, 0.52, -0.2);
  rump.scale.set(0.95, 1.0, 1.0);
  fox.add(rump);

  // ---- Chest / shoulders ----
  const chest = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), cream);
  chest.position.set(0, 0.47, 0.26);
  chest.scale.set(0.85, 0.9, 0.85);
  const shoulder = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), orange);
  shoulder.position.set(0, 0.52, 0.15);
  shoulder.scale.set(0.95, 1.0, 0.9);
  fox.add(chest, shoulder);

  // ---- Neck rising to the head ----
  const neck = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 1), orange);
  neck.position.set(0, 0.62, 0.31);
  neck.scale.set(0.85, 0.95, 1.0);
  fox.add(neck);

  // ---- Head with pointed snout ----
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.135, 1), orange);
  head.position.set(0, 0.7, 0.42);
  head.scale.set(1.0, 0.95, 1.05);
  head.castShadow = true;
  const cheek = new THREE.Mesh(new THREE.IcosahedronGeometry(0.095, 1), cream);
  cheek.position.set(0, 0.64, 0.44);
  cheek.scale.set(1.15, 0.8, 1.0);
  fox.add(head, cheek);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.26, 5), orange);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.67, 0.55);
  const snoutTip = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 0), cream);
  snoutTip.position.set(0, 0.655, 0.64);
  const nose = new THREE.Mesh(new THREE.IcosahedronGeometry(0.024, 0), dark);
  nose.position.set(0, 0.655, 0.675);
  fox.add(snout, snoutTip, nose);

  // ---- Ears: tall pointed triangles ----
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), orangeDark);
    ear.position.set(side * 0.085, 0.825, 0.36);
    ear.rotation.z = -side * 0.12;
    const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 4), dark);
    earTip.position.set(side * 0.094, 0.9, 0.36);
    const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(0.022, 0), dark);
    eye.position.set(side * 0.062, 0.725, 0.515);
    fox.add(ear, earTip, eye);
  }

  // ---- Four legs: upper thigh + lower shin + paw ----
  const legDefs: Array<{ x: number; z: number; len: number }> = [
    { x: -0.115, z: 0.2, len: 0.42 },
    { x: 0.115, z: 0.2, len: 0.42 },
    { x: -0.125, z: -0.18, len: 0.46 },
    { x: 0.125, z: -0.18, len: 0.46 },
  ];
  for (const leg of legDefs) {
    addLimb(
      fox,
      new THREE.Vector3(leg.x, 0.46, leg.z),
      new THREE.Vector3(leg.x, 0.46 - leg.len * 0.55, leg.z + (leg.z > 0 ? 0.02 : -0.03)),
      0.062,
      0.05,
      orangeDark,
      5,
    );
    addLimb(
      fox,
      new THREE.Vector3(leg.x, 0.46 - leg.len * 0.55, leg.z + (leg.z > 0 ? 0.02 : -0.03)),
      new THREE.Vector3(leg.x, 0.4 - leg.len, leg.z + (leg.z > 0 ? 0.06 : -0.05)),
      0.05,
      0.042,
      dark,
      5,
    );
    const paw = new THREE.Mesh(new THREE.IcosahedronGeometry(0.052, 0), dark);
    paw.position.set(leg.x, 0.46 - leg.len, leg.z + (leg.z > 0 ? 0.08 : -0.06));
    paw.scale.set(0.95, 0.62, 1.3);
    fox.add(paw);
  }

  // ---- Bushy tail: chunky overlapping blobs tapering to a cream tip ----
  const tail = new THREE.Group();
  tail.position.set(0, 0.62, -0.28);
  const tailBase = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 1), orange);
  tailBase.position.set(0, -0.02, -0.06);
  tailBase.scale.set(0.95, 1.0, 1.05);
  const tailMid = new THREE.Mesh(new THREE.IcosahedronGeometry(0.095, 1), orange);
  tailMid.position.set(0, -0.06, -0.2);
  tailMid.scale.set(0.95, 0.95, 1.1);
  const tailEnd = new THREE.Mesh(new THREE.IcosahedronGeometry(0.065, 1), cream);
  tailEnd.position.set(0, -0.1, -0.33);
  tailEnd.scale.set(0.95, 0.95, 1.1);
  tailBase.castShadow = true;
  tail.add(tailBase, tailMid, tailEnd);
  fox.add(tail);

  return { group: fox, tail };
}

/* ------------------------------------------------------------------ */
/* Road geometry helpers                                               */
/* ------------------------------------------------------------------ */

function buildLoopRibbon(
  width: number,
  tStart: number,
  tEnd: number,
  offset = 0,
  yOffset = 0,
  samples = 140,
): THREE.BufferGeometry {
  const left: V3[] = [];
  const right: V3[] = [];
  const half = width / 2;
  for (let i = 0; i <= samples; i++) {
    const t = THREE.MathUtils.lerp(tStart, tEnd, i / samples);
    const p = LOOP_CURVE.getPointAt(t);
    const tan = LOOP_CURVE.getTangentAt(t);
    const hl = Math.hypot(tan.x, tan.z) || 1;
    const tx = tan.x / hl;
    const tz = tan.z / hl;
    const nx = -tz;
    const nz = tx;
    const cx = p.x + nx * offset;
    const cz = p.z + nz * offset;
    const y = p.y + yOffset;
    left.push([cx + nx * half, y, cz + nz * half]);
    right.push([cx - nx * half, y, cz - nz * half]);
  }
  const tris: Array<[V3, V3, V3]> = [];
  for (let i = 0; i < samples; i++) {
    tris.push(orientedTri(left[i], right[i], right[i + 1], 'up'));
    tris.push(orientedTri(left[i], right[i + 1], left[i + 1], 'up'));
  }
  return triGeometry(tris);
}

function buildLoopDashes(yOffset: number): THREE.BufferGeometry {
  const tris: Array<[V3, V3, V3]> = [];
  const dashHalf = 0.11;
  const stepT = 0.74 / LOOP_LENGTH;
  const dashT = 0.4 / LOOP_LENGTH;
  for (let t = 0.02; t < FLAT_END_T - dashT - 0.008; t += stepT) {
    const p0 = LOOP_CURVE.getPointAt(t);
    const p1 = LOOP_CURVE.getPointAt(t + dashT);
    const tan = LOOP_CURVE.getTangentAt(t);
    const hl = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / hl;
    const nz = tan.x / hl;
    const y0 = p0.y + yOffset;
    const y1 = p1.y + yOffset;
    const a: V3 = [p0.x + nx * dashHalf, y0, p0.z + nz * dashHalf];
    const b: V3 = [p0.x - nx * dashHalf, y0, p0.z - nz * dashHalf];
    const c: V3 = [p1.x - nx * dashHalf, y1, p1.z - nz * dashHalf];
    const d: V3 = [p1.x + nx * dashHalf, y1, p1.z + nz * dashHalf];
    tris.push(orientedTri(a, b, c, 'up'), orientedTri(a, c, d, 'up'));
  }
  return triGeometry(tris);
}

function makeSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    grad.addColorStop(0, 'rgba(60,52,44,0.5)');
    grad.addColorStop(0.45, 'rgba(60,52,44,0.32)');
    grad.addColorStop(0.75, 'rgba(60,52,44,0.12)');
    grad.addColorStop(1, 'rgba(60,52,44,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function JourneyDiorama({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: JourneyDioramaProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const propsRef = useRef({ playing, speed, skyMode, weather, stageTheme });
  const resetCallbackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    propsRef.current = { playing, speed, skyMode, weather, stageTheme };
  }, [playing, speed, skyMode, weather, stageTheme]);

  useEffect(() => {
    if (resetSignal > 0 && resetCallbackRef.current) resetCallbackRef.current();
  }, [resetSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError('WebGL is unavailable in this browser.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => e.preventDefault();
    const onContextRestored = () => setWebglError(null);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xeae6df);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xeae6df, 0.0035);

    const camera = new THREE.PerspectiveCamera(
      32,
      (container.clientWidth || 800) / (container.clientHeight || 500),
      0.1,
      160,
    );
    const defaultTarget = new THREE.Vector3(0.95, 0.68, -1.1);
    const azimuth = THREE.MathUtils.degToRad(45);
    const elevation = THREE.MathUtils.degToRad(25);
    const distance = 34.5;
    const defaultCamPos = new THREE.Vector3(
      defaultTarget.x + distance * Math.sin(azimuth) * Math.cos(elevation),
      defaultTarget.y + distance * Math.sin(elevation),
      defaultTarget.z + distance * Math.cos(azimuth) * Math.cos(elevation),
    );
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.target.copy(defaultTarget);
    controls.minDistance = 12;
    controls.maxDistance = 55;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    /* ---------------- Lights ---------------- */
    const hemiLight = new THREE.HemisphereLight(0xfff8ee, 0xb3a795, 1.02);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d8, 3.05);
    sunLight.position.set(-8, 16, 10);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 50;
    sunLight.shadow.camera.left = -10;
    sunLight.shadow.camera.right = 10;
    sunLight.shadow.camera.top = 10;
    sunLight.shadow.camera.bottom = -10;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.normalBias = 0.03;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xdde9ff, 0.75);
    fillLight.position.set(10, 6, 8);
    scene.add(fillLight);

    const baseFill = new THREE.DirectionalLight(0xfff0dc, 0.7);
    baseFill.position.set(4, -3, 12);
    scene.add(baseFill);

    /* ---------------- Soft studio floor shadow ---------------- */
    const shadowTex = makeSoftShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 20),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.9 }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(-2.6, -3.0, 0.2);
    shadowPlane.renderOrder = -1;
    scene.add(shadowPlane);

    /* ---------------- Terrain + rock slab ---------------- */
    const world = new THREE.Group();
    scene.add(world);

    const topMesh = new THREE.Mesh(buildTopSurface(), facetedMaterial({ roughness: 0.9 }));
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    world.add(topMesh);

    const baseMesh = new THREE.Mesh(buildBaseGeometry(), facetedMaterial({ roughness: 0.95 }));
    baseMesh.receiveShadow = true;
    baseMesh.castShadow = true;
    world.add(baseMesh);

    /* ---------------- Pool water ---------------- */
    const waterMat = facetedMaterial({
      roughness: 0.24,
      metalness: 0.04,
      transparent: true,
      opacity: 0.95,
      emissive: 0x0b5f64,
      emissiveIntensity: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const poolMesh = new THREE.Mesh(buildPoolWater(), waterMat);
    poolMesh.receiveShadow = true;
    world.add(poolMesh);

    /* ---------------- Road ---------------- */
    // The second terminal sits 2 units before the road dives, so vehicles enter a flat
    // road and vanish behind the dark mouth well before the underground descent begins.
    const terminal2T = Math.max(0.02, FLAT_END_T - 2.0 / LOOP_LENGTH);
    const roadMat = facetedMaterial({ roughness: 0.92 });
    const roadMesh = new THREE.Mesh(
      buildLoopRibbon(ROAD_WIDTH, 0, terminal2T + 0.012 / LOOP_LENGTH, 0, 0, 160),
      roadMat,
    );
    paintFaces(roadMesh.geometry, (_cx, _cy, _cz, _nx, _ny, _nz, fi) => {
      const c = new THREE.Color(pick([0x3e3e42, 0x3a3a3e, 0x444448, 0x38383c], fi * 1.7 + 2.1));
      c.offsetHSL(0, 0, (hash(fi, 3.3, 6.1) - 0.5) * 0.025);
      return c;
    });
    roadMesh.receiveShadow = true;
    world.add(roadMesh);

    const lineMat = new THREE.MeshStandardMaterial({ color: 0xf5f3ec, flatShading: true, roughness: 0.8 });
    const edgeOffset = ROAD_WIDTH / 2 - 0.1;
    const edgeL = new THREE.Mesh(buildLoopRibbon(0.075, 0.012, terminal2T + 0.008 / LOOP_LENGTH, edgeOffset, 0.013, 130), lineMat);
    const edgeR = new THREE.Mesh(buildLoopRibbon(0.075, 0.012, terminal2T + 0.008 / LOOP_LENGTH, -edgeOffset, 0.013, 130), lineMat);
    const dashes = new THREE.Mesh(buildLoopDashes(0.015), lineMat);
    world.add(edgeL, edgeR, dashes);

    /* ---------------- Tunnel portal ---------------- */
    const portal = createTunnelPortal();
    portal.position.set(PORTAL.x, PORTAL.y, PORTAL.z);
    portal.rotation.y = PORTAL.yaw;
    portal.scale.setScalar(0.88);
    world.add(portal);

    // Grassy hillside shoulder tucked over/behind the tunnel portal
    const portalMound = createGrassMound(2.85, 3.2, 6.3);
    portalMound.position.set(-4.22, 0.4, 1.38);
    portalMound.scale.set(1.12, 1.0, 0.95);
    portalMound.rotation.y = 0.5;
    world.add(portalMound);

    // Boulders flanking the right shoulder of the portal
    const portalRocks: Array<[number, number, number, number]> = [
      [-1.35, 2.95, 0.34, 51],
      [-0.72, 2.62, 0.25, 52],
      [-1.95, 2.35, 0.22, 53],
      [0.95, 0.45, 0.26, 54],
      [-2.6, -1.75, 0.24, 55],
      [1.8, 1.45, 0.22, 56],
      [5.15, 3.15, 0.3, 57],
    ];
    portalRocks.forEach(([x, z, r, seed], i) => {
      const rock = createRock(r, seed, [0xc9b89e, 0xb7a58d, 0xd5c4aa, 0xa89680]);
      rock.position.set(x, terrainHeight(x, z) + r * 0.35, z);
      rock.rotation.y = i * 1.4;
      world.add(rock);
    });

    // Second terminal: a stone arch set into the grassy hillside at the end of the visible
    // road, beside the monkey. Vehicles drive into the arch, vanish inside the bore, and the
    // grassy roof hides the whole seam — the loop reads as one continuous island circuit.
    const terminal2P = LOOP_CURVE.getPointAt(terminal2T);
    // Bore axis: the chord from the portal down to where the road is fully underground.
    const underP = LOOP_CURVE.getPointAt((FLAT_END_T + RAMP_END_T) * 0.5);
    const chordX = underP.x - terminal2P.x;
    const chordZ = underP.z - terminal2P.z;
    const chordLen = Math.hypot(chordX, chordZ) || 1;
    const boreDx = chordX / chordLen;
    const boreDz = chordZ / chordLen;

    const terminal2 = createHillPortal();
    terminal2.position.set(terminal2P.x, 0.1, terminal2P.z);
    // Local +Z is the outward-facing mouth, local -Z is the bore. Point local -Z down the
    // descent chord so the tunnel visually continues the road it swallows.
    terminal2.rotation.y = Math.atan2(boreDx, boreDz) + Math.PI;
    terminal2.scale.setScalar(0.92);
    world.add(terminal2);

    // Grassy hill capping the tunnel bore. Its front edge stops just behind the arch
    // face so the stone portal stays fully visible, while the grass roof hides the shell.
    const t2Yaw = terminal2.rotation.y;
    const t2nx = -boreDz;
    const t2nz = boreDx;
    const hillDefs: Array<{ along: number; across: number; r: number; h: number; seed: number }> = [
      { along: 1.95, across: 0.0, r: 1.38, h: 2.55, seed: 8.8 },
      { along: 2.75, across: 0.42, r: 1.05, h: 1.95, seed: 15.4 },
    ];
    hillDefs.forEach((h) => {
      const mound = createGrassMound(h.r, h.h, h.seed);
      mound.position.set(
        terminal2P.x + boreDx * h.along + t2nx * h.across,
        0.02,
        terminal2P.z + boreDz * h.along + t2nz * h.across,
      );
      mound.rotation.y = t2Yaw;
      mound.scale.set(1.05, 1.0, 1.3);
      world.add(mound);
    });

    // Rocks blend the hill base into the lawn and frame the arch mouth.
    const t2RockL = createRock(0.42, 61.2, [0xc9b79d, 0xb7a58d, 0xd5c4aa, 0xa89680]);
    t2RockL.position.set(terminal2P.x + t2nx * 1.72, 0.42, terminal2P.z + t2nz * 1.72);
    const t2RockR = createRock(0.38, 63.7, [0xb9ad9c, 0xa69a8a, 0xc8bbaa, 0x978d81]);
    t2RockR.position.set(terminal2P.x - t2nx * 1.72, 0.38, terminal2P.z - t2nz * 1.72);
    world.add(t2RockL, t2RockR);

    /* ---------------- Twin peaks + tunnel hill ---------------- */
    const leftPeakBaseY = terrainHeight(-3.2, -1.8);
    const leftPeak = createPeak(2.0, 5.55, 1.3);
    leftPeak.position.set(-3.2, leftPeakBaseY - 0.18, -1.8);
    world.add(leftPeak);

    const rightPeakBaseY = terrainHeight(-0.65, -4.25);
    const rightPeak = createPeak(1.82, 5.7, 4.6);
    rightPeak.position.set(-0.65, rightPeakBaseY - 0.18, -4.25);
    rightPeak.rotation.y = 0.45;
    world.add(rightPeak);

    /* ---------------- Waterfall cliff ---------------- */
    const leftCliffPalette = [0xcdb791, 0xbfa780, 0xd8c29c, 0xac957b, 0xc4ad8a, 0xb49e82];
    const rightCliffPalette = [0xaca092, 0x978c80, 0xbbb0a0, 0x857d75, 0xa19587, 0x90867b];

    const cliffDefs: Array<{ p: V3; r: number; h: number; seed: number; pal: number[]; rot?: number }> = [
      { p: [1.2, 0.16, -3.12], r: 0.82, h: 3.55, seed: 2.2, pal: leftCliffPalette, rot: 0.3 },
      { p: [3.72, 0.16, -3.2], r: 0.98, h: 3.3, seed: 5.1, pal: rightCliffPalette, rot: 1.1 },
      { p: [4.35, 0.18, -3.15], r: 0.66, h: 2.2, seed: 7.4, pal: rightCliffPalette, rot: 0.6 },
      { p: [0.82, 0.16, -2.42], r: 0.55, h: 1.35, seed: 9.2, pal: leftCliffPalette, rot: 0.9 },
      { p: [2.45, 0.2, -3.68], r: 0.86, h: 3.25, seed: 11.3, pal: rightCliffPalette, rot: 0.2 },
      { p: [1.62, 0.18, -2.35], r: 0.46, h: 0.85, seed: 13.5, pal: leftCliffPalette, rot: 0.5 },
      { p: [1.78, 0.9, -2.62], r: 0.44, h: 0.95, seed: 15.8, pal: leftCliffPalette, rot: 0.8 },
      { p: [3.28, 0.7, -2.72], r: 0.48, h: 1.05, seed: 17.4, pal: rightCliffPalette, rot: 0.4 },
    ];
    cliffDefs.forEach((d) => {
      const tower = createRockTower(d.r, d.h, d.seed, d.pal);
      tower.position.set(d.p[0], d.p[1], d.p[2]);
      tower.rotation.y = d.rot ?? 0;
      world.add(tower);
    });
    // Rock crest peeking over the waterfall lip
    const capRock = createRock(0.82, 15.2, leftCliffPalette);
    capRock.scale.set(1.4, 0.58, 0.82);
    capRock.position.set(2.42, 3.9, -3.55);
    world.add(capRock);

    /* ---------------- Waterfall ribbon + foam ---------------- */
    const waterfallGroup = new THREE.Group();
    waterfallGroup.position.set(2.4, 3.78, -2.82);
    waterfallGroup.rotation.y = 0.55;
    const waterfallData = buildWaterfallGeometry();
    const waterfallMat = facetedMaterial({
      roughness: 0.22,
      metalness: 0.03,
      emissive: 0x0a6266,
      emissiveIntensity: 0.38,
      side: THREE.DoubleSide,
    });
    const waterfallMesh = new THREE.Mesh(waterfallData.geometry, waterfallMat);
    waterfallGroup.add(waterfallMesh);
    world.add(waterfallGroup);

    // Falling highlight droplets that stream down the cascade
    const dropletMat = new THREE.MeshBasicMaterial({ color: 0xd9fbf8, transparent: true, opacity: 0.7, toneMapped: false });
    const dropletGeo = new THREE.OctahedronGeometry(0.075, 0);
    const droplets: Array<{ mesh: THREE.Mesh; baseX: number; speed: number; offset: number; phase: number }> = [];
    for (let i = 0; i < 10; i++) {
      const droplet = new THREE.Mesh(dropletGeo, dropletMat);
      droplet.scale.set(0.5, 2.0 + (i % 3) * 0.55, 0.45);
      const baseX = (hash(i, 3.1, 7.2) - 0.5) * 1.0;
      waterfallGroup.add(droplet);
      droplets.push({
        mesh: droplet,
        baseX,
        speed: 2.3 + hash(i, 5.2, 1.3) * 1.4,
        offset: hash(i, 8.1, 4.4) * 3.3,
        phase: i * 1.7,
      });
    }

    // Snapshot of waterfall vertex positions for flowing surface ripple
    const wfPosAttr = waterfallData.geometry.attributes.position as THREE.BufferAttribute;
    const wfBasePositions = new Float32Array(wfPosAttr.array as Float32Array);

    const foamMat = facetedMaterial({ roughness: 0.35, emissive: 0x1b4b55, emissiveIntensity: 0.15 });
    const foamGeo = paintFaces(displaceIndexed(new THREE.DodecahedronGeometry(0.24, 0), 0.035, 0.9, 3.1), (_cx, _cy, _cz, _nx, ny, _nz, fi) => {
      return hexLerp(0xb8dde4, 0xf0fbfb, ny * 0.45 + 0.5 + (hash(fi, 2.2, 6.1) - 0.5) * 0.15);
    });
    const foams: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; phase: number }> = [];
    waterfallData.foams.forEach(([fx, fy, fz], i) => {
      const foam = new THREE.Mesh(foamGeo, foamMat);
      foam.position.set(fx, fy, fz);
      foam.scale.set(1.1 + (i % 2) * 0.18, 0.9, 1.0);
      foam.rotation.set(i * 0.5, i * 1.2, i * 0.3);
      waterfallGroup.add(foam);
      foams.push({ mesh: foam, baseX: fx, baseY: fy, phase: i * 1.3 });
    });

    /* ---------------- Pool rocks ---------------- */
    const poolRocks: Array<[number, number, number, number]> = [
      [1.58, -2.62, 0.3, 0.9],
      [1.48, -1.72, 0.24, 1.8],
      [1.72, -0.86, 0.27, 2.6],
      [2.32, -0.2, 0.22, 3.4],
      [3.78, 0.06, 0.2, 4.1],
      [4.92, -0.26, 0.27, 5.0],
      [5.42, -1.02, 0.25, 5.8],
      [5.2, -2.08, 0.31, 6.6],
      [4.42, -2.86, 0.24, 7.4],
      [2.62, -2.62, 0.17, 8.2],
      [4.2, -1.42, 0.2, 9.8],
      [2.95, -0.72, 0.15, 10.6],
    ];
    poolRocks.forEach(([x, z, r, seed], i) => {
      const rock = createRock(r, seed + 20, [0xbcb0a0, 0xa89d8f, 0xcabca9, 0x978d82]);
      const base = Math.max(terrainHeight(x, z), POOL.waterY - 0.08);
      rock.position.set(x, base + r * 0.32, z);
      rock.rotation.y = i * 1.3;
      world.add(rock);
    });

    /* ---------------- Palm + monkey (palm at right corner, monkey on the terminal roof) ---------------- */
    // The palm frames the island's east corner while the monkey perches right on top of
    // the second terminal's lintel — always visible, never buried in the hill or road.
    const palmBaseY = terrainHeight(6.6, -0.6);
    const palm = createPalmTree();
    palm.position.set(6.6, palmBaseY - 0.08, -0.6);
    palm.rotation.y = 0.55;
    palm.scale.setScalar(1.16);
    world.add(palm);

    const roofLocalX = 0.25;
    const roofLocalZ = 0.1;
    const roofCos = Math.cos(t2Yaw);
    const roofSin = Math.sin(t2Yaw);
    const monkeyCenter = {
      x: terminal2.position.x + (roofLocalX * roofCos + roofLocalZ * roofSin) * terminal2.scale.x,
      z: terminal2.position.z + (-roofLocalX * roofSin + roofLocalZ * roofCos) * terminal2.scale.z,
    };
    const monkeyRoofY = terminal2.position.y + 2.65 * terminal2.scale.y;
    const monkeyRig = createMonkey();
    const monkey = monkeyRig.group;
    monkey.position.set(monkeyCenter.x, monkeyRoofY, monkeyCenter.z);
    monkey.rotation.y = t2Yaw + 0.4;
    world.add(monkey);

    /* ---------------- Trees ---------------- */
    const pineDefs: Array<[number, number, number, number]> = [
      [-4.0, -0.95, 1.1, 1.2],
      [-1.95, -2.55, 1.0, 2.7],
      [-2.7, -0.55, 1.1, 4.1],
      [0.55, -2.35, 1.0, 5.5],
      [-4.75, 0.35, 0.9, 6.8],
      [-1.25, -3.35, 0.88, 8.1],
      [1.18, -1.95, 0.86, 9.4],
      [-4.45, -0.25, 0.82, 10.7],
    ];
    pineDefs.forEach(([x, z, s, seed]) => {
      const pine = createPine(s, seed);
      pine.position.set(x, terrainHeight(x, z) - 0.08, z);
      pine.rotation.y = hash(seed, 3.2, 1.1) * 0.5;
      world.add(pine);
    });

    const leafyDefs: Array<[number, number, number, number, number]> = [
      [-1.9, -1.15, 0.96, 1.4, 0.65],
      [0.55, -3.2, 1.0, 3.8, -0.5],
      [-4.3, 4.15, 1.05, 6.2, 0.75],
    ];
    leafyDefs.forEach(([x, z, s, seed, lean]) => {
      const tree = createLeafyTree(s, seed, lean);
      tree.position.set(x, terrainHeight(x, z) - 0.08, z);
      world.add(tree);
    });

    /* ---------------- Bushes, plants, flowers, grass ---------------- */
    const bushDefs: Array<[number, number, number, number]> = [
      [-2.55, -0.95, 0.95, 2.1],
      [-3.02, -0.55, 0.66, 3.4],
      [0.62, -2.05, 0.7, 4.8],
      [1.2, -2.3, 0.56, 5.9],
      [5.25, 3.55, 0.85, 7.2],
      [5.55, 3.1, 0.6, 8.6],
      [1.25, 1.55, 0.5, 9.4],
    ];
    bushDefs.forEach(([x, z, s, seed]) => {
      const bush = createBush(s, seed);
      bush.position.set(x, terrainHeight(x, z) - 0.03, z);
      world.add(bush);
    });

    const plantDefs: Array<[number, number, number, number]> = [
      [1.25, -2.2, 1.0, 1.2],
      [1.55, -3.3, 0.8, 2.8],
      [3.95, -3.2, 0.85, 4.1],
      [4.75, -2.85, 0.95, 5.6],
      [5.55, -2.5, 0.72, 7.2],
      [0.9, -1.95, 0.7, 8.4],
    ];
    plantDefs.forEach(([x, z, s, seed]) => {
      const plant = createBroadLeafPlant(s, seed);
      plant.position.set(x, terrainHeight(x, z) - 0.02, z);
      world.add(plant);
    });

    const flowerDefs: Array<{ x: number; z: number; colors: number[]; seed: number; s?: number }> = [
      { x: -3.85, z: 3.75, colors: [0x7c8cf8, 0x8fa0ff, 0x6f7ff0], seed: 1.1 },
      { x: 1.65, z: 2.05, colors: [0x7b86f2, 0x9a7cf0], seed: 2.3 },
      { x: 2.2, z: 2.55, colors: [0xf6c92f, 0xffd84a], seed: 3.7 },
      { x: 1.95, z: -2.1, colors: [0xe8473f, 0xf05a4a], seed: 5.2 },
      { x: 2.35, z: -1.55, colors: [0xfff4e0, 0xffe066], seed: 6.6 },
      { x: 5.15, z: 3.55, colors: [0xe8483f, 0xf26a3a], seed: 7.8 },
      { x: 5.42, z: 3.0, colors: [0xb76be8, 0xca86f2], seed: 9.1 },
      { x: 3.1, z: -2.55, colors: [0xfff0c2, 0xffe066], seed: 10.4 },
      { x: -1.3, z: -2.3, colors: [0xf6c92f, 0xe8483f, 0xfff4e0], seed: 11.8, s: 0.8 },
      { x: -2.2, z: -3.2, colors: [0xf6c92f, 0xe8483f], seed: 13.1, s: 0.8 },
      { x: 0.2, z: 2.55, colors: [0xf6c92f, 0xfff4e0], seed: 14.6 },
      { x: -0.55, z: 0.95, colors: [0xf6c92f, 0xe8483f, 0xfff4e0], seed: 16.2, s: 0.9 },
      { x: 0.55, z: -0.35, colors: [0x7c8cf8, 0xfff4e0], seed: 17.5, s: 0.9 },
      { x: -2.95, z: -1.75, colors: [0xf6c92f, 0xe8483f], seed: 18.8, s: 0.8 },
      { x: 4.35, z: -2.25, colors: [0xfff4e0, 0xf6c92f], seed: 20.1, s: 0.9 },
    ];
    flowerDefs.forEach((f) => {
      const cluster = createFlowerCluster(f.colors, f.seed);
      cluster.scale.setScalar((f.s ?? 1.15) * 1.15);
      cluster.position.set(f.x, terrainHeight(f.x, f.z) - 0.01, f.z);
      world.add(cluster);
    });

    const tuftDefs: Array<[number, number, number, number]> = [
      [1.55, -2.3, 1.1, 0.3],
      [2.05, -0.65, 1.0, 1.7],
      [4.45, -0.25, 1.1, 2.6],
      [5.25, 1.45, 1.0, 3.2],
      [5.35, 2.75, 1.0, 4.4],
      [5.45, 3.55, 0.95, 5.6],
      [-0.5, 1.65, 0.95, 6.3],
      [1.4, 1.2, 0.85, 7.1],
      [-3.3, -2.1, 0.9, 8.4],
      [-0.95, -1.5, 0.85, 9.7],
      [1.15, -3.15, 0.9, 10.9],
      [5.35, -1.9, 0.9, 12.1],
      [-0.25, 1.2, 0.9, 13.4],
      [2.05, 1.25, 0.9, 14.6],
      [3.05, 3.35, 0.95, 15.8],
      [5.15, 2.55, 0.85, 16.9],
    ];
    tuftDefs.forEach(([x, z, s, seed]) => {
      const tuft = createGrassTuft(s, seed);
      tuft.position.set(x, terrainHeight(x, z) - 0.02, z);
      world.add(tuft);
    });

    /* ---------------- Sign, foxes ---------------- */
    const sign = createSignPost();
    sign.position.set(1.05, terrainHeight(1.05, 1.72) - 0.01, 1.72);
    sign.rotation.y = 0.38;
    sign.scale.setScalar(1.2);
    world.add(sign);

    const foxDefs: Array<{ x: number; z: number; rx: number; rz: number; phase: number; speed: number; scale: number }> = [
      { x: -1.3, z: -0.25, rx: 0.78, rz: 0.4, phase: 0.2, speed: 0.95, scale: 1.0 },
      { x: -0.1, z: -1.3, rx: 0.6, rz: 0.34, phase: Math.PI + 0.4, speed: -0.85, scale: 0.96 },
    ];
    const foxes = foxDefs.map((f) => {
      const fox = createFox();
      fox.group.position.set(f.x, terrainHeight(f.x, f.z) - 0.01, f.z);
      fox.group.scale.setScalar(f.scale);
      world.add(fox.group);
      return { ...fox, ...f };
    });

    /* ---------------- Vehicles ---------------- */
    // Bus and car both travel the closed island loop continuously (no respawn pop):
    // visible road -> right underpass -> underground return -> left tunnel -> visible road.
    const busStartT = nearestRoadT(0.4, 4.12);
    const carStartT = nearestRoadT(3.82, 2.72);
    const busLane = -0.38;
    const carLane = 0.43;
    const BUS_SPEED = 1.15;
    const CAR_SPEED = 2.4;

    const bus = createSchoolBus();
    bus.scale.setScalar(0.88);
    world.add(bus);
    placeOnLoop(bus, busStartT, busLane, 1);

    const car = createColorfulCar();
    car.scale.setScalar(0.9);
    world.add(car);
    placeOnLoop(car, carStartT, carLane, -1);

    /* ---------------- Extra base rocks ---------------- */
    const baseRockDefs: Array<[number, number, number, number, number]> = [
      [-5.72, -1.05, 2.6, 0.34, 1.1],
      [0.85, -1.55, 5.02, 0.3, 2.4],
      [4.75, -1.25, 4.25, 0.36, 3.6],
      [5.85, -0.95, 0.55, 0.3, 4.8],
      [-3.3, -1.5, -4.55, 0.28, 6.2],
    ];
    baseRockDefs.forEach(([x, y, z, r, seed], i) => {
      const rock = createRock(r, seed + 40, [0xcab795, 0xb9a586, 0xd6c3a2, 0xa89680]);
      rock.position.set(x, y, z);
      rock.rotation.set(i * 0.6, i * 1.3, i * 0.4);
      world.add(rock);
    });

    /* ---------------- Night stars + rain ---------------- */
    const starPositions = new Float32Array(140 * 3);
    for (let i = 0; i < 140; i++) {
      const theta = hash(i, 1.1, 2.2) * TAU;
      const phi = hash(i, 3.3, 4.4) * Math.PI * 0.46;
      const r = 38 + hash(i, 5.5, 6.6) * 22;
      starPositions[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
      starPositions[i * 3 + 1] = Math.cos(phi) * r + 2;
      starPositions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.3, transparent: true, opacity: 0, toneMapped: false });
    scene.add(new THREE.Points(starGeo, starMat));

    const rainCount = 260;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (hash(i, 7.7, 1.1) - 0.5) * 26;
      rainPositions[i * 3 + 1] = hash(i, 8.8, 2.2) * 16 - 2;
      rainPositions[i * 3 + 2] = (hash(i, 9.9, 3.3) - 0.5) * 20;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xc4e4f7, size: 0.16, transparent: true, opacity: 0.8 }),
    );
    rainPoints.visible = false;
    scene.add(rainPoints);

    const flashLight = new THREE.PointLight(0xe0f2fe, 0, 40);
    flashLight.position.set(2, 12, 4);
    scene.add(flashLight);

    /* ---------------- Resize + loop ---------------- */
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let thunderTimer = 2.6;
    const targetBg = new THREE.Color();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
          else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 60);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 60);
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const { playing: isPlaying, speed: spd, skyMode: sky, weather: wx, stageTheme: stage } = propsRef.current;
      const dt = isPlaying ? rawDt * spd : 0;
      const isNight = sky === 'night';
      const isRain = wx === 'rain';
      elapsed += dt;

      if (isNight) targetBg.setHex(stage === 'dark' ? 0x0a1020 : 0x131b2e);
      else if (isRain) targetBg.setHex(stage === 'dark' ? 0x1e2833 : 0xb8c0c6);
      else targetBg.setHex(stage === 'dark' ? 0x101827 : 0xeae6df);

      bgColor.lerp(targetBg, Math.min(1, rawDt * 14));
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgColor);

      starMat.opacity = isNight ? 0.9 : 0;
      const targetSun = isNight ? 0.55 : isRain ? 1.5 : 3.05;
      sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, targetSun, Math.min(1, rawDt * 8));
      sunLight.color.setHex(isNight ? 0x9fb9ff : isRain ? 0xdde3e8 : 0xfff1d8);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, isNight ? 0.4 : isRain ? 0.85 : 1.02, Math.min(1, rawDt * 8));
      fillLight.intensity = THREE.MathUtils.lerp(fillLight.intensity, isNight ? 0.22 : isRain ? 0.55 : 0.75, Math.min(1, rawDt * 8));
      baseFill.intensity = THREE.MathUtils.lerp(baseFill.intensity, isNight ? 0.18 : isRain ? 0.4 : 0.7, Math.min(1, rawDt * 8));
      waterfallMat.emissiveIntensity = (isNight ? 0.85 : isRain ? 0.35 : 0.38) + Math.sin(elapsed * 4.2) * 0.05;
      waterMat.emissiveIntensity = isNight ? 0.65 : isRain ? 0.24 : 0.32;

      // ---- Waterfall: rippling facets, falling droplets, churning foam ----
      for (let i = 0; i < wfPosAttr.count; i++) {
        const bx = wfBasePositions[i * 3];
        const by = wfBasePositions[i * 3 + 1];
        const bz = wfBasePositions[i * 3 + 2];
        wfPosAttr.setXYZ(
          i,
          bx + Math.sin(elapsed * 3.6 + by * 2.1) * 0.03,
          by,
          bz + Math.sin(elapsed * 5.2 + by * 2.8) * 0.065,
        );
      }
      wfPosAttr.needsUpdate = true;

      for (const d of droplets) {
        const y = -((elapsed * d.speed + d.offset) % 3.22);
        d.mesh.position.set(
          d.baseX + Math.sin(elapsed * 3.4 + d.phase) * 0.07,
          y,
          0.25 + Math.sin(elapsed * 4.1 + d.phase) * 0.03,
        );
        d.mesh.rotation.y = elapsed * 2.4 + d.phase;
      }
      for (const f of foams) {
        const pulse = Math.sin(elapsed * 4.2 + f.phase);
        f.mesh.position.y = f.baseY + pulse * 0.055;
        f.mesh.position.x = f.baseX + Math.sin(elapsed * 2.8 + f.phase) * 0.03;
        f.mesh.rotation.y = f.phase + elapsed * 0.8;
        f.mesh.scale.y = 0.85 + pulse * 0.14;
      }

      // ---- Foxes: two different behaviours (figure-eight runner + pouncing hopper) ----
      for (let fi = 0; fi < foxes.length; fi++) {
        const f = foxes[fi];
        const path = (time: number) => {
          if (fi === 0) {
            // Steady trot around a wide oval: always facing along the tangent.
            const a = time * 0.78 + f.phase;
            return { x: f.x + Math.cos(a) * f.rx, z: f.z + Math.sin(a) * f.rz };
          }
          // Restless figure-eight hunter that doubles back on itself.
          const a = time * 0.55 + f.phase + 0.5 * Math.sin(time * 0.37 + 1.1);
          return { x: f.x + Math.cos(a) * f.rx, z: f.z + Math.sin(a * 2) * f.rz };
        };
        const p0 = path(elapsed);
        const p1 = path(elapsed + 0.035);
        const vx = p1.x - p0.x;
        const vz = p1.z - p0.z;
        const speedNow = Math.hypot(vx, vz) / 0.035;
        const hop =
          fi === 0
            ? Math.abs(Math.sin(elapsed * 6.6 + f.phase)) * 0.1 * Math.min(1, speedNow * 1.5)
            : Math.pow(Math.abs(Math.sin(elapsed * 4.4 + f.phase)), 2.2) * 0.3;
        f.group.position.set(p0.x, terrainHeight(p0.x, p0.z) - 0.42 * f.scale + hop, p0.z);
        if (speedNow > 0.002) f.group.rotation.y = Math.atan2(vx, vz);
        // Tail wags side to side around its base pivot; it never flips or stretches.
        f.tail.rotation.y = Math.sin(elapsed * (fi === 0 ? 9.5 : 6.4) + f.phase) * 0.42;
        f.tail.rotation.z = 0.1 + Math.sin(elapsed * (fi === 0 ? 7 : 5) + f.phase) * 0.06;
        // Slight body pitch while running (fore/aft), not a sideways roll.
        f.group.rotation.x = -Math.min(0.12, speedNow * 0.09) + hop * 0.22;
        f.group.rotation.z = 0;
      }

      // ---- Monkey: sits by the palm, scratches its head, looks around, then leaps ----
      const cycle = (elapsed % 9) / 9; // 0..1 repeating behaviour cycle
      const scratch = cycle < 0.4 ? Math.sin((cycle / 0.4) * Math.PI) : 0;
      const lookPhase = cycle >= 0.4 && cycle < 0.8 ? Math.sin(((cycle - 0.4) / 0.4) * Math.PI * 2) : 0;
      const leapWave = cycle >= 0.8 ? Math.sin(((cycle - 0.8) / 0.2) * Math.PI) : 0;
      const mJump = Math.pow(Math.max(0, leapWave), 1.3) * 0.55;
      const squash = 1 - (leapWave > 0 ? 0.05 : 0) + (cycle > 0.76 && cycle < 0.8 ? -0.06 : 0) + mJump * 0.06;

      // Small weight shift while sitting, tiny shuffle forward during the leap
      const shuffle = leapWave * 0.12;
      const mx = monkeyCenter.x + Math.sin(elapsed * 0.5) * 0.035 + Math.sin(monkey.rotation.y) * shuffle;
      const mz = monkeyCenter.z + Math.cos(elapsed * 0.42) * 0.03 + Math.cos(monkey.rotation.y) * shuffle;
      monkey.position.set(mx, monkeyRoofY + mJump, mz);
      monkey.rotation.y = -0.35 + lookPhase * 0.55 + Math.sin(elapsed * 0.7) * 0.12;
      monkey.rotation.z = Math.sin(elapsed * 1.9) * 0.035 + lookPhase * 0.05;
      monkey.rotation.x = -leapWave * 0.16;
      monkey.scale.set(1.06 / squash, 1.06 * squash, 1.06 / squash);

      // Right arm scratches the top of the head, then drops back down
      monkeyRig.armR.rotation.x = -scratch * 2.35 + Math.sin(elapsed * 1.4) * 0.04;
      monkeyRig.armR.rotation.z = scratch * 0.55 + Math.sin(elapsed * 1.4) * 0.03;
      monkeyRig.armR.rotation.x += scratch * Math.sin(elapsed * 22) * 0.09;

      // Head tilts toward the scratching hand, then scans left/right
      monkeyRig.head.rotation.z = scratch * 0.28 + lookPhase * 0.14;
      monkeyRig.head.rotation.y = lookPhase * 0.6 + Math.sin(elapsed * 0.9) * 0.12;
      monkeyRig.head.rotation.x = Math.sin(elapsed * 1.3) * 0.06 - leapWave * 0.2;

      // Tail sways lazily on the ground
      monkeyRig.tail.rotation.y = Math.sin(elapsed * 1.5) * 0.3;
      monkeyRig.tail.rotation.x = Math.sin(elapsed * 1.1) * 0.12;

      palm.rotation.z = Math.sin(elapsed * 0.9) * 0.012;

      // ---- Bus + car: continuous full-loop travel with no respawn pop ----
      const busT = (busStartT + (elapsed * BUS_SPEED) / LOOP_LENGTH) % 1;
      const carT = ((carStartT - (elapsed * CAR_SPEED) / LOOP_LENGTH) % 1 + 1) % 1;
      placeOnLoop(bus, busT, busLane, 1, Math.sin(elapsed * 5.2) * 0.006);
      placeOnLoop(car, carT, carLane, -1, Math.sin(elapsed * 8.5) * 0.008);
      // Hide both vehicles shortly after they pass inside the right tunnel mouth, so they
      // never travel visibly outside the island edge; they return seamlessly via the left tunnel.
      const hideT = terminal2T + 0.25 / LOOP_LENGTH;
      bus.visible = busT <= hideT;
      car.visible = carT <= hideT;

      rainPoints.visible = isRain;
      if (isRain) {
        const attr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let ry = attr.getY(i) - dt * 12;
          if (ry < -4) ry = 12;
          attr.setY(i, ry);
        }
        attr.needsUpdate = true;
        if (isPlaying) {
          thunderTimer -= dt;
          if (thunderTimer <= 0) {
            flashLight.intensity = 22;
            thunderTimer = 3.2 + hash(elapsed, 2.2, 3.3) * 3.5;
          }
        }
        flashLight.intensity = THREE.MathUtils.lerp(flashLight.intensity, 0, Math.min(1, rawDt * 9));
      } else {
        flashLight.intensity = 0;
      }

      if (resetActive) {
        camera.position.lerp(defaultCamPos, Math.min(1, rawDt * 7));
        controls.target.lerp(defaultTarget, Math.min(1, rawDt * 7));
        if (camera.position.distanceTo(defaultCamPos) < 0.05) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultTarget);
          resetActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resetCallbackRef.current = null;
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      shadowTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  if (webglError) {
    return (
      <div className={`flex h-full w-full items-center justify-center bg-slate-100 dark:bg-slate-900 p-6 text-center ${className}`}>
        <div className="max-w-sm">
          <p className="font-semibold text-slate-900 dark:text-slate-100">3D preview unavailable</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="canvas-journey-diorama"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default JourneyDiorama;
