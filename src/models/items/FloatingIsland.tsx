import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface FloatingIslandProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

type V3 = [number, number, number];

const TAU = Math.PI * 2;
const RX = 5.0;
const RZ = 4.55;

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

/** Irregular polygon outline of the island, shared by the grass cap, rim cliff and rock underside. */
function boundary(angle: number, scale = 1): [number, number] {
  const wobble =
    1 +
    0.03 * Math.sin(3 * angle + 0.5) +
    0.022 * Math.sin(5 * angle + 2.1) +
    0.016 * Math.cos(4 * angle + 0.9) +
    0.01 * Math.sin(7 * angle + 0.2);
  return [Math.cos(angle) * RX * wobble * scale, Math.sin(angle) * RZ * wobble * scale];
}

const POND = { x: 0.2, z: 0.3, rx: 1.72, rz: 1.24, depth: 0.68, waterY: 0.285 };

function edgeFade(x: number, z: number): number {
  const rn = Math.hypot(x / RX, z / RZ);
  return 1 - smoothstep(0.8, 1.0, rn);
}

/** Rolling hills behind the pond, with a carved basin at the pond position. */
function terrainHeight(x: number, z: number): number {
  const g = (dx: number, dz: number, sx: number, sz: number) =>
    Math.exp(-((dx / sx) ** 2 + (dz / sz) ** 2));
  const hills =
    1.52 * g(x + 0.55, z + 2.42, 2.45, 1.7) +
    0.55 * g(x + 2.7, z + 0.9, 1.35, 1.6) +
    0.6 * g(x - 2.55, z + 0.25, 1.45, 1.65) +
    0.4 * g(x - 0.3, z + 2.9, 2.5, 1.0) +
    0.22 * g(x + 1.9, z + 2.5, 1.2, 1.2);
  // Broad lawn shelf so the pond sits flush with the grass instead of inside a crater.
  const plateau = 0.38 * g(x - 0.1, z - 0.45, 3.0, 2.2);
  // Elliptical pond bowl: water plane intersects this bowl to form a natural low-poly shoreline.
  const bowlR = Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz);
  const bowl = 1 - smoothstep(0.76, 1.2, bowlR);
  const fade = edgeFade(x, z);
  return (
    0.17 +
    (hills + plateau * fade - POND.depth * bowl) * fade +
    0.018 * Math.sin(x * 1.3) * Math.cos(z * 1.1) * fade
  );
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

/** Converts any geometry to flat per-face vertex colors using the face centroid + normal. */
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
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    const c = colorFn(cx, cy, cz, nx, ny, nz, i / 3);
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIndexed;
}

function orientedTri(a: V3, b: V3, c: V3, mode: 'up' | 'out' = 'up'): [V3, V3, V3] {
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
  if (mode === 'up') {
    flip = ny < 0;
  } else {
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
    roughness: 0.94,
    metalness: 0,
    ...extra,
  });
}

function hexLerp(a: number, b: number, t: number): THREE.Color {
  return new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1));
}

/* ------------------------------------------------------------------ */
/* Island top, rim cliff and rock underside                            */
/* ------------------------------------------------------------------ */

const RIM_ANGLES = Array.from({ length: 16 }, (_, i) => (i / 16) * TAU + 0.1 + (hash(i, 7.1, 2.2) - 0.5) * 0.07);
const RIM_Y = RIM_ANGLES.map((a, i) => 0.17 + 0.025 * Math.sin(a * 2 + 0.4) + (hash(i, 3.3, 8.8) - 0.5) * 0.02);

function rimTopPoint(i: number): V3 {
  const a = RIM_ANGLES[i % RIM_ANGLES.length];
  const [x, z] = boundary(a, 1);
  return [x, RIM_Y[i % RIM_Y.length], z];
}

type Point2 = { x: number; z: number; y: number };

/** Bowyer-Watson Delaunay triangulation in the XZ plane, so grass facets stay irregular. */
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

function buildIslandTop(): THREE.BufferGeometry {
  const points: Point2[] = RIM_ANGLES.map((a, i) => {
    const [x, z] = boundary(a, 1);
    return { x, z, y: RIM_Y[i] };
  });

  // Dedicated vertices inside the pond bowl keep the waterline crisp and irregular.
  const pondInterior: Array<[number, number]> = [
    [POND.x, POND.z],
    [POND.x - 0.78, POND.z + 0.08],
    [POND.x + 0.78, POND.z + 0.08],
    [POND.x, POND.z - 0.68],
    [POND.x, POND.z + 0.86],
    [POND.x - 0.56, POND.z + 0.68],
    [POND.x + 0.62, POND.z + 0.64],
    [POND.x - 0.62, POND.z - 0.36],
    [POND.x + 0.68, POND.z - 0.3],
  ];
  for (const [px, pz] of pondInterior) {
    points.push({ x: px, z: pz, y: terrainHeight(px, pz) });
  }

  // Jittered hex grid of interior points (skip the outer ring, which the rim covers).
  const stepX = 0.94;
  const stepZ = 0.82;
  let row = 0;
  for (let z = -4.1; z <= 4.1; z += stepZ, row++) {
    const offset = row % 2 === 0 ? 0 : stepX * 0.5;
    for (let x = -4.7; x <= 4.7; x += stepX) {
      const seed = row * 13.7 + x * 3.1 + 5.4;
      const px = x + offset + (hash(seed, 1.3, 2.1) - 0.5) * 0.46;
      const pz = z + (hash(seed, 4.7, 3.3) - 0.5) * 0.42;
      const rn = Math.hypot(px / RX, pz / RZ);
      if (rn > 0.84) continue;
      if (rn < 0.12) continue;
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
    const rn = Math.hypot(cx / RX, cz / RZ);
    if (rn > 0.99) continue;
    tris.push(
      orientedTri([a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z], 'up'),
    );
  }

  const geo = triGeometry(tris);
  const palette = [0x46961a, 0x54a31e, 0x62af24, 0x70b927, 0x3e8c18, 0x4d9d1c, 0x5aa620, 0x6ab425];
  return paintFaces(geo, (cx, cy, cz, _nx, _ny, _nz, fi) => {
    const c = new THREE.Color(pick(palette, fi * 1.37 + 2.1));
    const lift = THREE.MathUtils.clamp((cy - 0.3) * 0.05, -0.02, 0.07);
    c.offsetHSL((hash(fi, 4.1, 2.2) - 0.5) * 0.012, 0.025, lift + (hash(fi, 8.3, 1.1) - 0.5) * 0.06);
    return c;
  });
}

function buildRimCliff(): THREE.BufferGeometry {
  const segments = RIM_ANGLES.length;
  const tris: Array<[V3, V3, V3]> = [];
  const tops: V3[] = RIM_ANGLES.map((_, i) => rimTopPoint(i));
  const bottoms: V3[] = RIM_ANGLES.map((a, i) => {
    const [x, z] = boundary(a, 0.978);
    return [x, -0.55 - hash(i, 2.2, 6.4) * 0.24, z];
  });

  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;
    const a = tops[i];
    const b = tops[j];
    const c = bottoms[j];
    const d = bottoms[i];
    if (i % 2 === 0) {
      tris.push(orientedTri(a, b, c, 'out'), orientedTri(a, c, d, 'out'));
    } else {
      tris.push(orientedTri(a, b, d, 'out'), orientedTri(b, c, d, 'out'));
    }
  }

  const geo = triGeometry(tris);
  const palette = [0x398516, 0x2f7413, 0x44901a, 0x286510, 0x4d9a1c, 0x357d15];
  return paintFaces(geo, (_cx, _cy, _cz, _nx, _ny, _nz, fi) => {
    const c = new THREE.Color(pick(palette, fi * 2.3 + 5.2));
    c.offsetHSL(0, 0.03, (hash(fi, 1.9, 7.4) - 0.5) * 0.07);
    return c;
  });
}

function buildRockUnderside(): THREE.BufferGeometry {
  const segments = 16;
  const ringsDef = [
    { y: -0.42, r: 0.985, jy: 0.03, jr: 0.015, ox: 0, oz: 0 },
    { y: -1.35, r: 0.92, jy: 0.12, jr: 0.075, ox: 0.05, oz: 0.03 },
    { y: -2.7, r: 0.74, jy: 0.17, jr: 0.115, ox: 0.12, oz: 0.06 },
    { y: -4.25, r: 0.55, jy: 0.17, jr: 0.13, ox: 0.06, oz: 0.08 },
    { y: -5.85, r: 0.33, jy: 0.15, jr: 0.13, ox: 0.12, oz: 0.02 },
    { y: -7.2, r: 0.16, jy: 0.12, jr: 0.11, ox: 0.16, oz: -0.02 },
  ];
  const tip: V3 = [0.12, -7.95, 0.0];

  const rings: V3[][] = ringsDef.map((ring, ri) =>
    Array.from({ length: segments }, (_, i) => {
      const baseAngle = RIM_ANGLES[i];
      const angle = baseAngle + (hash(ri * 4.3 + 1.1, i * 2.9, 3.7) - 0.5) * 0.085;
      const scale = ring.r * (1 + (hash(ri * 2.7, i * 5.3, 8.1) - 0.5) * ring.jr);
      const [x, z] = boundary(angle, scale);
      const y = ring.y + (hash(ri * 1.7, i * 3.1, 6.2) - 0.5) * 2 * ring.jy;
      return [x + ring.ox, y, z + ring.oz];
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
  const last = rings[rings.length - 1];
  for (let i = 0; i < segments; i++) {
    tris.push(orientedTri(last[i], last[(i + 1) % segments], tip, 'out'));
  }

  const geo = triGeometry(tris);
  const warm = [0xd8b98d, 0xcdac81, 0xe2c398, 0xbca07d, 0xcbae88, 0xa68d74];
  const taupe = [0xb09d8a, 0x9f8e80, 0xbdaa95, 0x918274, 0xa69686, 0xc5ae91];
  const gray = [0xa09994, 0x8d888a, 0xaca39b, 0x7e7a7e, 0x949090, 0x767377];

  return paintFaces(geo, (cx, cy, cz, _nx, _ny, _nz, fi) => {
    const t = THREE.MathUtils.clamp((cx + 3.0) / 6.0, 0, 1);
    const roll = hash(fi * 2.7, 3.1, 9.4);
    let list = taupe;
    if (t < 0.36) list = roll < 0.72 ? warm : taupe;
    else if (t > 0.62) list = roll < 0.76 ? gray : taupe;
    else list = roll < 0.5 ? taupe : roll < 0.76 ? warm : gray;
    const c = new THREE.Color(pick(list, fi * 1.91 + 4.4));
    const depth = THREE.MathUtils.clamp((-cy - 3.2) / 7.5, 0, 1);
    c.offsetHSL(0, 0, (hash(fi, 5.5, 2.2) - 0.5) * 0.06 - depth * 0.06);
    return c;
  });
}

/* ------------------------------------------------------------------ */
/* Pond, path and small ground props                                   */
/* ------------------------------------------------------------------ */

function buildPondWater(): THREE.BufferGeometry {
  const y = POND.waterY;
  const rimScale = 1.36;
  const points: Point2[] = [];

  // Outer polygon sits mostly under the grass shelf; the visible shoreline is where
  // the terrain bowl rises through the water plane, so the edge stays irregular.
  const rimCount = 18;
  for (let i = 0; i < rimCount; i++) {
    const a = (i / rimCount) * TAU + 0.12;
    const wob = 1 + 0.05 * Math.sin(3 * a + 0.6) + 0.035 * Math.cos(5 * a + 1.4);
    points.push({
      x: POND.x + Math.cos(a) * POND.rx * rimScale * wob,
      z: POND.z + Math.sin(a) * POND.rz * rimScale * wob,
      y,
    });
  }

  // Jittered interior points produce irregular reflection facets instead of a radial fan.
  let row = 0;
  for (let z = POND.z - POND.rz * 1.08; z <= POND.z + POND.rz * 1.08; z += 0.42, row++) {
    const offset = row % 2 === 0 ? 0 : 0.2;
    for (let x = POND.x - POND.rx * 1.12; x <= POND.x + POND.rx * 1.12; x += 0.4) {
      const seed = row * 9.3 + x * 4.1 + 2.7;
      const px = x + offset + (hash(seed, 1.3, 2.1) - 0.5) * 0.26;
      const pz = z + (hash(seed, 4.7, 3.3) - 0.5) * 0.24;
      const rn = Math.hypot((px - POND.x) / (POND.rx * 1.15), (pz - POND.z) / (POND.rz * 1.15));
      if (rn > 0.92) continue;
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
  const midBlue = [0x86c9e6, 0x78bfe1, 0x6bb4da, 0x60aad5, 0x579fce];
  const deepBlue = [0x438ac3, 0x3b80ba, 0x4b92c8, 0x3678b3];
  const edgeTeal = [0x3c82a6, 0x478eb2, 0x33779b];

  return paintFaces(geo, (cx, cy, cz, _nx, _ny, _nz, fi) => {
    let c: THREE.Color;
    if (cz < POND.z - 0.34) {
      // Shaded water tucked under the grass bank at the rear of the pond.
      c = new THREE.Color(pick(edgeTeal, fi * 1.7 + 2.2));
    } else if (cz > POND.z + 0.32) {
      // Deeper blue toward the front lip.
      c = new THREE.Color(pick(deepBlue, fi * 2.3 + 4.1));
    } else {
      c = new THREE.Color(pick(midBlue, fi * 1.9 + 1.3));
    }

    // Scattered icy reflection patches on the open water.
    const reflectionRoll = hash(fi * 1.37, 4.2, 8.1);
    if (cz > POND.z - 0.3 && cz < POND.z + 0.55 && cx > POND.x - 0.75 && reflectionRoll < 0.28) {
      c.lerp(new THREE.Color(0xc2e6f4), 0.66);
    } else if (cz > POND.z - 0.15 && reflectionRoll > 0.84) {
      c.lerp(new THREE.Color(0xa6d8ec), 0.48);
    }
    c.offsetHSL(0, 0.02, (hash(fi, 5.6, 3.2) - 0.5) * 0.05);
    return c;
  });
}

function buildRibbon(points: Array<[number, number]>, width: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.5,
  );
  const samples = 64;
  const left: V3[] = [];
  const right: V3[] = [];
  const half = width / 2;
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = curve.getPoint(t);
    curve.getTangent(t, tangent);
    normal.set(-tangent.z, 0, tangent.x).normalize();
    const lx = p.x + normal.x * half;
    const lz = p.z + normal.z * half;
    const rx = p.x - normal.x * half;
    const rz = p.z - normal.z * half;
    left.push([lx, terrainHeight(lx, lz) + 0.065, lz]);
    right.push([rx, terrainHeight(rx, rz) + 0.065, rz]);
  }

  const tris: Array<[V3, V3, V3]> = [];
  for (let i = 0; i < samples; i++) {
    const a = left[i];
    const b = right[i];
    const c = right[i + 1];
    const d = left[i + 1];
    tris.push(orientedTri(a, b, c, 'up'), orientedTri(a, c, d, 'up'));
  }

  const geo = triGeometry(tris);
  const sand = [0xcbb47e, 0xc7b07b, 0xcfb883, 0xc4ad78, 0xc9b27d];
  return paintFaces(geo, (_cx, _cy, _cz, _nx, _ny, _nz, fi) => {
    const c = new THREE.Color(pick(sand, fi * 1.3 + 6.6));
    c.offsetHSL(0, 0, (hash(fi, 2.9, 7.7) - 0.5) * 0.025);
    return c;
  });
}

const BOULDER_PALETTE = [0xb4aea3, 0xa29d94, 0xc0b9ad, 0x918d86, 0xa9a297];

function createBoulder(radius: number, seed: number, palette = BOULDER_PALETTE): THREE.Mesh {
  const geo = new THREE.DodecahedronGeometry(radius, 0);
  displaceIndexed(geo, radius * 0.13, 0.8, seed);
  geo.rotateY(seed * 1.7);
  const painted = paintFaces(geo, (_cx, _cy, _cz, _nx, ny, _nz, fi) => {
    const c = new THREE.Color(pick(palette, fi * 1.9 + seed));
    c.offsetHSL(0, 0, (hash(fi, seed, 3.1) - 0.5) * 0.07 + ny * 0.03);
    return c;
  });
  const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.96 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createGrassTuft(scale: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const palette = [0x4fa01c, 0x69b824, 0x84cc2c, 0x408c19, 0x5cab20, 0x95d435];
  const count = 7 + Math.floor(hash(seed, 2.2, 1.1) * 2);
  for (let i = 0; i < count; i++) {
    const h = (0.46 + hash(seed, i, 1.4) * 0.36) * scale;
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.052 * scale, h, 3),
      new THREE.MeshStandardMaterial({
        color: pick(palette, seed + i * 2.7),
        flatShading: true,
        roughness: 0.9,
      }),
    );
    const a = (i / count) * TAU + seed;
    const lean = 0.18 + hash(seed, i, 6.6) * 0.32;
    blade.position.set(Math.cos(a) * 0.13 * scale, h * 0.46, Math.sin(a) * 0.13 * scale);
    blade.rotation.set(Math.sin(a) * lean, a, -Math.cos(a) * lean);
    blade.castShadow = true;
    group.add(blade);
  }
  return group;
}

function createShrub(scale: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const palette = [0x5aa61d, 0x6fbb24, 0x4c9419, 0x7fc52a, 0x439018];
  const puffs: Array<[number, number, number, number]> = [
    [0, 0.24, 0, 0.3],
    [-0.24, 0.16, 0.05, 0.22],
    [0.22, 0.17, -0.04, 0.23],
    [0.05, 0.15, 0.2, 0.2],
  ];
  puffs.forEach(([px, py, pz, r], i) => {
    const geo = displaceIndexed(new THREE.IcosahedronGeometry(r * scale, 0), r * scale * 0.1, 1, seed + i * 2.2);
    const painted = paintFaces(geo, (_cx, _cy, _cz, _nx, _ny, _nz, fi) => {
      return new THREE.Color(pick(palette, seed + i * 3.1 + fi * 1.7)).offsetHSL(
        0,
        0.03,
        (hash(fi, seed, i + 1.1) - 0.5) * 0.07,
      );
    });
    const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.85 }));
    mesh.position.set(px * scale, py * scale, pz * scale);
    mesh.rotation.y = seed + i;
    mesh.castShadow = true;
    group.add(mesh);
  });
  return group;
}

function createReeds(scale: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const bladeMats = [0x4d921e, 0x66a927, 0x3e7e18, 0x78b830].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 }),
  );
  const brownMat = new THREE.MeshStandardMaterial({ color: 0x6a4423, flatShading: true, roughness: 0.92 });

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + seed;
    const h = (0.55 + hash(seed, i, 2.4) * 0.34) * scale;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.038 * scale, h, 3), bladeMats[i % bladeMats.length]);
    blade.position.set(Math.cos(a) * 0.1 * scale, h * 0.48, Math.sin(a) * 0.1 * scale);
    blade.rotation.set(Math.sin(a) * 0.22, a, -Math.cos(a) * 0.22);
    blade.castShadow = true;
    group.add(blade);
  }
  for (let i = 0; i < 2; i++) {
    const a = seed + i * 2.4 + 0.7;
    const h = (0.72 + i * 0.1) * scale;
    const bx = Math.cos(a) * 0.13 * scale;
    const bz = Math.sin(a) * 0.13 * scale;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * scale, 0.024 * scale, h, 5), bladeMats[1]);
    stalk.position.set(bx, h * 0.5, bz);
    stalk.rotation.set(Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.055 * scale, 0.2 * scale, 6), brownMat);
    head.position.set(bx + Math.sin(a) * 0.08 * h, h * 0.94, bz - Math.cos(a) * 0.08 * h);
    head.rotation.copy(stalk.rotation);
    stalk.castShadow = true;
    group.add(stalk, head);
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* Trees                                                               */
/* ------------------------------------------------------------------ */

function createPine(scale: number, seed: number): THREE.Group {
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.15, 0.9, 6),
    new THREE.MeshStandardMaterial({ color: 0x6d4a30, flatShading: true, roughness: 0.95 }),
  );
  trunk.position.y = 0.45;
  trunk.castShadow = true;
  group.add(trunk);

  const tiers = [
    { r: 0.9, h: 0.96, y: 1.0 },
    { r: 0.73, h: 0.86, y: 1.53 },
    { r: 0.56, h: 0.76, y: 2.01 },
    { r: 0.38, h: 0.66, y: 2.44 },
  ];
  const palette = [0x327a25, 0x3d8a2b, 0x2c6c21, 0x4a9931, 0x398229, 0x28601f];
  tiers.forEach((tier, ti) => {
    const cone = new THREE.ConeGeometry(tier.r, tier.h, 6, 1, false);
    cone.rotateY(ti * 0.55 + seed);
    displaceIndexed(cone, 0.055 * (1 - ti * 0.1), 0.3, seed + ti * 3.1);
    const painted = paintFaces(cone, (_cx, cy, _cz, _nx, _ny, _nz, fi) => {
      const c = new THREE.Color(pick(palette, seed + ti * 2.7 + fi * 1.3));
      c.offsetHSL(0, 0.02, (hash(fi, seed, ti + 1.7) - 0.5) * 0.07 + ti * 0.012 + cy * 0.008);
      return c;
    });
    const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.86 }));
    mesh.position.y = tier.y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  group.scale.setScalar(scale);
  return group;
}

function addLimb(
  group: THREE.Group,
  from: THREE.Vector3,
  to: THREE.Vector3,
  rFrom: number,
  rTo: number,
  mat: THREE.Material,
): void {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const limb = new THREE.Mesh(new THREE.CylinderGeometry(rTo, rFrom, len, 6), mat);
  limb.position.copy(from).addScaledVector(dir, 0.5);
  limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  limb.castShadow = true;
  group.add(limb);
}

function createLeafyTree(scale: number, seed: number, lean = 0): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x7b4c2a, flatShading: true, roughness: 0.94 });
  const barkDark = new THREE.MeshStandardMaterial({ color: 0x5f3a20, flatShading: true, roughness: 0.94 });

  const p0 = new THREE.Vector3(0, 0, 0);
  const p1 = new THREE.Vector3(lean * 0.12, 1.18, 0);
  const p2 = new THREE.Vector3(lean * 0.3, 2.08, 0.02);
  addLimb(group, p0, p1, 0.24, 0.18, barkDark);
  addLimb(group, p1, p2, 0.18, 0.13, barkMat);

  const puffs: Array<{ p: [number, number, number]; r: number }> = [
    { p: [0.0, 3.08, 0.0], r: 0.68 },
    { p: [-0.56, 2.84, 0.06], r: 0.55 },
    { p: [-0.94, 2.44, 0.08], r: 0.5 },
    { p: [0.72, 2.7, 0.05], r: 0.56 },
    { p: [0.44, 2.24, 0.28], r: 0.41 },
    { p: [-0.4, 2.24, 0.32], r: 0.37 },
    { p: [0.04, 2.7, -0.5], r: 0.5 },
    { p: [0.46, 2.98, -0.2], r: 0.42 },
  ];

  addLimb(group, new THREE.Vector3(lean * 0.14, 1.38, 0), new THREE.Vector3(-0.8, 2.46, 0.08), 0.105, 0.06, barkMat);
  addLimb(group, new THREE.Vector3(lean * 0.22, 1.6, 0), new THREE.Vector3(0.72, 2.4, 0.06), 0.105, 0.06, barkMat);
  addLimb(group, p2, new THREE.Vector3(lean * 0.2, 2.72, 0.02), 0.12, 0.08, barkMat);

  const palette = [0x5fae1e, 0x72bd26, 0x4f9e1a, 0x459318, 0x7fc62a, 0x67b522];
  puffs.forEach((puff, pi) => {
    const geo = displaceIndexed(
      new THREE.IcosahedronGeometry(puff.r, 1),
      puff.r * 0.155,
      0.95,
      seed + pi * 2.7,
    );
    geo.rotateY(seed * 0.7 + pi * 0.9);
    const painted = paintFaces(geo, (_cx, cy, _cz, _nx, _ny, _nz, fi) => {
      const c = new THREE.Color(pick(palette, seed + pi * 3.1 + fi * 1.7));
      c.offsetHSL(0, 0.03, (hash(fi, seed + pi, 4.2) - 0.5) * 0.085 + (cy / puff.r) * 0.025);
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

/* ------------------------------------------------------------------ */
/* Sky props: clouds, sun, birds                                       */
/* ------------------------------------------------------------------ */

function createCloud(scale: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const puffs: Array<[number, number, number, number]> = [
    [-1.18, -0.18, 0.0, 0.54],
    [-0.56, 0.04, 0.1, 0.72],
    [0.16, 0.24, 0.0, 0.82],
    [0.86, 0.06, 0.02, 0.7],
    [1.38, -0.2, 0.05, 0.5],
    [-0.08, -0.3, 0.26, 0.64],
    [0.56, -0.32, 0.22, 0.57],
  ];
  const mat = facetedMaterial({ roughness: 1, color: 0xffffff });
  puffs.forEach(([px, py, pz, r], i) => {
    const geo = displaceIndexed(
      new THREE.IcosahedronGeometry(r, 1),
      r * 0.075,
      1,
      seed + i * 2.3,
    );
    const painted = paintFaces(geo, (_cx, cy, _cz, _nx, ny, _nz, fi) => {
      const jitter = (hash(fi, seed + i, 5.2) - 0.5) * 0.045;
      let c: THREE.Color;
      if (ny > 0.42) c = hexLerp(0xfffbf5, 0xffffff, hash(fi, seed, i + 1.2));
      else if (ny > 0.02) c = hexLerp(0xf8f4ef, 0xeae8e8, hash(fi, seed + 2, i));
      else if (ny > -0.42) c = hexLerp(0xe0e1e4, 0xcdd2db, hash(fi, seed + 3, i));
      else c = hexLerp(0xc2cad7, 0xd4d8df, hash(fi, seed + 4, i));
      c.offsetHSL(0, 0, jitter + cy * 0.012);
      return c;
    });
    const mesh = new THREE.Mesh(painted, mat);
    mesh.position.set(px, py, pz);
    group.add(mesh);
  });
  group.scale.setScalar(scale);
  group.userData.cloudMaterial = mat;
  return group;
}

function buildSunGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.05, 2);
  geo.rotateZ(0.35);
  const lightDir = new THREE.Vector3(-0.64, 0.66, 0.3).normalize();
  return paintFaces(geo, (_cx, _cy, _cz, nx, ny, nz, fi) => {
    const d = nx * lightDir.x + ny * lightDir.y + nz * lightDir.z;
    const t = THREE.MathUtils.clamp(d * 0.9 + 0.48, 0, 1);
    const c = hexLerp(0xc4a730, 0xffef8e, t);
    c.offsetHSL(0, 0, (hash(fi, 3.1, 8.2) - 0.5) * 0.025);
    return c;
  });
}

function buildMoonGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.82, 1);
  return paintFaces(geo, (_cx, _cy, _cz, _nx, ny, _nz, fi) => {
    return hexLerp(0xbfd3f2, 0xf2f7ff, ny * 0.4 + 0.55 + (hash(fi, 2.2, 9.1) - 0.5) * 0.1);
  });
}

function createBird(): { group: THREE.Group; left: THREE.Mesh; right: THREE.Mesh } {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfcfbf6,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const makeWing = (sign: number) => {
    const geo = new THREE.BufferGeometry();
    const v = new Float32Array([
      0, 0, 0,
      sign * 0.46, 0.13, 0.02,
      sign * 0.16, 0.0, 0.2,
      0, 0, 0,
      sign * 0.16, 0.0, 0.2,
      sign * 0.3, 0.02, -0.1,
    ]);
    geo.setAttribute('position', new THREE.BufferAttribute(v, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  };

  const left = makeWing(-1);
  const right = makeWing(1);
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.3, 4), mat);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.06;
  group.add(left, right, body);
  return { group, left, right };
}

/* ------------------------------------------------------------------ */
/* Underside crystals and floating debris                              */
/* ------------------------------------------------------------------ */

interface CrystalShardDef {
  base: V3;
  rz: number;
  ry: number;
  rad: number;
  len: number;
  seed: number;
}

/** Quartz-style prism shards with a pointed tip, built along local +Y. */
function createCrystalCluster(shards: CrystalShardDef[]): THREE.Group {
  const group = new THREE.Group();
  const palette = [0xf7f1e3, 0xe9e3d7, 0xd8d4cc, 0xfffbf2, 0xcac6c0];
  const mat = facetedMaterial({
    roughness: 0.5,
    metalness: 0.04,
    emissive: 0x2a241a,
    emissiveIntensity: 0.08,
  });

  for (const shard of shards) {
    const shardGroup = new THREE.Group();
    const bodyH = shard.len * 0.64;
    const tipH = shard.len * 0.36;

    const bodyGeo = new THREE.CylinderGeometry(shard.rad * 0.88, shard.rad, bodyH, 5, 1);
    bodyGeo.translate(0, bodyH * 0.5, 0);
    const bodyPainted = paintFaces(bodyGeo, (_cx, cy, _cz, _nx, _ny, _nz, fi) => {
      const c = new THREE.Color(pick(palette, shard.seed + fi * 2.1));
      c.offsetHSL(0, 0, (hash(fi, shard.seed, 4.1) - 0.5) * 0.07 + (cy / shard.len - 0.3) * 0.06);
      return c;
    });
    const body = new THREE.Mesh(bodyPainted, mat);
    body.castShadow = true;
    shardGroup.add(body);

    const tipGeo = new THREE.ConeGeometry(shard.rad * 0.88, tipH, 5, 1);
    tipGeo.translate(0, bodyH + tipH * 0.5, 0);
    const tipPainted = paintFaces(tipGeo, (_cx, cy, _cz, _nx, _ny, _nz, fi) => {
      const c = new THREE.Color(pick(palette, shard.seed + 5.2 + fi * 1.9));
      c.offsetHSL(0, 0, 0.04 + (hash(fi, shard.seed, 7.3) - 0.5) * 0.06);
      return c;
    });
    const tip = new THREE.Mesh(tipPainted, mat);
    tip.castShadow = true;
    shardGroup.add(tip);

    shardGroup.position.set(shard.base[0], shard.base[1], shard.base[2]);
    shardGroup.rotation.set(0, shard.ry, shard.rz);
    group.add(shardGroup);
  }

  return group;
}

function createDebris(radius: number, seed: number): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(radius, 0);
  displaceIndexed(geo, radius * 0.16, 0.9, seed);
  const palettes = [
    [0x9a8876, 0x84766a, 0xb09a80, 0x6f665f],
    [0x7f7876, 0x6c6768, 0x948b84, 0x5c595d],
    [0xc2a57c, 0xb2946f, 0x9b8168, 0x7e6b5c],
  ];
  const palette = palettes[Math.floor(hash(seed, 3.3, 1.1) * palettes.length) % palettes.length];
  const painted = paintFaces(geo, (_cx, _cy, _cz, _nx, _ny, _nz, fi) => {
    return new THREE.Color(pick(palette, seed + fi * 1.7)).offsetHSL(
      0,
      0,
      (hash(fi, seed, 2.6) - 0.5) * 0.07,
    );
  });
  const mesh = new THREE.Mesh(painted, facetedMaterial({ roughness: 0.96 }));
  mesh.castShadow = true;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function FloatingIsland({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: FloatingIslandProps) {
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
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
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
    const bgColor = new THREE.Color(0xc6e2e9);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xc6e2e9, 0.006);

    const camera = new THREE.PerspectiveCamera(
      30,
      (container.clientWidth || 800) / (container.clientHeight || 500),
      0.1,
      160,
    );
    const cameraElevation = THREE.MathUtils.degToRad(30);
    const cameraDistance = 35.3;
    const defaultTarget = new THREE.Vector3(0, -0.9, 0);
    const defaultCamPos = new THREE.Vector3(
      0,
      defaultTarget.y + Math.sin(cameraElevation) * cameraDistance,
      Math.cos(cameraElevation) * cameraDistance,
    );
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.target.copy(defaultTarget);
    controls.minDistance = 10;
    controls.maxDistance = 55;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    /* ---------------- Lights ---------------- */
    const hemiLight = new THREE.HemisphereLight(0xe4f4ff, 0x7d8068, 0.78);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff2d4, 3.45);
    sunLight.position.set(-11, 12.5, 8);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 45;
    sunLight.shadow.camera.left = -8.5;
    sunLight.shadow.camera.right = 8.5;
    sunLight.shadow.camera.top = 8.5;
    sunLight.shadow.camera.bottom = -8.5;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.normalBias = 0.025;
    sunLight.shadow.radius = 3;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xdbe8ff, 0.95);
    fillLight.position.set(9, 5, 9);
    scene.add(fillLight);

    const underLight = new THREE.DirectionalLight(0xffe9d2, 1.05);
    underLight.position.set(-2, -7, 14);
    scene.add(underLight);

    /* ---------------- Island ---------------- */
    const islandGroup = new THREE.Group();
    scene.add(islandGroup);

    const topMesh = new THREE.Mesh(buildIslandTop(), facetedMaterial({ roughness: 0.9 }));
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    islandGroup.add(topMesh);

    const cliffMesh = new THREE.Mesh(buildRimCliff(), facetedMaterial({ roughness: 0.92 }));
    cliffMesh.castShadow = true;
    cliffMesh.receiveShadow = true;
    islandGroup.add(cliffMesh);

    const rockMesh = new THREE.Mesh(buildRockUnderside(), facetedMaterial({ roughness: 0.96 }));
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    islandGroup.add(rockMesh);

    // Flush pond water (shoreline comes from the terrain bowl intersecting the water plane)
    const waterMat = facetedMaterial({
      roughness: 0.26,
      metalness: 0.04,
      transparent: true,
      opacity: 0.94,
      emissive: 0x1b4c78,
      emissiveIntensity: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const waterMesh = new THREE.Mesh(buildPondWater(), waterMat);
    waterMesh.receiveShadow = true;
    islandGroup.add(waterMesh);

    // Winding paths
    const pathMat = facetedMaterial({
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mainPath = new THREE.Mesh(
      buildRibbon(
        [
          [-2.95, 0.5],
          [-2.55, 1.05],
          [-1.95, 1.58],
          [-1.25, 2.0],
          [-0.3, 2.3],
          [0.75, 2.32],
          [1.65, 2.04],
          [2.25, 1.42],
          [2.42, 0.66],
          [2.3, -0.15],
          [2.15, -0.85],
          [2.45, -1.3],
        ],
        0.36,
      ),
      pathMat,
    );
    mainPath.receiveShadow = true;
    islandGroup.add(mainPath);

    const branchPath = new THREE.Mesh(
      buildRibbon(
        [
          [2.38, 0.7],
          [3.0, 0.78],
          [3.55, 0.96],
          [4.0, 1.12],
        ],
        0.32,
      ),
      pathMat,
    );
    branchPath.receiveShadow = true;
    islandGroup.add(branchPath);

    // Boulders around the pond and across the lawn
    const boulderDefs: Array<[number, number, number, number, number, number]> = [
      // Pond-edge boulders (left stack, front lip, back-right pair, right side)
      [-1.3, 0.05, 0.42, 0.33, 0.36, 0],
      [-1.16, 0.66, 0.31, 0.24, 0.28, 0],
      [-0.74, 1.26, 0.36, 0.27, 0.31, 0],
      [0.86, -0.6, 0.45, 0.35, 0.38, 0],
      [1.36, -0.34, 0.46, 0.35, 0.39, 0],
      [1.42, 0.46, 0.3, 0.23, 0.26, 0],
      [0.72, 1.44, 0.2, 0.15, 0.18, 0],
      // Lawn boulders
      [-2.75, 1.3, 0.5, 0.36, 0.42, 0],
      [-2.0, 1.62, 0.24, 0.18, 0.2, 0],
      [1.62, 1.7, 0.26, 0.2, 0.22, 0],
      [0.92, -3.2, 0.34, 0.26, 0.3, 0],
      [2.85, 1.2, 0.22, 0.16, 0.2, 0],
      [-2.35, -1.05, 0.26, 0.2, 0.22, 0],
    ];
    boulderDefs.forEach(([x, z, sx, sy, sz, seed], i) => {
      const rock = createBoulder(1, i * 2.3 + 1.2);
      rock.scale.set(sx, sy, sz);
      const base = Math.max(terrainHeight(x, z), POND.waterY - 0.12);
      rock.position.set(x, base + sy * 0.36, z);
      rock.rotation.y = i * 1.27;
      islandGroup.add(rock);
    });

    // Reeds / cattails around the pond
    const reedDefs: Array<[number, number, number, number]> = [
      [-1.06, -0.14, 1.0, 0.2],
      [0.36, -0.68, 0.96, 1.4],
      [1.32, 0.02, 0.96, 2.6],
      [-0.5, 1.18, 0.9, 3.8],
      [1.14, 0.94, 0.76, 5.0],
    ];
    reedDefs.forEach(([x, z, s, seed]) => {
      const reeds = createReeds(s, seed);
      reeds.position.set(x, Math.max(terrainHeight(x, z), POND.waterY - 0.07), z);
      islandGroup.add(reeds);
    });

    // Grass tufts
    const tuftDefs: Array<[number, number, number, number]> = [
      [-2.35, -1.55, 1.0, 0.3],
      [-0.25, -2.95, 0.9, 1.7],
      [1.72, -1.7, 0.95, 2.6],
      [0.12, 2.68, 1.15, 3.2],
      [2.55, 1.72, 0.95, 4.4],
      [-2.25, 1.05, 0.9, 5.6],
      [3.35, 0.18, 0.85, 6.3],
      [-0.9, -0.55, 0.8, 7.1],
      [1.5, 0.95, 0.75, 8.4],
      [-3.15, 1.55, 0.95, 9.3],
      [-1.35, 2.95, 1.0, 10.4],
      [1.55, 3.05, 0.95, 11.2],
      [3.3, 0.12, 0.85, 12.6],
      [-0.35, 3.35, 0.85, 13.8],
    ];
    tuftDefs.forEach(([x, z, s, seed]) => {
      const tuft = createGrassTuft(s * 1.2, seed);
      tuft.position.set(x, terrainHeight(x, z) - 0.02, z);
      islandGroup.add(tuft);
    });

    // Shrubs
    const shrubDefs: Array<[number, number, number, number]> = [
      [-3.1, 0.95, 0.9, 1.2],
      [2.05, -0.98, 0.85, 2.8],
      [3.05, 0.12, 0.8, 4.1],
      [-1.35, -2.9, 0.85, 5.5],
      [1.45, -0.15, 0.7, 6.8],
      [2.55, 1.45, 0.75, 7.9],
    ];
    shrubDefs.forEach(([x, z, s, seed]) => {
      const shrub = createShrub(s, seed);
      shrub.position.set(x, terrainHeight(x, z) - 0.02, z);
      islandGroup.add(shrub);
    });

    // Pines
    const pineDefs: Array<[number, number, number, number]> = [
      [-1.3, -3.3, 1.16, 1.1],
      [-0.55, -3.72, 0.98, 2.4],
      [1.95, -3.02, 1.08, 3.6],
      [-3.88, -1.72, 1.2, 4.8],
      [-4.05, -0.72, 1.04, 5.9],
      [-3.48, 0.12, 0.8, 7.2],
      [4.02, -0.52, 1.06, 8.4],
      [3.42, 0.08, 0.76, 9.6],
    ];
    pineDefs.forEach(([x, z, s, seed]) => {
      const pine = createPine(s, seed);
      pine.position.set(x, terrainHeight(x, z) - 0.06, z);
      pine.rotation.y = hash(seed, 3.2, 1.1) * 0.6;
      islandGroup.add(pine);
    });

    // Leafy trees
    const leafyDefs: Array<[number, number, number, number, number]> = [
      [0.45, -2.5, 1.12, 1.3, 0.6],
      [-2.9, 0.58, 1.05, 3.7, 0.85],
      [2.2, -0.82, 1.0, 6.1, -0.75],
    ];
    leafyDefs.forEach(([x, z, s, seed, lean]) => {
      const tree = createLeafyTree(s, seed, lean);
      tree.position.set(x, terrainHeight(x, z) - 0.08, z);
      islandGroup.add(tree);
    });

    // Embedded boulders on the cliff face
    const cliffBoulders: Array<[number, number, number, number, number, number]> = [
      [-1.95, -1.62, 3.62, 0.34, 0.27, 0.3],
      [0.05, -2.7, 3.12, 0.4, 0.32, 0.32],
      [2.3, -2.65, 2.52, 0.31, 0.26, 0.27],
      [-2.85, -3.0, 2.28, 0.26, 0.22, 0.24],
      [1.42, -4.7, 1.55, 0.24, 0.21, 0.22],
      [-1.25, -4.45, 1.82, 0.22, 0.19, 0.2],
    ];
    cliffBoulders.forEach(([x, y, z, sx, sy, sz], i) => {
      const rock = createBoulder(1, 30 + i * 2.4, [0x8f8276, 0x7d7168, 0x9c8d7c, 0x6d645d]);
      rock.scale.set(sx, sy, sz);
      rock.position.set(x, y, z);
      rock.rotation.set(i * 0.7, i * 1.4, i * 0.3);
      islandGroup.add(rock);
    });

    // Pale crystal clusters jutting out near the rock tip
    const leftCrystals = createCrystalCluster([
      { base: [-0.72, -6.5, 1.25], rz: Math.PI - 0.48, ry: 0.15, rad: 0.17, len: 1.02, seed: 1.1 },
      { base: [-0.52, -6.42, 1.22], rz: Math.PI - 0.18, ry: 0.1, rad: 0.14, len: 0.84, seed: 2.3 },
      { base: [-0.88, -6.58, 1.16], rz: Math.PI - 0.76, ry: 0.2, rad: 0.12, len: 0.68, seed: 3.6 },
    ]);
    const rightCrystals = createCrystalCluster([
      { base: [0.66, -6.3, 1.28], rz: Math.PI + 0.48, ry: -0.15, rad: 0.19, len: 1.08, seed: 4.8 },
      { base: [0.5, -6.22, 1.22], rz: Math.PI + 0.18, ry: -0.1, rad: 0.15, len: 0.88, seed: 5.9 },
      { base: [0.84, -6.38, 1.18], rz: Math.PI + 0.78, ry: -0.2, rad: 0.13, len: 0.7, seed: 7.2 },
    ]);
    islandGroup.add(leftCrystals, rightCrystals);

    // Floating rock debris
    const debrisDefs: Array<[number, number, number, number, number, number]> = [
      [-4.15, -2.25, 1.3, 0.34, 1.0, 0.8],
      [-3.72, -3.4, 1.05, 0.24, 1.1, 0.7],
      [-2.78, -4.0, 1.6, 0.32, 0.9, 1.0],
      [-1.85, -5.8, 1.35, 0.28, 1.2, 0.8],
      [-2.08, -7.45, 1.2, 0.38, 1.1, 0.9],
      [-0.55, -8.65, 0.9, 0.24, 1.0, 0.8],
      [0.08, -9.0, 0.65, 0.18, 1.0, 0.8],
      [1.25, -8.15, 0.65, 0.34, 1.0, 0.9],
      [2.8, -5.6, 0.75, 0.28, 1.1, 0.8],
      [3.35, -4.7, 0.6, 0.24, 1.0, 0.8],
      [2.6, -3.2, 0.9, 0.32, 0.9, 1.0],
      [-3.35, -4.6, 1.0, 0.22, 1.0, 0.8],
      [1.95, -7.2, 0.55, 0.22, 1.0, 0.8],
    ];
    const debris: Array<{ mesh: THREE.Mesh; baseY: number; phase: number; baseRotY: number }> = [];
    debrisDefs.forEach(([x, y, z, s, sy, sz], i) => {
      const mesh = createDebris(s, i * 2.7 + 2.2);
      mesh.position.set(x, y, z);
      mesh.scale.set(1, sy, sz);
      mesh.rotation.set(i * 0.6, i * 1.1, i * 0.25);
      islandGroup.add(mesh);
      debris.push({ mesh, baseY: y, phase: i * 1.37, baseRotY: i * 1.1 });
    });

    /* ---------------- Sky objects ---------------- */
    const sunOrb = new THREE.Mesh(
      buildSunGeometry(),
      new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    );
    sunOrb.position.set(-3.35, 3.55, -4.2);
    scene.add(sunOrb);

    const moonOrb = new THREE.Mesh(
      buildMoonGeometry(),
      new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    );
    moonOrb.position.copy(sunOrb.position);
    moonOrb.visible = false;
    scene.add(moonOrb);

    // Night stars
    const starPositions = new Float32Array(170 * 3);
    for (let i = 0; i < 170; i++) {
      const theta = hash(i, 1.1, 2.2) * TAU;
      const phi = hash(i, 3.3, 4.4) * Math.PI * 0.48;
      const r = 36 + hash(i, 5.5, 6.6) * 22;
      starPositions[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
      starPositions[i * 3 + 1] = Math.cos(phi) * r + 1;
      starPositions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.28,
      transparent: true,
      opacity: 0,
      toneMapped: false,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // Clouds
    const cloudMat = facetedMaterial({ roughness: 1, color: 0xffffff });
    const cloudConfigs: Array<{
      mesh: THREE.Group;
      base: THREE.Vector3;
      phase: number;
      drift: number;
      bob: number;
    }> = [
      { mesh: createCloud(1.02, 1.3), base: new THREE.Vector3(4.25, 3.55, -4.5), phase: 0.4, drift: 0.22, bob: 0.1 },
      { mesh: createCloud(0.96, 4.8), base: new THREE.Vector3(5.95, 1.15, -3.2), phase: 2.2, drift: 0.18, bob: 0.08 },
    ];
    cloudConfigs.forEach((cloud) => {
      cloud.mesh.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.material = cloudMat;
      });
      cloud.mesh.position.copy(cloud.base);
      scene.add(cloud.mesh);
    });

    // Birds (base positions mirror the reference composition)
    const birdDefs: Array<{ base: V3; scale: number; phase: number; drift: number }> = [
      { base: [-5.9, 1.55, -4.2], scale: 0.86, phase: 0.2, drift: 0.35 },
      { base: [-2.4, 2.35, -4.6], scale: 0.82, phase: 1.7, drift: 0.3 },
      { base: [3.2, 1.95, -4.6], scale: 0.8, phase: 3.1, drift: 0.3 },
      { base: [6.9, 2.9, -4.8], scale: 0.84, phase: 4.4, drift: 0.28 },
      { base: [7.05, -1.75, -4.2], scale: 0.84, phase: 5.5, drift: 0.3 },
    ];
    const birds = birdDefs.map((def) => {
      const bird = createBird();
      bird.group.position.set(def.base[0], def.base[1], def.base[2]);
      bird.group.scale.setScalar(def.scale);
      bird.group.rotation.y = 0.1;
      scene.add(bird.group);
      return { ...bird, ...def };
    });

    // Rain particles
    const rainCount = 260;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (hash(i, 7.7, 1.1) - 0.5) * 24;
      rainPositions[i * 3 + 1] = hash(i, 8.8, 2.2) * 16 - 2;
      rainPositions[i * 3 + 2] = (hash(i, 9.9, 3.3) - 0.5) * 18;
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
    flashLight.position.set(2, 10, 4);
    scene.add(flashLight);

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

      const {
        playing: isPlaying,
        speed: spd,
        skyMode: sky,
        weather: wx,
        stageTheme: stage,
      } = propsRef.current;
      const dt = isPlaying ? rawDt * spd : 0;
      const isNight = sky === 'night';
      const isRain = wx === 'rain';
      elapsed += dt;

      if (isNight) targetBg.setHex(stage === 'dark' ? 0x0a1226 : 0x14213d);
      else if (isRain) targetBg.setHex(stage === 'dark' ? 0x1e2a38 : 0xa4b8c9);
      else targetBg.setHex(stage === 'dark' ? 0x101a2c : 0xc6e2e9);

      bgColor.lerp(targetBg, Math.min(1, rawDt * 6));
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgColor);

      sunOrb.visible = !isNight;
      moonOrb.visible = isNight;
      starMat.opacity = isNight ? 0.92 : 0;
      waterMat.emissiveIntensity = isNight ? 0.7 : isRain ? 0.1 : 0.16;
      cloudMat.color.setHex(isNight ? 0x66779a : isRain ? 0xb8c1cc : 0xffffff);

      const targetSunInt = isNight ? 0.5 : isRain ? 1.4 : 3.45;
      sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, targetSunInt, Math.min(1, rawDt * 8));
      sunLight.color.setHex(isNight ? 0x9bb8ff : isRain ? 0xd6e0ea : 0xfff2d4);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, isNight ? 0.38 : isRain ? 0.68 : 0.78, Math.min(1, rawDt * 8));
      fillLight.intensity = THREE.MathUtils.lerp(fillLight.intensity, isNight ? 0.22 : 0.95, Math.min(1, rawDt * 8));
      underLight.intensity = THREE.MathUtils.lerp(underLight.intensity, isNight ? 0.15 : isRain ? 0.55 : 1.05, Math.min(1, rawDt * 8));

      // Gentle island float + debris bob
      islandGroup.position.y = Math.sin(elapsed * 0.8) * 0.07;
      for (const chip of debris) {
        chip.mesh.position.y = chip.baseY + Math.sin(elapsed * 1.15 + chip.phase) * 0.07;
        chip.mesh.rotation.y = chip.baseRotY + elapsed * 0.12;
      }

      // Sun / moon bob
      sunOrb.position.y = 3.55 + Math.sin(elapsed * 0.5) * 0.05;
      moonOrb.position.y = sunOrb.position.y;

      // Clouds drift very slowly around their reference anchors
      for (const cloud of cloudConfigs) {
        cloud.mesh.position.x = cloud.base.x + Math.sin(elapsed * 0.12 + cloud.phase) * cloud.drift;
        cloud.mesh.position.y = cloud.base.y + Math.sin(elapsed * 0.45 + cloud.phase) * cloud.bob;
      }

      // Birds hover and flap near their anchors
      for (const b of birds) {
        b.group.position.x = b.base[0] + Math.sin(elapsed * 0.18 + b.phase) * b.drift;
        b.group.position.y = b.base[1] + Math.sin(elapsed * 1.1 + b.phase) * 0.14;
        b.group.position.z = b.base[2] + Math.cos(elapsed * 0.15 + b.phase) * 0.18;
        const flap = Math.sin(elapsed * 5.2 + b.phase) * 0.5;
        b.left.rotation.z = -flap;
        b.right.rotation.z = flap;
      }

      // Rain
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
      data-testid="canvas-floating-island"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default FloatingIsland;
