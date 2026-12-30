import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface LighthouseCoveProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function hash(a: number, b = 0, c = 0): number {
  const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const mat = (color: number, roughness = 0.86, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness, ...extra });

const vcolMat = (roughness = 0.9, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness, ...extra });

function facetGeo(
  geo: THREE.BufferGeometry,
  colorFn: (cx: number, cy: number, cz: number, nx: number, ny: number, nz: number, idx: number) => THREE.Color,
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.computeVertexNormals();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const norm = g.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const nx = (norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3;
    const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const nz = (norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2)) / 3;
    const c = colorFn(cx, cy, cz, nx, ny, nz, i / 3);
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

// ---------------------------------------------------------------------------
// Terrain layout: square base [-6,6]^2 with a cove shoreline
// ---------------------------------------------------------------------------
const HALF = 6;
const WATER_Y = 0.3;
const BASE_BOTTOM = -0.95;

const SHORE: Array<[number, number]> = [
  [-6, 1.6],
  [-5.0, 1.95],
  [-4.55, 2.12],
  [-3.5, 1.74],
  [-2.31, 1.21],
  [-1.22, 0.58],
  [-0.71, -0.35],
  [0.49, -0.88],
  [1.8, -1.3],
  [3.0, -1.82],
  [4.2, -2.36],
  [5.4, -2.88],
  [6, -3.55],
];

function shoreZ(xIn: number): number {
  const x = Math.max(-6, Math.min(6, xIn));
  let i = 0;
  while (i < SHORE.length - 2 && x > SHORE[i + 1][0]) i++;
  const p0 = SHORE[Math.max(0, i - 1)];
  const p1 = SHORE[i];
  const p2 = SHORE[i + 1];
  const p3 = SHORE[Math.min(SHORE.length - 1, i + 2)];
  const t = (x - p1[0]) / (p2[0] - p1[0]);
  const t2 = t * t;
  const t3 = t2 * t;
  const z =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return z;
}

function terrainHeight(x: number, z: number): number {
  const s = shoreZ(x);
  const t = s - z; // >0 on land
  const hill = 0.22 * Math.exp(-(((x + 3.2) ** 2 + (z + 1.9) ** 2) / 7.0));
  const P = 1.3 + hill + 0.05 * Math.sin(x * 1.3 + z * 0.8);
  if (t <= 0) {
    const d = Math.min(1, -t / 1.35);
    return (
      WATER_Y -
      0.5 * smoothstep(0, 1, d) -
      0.3 * smoothstep(1.3, 3.6, -t) -
      0.035 * Math.sin(x * 2.1 + z * 1.4)
    );
  }
  const cw = 1 - smoothstep(-1.45, -0.75, x);
  const cliffH = 0.3 + (P - 0.3) * smoothstep(0, 0.5, t);
  const beachH = 0.3 + 0.18 * smoothstep(0, 1.2, t) + (P - 0.48) * smoothstep(1.4, 3.2, t);
  const noise = (0.03 * Math.sin(x * 2.3 + z * 1.7) + 0.02 * Math.sin(x * 3.7 - z * 2.9)) * smoothstep(0, 0.4, t);
  return cliffH * cw + beachH * (1 - cw) + noise;
}

// ---------------------------------------------------------------------------
// Faceted boulder
// ---------------------------------------------------------------------------
function createBoulder(radius: number, seed: number, moss = false, heightScale = 0.85): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 0.82 + hash(x * 3.1 + seed, y * 3.3, z * 2.9) * 0.36;
    pos.setXYZ(i, x * k, y * k * heightScale, z * k);
  }
  const grey = [0xa39b8d, 0x8f8779, 0xb6ae9f, 0x7f7769, 0x999183];
  const mossCols = [0x7fae4c, 0x8ebc57, 0x6f9c41];
  const colored = facetGeo(geo, (_cx, _cy, _cz, nx, ny, nz, idx) => {
    if (moss && ny > 0.55 && hash(idx, seed, 3) > 0.25) {
      return new THREE.Color(mossCols[Math.floor(hash(idx, seed, 5) * mossCols.length)]);
    }
    const base = grey[Math.floor(hash(idx, seed, 1) * grey.length)];
    const shade = 0.92 + Math.max(0, nx * 0.32 - nz * 0.18 + ny * 0.28) * 0.18;
    return new THREE.Color(base).multiplyScalar(shade);
  });
  geo.dispose();
  const mesh = new THREE.Mesh(colored, vcolMat(0.94));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Pine tree
// ---------------------------------------------------------------------------
function createPine(scale = 1, tint = 0): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.52, 6), mat(0x7a5233, 0.94));
  trunk.position.y = 0.26;
  trunk.castShadow = true;
  g.add(trunk);
  const palettes = [
    [0x4f8f45, 0x5a9b4b, 0x66a855, 0x72b45e, 0x7fbe68],
    [0x468640, 0x519246, 0x5d9f4f, 0x6aab58, 0x77b862],
    [0x5a9a48, 0x65a751, 0x71b35b, 0x7dbe66, 0x89c871],
  ];
  const pal = palettes[tint % palettes.length];
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const r = (0.62 - i * 0.105) * (0.96 + hash(i, tint) * 0.1);
    const h = 0.62 - i * 0.04;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7, 1), mat(pal[i], 0.9));
    cone.position.y = 0.66 + i * 0.33;
    cone.rotation.y = i * 0.45;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  return g;
}

function createGrassTuft(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const m = mat(0x6a9d3f, 0.92);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22 + hash(i, 3) * 0.1, 3), m);
    blade.position.set((hash(i, 1) - 0.5) * 0.15, 0.1, (hash(i, 2) - 0.5) * 0.15);
    blade.rotation.set((hash(i, 4) - 0.5) * 0.5, i * 1.3, (hash(i, 5) - 0.5) * 0.5);
    g.add(blade);
  }
  g.scale.setScalar(scale);
  return g;
}

function createFlower(color: number): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.14, 4), mat(0x5d9640, 0.9));
  stem.position.y = 0.07;
  const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), mat(color, 0.78));
  bloom.position.y = 0.155;
  g.add(stem, bloom);
  return g;
}

// ---------------------------------------------------------------------------
// Lighthouse
// ---------------------------------------------------------------------------
function createLighthouse(): {
  group: THREE.Group;
  glowMats: THREE.MeshStandardMaterial[];
  lanternLight: THREE.PointLight;
} {
  const g = new THREE.Group();
  const glowMats: THREE.MeshStandardMaterial[] = [];
  const reds = [0xd44a32, 0xc4412b, 0xde573c];
  const whites = [0xf1ede4, 0xe4dfd5, 0xf8f5ee];
  const greyStone = [0xa8a196, 0x968f84, 0xb7b0a4];

  // Stone plinth
  const plinth = new THREE.Mesh(
    facetGeo(new THREE.CylinderGeometry(1.28, 1.38, 0.28, 12, 1), (_cx, _cy, _cz, nx, ny, _nz, idx) => {
      const base = greyStone[Math.floor(hash(idx, 2) * greyStone.length)];
      return new THREE.Color(base).multiplyScalar(0.92 + Math.max(0, nx * 0.3 + ny * 0.3) * 0.16);
    }),
    vcolMat(0.93),
  );
  plinth.position.y = 0.14;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Striped tapered body
  const bandDefs: Array<[number, number, number[]]> = [
    [0.28, 0.86, whites],
    [0.86, 1.66, reds],
    [1.66, 2.28, whites],
    [2.28, 3.1, reds],
    [3.1, 3.72, whites],
    [3.72, 4.54, reds],
    [4.54, 4.86, whites],
  ];
  const radiusAt = (y: number) => 1.22 - (y - 0.28) * 0.0786;
  for (let b = 0; b < bandDefs.length; b++) {
    const [y0, y1, palette] = bandDefs[b];
    const h = y1 - y0;
    const geo = new THREE.CylinderGeometry(radiusAt(y1), radiusAt(y0), h, 12, 1, false);
    const colored = facetGeo(geo, (_cx, _cy, _cz, nx, ny, nz, idx) => {
      const base = palette[Math.floor(hash(idx, b, 1) * palette.length)];
      const shade = 0.9 + Math.max(0, nx * 0.34 - nz * 0.14 + ny * 0.2) * 0.2;
      return new THREE.Color(base).multiplyScalar(shade);
    });
    geo.dispose();
    const seg = new THREE.Mesh(colored, vcolMat(0.86));
    seg.position.y = (y0 + y1) / 2;
    seg.castShadow = true;
    seg.receiveShadow = true;
    g.add(seg);
  }

  // Small tower windows
  const winDefs: Array<[number, number, number]> = [
    [3.92, 2.32, 0.13], // upper red band, left face
    [2.0, 0.86, 0.13], // middle white band, right face
    [1.3, 2.4, 0.13], // lower red band, left face
  ];
  for (const [wy, ang, ws] of winDefs) {
    const r = radiusAt(wy) + 0.02;
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ws + 0.07, 0.26, 0.04), mat(0xe6e0d4, 0.85));
    const glass = new THREE.Mesh(new THREE.BoxGeometry(ws, 0.19, 0.05), mat(0x3d4a5a, 0.4));
    const sill = new THREE.Mesh(new THREE.BoxGeometry(ws + 0.1, 0.035, 0.07), mat(0xc9c2b4, 0.88));
    sill.position.y = -0.15;
    wg.add(frame, glass, sill);
    wg.position.set(Math.sin(ang) * r, wy, Math.cos(ang) * r);
    wg.rotation.y = ang;
    g.add(wg);
  }

  // Base door facing +x-ish
  const doorAng = 1.05;
  const doorGroup = new THREE.Group();
  const dFrame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.1), mat(0x9b9489, 0.9));
  const dFrameTop = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.1, 8, 1, false, 0, Math.PI), mat(0x9b9489, 0.9));
  dFrameTop.rotation.z = Math.PI / 2;
  dFrameTop.rotation.y = Math.PI / 2;
  dFrameTop.position.y = 0.39;
  const dWood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.64, 0.11), mat(0x7a4a2c, 0.88));
  const dWoodTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.11, 8, 1, false, 0, Math.PI), mat(0x7a4a2c, 0.88));
  dWoodTop.rotation.z = Math.PI / 2;
  dWoodTop.rotation.y = Math.PI / 2;
  dWoodTop.position.y = 0.32;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 5, 4), mat(0xd9b45a, 0.4, { metalness: 0.4 }));
  knob.position.set(-0.09, 0.0, 0.065);
  doorGroup.add(dFrame, dFrameTop, dWood, dWoodTop, knob);
  doorGroup.position.set(Math.sin(doorAng) * 1.3, 0.52, Math.cos(doorAng) * 1.3);
  doorGroup.rotation.y = doorAng;
  g.add(doorGroup);
  for (let i = 0; i < 2; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.5 - i * 0.06, 0.08, 0.26 - i * 0.05), mat(i ? 0xb2ab9f : 0x9d968b, 0.92));
    step.position.set(
      Math.sin(doorAng) * (1.52 + i * 0.16),
      0.06 + i * 0.08,
      Math.cos(doorAng) * (1.52 + i * 0.16),
    );
    step.rotation.y = doorAng;
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }

  // Gallery / balcony
  const corbel = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 0.86, 0.2, 12), mat(0x4c443c, 0.86));
  corbel.position.y = 4.94;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.1, 12), mat(0x5b5147, 0.86));
  deck.position.y = 5.09;
  corbel.castShadow = deck.castShadow = true;
  g.add(corbel, deck);
  const railMat = mat(0x443c35, 0.8);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), railMat);
    post.position.set(Math.cos(a) * 1.13, 5.38, Math.sin(a) * 1.13);
    g.add(post);
  }
  const topRail = new THREE.Mesh(new THREE.TorusGeometry(1.13, 0.04, 5, 24), railMat);
  topRail.rotation.x = Math.PI / 2;
  topRail.position.y = 5.63;
  const midRail = new THREE.Mesh(new THREE.TorusGeometry(1.13, 0.028, 4, 24), railMat);
  midRail.rotation.x = Math.PI / 2;
  midRail.position.y = 5.4;
  g.add(topRail, midRail);

  // Lantern room
  const collar = new THREE.Mesh(
    facetGeo(new THREE.CylinderGeometry(0.72, 0.8, 0.36, 8, 1), (_cx, _cy, _cz, nx, _ny, _nz, idx) =>
      new THREE.Color([0xb8462e, 0xa63c26, 0xc5523a][idx % 3]).multiplyScalar(0.94 + Math.max(0, nx) * 0.14),
    ),
    vcolMat(0.84),
  );
  collar.position.y = 5.32;
  g.add(collar);

  const glassMat = mat(0xffe9a6, 0.5, { emissive: 0xffb545, emissiveIntensity: 1.15 });
  glowMats.push(glassMat);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.62, 0.84, 8), glassMat);
  glass.position.y = 5.92;
  g.add(glass);
  // warm inner core
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 6), new THREE.MeshBasicMaterial({ color: 0xfff2c2 }));
  core.position.y = 5.92;
  g.add(core);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.86, 0.055), mat(0x6b3a28, 0.85));
    mullion.position.set(Math.cos(a) * 0.61, 5.92, Math.sin(a) * 0.61);
    mullion.rotation.y = -a;
    g.add(mullion);
  }
  const ringTop = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.66, 0.12, 8), mat(0x4c443c, 0.86));
  ringTop.position.y = 6.4;
  g.add(ringTop);

  // Roof
  const roofGeo = new THREE.ConeGeometry(0.9, 0.95, 8, 1);
  const roofColored = facetGeo(roofGeo, (_cx, _cy, _cz, nx, ny, nz, idx) => {
    const base = [0xb54a2f, 0xa54028, 0xc25a3c, 0x9c3b25][Math.floor(hash(idx, 4) * 4)];
    return new THREE.Color(base).multiplyScalar(0.92 + Math.max(0, nx * 0.3 - nz * 0.12 + ny * 0.22) * 0.2);
  });
  roofGeo.dispose();
  const roof = new THREE.Mesh(roofColored, vcolMat(0.84));
  roof.position.y = 6.95;
  roof.castShadow = true;
  g.add(roof);

  // Finial + spire
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 6), mat(0x6a4636, 0.7));
  ball.position.y = 7.5;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.62, 5), mat(0x4c443c, 0.75));
  spire.position.y = 7.88;
  g.add(ball, spire);

  const lanternLight = new THREE.PointLight(0xffc46b, 0.6, 9);
  lanternLight.position.set(0, 5.95, 0);
  g.add(lanternLight);

  return { group: g, glowMats, lanternLight };
}

// ---------------------------------------------------------------------------
// Keeper's cottage
// ---------------------------------------------------------------------------
function createCottage(): { group: THREE.Group; glowMats: THREE.MeshStandardMaterial[] } {
  const g = new THREE.Group();
  const W = 1.25;
  const D = 1.62;
  const plinthH = 0.14;
  const wallH = 1.2;
  const eaveY = plinthH + wallH;
  const roofH = 0.86;
  const ridgeY = eaveY + roofH;
  const cream = mat(0xefe8da, 0.88);
  const stone = mat(0xb3ac9f, 0.9);
  const stoneDark = mat(0x958e82, 0.9);
  const woodDark = mat(0x6f4a2c, 0.88);
  const woodMid = mat(0x8f5e38, 0.88);
  const tileA = mat(0xc1553a, 0.86);
  const tileB = mat(0xa8452c, 0.88);
  const tileC = mat(0xd06a48, 0.84);
  const glowMats: THREE.MeshStandardMaterial[] = [];

  // Plinth + walls
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, plinthH, D + 0.1), stoneDark);
  plinth.position.y = plinthH / 2;
  plinth.castShadow = plinth.receiveShadow = true;
  g.add(plinth);
  const baseCourse = new THREE.Mesh(new THREE.BoxGeometry(W + 0.03, 0.2, D + 0.03), stone);
  baseCourse.position.y = plinthH + 0.08;
  g.add(baseCourse);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(W, wallH, D), cream);
  walls.position.y = plinthH + wallH / 2;
  walls.castShadow = walls.receiveShadow = true;
  g.add(walls);

  // Corner quoins
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const q = new THREE.Mesh(
          new THREE.BoxGeometry(i % 2 ? 0.15 : 0.2, 0.19, i % 2 ? 0.2 : 0.15),
          i % 2 ? stone : stoneDark,
        );
        q.position.set(sx * (W / 2 - 0.03), plinthH + 0.2 + i * 0.21, sz * (D / 2 - 0.03));
        g.add(q);
      }
    }
  }

  // Gable triangles (front +z and back -z)
  for (const sz of [-1, 1]) {
    const tri = new THREE.BufferGeometry();
    const z = sz * (D / 2);
    tri.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        sz > 0
          ? [-W / 2, eaveY, z, W / 2, eaveY, z, 0, ridgeY, z]
          : [W / 2, eaveY, z, -W / 2, eaveY, z, 0, ridgeY, z],
        3,
      ),
    );
    tri.computeVertexNormals();
    g.add(new THREE.Mesh(tri, mat(0xefe8da, 0.88, { side: THREE.DoubleSide })));
  }

  // Roof slopes (ridge along Z)
  const overX = 0.14;
  const overZ = 0.14;
  const run = W / 2 + overX;
  const slopeLen = Math.hypot(run, roofH + 0.05);
  const slopeAng = Math.atan2(roofH + 0.05, run);
  const roofLen = D + overZ * 2;
  for (const sx of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.07, roofLen), sx > 0 ? tileA : tileB);
    slope.position.set(sx * (run / 2), (ridgeY + eaveY - 0.05) / 2 + 0.05, 0);
    slope.rotation.z = -sx * slopeAng;
    slope.castShadow = true;
    slope.receiveShadow = true;
    g.add(slope);
    // tile rows + battens on the visible +x slope only
    if (sx > 0) {
      const rows = 6;
      for (let r = 0; r < rows; r++) {
        const t = (r + 0.5) / rows;
        const strip = new THREE.Mesh(new THREE.BoxGeometry(slopeLen * 0.99, 0.03, 0.05), r % 2 ? tileB : tileC);
        strip.position.set(sx * run * (1 - t), ridgeY + 0.05 - (roofH + 0.05) * t + 0.045, 0);
        strip.rotation.z = -sx * slopeAng;
        g.add(strip);
      }
      for (let k = -2; k <= 2; k++) {
        const batten = new THREE.Mesh(new THREE.BoxGeometry(slopeLen * 0.96, 0.028, 0.04), tileB);
        batten.position.set(sx * (run / 2), (ridgeY + eaveY) / 2 + 0.075, k * (roofLen / 5.6));
        batten.rotation.z = -sx * slopeAng;
        g.add(batten);
      }
    }
  }
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, roofLen + 0.04), mat(0x963d27, 0.86));
  ridgeCap.position.set(0, ridgeY + 0.06, 0);
  g.add(ridgeCap);

  // Chimney
  const chimney = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.28 - (i % 2) * 0.015, 0.2, 0.28), i % 2 ? stone : stoneDark);
    blk.position.y = i * 0.19;
    chimney.add(blk);
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.36), stone);
  cap.position.y = 0.82;
  const flue = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.16), mat(0x3a332c, 0.9));
  flue.position.y = 0.88;
  chimney.add(cap, flue);
  chimney.position.set(0.08, ridgeY - 0.42, -0.46);
  chimney.castShadow = true;
  g.add(chimney);

  // Helper: glowing 4-pane window
  const makeWindow = (w: number, h: number) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.05), woodMid);
    const glassMat = mat(0xffe3a0, 0.5, { emissive: 0xffb347, emissiveIntensity: 1.05 });
    glowMats.push(glassMat);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), glassMat);
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.028, h, 0.075), woodDark);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.028, 0.075), woodDark);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.05, 0.1), stone);
    sill.position.y = -h / 2 - 0.055;
    wg.add(frame, glass, vBar, hBar, sill);
    return wg;
  };

  // +z wall window (front-left wall in view)
  const winZ = makeWindow(0.34, 0.4);
  winZ.position.set(-0.2, plinthH + 0.68, D / 2 + 0.02);
  g.add(winZ);

  // +x wall: door + window
  const winX = makeWindow(0.34, 0.4);
  winX.position.set(W / 2 + 0.02, plinthH + 0.72, -0.36);
  winX.rotation.y = Math.PI / 2;
  g.add(winX);

  const doorG = new THREE.Group();
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.86, 0.5), stone);
  const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.58), stoneDark);
  doorLintel.position.y = 0.46;
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.36), woodMid);
  doorSlab.position.set(0.025, -0.02, 0);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 5, 4), mat(0xd9b45a, 0.4, { metalness: 0.4 }));
  doorKnob.position.set(0.075, -0.04, 0.1);
  doorG.add(doorFrame, doorLintel, doorSlab, doorKnob);
  for (let i = -1; i <= 1; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.7, 0.018), woodDark);
    plank.position.set(0.068, -0.02, i * 0.1);
    doorG.add(plank);
  }
  doorG.position.set(W / 2 + 0.02, plinthH + 0.45, 0.2);
  g.add(doorG);
  for (let i = 0; i < 2; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.24 - i * 0.05, 0.07, 0.5 - i * 0.06), i ? stone : stoneDark);
    step.position.set(W / 2 + 0.12 + i * 0.15, 0.1 + i * 0.075, 0.2);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }

  // Gable attic window (dark)
  const attic = new THREE.Group();
  const atticFrame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.04), woodMid);
  const atticGlass = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.19, 0.05), mat(0x3d4a5a, 0.4));
  attic.add(atticFrame, atticGlass);
  attic.position.set(-0.18, eaveY + 0.34, D / 2 + 0.02);
  g.add(attic);

  // Crate beside door
  const crate = new THREE.Group();
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.32), mat(0x9a6a3c, 0.9));
  const cRim = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 0.35), mat(0x7d532d, 0.9));
  cRim.position.y = 0.12;
  crate.add(cBody, cRim);
  crate.position.set(W / 2 + 0.36, 0.14, -0.55);
  crate.castShadow = true;
  g.add(crate);

  return { group: g, glowMats };
}

// ---------------------------------------------------------------------------
// Dock, crates, lamp
// ---------------------------------------------------------------------------
function createCrate(size = 0.3): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.82, size), mat(0xa9773f, 0.9));
  body.castShadow = true;
  g.add(body);
  const rimMat = mat(0x825a30, 0.9);
  for (const s of [-1, 1]) {
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(size * 1.06, size * 0.14, size * 1.06), rimMat);
    h1.position.y = s * size * 0.36;
    g.add(h1);
  }
  const brace = new THREE.Mesh(new THREE.BoxGeometry(size * 0.12, size * 0.9, size * 1.07), rimMat);
  brace.rotation.z = 0.6;
  g.add(brace);
  return g;
}

function createDock(L: number, W: number, deckY: number): {
  group: THREE.Group;
  lampGlow: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight;
  postPositions: Array<[number, number]>;
} {
  const g = new THREE.Group();
  const woodCols = [0xb98a5a, 0xa97a4d, 0xc4966a, 0xb28355];
  const planks = Math.round(L / 0.21);
  for (let i = 0; i < planks; i++) {
    const z = -L / 2 + (i + 0.5) * (L / planks);
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(W, 0.06, (L / planks) * 0.94),
      mat(woodCols[i % woodCols.length], 0.9),
    );
    plank.position.set(0, deckY, z);
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);
  }
  // far-end L platform (wider)
  const platW = W + 0.5;
  for (let i = 0; i < 4; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(platW, 0.06, 0.2), mat(woodCols[(i + 1) % 4], 0.9));
    plank.position.set(-0.18, deckY, L / 2 - 0.1 + i * 0.21);
    plank.castShadow = true;
    g.add(plank);
  }
  // stringers
  for (const sx of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, L), mat(0x8b633c, 0.9));
    beam.position.set(sx * (W / 2 - 0.1), deckY - 0.1, 0);
    g.add(beam);
  }
  // posts
  const postMat = mat(0x9a7048, 0.9);
  const postPositions: Array<[number, number]> = [];
  const postZ: number[] = [];
  for (let z = -L / 2 + 0.18; z <= L / 2 - 0.05; z += 0.98) postZ.push(z);
  for (const z of postZ) {
    for (const sx of [-1, 1]) {
      const px = sx * (W / 2 + 0.02);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.115, 1.18, 0.115), postMat);
      post.position.set(px, 0.32, z);
      post.castShadow = true;
      g.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.15), mat(0x7d5836, 0.9));
      cap.position.set(px, 0.93, z);
      g.add(cap);
      postPositions.push([px, z]);
    }
  }
  // end platform corner posts
  for (const [px, pz] of [
    [-platW / 2 + 0.04, L / 2 + 0.25],
    [W / 2 + 0.02, L / 2 + 0.25],
  ] as Array<[number, number]>) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.115, 1.18, 0.115), postMat);
    post.position.set(px, 0.32, pz);
    post.castShadow = true;
    g.add(post);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.15), mat(0x7d5836, 0.9));
    cap.position.set(px, 0.93, pz);
    g.add(cap);
    postPositions.push([px, pz]);
  }

  // Lamp post at far-left corner
  const lampX = -platW / 2 + 0.04;
  const lampZ = L / 2 - 0.05;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.45, 6), mat(0x8b633c, 0.9));
  pole.position.set(lampX, deckY + 0.72, lampZ);
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.05), mat(0x8b633c, 0.9));
  arm.position.set(lampX + 0.18, deckY + 1.42, lampZ);
  g.add(pole, arm);
  const lampGlow = mat(0xffe6a6, 0.5, { emissive: 0xffb545, emissiveIntensity: 0.9 });
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.16, 6), lampGlow);
  lampBody.position.set(lampX + 0.36, deckY + 1.27, lampZ);
  const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.08, 6), mat(0x4c443c, 0.8));
  lampCap.position.set(lampX + 0.36, deckY + 1.39, lampZ);
  const lampBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.03, 6), mat(0x4c443c, 0.8));
  lampBottom.position.set(lampX + 0.36, deckY + 1.175, lampZ);
  g.add(lampBody, lampCap, lampBottom);
  const lampLight = new THREE.PointLight(0xffc46b, 0.5, 5);
  lampLight.position.set(lampX + 0.36, deckY + 1.25, lampZ);
  g.add(lampLight);

  // crates on dock
  const crateSpecs: Array<[number, number, number, number]> = [
    [-0.08, L / 2 - 0.28, 0.3, 0.3],
    [0.16, L / 2 - 0.52, 0.24, 0.9],
    [0.12, -0.55, 0.3, 0.2],
    [-0.2, L / 2 + 0.02, 0.24, 0.5],
  ];
  for (const [cx, cz, cs, rot] of crateSpecs) {
    const cr = createCrate(cs);
    cr.position.set(cx, deckY + 0.03 + cs * 0.41, cz);
    cr.rotation.y = rot;
    g.add(cr);
  }
  return { group: g, lampGlow, lampLight, postPositions };
}

// ---------------------------------------------------------------------------
// Fishing boat
// ---------------------------------------------------------------------------
function createBoat(): { group: THREE.Group; mastTop: THREE.Vector3; cabinGlow: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const hullShape = () => {
    const s = new THREE.Shape();
    s.moveTo(0, 1.12);
    s.quadraticCurveTo(0.4, 0.58, 0.43, 0.12);
    s.lineTo(0.41, -0.72);
    s.quadraticCurveTo(0.4, -1.02, 0, -1.02);
    s.quadraticCurveTo(-0.4, -1.02, -0.41, -0.72);
    s.lineTo(-0.43, 0.12);
    s.quadraticCurveTo(-0.4, 0.58, 0, 1.12);
    return s;
  };
  // red lower hull
  const lowerGeo = new THREE.ExtrudeGeometry(hullShape(), { depth: 0.42, bevelEnabled: false, curveSegments: 6 });
  lowerGeo.rotateX(Math.PI / 2);
  lowerGeo.translate(0, 0.42, 0);
  const lower = new THREE.Mesh(lowerGeo, mat(0xc8402f, 0.7));
  lower.castShadow = true;
  g.add(lower);
  // cream upper strake (slightly larger outline)
  const upperGeo = new THREE.ExtrudeGeometry(hullShape(), { depth: 0.22, bevelEnabled: false, curveSegments: 6 });
  upperGeo.scale(1.04, 1.02, 1);
  upperGeo.rotateX(Math.PI / 2);
  upperGeo.translate(0, 0.62, 0);
  const upper = new THREE.Mesh(upperGeo, mat(0xf2ead9, 0.82));
  upper.castShadow = true;
  g.add(upper);
  // deck
  const deckGeo = new THREE.ExtrudeGeometry(hullShape(), { depth: 0.04, bevelEnabled: false, curveSegments: 6 });
  deckGeo.scale(0.86, 0.88, 1);
  deckGeo.rotateX(Math.PI / 2);
  deckGeo.translate(0, 0.615, 0);
  const deck = new THREE.Mesh(deckGeo, mat(0xc59456, 0.88));
  g.add(deck);

  // wheelhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.46), mat(0xf4ecdc, 0.84));
  cabin.position.set(0, 0.84, 0.16);
  cabin.castShadow = true;
  g.add(cabin);
  const cabinGlow = mat(0xffe3a0, 0.5, { emissive: 0xffb347, emissiveIntensity: 0.85 });
  const winMat = mat(0x35414e, 0.4);
  // front window
  const wf = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.17, 0.03), winMat);
  wf.position.set(0, 0.93, 0.395);
  g.add(wf);
  for (const s of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      const ws = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.11), k === 0 ? winMat : winMat);
      ws.position.set(s * 0.236, 0.93, 0.16 + k * 0.14);
      g.add(ws);
    }
  }
  // red roof + small dome
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 0.58), mat(0xc9482f, 0.8));
  roof.position.set(0, 1.09, 0.16);
  roof.castShadow = true;
  const roofTop = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.4), mat(0xb53f28, 0.82));
  roofTop.position.set(0, 1.15, 0.16);
  g.add(roof, roofTop);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 6), mat(0xf2efe8, 0.6));
  dome.position.set(0, 1.24, 0.3);
  g.add(dome);

  // mast + rigging
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.1, 6), mat(0x8b633c, 0.88));
  mast.position.set(0, 1.12, -0.34);
  g.add(mast);
  const mastTop = new THREE.Vector3(0, 1.66, -0.34);
  const rigMat = mat(0xded5c2, 0.8);
  const addRope = (to: THREE.Vector3) => {
    const from = mastTop.clone();
    const d = new THREE.Vector3().subVectors(to, from);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, d.length(), 4), rigMat);
    rope.position.copy(from).add(to).multiplyScalar(0.5);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    g.add(rope);
  };
  addRope(new THREE.Vector3(0, 0.68, 1.0));
  addRope(new THREE.Vector3(0, 0.68, -0.95));
  addRope(new THREE.Vector3(0.38, 0.7, -0.2));

  // fenders
  for (const s of [-1, 1]) {
    for (const z of [0.05, -0.36]) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.04, 5, 9), mat(0x24282d, 0.9));
      tire.position.set(s * 0.46, 0.5, z);
      tire.rotation.y = Math.PI / 2;
      g.add(tire);
    }
  }
  // stern crates
  const c1 = createCrate(0.22);
  c1.position.set(0.02, 0.72, -0.56);
  const c2 = createCrate(0.18);
  c2.position.set(-0.14, 0.7, -0.74);
  g.add(c1, c2);

  return { group: g, mastTop, cabinGlow };
}

// ---------------------------------------------------------------------------
// Seagull
// ---------------------------------------------------------------------------
function createGull(): { group: THREE.Group; wingL: THREE.Object3D; wingR: THREE.Object3D } {
  const g = new THREE.Group();
  const white = mat(0xfafaf7, 0.82, { side: THREE.DoubleSide });
  const grey = mat(0xc7ced4, 0.82, { side: THREE.DoubleSide });
  const dark = mat(0x59626b, 0.82, { side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), white);
  body.scale.set(0.72, 0.62, 2.1);
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), white);
  head.position.set(0, 0.05, 0.2);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 4), mat(0xf0a43a, 0.7));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.035, 0.28);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 4), white);
  tail.rotation.x = -Math.PI / 2;
  tail.scale.set(1, 1, 0.25);
  tail.position.set(0, 0.01, -0.24);
  g.add(body, head, beak, tail);

  const wingGeo = () => {
    const v = new Float32Array([
      0.03, 0, 0.09,
      0.26, 0.03, 0.09,
      0.27, 0.03, -0.08,
      0.03, 0, 0.09,
      0.27, 0.03, -0.08,
      0.03, 0, -0.07,
      0.26, 0.03, 0.09,
      0.54, 0.0, -0.02,
      0.27, 0.03, -0.08,
    ]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(v, 3));
    geo.computeVertexNormals();
    return geo;
  };
  const tipGeo = () => {
    const v = new Float32Array([
      0.54, 0.0, -0.02,
      0.4, 0.018, 0.045,
      0.42, 0.018, -0.065,
    ]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(v, 3));
    geo.computeVertexNormals();
    return geo;
  };
  const wingL = new THREE.Group();
  wingL.add(new THREE.Mesh(wingGeo(), grey), new THREE.Mesh(tipGeo(), dark));
  const wingR = new THREE.Group();
  const wl = new THREE.Mesh(wingGeo(), grey);
  wl.scale.x = -1;
  const tr = new THREE.Mesh(tipGeo(), dark);
  tr.scale.x = -1;
  wingR.add(wl, tr);
  g.add(wingL, wingR);
  return { group: g, wingL, wingR };
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export function LighthouseCove({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: LighthouseCoveProps) {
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
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    } catch {
      setWebglError('WebGL is unavailable in this browser.');
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xedeff3);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xedeff3, 0.004);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.3;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(22, (container.clientWidth || 800) / (container.clientHeight || 560), 0.1, 220);
    const defaultCamPos = new THREE.Vector3(26.8, 30.6, 26.8);
    const defaultTarget = new THREE.Vector3(0, 2.35, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.copy(defaultTarget);
    controls.minDistance = 14;
    controls.maxDistance = 55;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    const hemi = new THREE.HemisphereLight(0xf4f6fb, 0x62686a, 0.6);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff4e2, 2.05);
    sun.position.set(-11, 17, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    sun.shadow.camera.left = -9;
    sun.shadow.camera.right = 9;
    sun.shadow.camera.top = 11;
    sun.shadow.camera.bottom = -9;
    sun.shadow.bias = -0.0006;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xdbe7f5, 0.42);
    fill.position.set(10, 8, -8);
    scene.add(fill);
    const fillFront = new THREE.DirectionalLight(0xe6eef8, 0.45);
    fillFront.position.set(5, 8, 12);
    scene.add(fillFront);

    // Soft contact shadow
    const sCanvas = document.createElement('canvas');
    sCanvas.width = sCanvas.height = 256;
    const sctx = sCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 22, 128, 128, 126);
      grad.addColorStop(0, 'rgba(70,78,92,0.34)');
      grad.addColorStop(0.6, 'rgba(70,78,92,0.14)');
      grad.addColorStop(1, 'rgba(70,78,92,0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = new THREE.CanvasTexture(sCanvas);
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(19, 19),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.9 }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0.6, BASE_BOTTOM - 0.03, 0.6);
    scene.add(shadowDisc);

    // -----------------------------------------------------------------------
    // Terrain: faceted grid with cliff, grass plateau, beach and seabed
    // -----------------------------------------------------------------------
    const TN = 58;
    const TS = 12 / TN;
    const gridPts: Array<Array<{ x: number; z: number; y: number }>> = [];
    for (let i = 0; i <= TN; i++) {
      const row: Array<{ x: number; z: number; y: number }> = [];
      for (let j = 0; j <= TN; j++) {
        let x = -HALF + i * TS;
        let z = -HALF + j * TS;
        if (i > 0 && i < TN && j > 0 && j < TN) {
          x += (hash(i, j, 1) - 0.5) * TS * 0.42;
          z += (hash(i, j, 2) - 0.5) * TS * 0.42;
        }
        row.push({ x, z, y: terrainHeight(x, z) });
      }
      gridPts.push(row);
    }

    const rockPal = [0xb3a68f, 0xa3967f, 0xc0b39b, 0x91856f, 0x857a66, 0xa89b84];
    const sandPal = [0xe8ce97, 0xdfc288, 0xf0d8a4, 0xd8b97e];
    const grassPal = [0x8fbe52, 0x9bc95c, 0x82b148, 0xa4d065, 0x8ab94e];
    const seabedShallow = new THREE.Color(0xd6ba83);
    const seabedDeep = new THREE.Color(0x1f6e77);

    const buildTerrain = () => {
      const verts: number[] = [];
      const cols: number[] = [];
      let idx = 0;
      const pushTri = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, c: { x: number; y: number; z: number }) => {
        const ab = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
        const ac = new THREE.Vector3(c.x - a.x, c.y - a.y, c.z - a.z);
        const n = new THREE.Vector3().crossVectors(ab, ac).normalize();
        let p1 = b;
        let p2 = c;
        if (n.y < 0) {
          p1 = c;
          p2 = b;
          n.multiplyScalar(-1);
        }
        const cx = (a.x + p1.x + p2.x) / 3;
        const cy = (a.y + p1.y + p2.y) / 3;
        const cz = (a.z + p1.z + p2.z) / 3;
        let col: THREE.Color;
        if (cy < WATER_Y - 0.012) {
          const d = WATER_Y - cy;
          const t = smoothstep(0.1, 0.82, d);
          col = seabedShallow.clone().lerp(seabedDeep, t).multiplyScalar(0.92 + hash(idx, 5) * 0.14);
        } else if (n.y < 0.74 && cx < -0.45) {
          col = new THREE.Color(rockPal[Math.floor(hash(idx, 3) * rockPal.length)]);
          col.multiplyScalar(0.9 + Math.max(0, n.x * 0.28 - n.z * 0.16 + n.y * 0.2) * 0.24);
        } else if (cy < 0.62) {
          col = new THREE.Color(sandPal[Math.floor(hash(idx, 7) * sandPal.length)]);
          col.multiplyScalar(0.94 + hash(idx, 8) * 0.12);
        } else {
          col = new THREE.Color(grassPal[Math.floor(hash(idx, 9, Math.floor(cx * 0.7)) * grassPal.length)]);
          col.multiplyScalar(0.92 + hash(idx, 10) * 0.14 + Math.min(0.08, (cy - 0.6) * 0.08));
        }
        verts.push(a.x, a.y, a.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
        idx++;
      };
      for (let i = 0; i < TN; i++) {
        for (let j = 0; j < TN; j++) {
          const p00 = gridPts[i][j];
          const p10 = gridPts[i + 1][j];
          const p11 = gridPts[i + 1][j + 1];
          const p01 = gridPts[i][j + 1];
          if ((i + j) % 2 === 0) {
            pushTri(p00, p01, p11);
            pushTri(p00, p11, p10);
          } else {
            pushTri(p00, p01, p10);
            pushTri(p10, p01, p11);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, vcolMat(0.93, { side: THREE.DoubleSide }));
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      return mesh;
    };
    scene.add(buildTerrain());

    // -----------------------------------------------------------------------
    // Base block sides (cutaway strata + translucent water skirt)
    // -----------------------------------------------------------------------
    const perimeter = (): Array<{ x: number; z: number }> => {
      const c = 0.5; // corner chamfer
      const corners: Array<[number, number]> = [
        [-HALF, HALF - c],
        [-HALF + c, HALF],
        [HALF - c, HALF],
        [HALF, HALF - c],
        [HALF, -HALF + c],
        [HALF - c, -HALF],
        [-HALF + c, -HALF],
        [-HALF, -HALF + c],
      ];
      const pts: Array<{ x: number; z: number }> = [];
      const perSeg = 9;
      for (let s = 0; s < corners.length; s++) {
        const a = corners[s];
        const b = corners[(s + 1) % corners.length];
        for (let k = 0; k < perSeg; k++) {
          const t = k / perSeg;
          pts.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t });
        }
      }
      return pts;
    };
    const perim = perimeter();
    const perimInfo = perim.map((p, i) => {
      const cx = Math.max(-HALF + 0.02, Math.min(HALF - 0.02, p.x));
      const cz = Math.max(-HALF + 0.02, Math.min(HALF - 0.02, p.z));
      const h = terrainHeight(cx, cz);
      const isWater = h < WATER_Y - 0.02;
      const isGrass = !isWater && h > 0.62;
      return { x: p.x, z: p.z, h, isWater, isGrass, i };
    });

    const buildBaseSides = () => {
      const verts: number[] = [];
      const cols: number[] = [];
      const colSand = [0xdcc08c, 0xd2b47e, 0xe4ca98];
      const colEarth = [0x9c8c73, 0x8d7e67, 0xa6967d];
      const colRock = [0x7e766a, 0x6f685d, 0x8a8275];
      const colGrass = [0x7cab48, 0x8ab952, 0x6f9d3f];
      const colSoil = [0xc9a774, 0xbd9a68, 0xd3b17e];
      const push = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, col: THREE.Color) => {
        verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
      };
      for (let i = 0; i < perimInfo.length; i++) {
        const p0 = perimInfo[i];
        const p1 = perimInfo[(i + 1) % perimInfo.length];
        const bounds = (p: typeof p0) => {
          const top = p.isWater ? p.h : p.h;
          const b = p.isWater
            ? [top, top - 0.2, -0.5, -0.72, BASE_BOTTOM]
            : p.isGrass
              ? [top, top - 0.11, top - 0.34, -0.56, BASE_BOTTOM]
              : [top, top - 0.24, -0.28, -0.6, BASE_BOTTOM];
          for (let k = 1; k < b.length - 1; k++) {
            if (b[k] > b[k - 1] - 0.05) b[k] = b[k - 1] - 0.05;
          }
          return b;
        };
        const b0 = bounds(p0);
        const b1 = bounds(p1);
        for (let band = 0; band < 4; band++) {
          let pal: number[];
          if (p0.isWater) pal = band === 0 ? colSand : band === 1 ? colEarth : band === 2 ? colEarth : colRock;
          else if (p0.isGrass) pal = band === 0 ? colGrass : band === 1 ? colSoil : band === 2 ? colEarth : colRock;
          else pal = band === 0 ? colSand : band === 1 ? colSand : band === 2 ? colEarth : colRock;
          const base = pal[Math.floor(hash(i, band, 3) * pal.length)];
          const col = new THREE.Color(base).multiplyScalar(0.92 + hash(i, band, 5) * 0.16);
          const a = new THREE.Vector3(p0.x, b0[band], p0.z);
          const b = new THREE.Vector3(p1.x, b1[band], p1.z);
          const c = new THREE.Vector3(p1.x, b1[band + 1], p1.z);
          const d = new THREE.Vector3(p0.x, b0[band + 1], p0.z);
          // outward winding (perimeter is clockwise when viewed from above? use double side anyway)
          push(a, d, c, col);
          push(a, c, b, col);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, vcolMat(0.93, { side: THREE.DoubleSide }));
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      return mesh;
    };
    scene.add(buildBaseSides());

    // Water skirt (translucent teal band where base edge meets water)
    const buildWaterSkirt = () => {
      const verts: number[] = [];
      const cols: number[] = [];
      const cTop = new THREE.Color(0x8ad9d3);
      const cBot = new THREE.Color(0x3a9fa3);
      const push = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, col: THREE.Color) => {
        verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
      };
      for (let i = 0; i < perimInfo.length; i++) {
        const p0 = perimInfo[i];
        const p1 = perimInfo[(i + 1) % perimInfo.length];
        if (!p0.isWater || !p1.isWater) continue;
        const y0 = p0.h;
        const y1 = p1.h;
        const a = new THREE.Vector3(p0.x * 1.004, WATER_Y, p0.z * 1.004);
        const b = new THREE.Vector3(p1.x * 1.004, WATER_Y, p1.z * 1.004);
        const c = new THREE.Vector3(p1.x * 1.004, y1, p1.z * 1.004);
        const d = new THREE.Vector3(p0.x * 1.004, y0, p0.z * 1.004);
        const cT = cTop.clone().multiplyScalar(0.94 + hash(i, 2) * 0.12);
        const cB = cBot.clone().multiplyScalar(0.94 + hash(i, 4) * 0.12);
        // choose winding so outward normal points away from island centre
        const ex = p1.x - p0.x;
        const ez = p1.z - p0.z;
        const nx = ez;
        const nz = -ex;
        const dot = nx * p0.x + nz * p0.z;
        if (dot >= 0) {
          push(a, d, c, cB);
          push(a, c, b, cT);
        } else {
          push(a, c, d, cB);
          push(a, b, c, cT);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      return new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          flatShading: true,
          roughness: 0.2,
          metalness: 0.05,
          transparent: true,
          opacity: 0.7,
          side: THREE.FrontSide,
          depthWrite: false,
        }),
      );
    };
    scene.add(buildWaterSkirt());

    // -----------------------------------------------------------------------
    // Water surface (faceted, translucent)
    // -----------------------------------------------------------------------
    const buildWater = () => {
      const step = 0.42;
      const n = Math.round(12 / step);
      const wp: Array<Array<{ x: number; y: number; z: number; under: boolean }>> = [];
      for (let i = 0; i <= n; i++) {
        const row: Array<{ x: number; y: number; z: number; under: boolean }> = [];
        for (let j = 0; j <= n; j++) {
          const jx = i > 0 && i < n ? (hash(i, j, 11) - 0.5) * step * 0.55 : 0;
          const jz = j > 0 && j < n ? (hash(i, j, 12) - 0.5) * step * 0.55 : 0;
          const x = Math.max(-HALF, Math.min(HALF, -HALF + i * step + jx));
          const z = Math.max(-HALF, Math.min(HALF, -HALF + j * step + jz));
          const th = terrainHeight(Math.max(-HALF + 0.01, Math.min(HALF - 0.01, x)), Math.max(-HALF + 0.01, Math.min(HALF - 0.01, z)));
          row.push({ x, y: WATER_Y + (hash(i, j, 13) - 0.5) * 0.035, z, under: th < WATER_Y - 0.015 });
        }
        wp.push(row);
      }
      const verts: number[] = [];
      const cols: number[] = [];
      const cShallow = new THREE.Color(0x93d9d0);
      const cMid = new THREE.Color(0x46aead);
      const cDeep = new THREE.Color(0x217c88);
      let idx = 0;
      const pushTri = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, c: { x: number; y: number; z: number }) => {
        const cx = (a.x + b.x + c.x) / 3;
        const cz = (a.z + b.z + c.z) / 3;
        const depth = WATER_Y - terrainHeight(cx, cz);
        const t = smoothstep(0.05, 0.85, depth);
        const col =
          t < 0.45
            ? cShallow.clone().lerp(cMid, t / 0.45)
            : cMid.clone().lerp(cDeep, (t - 0.45) / 0.55);
        col.multiplyScalar(0.9 + hash(idx, 17) * 0.2);
        idx++;
        verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
      };
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const p00 = wp[i][j];
          const p10 = wp[i + 1][j];
          const p11 = wp[i + 1][j + 1];
          const p01 = wp[i][j + 1];
          if (!(p00.under && p10.under && p11.under && p01.under)) continue;
          pushTri(p00, p01, p11);
          pushTri(p00, p11, p10);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      return new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          flatShading: true,
          roughness: 0.14,
          metalness: 0.05,
          transparent: true,
          opacity: 0.74,
          side: THREE.DoubleSide,
        }),
      );
    };
    const waterMesh = buildWater();
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    // -----------------------------------------------------------------------
    // Shoreline foam ribbons
    // -----------------------------------------------------------------------
    const foamMat = mat(0xf3f8f6, 0.7, { transparent: true, opacity: 0.92, side: THREE.DoubleSide });
    const buildFoamRibbon = (x0: number, x1: number, zOff: number, wBase: number) => {
      const pts: THREE.Vector3[] = [];
      const steps = Math.max(6, Math.round((x1 - x0) / 0.32));
      for (let i = 0; i <= steps; i++) {
        const x = x0 + ((x1 - x0) * i) / steps;
        const z = shoreZ(x) + zOff + Math.sin(i * 1.7) * 0.05;
        pts.push(new THREE.Vector3(x, WATER_Y + 0.02, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const segs = steps * 2;
      const verts: number[] = [];
      const p = new THREE.Vector3();
      const t = new THREE.Vector3();
      for (let i = 0; i < segs; i++) {
        const u0 = i / segs;
        const u1 = (i + 1) / segs;
        const get = (u: number, side: number) => {
          curve.getPointAt(u, p);
          curve.getTangentAt(u, t);
          const nx = -t.z;
          const nz = t.x;
          const len = Math.hypot(nx, nz) || 1;
          const w = wBase * (0.55 + 0.45 * Math.sin(u * Math.PI * 3.2 + 0.6) ** 2);
          return new THREE.Vector3(p.x + (nx / len) * side * w, p.y, p.z + (nz / len) * side * w);
        };
        const a = get(u0, -1);
        const b = get(u1, -1);
        const c = get(u1, 1);
        const d = get(u0, 1);
        verts.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
        verts.push(a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, foamMat);
    };
    scene.add(buildFoamRibbon(-5.9, -3.6, 0.15, 0.2));
    scene.add(buildFoamRibbon(-3.3, -1.35, 0.17, 0.22));
    scene.add(buildFoamRibbon(-0.95, 1.6, 0.17, 0.2));
    scene.add(buildFoamRibbon(1.9, 4.3, 0.19, 0.22));
    scene.add(buildFoamRibbon(4.5, 5.95, 0.17, 0.2));

    // foam ring helper for posts / rocks in water
    const makeFoamRing = (x: number, z: number, r: number) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.62, r, 10), mat(0xf1f7f5, 0.7, { transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, WATER_Y + 0.025, z);
      scene.add(ring);
    };

    // -----------------------------------------------------------------------
    // Lighthouse, cottage
    // -----------------------------------------------------------------------
    const lhX = -3.2;
    const lhZ = -1.95;
    const lhY = terrainHeight(lhX, lhZ) - 0.05;
    const lighthouse = createLighthouse();
    lighthouse.group.position.set(lhX, lhY, lhZ);
    lighthouse.group.scale.setScalar(0.92);
    scene.add(lighthouse.group);

    const cotX = -2.9;
    const cotZ = -4.5;
    const cotY = terrainHeight(cotX, cotZ) - 0.04;
    const cottage = createCottage();
    cottage.group.position.set(cotX, cotY, cotZ);
    cottage.group.rotation.y = 0.3;
    cottage.group.scale.setScalar(1.15);
    scene.add(cottage.group);

    // -----------------------------------------------------------------------
    // Dirt path from cottage to the beach / dock root
    // -----------------------------------------------------------------------
    const pathCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.05, 0, -3.9),
      new THREE.Vector3(-1.2, 0, -4.2),
      new THREE.Vector3(-0.3, 0, -4.3),
      new THREE.Vector3(0.6, 0, -4.2),
      new THREE.Vector3(1.15, 0, -3.65),
      new THREE.Vector3(1.18, 0, -2.75),
      new THREE.Vector3(1.1, 0, -2.0),
      new THREE.Vector3(1.2, 0, -1.35),
    ]);
    const buildPath = () => {
      const segs = 40;
      const verts: number[] = [];
      const cols: number[] = [];
      const cA = new THREE.Color(0xdcc094);
      const cB = new THREE.Color(0xcfb183);
      const p = new THREE.Vector3();
      const t = new THREE.Vector3();
      const pt = (u: number, side: number) => {
        pathCurve.getPointAt(u, p);
        pathCurve.getTangentAt(u, t);
        const nx = -t.z;
        const nz = t.x;
        const len = Math.hypot(nx, nz) || 1;
        const w = 0.2 + 0.06 * Math.sin(u * 9);
        const x = p.x + (nx / len) * side * w;
        const z = p.z + (nz / len) * side * w;
        return new THREE.Vector3(x, terrainHeight(x, z) + 0.035, z);
      };
      let idx = 0;
      for (let i = 0; i < segs; i++) {
        const u0 = i / segs;
        const u1 = (i + 1) / segs;
        const a = pt(u0, -1);
        const b = pt(u1, -1);
        const c = pt(u1, 1);
        const d = pt(u0, 1);
        const col = cA.clone().lerp(cB, hash(idx++, 3)).multiplyScalar(0.95 + hash(idx, 5) * 0.1);
        verts.push(a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z);
        verts.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
        for (let q = 0; q < 6; q++) cols.push(col.r, col.g, col.b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, vcolMat(0.94, { side: THREE.DoubleSide }));
    };
    scene.add(buildPath());

    // -----------------------------------------------------------------------
    // Dock + boat
    // -----------------------------------------------------------------------
    const dockLen = 5.3;
    const dock = createDock(dockLen, 0.84, 0.68);
    dock.group.position.set(1.35, 0, -0.42);
    dock.group.rotation.y = -0.19;
    scene.add(dock.group);

    // foam rings around dock posts standing in water
    const dockCos = Math.cos(-0.19);
    const dockSin = Math.sin(-0.19);
    for (const [px, pz] of dock.postPositions) {
      const wx = 1.35 + px * dockCos + pz * dockSin;
      const wz = -0.42 - px * dockSin + pz * dockCos;
      if (terrainHeight(wx, wz) < WATER_Y - 0.05) makeFoamRing(wx, wz, 0.16);
    }

    const boat = createBoat();
    boat.group.position.set(2.86, 0.2, 0.08);
    boat.group.rotation.y = -0.17;
    boat.group.scale.setScalar(1.02);
    scene.add(boat.group);

    // -----------------------------------------------------------------------
    // Boulders along cliff foot, plateau and right terrace
    // -----------------------------------------------------------------------
    const boulderSpecs: Array<[number, number, number, boolean, number]> = [
      // x, z, radius, moss, yOffset
      [-5.45, 2.2, 0.56, false, 0.2],
      [-4.5, 2.38, 0.48, false, 0.16],
      [-3.55, 2.05, 0.56, false, 0.18],
      [-2.62, 1.58, 0.58, false, 0.22],
      [-1.82, 1.08, 0.5, false, 0.22],
      [-1.1, 0.45, 0.38, false, 0.2],
      [-4.75, 1.42, 0.58, true, 0.5],
      [-3.9, 1.1, 0.64, false, 0.5],
      [-3.02, 0.9, 0.6, true, 0.45],
      [-2.2, 0.55, 0.54, false, 0.4],
      [-5.35, 1.15, 0.52, true, 0.65],
      // plateau near lighthouse
      [-4.85, -1.25, 0.38, true, 0.2],
      [-4.15, -0.95, 0.22, false, 0.12],
      [-5.35, -0.65, 0.24, true, 0.14],
      // right terrace
      [4.05, -5.45, 0.44, false, 0.22],
      [4.5, -4.85, 0.2, false, 0.1],
      [3.55, -5.6, 0.28, true, 0.14],
      [2.85, -4.95, 0.22, false, 0.1],
      // beach pebbles / rocks
      [2.35, -2.55, 0.18, false, 0.08],
      [0.35, -2.05, 0.16, false, 0.08],
      [3.35, -3.05, 0.22, false, 0.1],
      [1.55, -2.85, 0.14, false, 0.06],
      [4.7, -3.5, 0.26, false, 0.1],
      [2.75, -1.75, 0.16, false, 0.06],
    ];
    boulderSpecs.forEach(([bx, bz, br, moss, yo], i) => {
      const b = createBoulder(br, 17 + i * 4.3, moss, 0.86);
      b.position.set(bx, terrainHeight(bx, bz) + br * 0.42 + yo * 0.2, bz);
      b.rotation.y = hash(i, 6) * Math.PI * 2;
      scene.add(b);
      if (terrainHeight(bx, bz) < WATER_Y - 0.1) makeFoamRing(bx, bz, br * 1.15);
    });

    // -----------------------------------------------------------------------
    // Pines
    // -----------------------------------------------------------------------
    const pineSpecs: Array<[number, number, number, number]> = [
      [-5.15, -2.05, 1.25, 0],
      [-3.5, -3.95, 1.1, 1],
      [-1.85, -5.55, 1.2, 2],
      [3.7, -5.25, 1.55, 0],
      [4.62, -4.95, 1.22, 1],
    ];
    for (const [px, pz, ps, tone] of pineSpecs) {
      const p = createPine(ps, tone);
      p.position.set(px, terrainHeight(px, pz) - 0.04, pz);
      scene.add(p);
    }

    // -----------------------------------------------------------------------
    // Grass tufts & flowers
    // -----------------------------------------------------------------------
    const tuftSpecs: Array<[number, number, number]> = [
      [-4.7, -2.9, 0.9], [-2.2, -2.4, 0.8], [-1.5, -3.4, 0.9], [-0.6, -4.7, 0.8],
      [0.9, -4.9, 0.85], [2.2, -4.2, 0.8], [3.1, -4.4, 0.9], [4.6, -4.3, 0.8],
      [5.2, -5.3, 0.85], [3.2, -5.9, 0.8], [-5.5, -1.4, 0.8], [-4.1, -3.6, 0.8],
      [2.6, -3.3, 0.7], [1.4, -2.35, 0.65], [0.2, -3.2, 0.7],
      [2.7, -4.9, 0.85], [3.6, -3.85, 0.8], [4.5, -5.85, 0.8], [5.1, -4.3, 0.85],
      [-0.9, -5.2, 0.85], [0.5, -5.1, 0.8],
    ];
    for (const [tx, tz, ts] of tuftSpecs) {
      const tg = createGrassTuft(ts);
      tg.position.set(tx, terrainHeight(tx, tz), tz);
      scene.add(tg);
    }
    const flowerSpecs: Array<[number, number, number]> = [
      [-4.4, -2.55, 0xf4f1e6], [-3.9, -2.85, 0xf2d24a], [-3.55, -2.35, 0xf4f1e6],
      [-2.35, -2.65, 0xf4f1e6], [-1.75, -2.25, 0xf2d24a], [-1.3, -3.05, 0x8fb6e8],
      [1.3, -4.55, 0xf4f1e6], [1.65, -4.35, 0xf2d24a], [2.15, -3.9, 0xf4f1e6],
      [2.5, -4.05, 0x8fb6e8], [3.35, -4.65, 0xf2d24a], [4.15, -4.55, 0xf4f1e6],
      [5.0, -4.85, 0xf2d24a], [0.2, -4.85, 0xf4f1e6], [-0.4, -4.55, 0x8fb6e8],
      [2.9, -3.55, 0xf4f1e6], [1.95, -2.65, 0xf2d24a],
      [2.85, -4.75, 0xf4f1e6], [3.15, -4.6, 0xf2d24a], [3.95, -3.5, 0x8fb6e8],
      [4.4, -3.75, 0xf4f1e6], [3.75, -5.95, 0xf2d24a], [2.05, -4.75, 0xf4f1e6],
      [-0.2, -5.45, 0xf2d24a], [5.2, -5.6, 0xf4f1e6],
    ];
    for (const [fx, fz, fc] of flowerSpecs) {
      const fl = createFlower(fc);
      fl.position.set(fx, terrainHeight(fx, fz) + 0.02, fz);
      fl.scale.setScalar(1.1);
      scene.add(fl);
    }

    // -----------------------------------------------------------------------
    // Seagulls
    // -----------------------------------------------------------------------
    const gulls = [
      { ...createGull(), cx: lhX + 0.4, cz: lhZ + 0.4, r: 2.6, y: 6.9, speed: 0.42, phase: 0.4, flap: 5.2 },
      { ...createGull(), cx: lhX + 0.6, cz: lhZ + 0.6, r: 1.9, y: 7.7, speed: -0.55, phase: 2.6, flap: 5.8 },
      { ...createGull(), cx: lhX + 0.2, cz: lhZ + 0.2, r: 3.3, y: 6.2, speed: 0.34, phase: 4.4, flap: 4.7 },
    ];
    for (const gl of gulls) {
      gl.group.scale.setScalar(1.25);
      scene.add(gl.group);
    }

    // -----------------------------------------------------------------------
    // Chimney smoke puffs
    // -----------------------------------------------------------------------
    const chimneyWorld = new THREE.Vector3(0.08, 0, -0.46);
    chimneyWorld.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.3).multiplyScalar(1.15);
    chimneyWorld.x += cotX;
    chimneyWorld.z += cotZ;
    chimneyWorld.y = cotY + 2.75 * 1.15;
    const smokePuffs: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
    for (let i = 0; i < 6; i++) {
      const sm = new THREE.MeshBasicMaterial({ color: 0xf7f7f4, transparent: true, opacity: 0.75, depthWrite: false });
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), sm);
      scene.add(puff);
      smokePuffs.push({ mesh: puff, mat: sm, phase: i / 6 });
    }

    // -----------------------------------------------------------------------
    // Fireflies / rain
    // -----------------------------------------------------------------------
    const fireflyCount = 20;
    const fireflyPos = new Float32Array(fireflyCount * 3);
    for (let i = 0; i < fireflyCount; i++) {
      fireflyPos[i * 3] = (hash(i, 21) - 0.5) * 8;
      fireflyPos[i * 3 + 1] = 1.2 + hash(i, 23) * 2.2;
      fireflyPos[i * 3 + 2] = (hash(i, 25) - 0.5) * 8;
    }
    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
    const fireflyMat = new THREE.PointsMaterial({ color: 0xffe98a, size: 0.12, transparent: true, opacity: 0, depthWrite: false });
    const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
    scene.add(fireflies);

    const rainCount = 240;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (hash(i, 31) - 0.5) * 13;
      rainPos[i * 3 + 1] = hash(i, 33) * 10;
      rainPos[i * 3 + 2] = (hash(i, 35) - 0.5) * 13;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xc6dcea, size: 0.1, transparent: true, opacity: 0.72 }));
    rain.visible = false;
    scene.add(rain);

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
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const { playing: isPlaying, speed: spd, skyMode: sky, weather: wx, stageTheme: stage } = propsRef.current;
      const isNight = sky === 'night';
      const isRain = wx === 'rain';
      if (isPlaying) elapsed += dt * spd;

      targetBg.setHex(
        isNight ? (stage === 'dark' ? 0x0b1224 : 0x141d33) : isRain ? 0xb3c1cd : stage === 'dark' ? 0x111827 : 0xedeff3,
      );
      bgColor.copy(targetBg);
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgColor);
      shadowDisc.visible = !isNight && !isRain;

      sun.intensity = THREE.MathUtils.lerp(sun.intensity, isNight ? 0.2 : isRain ? 1.1 : 2.05, Math.min(1, dt * 8));
      hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isNight ? 0.14 : isRain ? 0.55 : 0.6, Math.min(1, dt * 8));
      fill.intensity = THREE.MathUtils.lerp(fill.intensity, isNight ? 0.1 : 0.42, Math.min(1, dt * 8));
      fillFront.intensity = THREE.MathUtils.lerp(fillFront.intensity, isNight ? 0.08 : 0.45, Math.min(1, dt * 8));
      scene.environmentIntensity = THREE.MathUtils.lerp(scene.environmentIntensity, isNight ? 0.05 : 0.3, Math.min(1, dt * 8));
      (waterMesh.material as THREE.MeshStandardMaterial).roughness = isRain ? 0.08 : 0.14;

      // Boat bobbing
      boat.group.position.y = 0.2 + Math.sin(elapsed * 1.7) * 0.035;
      boat.group.rotation.z = Math.sin(elapsed * 1.3) * 0.045;
      boat.group.rotation.x = Math.sin(elapsed * 1.1 + 1) * 0.02;

      // Gulls circling and flapping
      for (const gl of gulls) {
        const a = gl.phase + elapsed * gl.speed;
        const x = gl.cx + Math.cos(a) * gl.r;
        const z = gl.cz + Math.sin(a) * gl.r;
        gl.group.position.set(x, gl.y + Math.sin(elapsed * 0.9 + gl.phase) * 0.3, z);
        gl.group.rotation.y = Math.atan2(-Math.sin(a) * gl.speed, Math.cos(a) * gl.speed) + Math.PI;
        const flap = Math.sin(elapsed * gl.flap + gl.phase) * 0.55;
        gl.wingL.rotation.z = flap;
        gl.wingR.rotation.z = -flap;
        gl.group.rotation.z = Math.sin(elapsed * 0.6 + gl.phase) * 0.12;
      }

      // Chimney smoke
      for (const s of smokePuffs) {
        const p = (s.phase + elapsed * 0.16) % 1;
        s.mesh.position.set(
          chimneyWorld.x + p * 0.9 + Math.sin(elapsed * 1.2 + s.phase * 6) * 0.12 * p,
          chimneyWorld.y + p * 1.7,
          chimneyWorld.z - p * 0.35 + Math.cos(elapsed * 1.0 + s.phase * 5) * 0.1 * p,
        );
        s.mesh.scale.setScalar(0.5 + p * 1.9);
        s.mesh.rotation.set(p * 2, p * 3, p * 1.5);
        s.mat.opacity = (1 - p) * (isRain ? 0.25 : 0.78);
      }

      // Lights at night
      lighthouse.glowMats.forEach((m) => {
        m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, isNight ? 2.4 : 1.15, Math.min(1, dt * 5));
      });
      lighthouse.lanternLight.intensity = THREE.MathUtils.lerp(lighthouse.lanternLight.intensity, isNight ? 4.5 : 0.6, Math.min(1, dt * 5));
      cottage.glowMats.forEach((m) => {
        m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, isNight ? 2.0 : 1.05, Math.min(1, dt * 5));
      });
      boat.cabinGlow.emissiveIntensity = THREE.MathUtils.lerp(boat.cabinGlow.emissiveIntensity, isNight ? 1.6 : 0.85, Math.min(1, dt * 5));
      dock.lampGlow.emissiveIntensity = THREE.MathUtils.lerp(dock.lampGlow.emissiveIntensity, isNight ? 2.6 : 0.9, Math.min(1, dt * 5));
      dock.lampLight.intensity = THREE.MathUtils.lerp(dock.lampLight.intensity, isNight ? 3.2 : 0.5, Math.min(1, dt * 5));

      fireflyMat.opacity = THREE.MathUtils.lerp(fireflyMat.opacity, isNight ? 0.9 : 0, Math.min(1, dt * 4));
      if (isNight) {
        const attr = fireflyGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < fireflyCount; i++) {
          const bx = (hash(i, 21) - 0.5) * 8;
          const by = 1.2 + hash(i, 23) * 2.2;
          const bz = (hash(i, 25) - 0.5) * 8;
          const ph = hash(i, 27) * 6.28;
          attr.setXYZ(i, bx + Math.sin(elapsed * 0.6 + ph) * 0.4, by + Math.sin(elapsed * 0.9 + ph * 1.7) * 0.25, bz + Math.cos(elapsed * 0.5 + ph) * 0.4);
        }
        attr.needsUpdate = true;
      }

      rain.visible = isRain;
      if (isRain) {
        const attr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let ry = attr.getY(i) - (isPlaying ? dt * spd * 9 : 0);
          if (ry < -1) ry = 10;
          attr.setY(i, ry);
        }
        attr.needsUpdate = true;
      }

      if (resetActive) {
        camera.position.lerp(defaultCamPos, Math.min(1, dt * 7));
        controls.target.lerp(defaultTarget, Math.min(1, dt * 7));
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
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      shadowTex.dispose();
      envTarget.dispose();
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
      data-testid="canvas-lighthouse-cove"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default LighthouseCove;
