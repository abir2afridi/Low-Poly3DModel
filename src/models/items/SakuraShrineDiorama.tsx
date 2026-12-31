import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface SakuraShrineDioramaProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

// ---------------------------------------------------------------------------
// Deterministic hash / math helpers
// ---------------------------------------------------------------------------
function hash(a: number, b = 0, c = 0): number {
  const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const mat = (color: number, roughness = 0.88, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness, ...extra });

const vcolMat = (roughness = 0.92, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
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

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  cast = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addBar(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  w: number,
  h: number,
  material: THREE.Material,
  cast = true,
): THREE.Mesh {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.001, d.length());
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addLimb(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  r1: number,
  r2: number,
  material: THREE.Material,
  sides = 6,
): THREE.Mesh {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.001, d.length());
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, sides), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------------------
// Island layout & terrain heightfield
// ---------------------------------------------------------------------------
const ISLAND_R = 4.1;
const WATER_Y = -0.04;
const BOTTOM_Y = -1.0;

function islandRadius(theta: number): number {
  const side = 0.085 * (1 - Math.cos(2 * (theta - Math.PI / 4)));
  const bulge = 0.06 * Math.exp(-Math.pow((theta - 0.56) / 0.35, 2));
  return (
    ISLAND_R +
    side +
    bulge +
    0.05 * Math.sin(theta * 3 + 0.5) +
    0.035 * Math.sin(theta * 5 + 1.4) +
    0.02 * Math.sin(theta * 7 + 2.2)
  );
}

// Signed "inside-ness" of the koi pond (two lobes, bridge channel)
function pondField(x: number, z: number): number {
  const ell = (cx: number, cz: number, rx: number, rz: number) => {
    const dx = (x - cx) / rx;
    const dz = (z - cz) / rz;
    return 1 - Math.sqrt(dx * dx + dz * dz);
  };
  const left = ell(-1.48, 0.6, 1.14, 1.05) + 0.03 * Math.sin(x * 4.1 + z * 2.7);
  const main = ell(1.42, 0.08, 1.37, 1.38) + 0.025 * Math.sin(x * 3.3 - z * 2.9 + 1.2);
  const channel = ell(0.02, 0.92, 0.66, 0.30);
  return Math.max(left, main, channel);
}

function landHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const dome = 0.05 * (1 - Math.min(1, r / ISLAND_R) ** 1.6);
  const rockMound = 0.16 * Math.exp(-((x + 2.5) ** 2 + (z + 0.1) ** 2) / 1.8);
  const shrineMound = 0.07 * Math.exp(-((x - 0.1) ** 2 + (z + 2.5) ** 2) / 1.6);
  const ripple = 0.02 * Math.sin(x * 1.7 + z * 0.9) + 0.014 * Math.sin(x * 2.4 - z * 1.6 + 1.0);
  return dome + rockMound + shrineMound + ripple;
}

function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const R = islandRadius(Math.atan2(z, x));
  const edge = smoothstep(R, R - 0.3, r);
  const land = (landHeight(x, z) + 0.015) * edge - 0.008 * (1 - edge);
  const f = pondField(x, z);
  if (f <= -0.14) return land;
  const bank = smoothstep(-0.14, 0.02, f);
  const bed = smoothstep(0.02, 0.3, f);
  const bankY = WATER_Y - 0.006;
  const h0 = land * (1 - bank) + bankY * bank;
  return h0 * (1 - bed) + -0.42 * bed;
}

// ---------------------------------------------------------------------------
// Faceted boulders with mossy tops
// ---------------------------------------------------------------------------
type BoulderKind = 'grey' | 'dark' | 'mountain';

function createBoulder(
  radius: number,
  seed: number,
  moss = true,
  heightScale = 0.9,
  kind: BoulderKind = 'grey',
): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 0.84 + hash(x * 3.1 + seed, y * 3.3, z * 2.9) * 0.3;
    pos.setXYZ(i, x * k, y * k * heightScale, z * k);
  }
  const palettes: Record<BoulderKind, { grey: number[]; moss: number[] }> = {
    grey: { grey: [0xaaa69a, 0x9b988d, 0xb3aea2, 0x8f8c83, 0xa39f94], moss: [0x92a45c, 0x869853, 0x9eae68] },
    dark: { grey: [0x7e8180, 0x6f7372, 0x8a8c88, 0x636767, 0x777b7a], moss: [0x8b9d59, 0x7f9252, 0x97a862] },
    mountain: { grey: [0x99958b, 0x8b877d, 0xa39e93, 0x7f7c74, 0x938f85], moss: [0x8a9c58, 0x7d8f50, 0x96a662] },
  };
  const pal = palettes[kind];
  const colored = facetGeo(geo, (_cx, _cy, _cz, nx, ny, nz, idx) => {
    const up = ny * 0.95 + nx * 0.08 + nz * 0.04;
    if (moss && up > 0.47 && hash(idx, seed, 3) > 0.28) {
      const mc = pal.moss[Math.floor(hash(idx, seed, 5) * pal.moss.length)];
      return new THREE.Color(mc).multiplyScalar(0.94 + hash(idx, seed, 8) * 0.12);
    }
    const base = pal.grey[Math.floor(hash(idx, seed, 1) * pal.grey.length)];
    const shade = 0.9 + Math.max(0, nx * 0.28 - nz * 0.18 + ny * 0.32) * 0.18;
    return new THREE.Color(base).multiplyScalar(shade);
  });
  geo.dispose();
  const mesh = new THREE.Mesh(colored, vcolMat(0.95));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Sakura trees
// ---------------------------------------------------------------------------
function createBlossomBlob(radius: number, seed: number): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 0.9 + hash(x * 4.1 + seed, y * 4.3, z * 3.7) * 0.18;
    pos.setXYZ(i, x * k, y * k * 0.88, z * k);
  }
  const pinks = [0xf7d3d7, 0xf1c5cd, 0xeab6c1, 0xe2a7b5, 0xd99aaa, 0xf4cdd2];
  const colored = facetGeo(geo, (_cx, _cy, _cz, nx, ny, nz, idx) => {
    const lit = ny * 0.45 - nz * 0.2 + nx * 0.18;
    let base = pinks[Math.floor(hash(idx, seed, 2) * pinks.length)];
    if (lit > 0.3) base = hash(idx, seed, 4) > 0.4 ? 0xf9dadd : 0xf4cdd3;
    else if (lit < -0.24) base = hash(idx, seed, 6) > 0.45 ? 0xd293a4 : 0xc9889b;
    return new THREE.Color(base).multiplyScalar(0.96 + hash(idx, seed, 9) * 0.08);
  });
  geo.dispose();
  const m = new THREE.Mesh(colored, vcolMat(0.92));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

interface SakuraSpec {
  x: number;
  z: number;
  seed: number;
  trunk: Array<[number, number, number]>;
  blobs: Array<[number, number, number, number]>;
}

function createSakuraTree(spec: SakuraSpec): THREE.Group {
  const g = new THREE.Group();
  const bark = mat(0x6c4c37, 0.95);
  const barkDark = mat(0x533b2c, 0.95);
  const pts = spec.trunk.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const base = pts[0];
  const rads = [0.17, 0.135, 0.105, 0.08, 0.06];
  for (let i = 0; i < pts.length - 1; i++) {
    addLimb(g, pts[i], pts[i + 1], rads[Math.min(i, rads.length - 1)], rads[Math.min(i + 1, rads.length - 1)], i === 0 ? bark : barkDark, 6);
  }
  // Root flares
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + spec.seed;
    const tip = new THREE.Vector3(base.x + Math.cos(a) * 0.36, base.y - 0.02, base.z + Math.sin(a) * 0.36);
    const mid = new THREE.Vector3(base.x + Math.cos(a) * 0.14, base.y + 0.14, base.z + Math.sin(a) * 0.14);
    addLimb(g, mid, tip, 0.085, 0.035, bark, 5);
  }
  const top = pts[pts.length - 1];
  for (let i = 0; i < spec.blobs.length; i++) {
    const [bx, by, bz, br] = spec.blobs[i];
    const fork = i === 0 || i === 1 ? top : pts[Math.max(1, Math.min(pts.length - 2, 1 + (i % 2)))];
    const from = new THREE.Vector3(fork.x, fork.y - (i > 1 ? 0.1 : 0.02), fork.z);
    const target = new THREE.Vector3(bx, by, bz);
    const dir = new THREE.Vector3().subVectors(target, from).normalize();
    const to = target.clone().addScaledVector(dir, -br * 0.42);
    addLimb(g, from, to, i < 2 ? 0.07 : 0.048, 0.024, barkDark, 5);
    const blob = createBlossomBlob(br, spec.seed + i * 7.3);
    blob.position.set(bx, by, bz);
    blob.rotation.set(hash(i, spec.seed, 3) * 0.6, hash(i, spec.seed, 4) * 6.28, hash(i, spec.seed, 5) * 0.5);
    blob.scale.set(1.0, 0.86, 0.96);
    g.add(blob);
    const puff = createBlossomBlob(br * 0.58, spec.seed + i * 3.1 + 40);
    puff.position.set(
      bx + (hash(i, spec.seed, 1) - 0.5) * br * 0.9,
      by + br * 0.36,
      bz + (hash(i, spec.seed, 2) - 0.5) * br * 0.8,
    );
    g.add(puff);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Bamboo
// ---------------------------------------------------------------------------
function createBambooStalk(height: number, thickness: number, leanX: number, leanZ: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const stalkMat = mat(0x8ea35a, 0.88);
  const nodeMat = mat(0x6d8346, 0.9);
  const leafMats = [mat(0x8ea55b, 0.86), mat(0x7d9650, 0.86), mat(0x9baf66, 0.86)];
  const segs = Math.max(3, Math.round(height / 0.36));
  const segLen = height / segs;
  const th = thickness;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const cx = leanX * t * t;
    const cz = leanZ * t * t;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(th * (1 - t * 0.45), th * (1 - t * 0.4), segLen, 5), stalkMat);
    seg.position.set(cx, segLen * (i + 0.5), cz);
    seg.rotation.z = -leanX * 0.12 * t;
    seg.rotation.x = leanZ * 0.12 * t;
    seg.castShadow = true;
    g.add(seg);
    const node = new THREE.Mesh(new THREE.CylinderGeometry(th * (1 - t * 0.4) + 0.012, th * (1 - t * 0.4) + 0.012, 0.028, 5), nodeMat);
    node.position.set(cx, segLen * (i + 1), cz);
    g.add(node);
    if (i >= Math.max(1, segs - 3)) {
      const leaves = 3;
      for (let k = 0; k < leaves; k++) {
        const a = hash(i, k, seed) * Math.PI * 2;
        const leaf = new THREE.Mesh(
          new THREE.ConeGeometry(0.036, 0.2 + hash(i, k, seed + 2) * 0.1, 4),
          leafMats[(i + k) % 3],
        );
        leaf.scale.set(1, 1, 0.28);
        leaf.position.set(cx + Math.cos(a) * 0.11, segLen * (i + 0.75), cz + Math.sin(a) * 0.11);
        leaf.rotation.set(Math.sin(a) * 1.18 + 0.3, -a, Math.cos(a) * 1.18);
        leaf.castShadow = true;
        g.add(leaf);
      }
    }
  }
  return g;
}

function createBambooCluster(specs: Array<[number, number, number, number, number, number]>, seed: number): THREE.Group {
  const g = new THREE.Group();
  specs.forEach(([x, z, h, thick, lx, lz], i) => {
    const s = createBambooStalk(h, thick, lx, lz, seed + i * 5.7);
    s.position.set(x, 0, z);
    g.add(s);
  });
  return g;
}

// ---------------------------------------------------------------------------
// Torii gate
// ---------------------------------------------------------------------------
function createTorii(): THREE.Group {
  const g = new THREE.Group();
  const red = mat(0xd25b3d, 0.82);
  const redDark = mat(0xb5482f, 0.84);
  const capMat = mat(0x3c3e48, 0.88);
  const black = mat(0x35373f, 0.9);
  const gold = mat(0xd9b25b, 0.5, { metalness: 0.3 });

  const halfW = 0.5;
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.072, 1.02, 8), red);
    pillar.position.set(s * halfW, 0.63, 0);
    pillar.rotation.z = s * 0.02;
    pillar.castShadow = true;
    g.add(pillar);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.086, 0.17, 8), black);
    foot.position.set(s * (halfW - 0.01), 0.085, 0);
    foot.castShadow = true;
    g.add(foot);
  }

  const nuki = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.085, 0.072), red);
  nuki.position.y = 0.95;
  nuki.castShadow = true;
  g.add(nuki);
  for (const s of [-1, 1]) {
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.095), redDark);
    wedge.position.set(s * 0.63, 0.95, 0);
    g.add(wedge);
  }
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.21, 0.065), redDark);
  strut.position.y = 1.085;
  g.add(strut);
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.17, 0.035), gold);
  tablet.position.set(0, 1.1, 0.05);
  const tabletInset = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.115, 0.018), mat(0x8e6c36, 0.65));
  tabletInset.position.set(0, 1.1, 0.072);
  g.add(tablet, tabletInset);

  const makeCurvedBeam = (y: number, width: number, h: number, d: number, material: THREE.Material, lift: number) => {
    const grp = new THREE.Group();
    const center = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, h, d), material);
    center.position.y = y;
    center.castShadow = true;
    grp.add(center);
    for (const s of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.BoxGeometry(width * 0.27, h, d), material);
      end.position.set(s * width * 0.42, y + lift, 0);
      end.rotation.z = s * 0.2;
      end.castShadow = true;
      grp.add(end);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.1, h * 0.9, d), material);
      tip.position.set(s * width * 0.535, y + lift + 0.035, 0);
      tip.rotation.z = s * 0.38;
      grp.add(tip);
    }
    return grp;
  };
  g.add(makeCurvedBeam(1.255, 1.5, 0.085, 0.13, red, 0.055));
  g.add(makeCurvedBeam(1.335, 1.72, 0.07, 0.17, capMat, 0.085));
  const shimaki = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.11), redDark);
  shimaki.position.y = 1.18;
  g.add(shimaki);
  return g;
}

// ---------------------------------------------------------------------------
// Stone lantern (toro)
// ---------------------------------------------------------------------------
function createStoneLantern(scale = 1): { group: THREE.Group; windowMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const stone = mat(0xb0a89a, 0.94);
  const stoneDark = mat(0x918d7e, 0.94);
  const stoneLight = mat(0xbdb6a8, 0.94);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.38), stoneDark);
  base.position.y = 0.04;
  const step = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.28), stone);
  step.position.y = 0.12;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.085, 0.38, 6), stone);
  post.position.y = 0.35;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.055, 0.33), stoneDark);
  plate.position.y = 0.57;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.23, 0.25), stone);
  box.position.y = 0.715;
  const windowMat = mat(0x4f5358, 0.6, { emissive: 0xffc76b, emissiveIntensity: 0 });
  for (const [wx, wz, ry] of [
    [0, 0.13, 0],
    [0, -0.13, 0],
    [0.13, 0, Math.PI / 2],
    [-0.13, 0, Math.PI / 2],
  ] as Array<[number, number, number]>) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.015), windowMat);
    w.position.set(wx, 0.72, wz);
    w.rotation.y = ry;
    g.add(w);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.2, 4), stoneDark);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.925;
  const roofTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.27, 0.045, 4), stoneLight);
  roofTrim.rotation.y = Math.PI / 4;
  roofTrim.position.y = 0.83;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), stone);
  finial.position.y = 1.06;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 5), stone);
  tip.position.y = 1.12;
  base.castShadow = step.castShadow = post.castShadow = box.castShadow = roof.castShadow = true;
  g.add(base, step, post, plate, box, roof, roofTrim, finial, tip);
  g.scale.setScalar(scale);
  return { group: g, windowMat };
}

// ---------------------------------------------------------------------------
// Arched vermilion drum bridge
// ---------------------------------------------------------------------------
function bridgeArchY(z: number, length: number, rise: number): number {
  const t = Math.max(-1, Math.min(1, z / (length / 2)));
  return 0.055 + rise * Math.cos((t * Math.PI) / 2) ** 1.12;
}

function createBridge(length: number, rise: number, width: number): THREE.Group {
  const g = new THREE.Group();
  const red = mat(0xd25b3d, 0.82);
  const redDark = mat(0xb4482f, 0.84);
  const wood = [mat(0xcb9c6d, 0.9), mat(0xbd8c5f, 0.9), mat(0xd5a678, 0.9)];
  const gold = mat(0xdcb45c, 0.48, { metalness: 0.35 });
  const half = length / 2;

  const nPlanks = 16;
  for (let i = 0; i < nPlanks; i++) {
    const z = -half + ((i + 0.5) / nPlanks) * length;
    const y = bridgeArchY(z, length, rise);
    const slope = (bridgeArchY(z + 0.05, length, rise) - bridgeArchY(z - 0.05, length, rise)) / 0.1;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.055, (length / nPlanks) * 1.04), wood[i % 3]);
    plank.position.set(0, y, z);
    plank.rotation.x = -Math.atan(slope);
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);
  }

  const nStr = 12;
  for (const s of [-1, 1]) {
    for (let i = 0; i < nStr; i++) {
      const z = -half + ((i + 0.5) / nStr) * length;
      const y = bridgeArchY(z, length, rise);
      const slope = (bridgeArchY(z + 0.06, length, rise) - bridgeArchY(z - 0.06, length, rise)) / 0.12;
      const str = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.14, (length / nStr) * 1.1), redDark);
      str.position.set(s * (width / 2 - 0.015), y - 0.075, z);
      str.rotation.x = -Math.atan(slope);
      str.castShadow = true;
      g.add(str);
    }
  }
  for (const z of [-0.78, 0, 0.78]) {
    const y = bridgeArchY(z, length, rise) - 0.19;
    addBox(g, width * 0.92, 0.09, 0.11, redDark, 0, y, z);
  }

  const postZ = [-half + 0.06, -half * 0.5, 0, half * 0.5, half - 0.06];
  const railH = 0.43;
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.02);
    for (const z of postZ) {
      const y = bridgeArchY(z, length, rise);
      const isEnd = Math.abs(z) > half - 0.2;
      const ph = isEnd ? 0.54 : 0.43;
      const post = new THREE.Mesh(new THREE.BoxGeometry(isEnd ? 0.08 : 0.062, ph, isEnd ? 0.08 : 0.062), red);
      post.position.set(x, y + ph / 2 - 0.02, z);
      post.castShadow = true;
      g.add(post);
      const fin = new THREE.Mesh(new THREE.SphereGeometry(isEnd ? 0.062 : 0.048, 7, 6), gold);
      fin.position.set(x, y + ph + (isEnd ? 0.03 : 0.022), z);
      g.add(fin);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(isEnd ? 0.028 : 0.021, isEnd ? 0.085 : 0.06, 6), gold);
      tip.position.set(x, y + ph + (isEnd ? 0.105 : 0.08), z);
      g.add(tip);
    }
    const nRail = 12;
    for (let i = 0; i < nRail; i++) {
      const z = -half + ((i + 0.5) / nRail) * length;
      const y = bridgeArchY(z, length, rise);
      const slope = (bridgeArchY(z + 0.06, length, rise) - bridgeArchY(z - 0.06, length, rise)) / 0.12;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.058, (length / nRail) * 1.08), red);
      topRail.position.set(x, y + railH, z);
      topRail.rotation.x = -Math.atan(slope);
      topRail.castShadow = true;
      g.add(topRail);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.045, (length / nRail) * 1.08), redDark);
      midRail.position.set(x, y + railH * 0.54, z);
      midRail.rotation.x = -Math.atan(slope);
      g.add(midRail);
      if (i % 2 === 1) {
        addBox(g, 0.032, railH * 0.5, 0.032, red, x, y + railH * 0.55, z, -Math.atan(slope));
      }
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Shrine building (irimoya roof, karahafu porch, veranda, stone platform)
// ---------------------------------------------------------------------------
function createShrine(): { group: THREE.Group; glowMats: THREE.MeshStandardMaterial[]; lanterns: THREE.Mesh[] } {
  const g = new THREE.Group();
  const red = mat(0xc4563a, 0.82);
  const redDark = mat(0xa8432c, 0.84);
  const redBright = mat(0xd26043, 0.8);
  const cream = mat(0xe9d6b6, 0.9);
  const shoji = mat(0xf6d996, 0.82, { emissive: 0xffb85a, emissiveIntensity: 0.32 });
  const shojiWarm = mat(0xf2cf86, 0.82, { emissive: 0xffb04e, emissiveIntensity: 0.34 });
  const wood = mat(0xbb8c5f, 0.9);
  const woodDark = mat(0x8a5f3e, 0.92);
  const lattice = mat(0x7d5336, 0.9);
  const stone = mat(0xaaa79d, 0.94);
  const stoneDark = mat(0x908e85, 0.94);
  const stoneLight = mat(0xb9b5a9, 0.94);
  const slate = mat(0x5c5a70, 0.86, { side: THREE.DoubleSide });
  const slateDark = mat(0x434157, 0.88);
  const slateLight = mat(0x6b6980, 0.84);
  const gold = mat(0xdab35a, 0.46, { metalness: 0.35 });
  const glowMats: THREE.MeshStandardMaterial[] = [shoji, shojiWarm];
  const lanterns: THREE.Mesh[] = [];

  // ---- Dimensions ----
  const deckY = 0.672;
  const platTop = 0.42;
  const vx = 0.902;
  const vz = 0.778;
  const wallH = 1.02;
  const wallTop = deckY + wallH;
  const bodyCX = 0.05;
  const bodyCZ = -0.02;
  const hw = 0.58;
  const hd = 0.42;
  const bodyL = bodyCX - hw;
  const bodyR = bodyCX + hw;
  const bodyF = bodyCZ + hd;
  const bodyB = bodyCZ - hd;
  const roofCX = 0.14;
  const roofCZ = -0.08;
  const ex = 1.2;
  const ez = 0.96;
  const rx = 0.733;
  const eaveY = 1.78;
  const ridgeY = 2.74;

  // ---- Stone platform ----
  const platCX = 0.05;
  const platCZ = -0.02;
  const platHX = 0.9;
  const platHZ = 0.72;
  addBox(g, platHX * 2, platTop - 0.05, platHZ * 2, stoneDark, platCX, (platTop + 0.03) / 2 - 0.02, platCZ);
  addBox(g, platHX * 2 + 0.05, 0.06, platHZ * 2 + 0.05, stone, platCX, platTop - 0.005, platCZ);
  addBox(g, platHX * 2 - 0.04, 0.05, platHZ * 2 - 0.04, stoneLight, platCX, platTop + 0.03, platCZ);
  const pFront = platCZ + platHZ + 0.026;
  const pRight = platCX + platHX + 0.026;
  // Stone block seams
  for (const sx of [-0.62, -0.34, 0.26, 0.56, 0.78]) {
    addBox(g, 0.028, platTop - 0.1, 0.02, stoneDark, sx, (platTop + 0.03) / 2 - 0.02, pFront, 0, 0, 0, false);
  }
  addBox(g, platHX * 2 + 0.02, 0.025, 0.02, stoneDark, platCX, 0.3, pFront, 0, 0, 0, false);
  for (const sz of [-0.48, -0.16, 0.18, 0.44]) {
    addBox(g, 0.02, platTop - 0.1, 0.028, stoneDark, pRight, (platTop + 0.03) / 2 - 0.02, sz, 0, 0, 0, false);
  }
  addBox(g, 0.02, 0.025, platHZ * 2 + 0.02, stoneDark, pRight, 0.3, platCZ, 0, 0, 0, false);
  // Top border joints
  for (let i = 0; i < 4; i++) {
    addBox(g, 0.022, 0.012, platHZ * 2 - 0.08, stoneDark, platCX - 0.62 + i * 0.42, platTop + 0.058, platCZ, 0, 0, 0, false);
  }

  // ---- Veranda deck & support posts ----
  addBox(g, vx * 2, 0.09, vz * 2, wood, 0, deckY - 0.045, 0);
  addBox(g, vx * 2 + 0.02, 0.075, 0.065, woodDark, 0, deckY - 0.05, vz);
  addBox(g, vx * 2 + 0.02, 0.075, 0.065, woodDark, 0, deckY - 0.05, -vz);
  for (const sx of [-1, 1]) {
    addBox(g, 0.065, 0.075, vz * 2 + 0.02, woodDark, sx * vx, deckY - 0.05, 0);
  }
  for (let i = -4; i <= 4; i++) {
    addBox(g, vx * 2 - 0.03, 0.012, 0.016, woodDark, 0, deckY + 0.004, i * 0.145, 0, 0, 0, false);
  }
  const postXs = [-0.82, -0.3, 0.28, 0.82];
  const postZs = [-0.6, 0, 0.6];
  for (const px of postXs) {
    for (const pz of postZs) {
      if (Math.abs(px) < 0.5 && Math.abs(pz) < 0.1) continue;
      addBox(g, 0.09, deckY - platTop - 0.02, 0.09, woodDark, px, (deckY + platTop) / 2 - 0.02, pz);
      addBox(g, 0.13, 0.045, 0.13, stone, px, platTop + 0.06, pz);
    }
  }

  // ---- Front stone stairs ----
  const stairX = -0.14;
  const stairW = 0.74;
  const nSteps = 6;
  const stepRise = (deckY - 0.04) / nSteps;
  const stepRun = 0.115;
  const stepMats = [stone, stoneDark, stoneLight];
  for (let i = 0; i < nSteps; i++) {
    const topY = deckY - i * stepRise;
    const z = vz + 0.045 + i * stepRun;
    addBox(g, stairW, 0.145, stepRun * 1.08, stepMats[i % 3], stairX, topY - 0.072, z);
  }
  const stairEndZ = vz + 0.045 + (nSteps - 1) * stepRun;
  for (const s of [-1, 1]) {
    const sx = stairX + s * (stairW / 2 + 0.07);
    addBar(
      g,
      new THREE.Vector3(sx, deckY - 0.02, vz + 0.02),
      new THREE.Vector3(sx, 0.07, stairEndZ + 0.06),
      0.13,
      0.15,
      stoneDark,
    );
    addBox(g, 0.17, 0.2, 0.19, stone, sx, 0.11, stairEndZ + 0.07);
    addBox(g, 0.15, 0.16, 0.16, stoneLight, sx, 0.5, vz + 0.15);
  }
  // Top landing threshold
  addBox(g, stairW + 0.04, 0.055, 0.11, stone, stairX, deckY + 0.005, vz + 0.005);

  // ---- Veranda railing ----
  const railH = 0.36;
  const railMat = red;
  const railSeg = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const ang = Math.atan2(x2 - x1, z2 - z1);
    addBox(g, 0.05, 0.05, len, railMat, cx, deckY + railH, cz, 0, ang, 0);
    addBox(g, 0.036, 0.04, len, redDark, cx, deckY + railH * 0.56, cz, 0, ang, 0);
    addBox(g, 0.048, 0.048, len, railMat, cx, deckY + 0.06, cz, 0, ang, 0);
    const n = Math.max(1, Math.round(len / 0.115));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      addBox(g, 0.028, railH * 0.82, 0.028, railMat, x1 + (x2 - x1) * t, deckY + railH * 0.52, z1 + (z2 - z1) * t);
    }
  };
  const railPost = (x: number, z: number, h = railH) => {
    addBox(g, 0.06, h + 0.02, 0.06, railMat, x, deckY + (h + 0.02) / 2, z);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.046, 7, 6), gold);
    fin.position.set(x, deckY + h + 0.055, z);
    fin.castShadow = true;
    g.add(fin);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.06, 6), gold);
    tip.position.set(x, deckY + h + 0.112, z);
    g.add(tip);
  };
  const openL = stairX - stairW / 2 - 0.01;
  const openR = stairX + stairW / 2 + 0.01;
  railPost(-vx, vz);
  railPost(openL, vz);
  railPost(openR, vz);
  railPost(vx, vz);
  railPost(vx, 0);
  railPost(vx, -vz);
  railPost(-vx, 0);
  railPost(-vx, -vz);
  railSeg(-vx, vz, openL, vz);
  railSeg(openR, vz, vx, vz);
  railSeg(-vx, -vz, -vx, 0);
  railSeg(-vx, 0, -vx, vz);
  railSeg(vx, vz, vx, 0);
  railSeg(vx, 0, vx, -vz);
  railSeg(-vx, -vz, vx, -vz);

  // ---- Core walls ----
  addBox(g, hw * 2, wallH, 0.06, cream, bodyCX, deckY + wallH / 2, bodyF - 0.03);
  addBox(g, hw * 2, wallH, 0.06, cream, bodyCX, deckY + wallH / 2, bodyB + 0.03);
  addBox(g, 0.06, wallH, hd * 2, cream, bodyL + 0.03, deckY + wallH / 2, bodyCZ);
  addBox(g, 0.06, wallH, hd * 2, cream, bodyR - 0.03, deckY + wallH / 2, bodyCZ);

  // Timber frame: posts
  for (const px of [bodyL, bodyR]) {
    for (const pz of [bodyF, bodyB]) {
      addBox(g, 0.085, wallH + 0.06, 0.085, red, px, deckY + wallH / 2 + 0.01, pz);
    }
  }
  // Front intermediate posts
  addBox(g, 0.062, wallH, 0.07, red, bodyCX + 0.27, deckY + wallH / 2, bodyF + 0.005);
  addBox(g, 0.062, wallH, 0.07, red, bodyCX - 0.36, deckY + wallH / 2, bodyF + 0.005);
  // Right side intermediate post
  addBox(g, 0.075, wallH, 0.075, red, bodyR + 0.012, deckY + wallH / 2, bodyCZ);
  // Left/back intermediate post
  addBox(g, 0.075, wallH, 0.075, red, bodyL - 0.012, deckY + wallH / 2, bodyCZ);

  // Horizontal beams
  for (const pz of [bodyF, bodyB]) {
    addBox(g, hw * 2 + 0.16, 0.095, 0.095, red, bodyCX, wallTop + 0.015, pz);
    addBox(g, hw * 2 + 0.08, 0.075, 0.085, redDark, bodyCX, deckY + 0.055, pz);
    addBox(g, hw * 2 + 0.06, 0.05, 0.075, red, bodyCX, deckY + 0.57, pz);
    addBox(g, hw * 2 + 0.12, 0.07, 0.09, redBright, bodyCX, deckY + 0.86, pz);
  }
  for (const px of [bodyL, bodyR]) {
    addBox(g, 0.095, 0.095, hd * 2 + 0.14, red, px, wallTop + 0.015, bodyCZ);
    addBox(g, 0.085, 0.075, hd * 2 + 0.08, redDark, px, deckY + 0.055, bodyCZ);
    addBox(g, 0.07, 0.05, hd * 2 + 0.06, red, px, deckY + 0.57, bodyCZ);
    addBox(g, 0.085, 0.06, hd * 2 + 0.08, redBright, px, deckY + 0.86, bodyCZ);
  }

  // ---- Front facade: shoji, door, lattice ----
  const fz = bodyF + 0.012;
  const shojiBottom = deckY + 0.13;
  const shojiH = 0.62;
  const shojiCY = shojiBottom + shojiH / 2;
  // Main shoji screen
  const mainSX = bodyCX + 0.045;
  addBox(g, 0.42, shojiH, 0.03, shoji, mainSX, shojiCY, fz + 0.012, 0, 0, 0, false);
  addBox(g, 0.058, shojiH + 0.08, 0.07, red, mainSX - 0.228, shojiCY + 0.005, fz + 0.03);
  addBox(g, 0.058, shojiH + 0.08, 0.07, red, mainSX + 0.228, shojiCY + 0.005, fz + 0.03);
  addBox(g, 0.51, 0.06, 0.075, red, mainSX, shojiBottom + shojiH + 0.03, fz + 0.03);
  addBox(g, 0.51, 0.055, 0.075, redDark, mainSX, shojiBottom - 0.03, fz + 0.03);
  for (const dx of [-0.07, 0.07]) {
    addBox(g, 0.017, shojiH, 0.02, lattice, mainSX + dx, shojiCY, fz + 0.035, 0, 0, 0, false);
  }
  for (let i = 0; i < 5; i++) {
    addBox(g, 0.42, 0.018, 0.02, lattice, mainSX, shojiBottom + (i / 4) * shojiH, fz + 0.035, 0, 0, 0, false);
  }
  // Narrow lattice bay right of shoji
  const narSX = bodyCX + 0.43;
  addBox(g, 0.19, shojiH, 0.03, shojiWarm, narSX, shojiCY, fz + 0.012, 0, 0, 0, false);
  addBox(g, 0.06, shojiH + 0.08, 0.07, red, narSX - 0.112, shojiCY + 0.005, fz + 0.03);
  addBox(g, 0.055, 0.06, 0.075, red, narSX, shojiBottom + shojiH + 0.03, fz + 0.03);
  addBox(g, 0.055, 0.055, 0.075, redDark, narSX, shojiBottom - 0.03, fz + 0.03);
  for (const dx of [-0.048, 0, 0.048]) {
    addBox(g, 0.015, shojiH, 0.02, lattice, narSX + dx, shojiCY, fz + 0.035, 0, 0, 0, false);
  }
  for (let i = 1; i < 4; i++) {
    addBox(g, 0.19, 0.016, 0.02, lattice, narSX, shojiBottom + (i / 4) * shojiH, fz + 0.035, 0, 0, 0, false);
  }
  // Left narrow upper shoji panel
  const leftSX = bodyCX - 0.43;
  addBox(g, 0.21, 0.34, 0.03, shojiWarm, leftSX, deckY + 0.72, fz + 0.012, 0, 0, 0, false);
  addBox(g, 0.06, 0.44, 0.07, red, leftSX - 0.125, deckY + 0.72, fz + 0.03);
  addBox(g, 0.06, 0.44, 0.07, red, leftSX + 0.125, deckY + 0.72, fz + 0.03);
  addBox(g, 0.28, 0.055, 0.075, red, leftSX, deckY + 0.5, fz + 0.03);
  addBox(g, 0.28, 0.055, 0.075, red, leftSX, deckY + 0.94, fz + 0.03);
  for (const dx of [-0.06, 0, 0.06]) {
    addBox(g, 0.014, 0.34, 0.02, lattice, leftSX + dx, deckY + 0.72, fz + 0.035, 0, 0, 0, false);
  }
  for (let i = 1; i < 3; i++) {
    addBox(g, 0.21, 0.014, 0.02, lattice, leftSX, deckY + 0.72 - 0.17 + (i / 3) * 0.34, fz + 0.035, 0, 0, 0, false);
  }
  addBox(g, 0.2, 0.24, 0.035, cream, leftSX, deckY + 0.28, fz + 0.015, 0, 0, 0, false);
  // Wooden door between left bay and main shoji
  const doorX = bodyCX - 0.245;
  addBox(g, 0.155, 0.68, 0.035, mat(0xa87952, 0.9), doorX, deckY + 0.42, fz + 0.016);
  for (const dx of [-0.052, -0.018, 0.018, 0.052]) {
    addBox(g, 0.014, 0.66, 0.022, lattice, doorX + dx, deckY + 0.42, fz + 0.04, 0, 0, 0, false);
  }
  addBox(g, 0.055, 0.76, 0.07, red, doorX - 0.105, deckY + 0.43, fz + 0.03);
  addBox(g, 0.055, 0.76, 0.07, red, doorX + 0.105, deckY + 0.43, fz + 0.03);
  addBox(g, 0.22, 0.055, 0.075, red, doorX, deckY + 0.78, fz + 0.03);
  addBox(g, 0.22, 0.05, 0.075, redDark, doorX, deckY + 0.075, fz + 0.03);

  // Right side wall shoji slat window (near front corner)
  const rwx = bodyR + 0.038;
  const rwz = bodyCZ + 0.2;
  addBox(g, 0.03, 0.4, 0.21, shojiWarm, rwx, deckY + 0.68, rwz, 0, 0, 0, false);
  addBox(g, 0.065, 0.46, 0.055, red, rwx + 0.005, deckY + 0.68, rwz - 0.13);
  addBox(g, 0.065, 0.46, 0.055, red, rwx + 0.005, deckY + 0.68, rwz + 0.13);
  addBox(g, 0.065, 0.055, 0.3, red, rwx + 0.005, deckY + 0.9, rwz);
  addBox(g, 0.065, 0.055, 0.3, red, rwx + 0.005, deckY + 0.46, rwz);
  for (const dz of [-0.068, 0, 0.068]) {
    addBox(g, 0.022, 0.4, 0.014, lattice, rwx + 0.025, deckY + 0.68, rwz + dz, 0, 0, 0, false);
  }
  // Gold post caps on facade
  for (const gx of [bodyL + 0.03, bodyR - 0.03, bodyCX + 0.27, bodyCX - 0.36]) {
    addBox(g, 0.055, 0.07, 0.025, gold, gx, wallTop - 0.16, bodyF + 0.06);
  }
  // Small lattice transom above door
  addBox(g, 0.44, 0.16, 0.045, cream, bodyCX - 0.22, wallTop - 0.12, bodyF + 0.04, 0, 0, 0, false);
  for (const dx of [-0.16, -0.08, 0, 0.08, 0.16]) {
    addBox(g, 0.018, 0.16, 0.03, red, bodyCX - 0.22 + dx, wallTop - 0.12, bodyF + 0.07);
  }

  // ---- Roof ----
  const roofGroup = new THREE.Group();
  roofGroup.position.set(roofCX, 0, roofCZ);
  g.add(roofGroup);

  const eaveLift = (t: number) => 0.15 * Math.pow(Math.abs(t), 3.0);
  const slopePoint = (u: number, v: number, side: 1 | -1) => {
    const xe = -ex + 2 * ex * u;
    const xr = -rx + 2 * rx * u;
    const x = xe + (xr - xe) * v;
    const z = side * ez * (1 - v);
    const edge = eaveY + eaveLift(xe / ex);
    const y = edge + (ridgeY - edge) * Math.pow(v, 0.84);
    return new THREE.Vector3(x, y, z);
  };
  const hipPoint = (u: number, v: number, side: 1 | -1) => {
    const ze = -ez + 2 * ez * u;
    const z = ze * (1 - v);
    const x = side * (ex + (rx - ex) * v);
    const edge = eaveY + eaveLift(u * 2 - 1);
    const y = edge + (ridgeY - edge) * Math.pow(v, 0.84);
    return new THREE.Vector3(x, y, z);
  };

  const pushTri = (verts: number[], cols: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, col: THREE.Color) => {
    verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
  };
  const makeGeoMesh = (verts: number[], cols: number[], material: THREE.Material) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    roofGroup.add(mesh);
    return mesh;
  };

  // Main front/back slopes with tile-cell shading
  for (const side of [1, -1] as Array<1 | -1>) {
    const verts: number[] = [];
    const cols: number[] = [];
    const palette = side > 0 ? [0x5c5a70, 0x64627a, 0x565468, 0x605e74, 0x68667c] : [0x504e63, 0x58566c, 0x4b495e];
    const colsN = 8;
    const rowsN = 5;
    for (let i = 0; i < colsN; i++) {
      for (let j = 0; j < rowsN; j++) {
        const u0 = i / colsN;
        const u1 = (i + 1) / colsN;
        const v0 = j / rowsN;
        const v1 = (j + 1) / rowsN;
        const a = slopePoint(u0, v0, side);
        const b = slopePoint(u1, v0, side);
        const c = slopePoint(u1, v1, side);
        const d = slopePoint(u0, v1, side);
        const base = palette[Math.floor(hash(i, j, side + 7) * palette.length)];
        const col = new THREE.Color(base).multiplyScalar(0.93 + hash(i, j, side + 21) * 0.14);
        if (side > 0) {
          pushTri(verts, cols, a, b, c, col);
          pushTri(verts, cols, a, c, d, col);
        } else {
          pushTri(verts, cols, a, c, b, col);
          pushTri(verts, cols, a, d, c, col);
        }
      }
    }
    makeGeoMesh(verts, cols, vcolMat(0.86, { side: THREE.DoubleSide }));
  }
  // Hip ends
  for (const side of [1, -1] as Array<1 | -1>) {
    const verts: number[] = [];
    const cols: number[] = [];
    const palette = [0x525066, 0x5a586e, 0x4b495e];
    const colsN = 4;
    const rowsN = 4;
    for (let i = 0; i < colsN; i++) {
      for (let j = 0; j < rowsN; j++) {
        const u0 = i / colsN;
        const u1 = (i + 1) / colsN;
        const v0 = j / rowsN;
        const v1 = (j + 1) / rowsN;
        const a = hipPoint(u0, v0, side);
        const b = hipPoint(u1, v0, side);
        const c = hipPoint(u1, v1, side);
        const d = hipPoint(u0, v1, side);
        const col = new THREE.Color(palette[Math.floor(hash(i, j, side + 31) * palette.length)]).multiplyScalar(
          0.93 + hash(i, j, side + 41) * 0.12,
        );
        if (side > 0) {
          pushTri(verts, cols, a, c, b, col);
          pushTri(verts, cols, a, d, c, col);
        } else {
          pushTri(verts, cols, a, b, c, col);
          pushTri(verts, cols, a, c, d, col);
        }
      }
    }
    makeGeoMesh(verts, cols, vcolMat(0.86, { side: THREE.DoubleSide }));
  }

  // Tile ribs and horizontal tile rows
  for (const side of [1, -1] as Array<1 | -1>) {
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.5) / 9;
      const from = slopePoint(u, 0.04, side);
      const to = slopePoint(u, 0.965, side);
      from.y += 0.022;
      from.z += side * 0.022;
      to.y += 0.025;
      addBar(roofGroup, from, to, 0.04, 0.04, slateLight, false);
    }
    for (const v of [0.24, 0.45, 0.65, 0.84]) {
      for (let k = 0; k < 4; k++) {
        const a = slopePoint(k / 4, v, side);
        const b = slopePoint((k + 1) / 4, v, side);
        a.y += 0.028;
        b.y += 0.028;
        a.z += side * 0.018;
        b.z += side * 0.018;
        addBar(roofGroup, a, b, 0.03, 0.026, slateDark, false);
      }
    }
  }
  for (const side of [1, -1] as Array<1 | -1>) {
    for (const u of [0.24, 0.5, 0.76]) {
      const from = hipPoint(u, 0.04, side);
      const to = hipPoint(u, 0.8, side);
      from.y += 0.025;
      to.y += 0.025;
      addBar(roofGroup, from, to, 0.035, 0.035, slateLight, false);
    }
  }

  // Eave fascia (following the corner lift)
  for (const side of [1, -1] as Array<1 | -1>) {
    for (let i = 0; i < 6; i++) {
      const a = slopePoint(i / 6, 0, side);
      const b = slopePoint((i + 1) / 6, 0, side);
      a.z += side * 0.035;
      b.z += side * 0.035;
      addBar(roofGroup, a, b, 0.085, 0.07, slateDark);
    }
  }
  for (const side of [1, -1] as Array<1 | -1>) {
    for (let i = 0; i < 4; i++) {
      const a = hipPoint(i / 4, 0, side);
      const b = hipPoint((i + 1) / 4, 0, side);
      a.x += side * 0.035;
      b.x += side * 0.035;
      addBar(roofGroup, a, b, 0.085, 0.07, slateDark);
    }
  }
  // Upturned corner horn tiles
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const horn = addBox(roofGroup, 0.16, 0.075, 0.16, slateDark, sx * (ex + 0.05), eaveY + eaveLift(1) + 0.09, sz * (ez + 0.05));
      horn.rotation.set(-sz * 0.3, 0, sx * 0.32);
    }
  }

  // Gable ends (irimoya)
  const gBaseY = eaveY + 0.4;
  const gHalfZ = 0.37;
  for (const side of [1, -1] as Array<1 | -1>) {
    const gx = side * (rx + 0.018);
    const triGeo = new THREE.BufferGeometry();
    triGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [gx, gBaseY, -gHalfZ, gx, gBaseY, gHalfZ, gx, ridgeY - 0.035, 0],
        3,
      ),
    );
    triGeo.computeVertexNormals();
    const tri = new THREE.Mesh(triGeo, mat(0xe9d6b6, 0.9, { side: THREE.DoubleSide }));
    tri.castShadow = true;
    roofGroup.add(tri);
    // Bargeboards
    addBar(roofGroup, new THREE.Vector3(gx + side * 0.025, gBaseY - 0.01, -gHalfZ - 0.04), new THREE.Vector3(gx + side * 0.025, ridgeY + 0.01, 0), 0.075, 0.085, red);
    addBar(roofGroup, new THREE.Vector3(gx + side * 0.025, gBaseY - 0.01, gHalfZ + 0.04), new THREE.Vector3(gx + side * 0.025, ridgeY + 0.01, 0), 0.075, 0.085, red);
    addBox(roofGroup, 0.08, 0.075, gHalfZ * 2 + 0.16, redDark, gx + side * 0.02, gBaseY, 0);
    addBox(roofGroup, 0.06, ridgeY - gBaseY - 0.1, 0.065, redDark, gx + side * 0.02, (gBaseY + ridgeY) / 2, 0);
    // Gold gegyo ornament
    const orn = new THREE.Mesh(new THREE.DodecahedronGeometry(0.068, 0), gold);
    orn.position.set(gx + side * 0.055, gBaseY + 0.2, 0);
    orn.castShadow = true;
    roofGroup.add(orn);
    const orn2 = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.085, 5), gold);
    orn2.position.set(gx + side * 0.055, gBaseY + 0.12, 0);
    orn2.rotation.x = Math.PI;
    roofGroup.add(orn2);
  }

  // Ridge cap and end ornaments
  addBox(roofGroup, rx * 2 + 0.24, 0.1, 0.18, slateDark, 0, ridgeY + 0.05, 0);
  addBox(roofGroup, rx * 2 + 0.08, 0.045, 0.085, slateLight, 0, ridgeY + 0.122, 0);
  for (const s of [-1, 1]) {
    addBox(roofGroup, 0.17, 0.16, 0.25, slateDark, s * (rx + 0.12), ridgeY + 0.085, 0, 0, 0, s * 0.3);
    addBox(roofGroup, 0.075, 0.11, 0.13, slateLight, s * (rx + 0.19), ridgeY + 0.185, 0, 0, 0, s * 0.55);
  }

  // ---- Karahafu entrance canopy (front) ----
  const zE = roofCZ + ez + 0.02;
  const kCX = -0.14;
  const kHalfW = 0.46;
  const kFrontZ = zE + 0.27;
  const kBackZ = zE - 0.015;
  const kCurve = (xrel: number) => eaveY + 0.04 + 0.3 * Math.pow(Math.max(0, Math.cos((xrel / kHalfW) * Math.PI * 0.5)), 1.25);
  const kPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 8; i++) {
    const xrel = -kHalfW + (i / 8) * kHalfW * 2;
    kPts.push({ x: kCX + xrel, y: kCurve(xrel) });
  }
  const kCanopyVerts: number[] = [];
  const kCanopyCols: number[] = [];
  const kPalette = [0x605e75, 0x58566c, 0x67657c, 0x535167];
  for (let i = 0; i < 8; i++) {
    const p0 = kPts[i];
    const p1 = kPts[i + 1];
    const a = new THREE.Vector3(p0.x, p0.y, kFrontZ);
    const b = new THREE.Vector3(p1.x, p1.y, kFrontZ);
    const c = new THREE.Vector3(p1.x, p1.y + 0.16, kBackZ);
    const d = new THREE.Vector3(p0.x, p0.y + 0.16, kBackZ);
    const col = new THREE.Color(kPalette[i % kPalette.length]).multiplyScalar(0.94 + hash(i, 5) * 0.12);
    pushTri(kCanopyVerts, kCanopyCols, a, b, c, col);
    pushTri(kCanopyVerts, kCanopyCols, a, c, d, col);
    // Red curved bargeboard
    addBar(g, new THREE.Vector3(p0.x, p0.y - 0.025, kFrontZ + 0.035), new THREE.Vector3(p1.x, p1.y - 0.025, kFrontZ + 0.035), 0.085, 0.085, red);
    addBar(g, new THREE.Vector3(p0.x, p0.y + 0.04, kFrontZ + 0.05), new THREE.Vector3(p1.x, p1.y + 0.04, kFrontZ + 0.05), 0.055, 0.045, slateDark);
  }
  const kGeo = new THREE.BufferGeometry();
  kGeo.setAttribute('position', new THREE.Float32BufferAttribute(kCanopyVerts, 3));
  kGeo.setAttribute('color', new THREE.Float32BufferAttribute(kCanopyCols, 3));
  kGeo.computeVertexNormals();
  const kMesh = new THREE.Mesh(kGeo, vcolMat(0.86, { side: THREE.DoubleSide }));
  kMesh.castShadow = true;
  g.add(kMesh);
  // Cream infill under the arch
  const kInfillVerts: number[] = [];
  const kInfillCols: number[] = [];
  const infillBaseY = eaveY + 0.015;
  const infillZ = kBackZ + 0.075;
  const infillCol = new THREE.Color(0xe9d6b6);
  for (let i = 0; i < 8; i++) {
    const p0 = kPts[i];
    const p1 = kPts[i + 1];
    const apex = new THREE.Vector3(kCX, infillBaseY, infillZ);
    const a = new THREE.Vector3(p0.x, Math.max(infillBaseY, p0.y - 0.04), infillZ);
    const b = new THREE.Vector3(p1.x, Math.max(infillBaseY, p1.y - 0.04), infillZ);
    pushTri(kInfillVerts, kInfillCols, apex, b, a, infillCol);
  }
  const kInfillGeo = new THREE.BufferGeometry();
  kInfillGeo.setAttribute('position', new THREE.Float32BufferAttribute(kInfillVerts, 3));
  kInfillGeo.setAttribute('color', new THREE.Float32BufferAttribute(kInfillCols, 3));
  kInfillGeo.computeVertexNormals();
  const kInfill = new THREE.Mesh(kInfillGeo, vcolMat(0.9, { side: THREE.DoubleSide }));
  g.add(kInfill);
  addBox(g, kHalfW * 2 + 0.08, 0.075, 0.085, redDark, kCX, eaveY + 0.015, infillZ + 0.02);
  // Gold pendant under the karahafu apex
  const pend = new THREE.Mesh(new THREE.DodecahedronGeometry(0.072, 0), gold);
  pend.position.set(kCX, eaveY + 0.12, kFrontZ - 0.02);
  pend.castShadow = true;
  g.add(pend);
  const pendTip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.09, 5), gold);
  pendTip.position.set(kCX, eaveY + 0.04, kFrontZ - 0.02);
  pendTip.rotation.x = Math.PI;
  g.add(pendTip);
  // Small gold ornaments at canopy ends
  for (const s of [-1, 1]) {
    addBox(g, 0.07, 0.075, 0.06, gold, kCX + s * (kHalfW - 0.02), kCurve(s * kHalfW) + 0.01, kFrontZ - 0.02);
  }

  // Eave underside brackets & rafter-end dots
  for (let i = 0; i < 11; i++) {
    const u = (i + 0.5) / 11;
    const p = slopePoint(u, 0, 1);
    const dotMat = i % 2 === 0 ? gold : mat(0xf0e0b8, 0.8);
    addBox(g, 0.045, 0.045, 0.035, dotMat, p.x + roofCX, p.y - 0.045, p.z + roofCZ + 0.06, 0, 0, 0, false);
  }
  for (const bx of [-0.85, -0.45, 0.05, 0.55, 0.95]) {
    addBox(g, 0.075, 0.11, 0.26, redDark, bx, wallTop + 0.09, bodyF + 0.16);
    addBox(g, 0.055, 0.09, 0.2, red, bx, wallTop + 0.11, bodyF + 0.4);
  }
  for (const bz of [-0.45, 0.0, 0.35]) {
    addBox(g, 0.26, 0.11, 0.075, redDark, bodyR + 0.16, wallTop + 0.09, bz);
    addBox(g, 0.2, 0.09, 0.055, red, bodyR + 0.4, wallTop + 0.11, bz);
  }

  // ---- Hanging paper lanterns ----
  const lanternMat = mat(0xffe7ad, 0.62, { emissive: 0xffb44e, emissiveIntensity: 0.65 });
  glowMats.push(lanternMat);
  const lanternPos: Array<[number, number, number]> = [
    [-0.84, 1.5, 0.72],
    [1.02, 1.48, 0.66],
    [1.42, 1.64, -0.48],
  ];
  const capMat = mat(0x3d2e25, 0.86);
  for (const [lx, ly, lz] of lanternPos) {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.108, 8, 6), lanternMat);
    body.scale.set(1, 1.24, 1);
    body.position.set(lx, ly, lz);
    body.castShadow = true;
    g.add(body);
    lanterns.push(body);
    const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, 0.045, 8), capMat);
    capT.position.set(lx, ly + 0.14, lz);
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.052, 0.04, 8), capMat);
    capB.position.set(lx, ly - 0.14, lz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 4), capMat);
    cord.position.set(lx, ly + 0.25, lz);
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.006, 0.06, 4), capMat);
    tassel.position.set(lx, ly - 0.19, lz);
    g.add(capT, capB, cord, tassel);
  }

  return { group: g, glowMats, lanterns };
}

// ---------------------------------------------------------------------------
// Parasol, bench & tea set
// ---------------------------------------------------------------------------
function createParasolBench(): THREE.Group {
  const g = new THREE.Group();
  const red = mat(0xdd5c4d, 0.82, { side: THREE.DoubleSide });
  const redDark = mat(0xbf473b, 0.84);
  const redDeep = mat(0xa93e34, 0.86, { side: THREE.BackSide });
  const pole = mat(0x7a5a3f, 0.9);
  const wood = mat(0xbd8e61, 0.9);
  const woodLight = mat(0xca9b6d, 0.9);
  const woodDark = mat(0x916743, 0.92);

  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.25, 14, 1, true), red);
  canopy.position.y = 1.33;
  canopy.castShadow = true;
  const underside = new THREE.Mesh(new THREE.ConeGeometry(0.612, 0.245, 14, 1, true), redDeep);
  underside.position.y = 1.325;
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.06, 8), redDark);
  topCap.position.y = 1.47;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 6), redDark);
  tip.position.y = 1.54;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 1.36, 6), pole);
  shaft.position.set(0.03, 0.68, 0);
  shaft.rotation.z = -0.035;
  shaft.castShadow = true;
  g.add(canopy, underside, topCap, tip, shaft);
  // Ribs on the canopy
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const from = new THREE.Vector3(0.02, 1.455, 0);
    const to = new THREE.Vector3(Math.cos(a) * 0.6, 1.21, Math.sin(a) * 0.6);
    addBar(g, from, to, 0.016, 0.014, redDark, false);
  }

  const bench = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    addBox(bench, 0.74, 0.04, 0.072, i % 2 ? wood : woodLight, 0, 0.25, -0.13 + i * 0.087);
  }
  for (const s of [-1, 1]) {
    addBox(bench, 0.065, 0.25, 0.31, woodDark, s * 0.29, 0.125, 0);
    addBox(bench, 0.06, 0.06, 0.38, woodDark, s * 0.29, 0.22, 0);
    addBox(bench, 0.065, 0.05, 0.33, wood, s * 0.29, 0.035, 0);
  }
  // Tea tray + pot + cups
  addBox(bench, 0.2, 0.022, 0.14, woodDark, 0.08, 0.281, 0.0);
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.046, 7, 6), mat(0xf1ede3, 0.65));
  pot.scale.set(1, 0.85, 1);
  pot.position.set(0.1, 0.325, 0.0);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), mat(0xf1ede3, 0.65));
  lid.position.set(0.1, 0.366, 0.0);
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 5), mat(0xf1ede3, 0.65));
  spout.position.set(0.148, 0.335, 0.0);
  spout.rotation.z = -0.9;
  bench.add(pot, lid, spout);
  for (const cx of [-0.015, 0.045]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.036, 7), mat(0xf1ede3, 0.65));
    cup.position.set(cx, 0.305, 0.035);
    bench.add(cup);
  }
  bench.position.set(-0.24, 0, 0.22);
  bench.rotation.y = -0.28;
  g.add(bench);
  return g;
}

// ---------------------------------------------------------------------------
// Koi fish
// ---------------------------------------------------------------------------
function createKoi(bodyColor: number, patchColor: number, size = 1): { group: THREE.Group; tail: THREE.Mesh } {
  const g = new THREE.Group();
  const bodyMat = mat(bodyColor, 0.6);
  const patchMat = mat(patchColor, 0.6);
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), bodyMat);
  body.scale.set(0.6, 0.4, 1.75);
  const patch1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.064, 0), patchMat);
  patch1.scale.set(0.72, 0.52, 1.05);
  patch1.position.set(0.015, 0.036, 0.035);
  const patch2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), patchMat);
  patch2.scale.set(0.72, 0.52, 1.0);
  patch2.position.set(-0.022, 0.03, -0.085);
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), patchMat);
  head.scale.set(0.9, 0.6, 0.9);
  head.position.set(0, 0.012, 0.135);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.17, 4), bodyMat);
  tail.rotation.x = -Math.PI / 2;
  tail.scale.set(1, 1, 0.24);
  tail.position.set(0, 0, -0.245);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.1, 3), bodyMat);
    fin.scale.set(1, 1, 0.3);
    fin.position.set(s * 0.075, -0.01, 0.04);
    fin.rotation.z = s * 1.25;
    fin.rotation.y = s * 0.4;
    g.add(fin);
  }
  g.add(body, patch1, patch2, head, tail);
  g.scale.setScalar(size);
  return { group: g, tail };
}

// ---------------------------------------------------------------------------
// Lotus flower & lily pad
// ---------------------------------------------------------------------------
function createLotus(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const petalOuter = mat(0xf2a5b9, 0.82);
  const petalMid = mat(0xf8bfcd, 0.82);
  const petalInner = mat(0xfcd8e1, 0.82);
  const center = mat(0xf3cd68, 0.74);
  for (let ring = 0; ring < 3; ring++) {
    const count = ring === 0 ? 8 : ring === 1 ? 7 : 5;
    const len = ring === 0 ? 0.155 : ring === 1 ? 0.135 : 0.105;
    const tilt = ring === 0 ? 1.18 : ring === 1 ? 0.9 : 0.55;
    const pm = ring === 0 ? petalOuter : ring === 1 ? petalMid : petalInner;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.45;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(0.046, len, 4), pm);
      petal.scale.set(1, 1, 0.45);
      petal.position.set(Math.cos(a) * 0.055, 0.05 + ring * 0.018, Math.sin(a) * 0.055);
      petal.rotation.set(Math.sin(a) * tilt, -a, -Math.cos(a) * tilt);
      petal.castShadow = true;
      g.add(petal);
    }
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), center);
  core.position.y = 0.075;
  g.add(core);
  g.scale.setScalar(scale);
  return g;
}

function createLilyPad(radius: number, notchAngle: number, color: number): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radius, radius, 0.018, 9, 1, false, notchAngle, Math.PI * 2 - 0.5);
  const m = new THREE.Mesh(geo, mat(color, 0.88));
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------------------
// Waterfall canvas texture
// ---------------------------------------------------------------------------
function createWaterfallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, '#5aa9b8');
    grad.addColorStop(0.26, '#84c9d2');
    grad.addColorStop(0.52, '#bde6e8');
    grad.addColorStop(0.76, '#86c8d1');
    grad.addColorStop(1, '#4e9fae');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (let i = 0; i < 9; i++) {
      const x = 4 + hash(i, 3) * 56;
      const y = hash(i, 5) * 128;
      const h = 18 + hash(i, 7) * 36;
      const w = 2 + hash(i, 9) * 3;
      ctx.fillRect(x, y, w, h);
      ctx.fillRect(x, y - 128, w, h);
    }
    ctx.fillStyle = 'rgba(190,236,242,0.62)';
    for (let i = 0; i < 8; i++) {
      const x = 2 + hash(i, 11) * 58;
      const y = hash(i, 13) * 128;
      ctx.fillRect(x, y, 2, 28);
      ctx.fillRect(x, y - 128, 2, 28);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export function SakuraShrineDiorama({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: SakuraShrineDioramaProps) {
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
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xeef1f5);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xeef1f5, 0.0035);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.22;
    pmrem.dispose();

    // Camera calibrated to the reference framing
    const camera = new THREE.PerspectiveCamera(22, (container.clientWidth || 800) / (container.clientHeight || 560), 0.1, 180);
    const defaultTarget = new THREE.Vector3(0, 0.32, 0);
    const camElev = THREE.MathUtils.degToRad(26.71);
    const camDist = 25.72;
    const camDir = new THREE.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2).multiplyScalar(Math.cos(camElev) * camDist);
    camDir.y = Math.sin(camElev) * camDist;
    const defaultCamPos = defaultTarget.clone().add(camDir);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.copy(defaultTarget);
    controls.minDistance = 9;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    const hemi = new THREE.HemisphereLight(0xf2f5fb, 0x6f7a5c, 0.78);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.85);
    sun.position.set(-8, 15, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    sun.shadow.camera.left = -6.8;
    sun.shadow.camera.right = 6.8;
    sun.shadow.camera.top = 6.8;
    sun.shadow.camera.bottom = -6.8;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 40;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xd9e6f7, 0.28);
    fill.position.set(9, 8, -7);
    scene.add(fill);
    const warmLight = new THREE.PointLight(0xffbe6a, 0.15, 8, 2);
    warmLight.position.set(0.4, 1.7, -1.5);
    scene.add(warmLight);

    // Soft studio contact shadow
    const sCanvas = document.createElement('canvas');
    sCanvas.width = sCanvas.height = 256;
    const sctx = sCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 20, 128, 128, 126);
      grad.addColorStop(0, 'rgba(70,76,86,0.26)');
      grad.addColorStop(0.55, 'rgba(70,76,86,0.1)');
      grad.addColorStop(1, 'rgba(70,76,86,0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = new THREE.CanvasTexture(sCanvas);
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 13.5),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.62 }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0.2, BOTTOM_Y - 0.08, 0.2);
    shadowDisc.visible = false;

    // -----------------------------------------------------------------------
    // Island terrain: grass top (polar grid) + cutaway strata side
    // -----------------------------------------------------------------------
    const SEG = 96;
    const RINGS = 16;
    const buildGrass = () => {
      const verts: number[] = [];
      const cols: number[] = [];
      const greens = [0xa1b654, 0xa9bc5b, 0x9bb04d, 0xa4b756, 0x9fb34f, 0xacbf60];
      const bankCols = [0xa6885f, 0x987c56, 0xb09166, 0x8d7350];
      const pt = (ring: number, seg: number) => {
        const theta = (seg / SEG) * Math.PI * 2;
        const rr = (ring / RINGS) * islandRadius(theta);
        const x = Math.cos(theta) * rr;
        const z = Math.sin(theta) * rr;
        return new THREE.Vector3(x, terrainHeight(x, z), z);
      };
      const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, idx: number) => {
        const ab = new THREE.Vector3().subVectors(b, a);
        const ac = new THREE.Vector3().subVectors(c, a);
        const n = new THREE.Vector3().crossVectors(ab, ac);
        let p1 = b;
        let p2 = c;
        if (n.y < 0) {
          p1 = c;
          p2 = b;
        }
        const cx = (a.x + p1.x + p2.x) / 3;
        const cz = (a.z + p1.z + p2.z) / 3;
        const cy = (a.y + p1.y + p2.y) / 3;
        const f = pondField(cx, cz);
        let col: THREE.Color;
        if (f > -0.085 && f < 0.03) {
          col = new THREE.Color(bankCols[Math.floor(hash(idx, 3) * bankCols.length)]);
        } else if (f >= 0.03) {
          col = new THREE.Color(hash(idx, 4) > 0.5 ? 0x2f555b : 0x294c53);
        } else {
          col = new THREE.Color(greens[Math.floor(hash(idx, 1, Math.floor(cx * 1.7 + cz * 0.9)) * greens.length)]);
          const shade = 0.96 + (hash(idx, 2) - 0.5) * 0.06 + Math.min(0.06, Math.max(-0.03, cy * 0.12));
          col.multiplyScalar(shade);
        }
        verts.push(a.x, a.y, a.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
      };
      let idx = 0;
      for (let s = 0; s < SEG; s++) {
        const c0 = new THREE.Vector3(0, terrainHeight(0, 0), 0);
        pushTri(c0, pt(1, s), pt(1, s + 1), idx++);
        for (let r = 1; r < RINGS; r++) {
          const a = pt(r, s);
          const b = pt(r, s + 1);
          const c = pt(r + 1, s + 1);
          const d = pt(r + 1, s);
          pushTri(a, d, c, idx++);
          pushTri(a, c, b, idx++);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, vcolMat(0.95));
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      return mesh;
    };
    scene.add(buildGrass());

    const buildCutaway = () => {
      const N = 44;
      const bands: Array<{ y0: number; y1: number; cols: number[]; inset: number; inset1: number }> = [
        { y0: -0.012, y1: -0.155, cols: [0x8ba255, 0x82994e, 0x94aa5a, 0x7c924a], inset: 0, inset1: 0.008 },
        { y0: -0.155, y1: -0.27, cols: [0xa67e61, 0x997259, 0xaf886a, 0x8f6b52], inset: 0.008, inset1: 0.03 },
        { y0: -0.27, y1: -0.38, cols: [0x7e5d46, 0x72533e, 0x88664e, 0x694c39], inset: 0.03, inset1: 0.07 },
        { y0: -0.38, y1: -0.54, cols: [0x9a958a, 0x8d897f, 0xa49e92, 0x838077], inset: 0.07, inset1: 0.12 },
        { y0: -0.54, y1: -0.72, cols: [0x7c7b76, 0x71706c, 0x86847e, 0x696864], inset: 0.12, inset1: 0.19 },
        { y0: -0.72, y1: -0.88, cols: [0x6a6964, 0x605f5b, 0x73716c, 0x595854], inset: 0.19, inset1: 0.28 },
        { y0: -0.88, y1: BOTTOM_Y, cols: [0x615f5b, 0x575653, 0x6a6863, 0x504f4c], inset: 0.28, inset1: 0.44 },
      ];
      const verts: number[] = [];
      const cols: number[] = [];
      const ringPoint = (i: number, y: number, inset: number) => {
        const theta = ((i % N) / N) * Math.PI * 2;
        const depth = Math.min(1, -y / 1.0);
        const jitter = 1 + (hash(i, Math.round(y * 100)) - 0.5) * (0.025 + depth * 0.07);
        // Pull the front-left / front-right shoulders of the base inward so the
        // underside reads as a chunky faceted prow rather than a flat disc.
        const prow = 1 - 0.1 * depth * (1 - Math.cos(4 * (theta - Math.PI / 4))) * 0.5;
        const rr = islandRadius(theta) * jitter * prow - inset;
        const yy = y + (hash(i, Math.round(y * 50), 3) - 0.5) * (0.02 + depth * 0.07);
        return new THREE.Vector3(Math.cos(theta) * rr, yy, Math.sin(theta) * rr);
      };
      for (let b = 0; b < bands.length; b++) {
        const band = bands[b];
        for (let i = 0; i < N; i++) {
          const a0 = ringPoint(i, band.y0, band.inset);
          const a1 = ringPoint(i + 1, band.y0, band.inset);
          const b0 = ringPoint(i, band.y1, band.inset1);
          const b1 = ringPoint(i + 1, band.y1, band.inset1);
          const c1 = new THREE.Color(band.cols[Math.floor(hash(i, b, 1) * band.cols.length)]).multiplyScalar(0.93 + hash(i, b, 2) * 0.14);
          const c2 = new THREE.Color(band.cols[Math.floor(hash(i, b, 4) * band.cols.length)]).multiplyScalar(0.92 + hash(i, b, 5) * 0.14);
          verts.push(a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, b1.x, b1.y, b1.z);
          for (let k = 0; k < 3; k++) cols.push(c1.r, c1.g, c1.b);
          verts.push(a0.x, a0.y, a0.z, b1.x, b1.y, b1.z, a1.x, a1.y, a1.z);
          for (let k = 0; k < 3; k++) cols.push(c2.r, c2.g, c2.b);
        }
      }
      const bottomCenter = new THREE.Vector3(0, BOTTOM_Y - 0.04, 0);
      for (let i = 0; i < N; i++) {
        const p0 = ringPoint(i, BOTTOM_Y, 0.44);
        const p1 = ringPoint(i + 1, BOTTOM_Y, 0.44);
        const c1 = new THREE.Color(hash(i, 3) > 0.5 ? 0x55534f : 0x4b4a46);
        verts.push(bottomCenter.x, bottomCenter.y, bottomCenter.z, p1.x, p1.y, p1.z, p0.x, p0.y, p0.z);
        for (let k = 0; k < 3; k++) cols.push(c1.r, c1.g, c1.b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, vcolMat(0.95, { side: THREE.DoubleSide }));
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      return mesh;
    };
    scene.add(buildCutaway());

    // -----------------------------------------------------------------------
    // Water surface (faceted cells clipped by pond field)
    // -----------------------------------------------------------------------
    const buildWater = () => {
      const step = 0.075;
      const verts: number[] = [];
      const cols: number[] = [];
      const cDeep = new THREE.Color(0x26505a);
      const cMid = new THREE.Color(0x386d77);
      const cShallow = new THREE.Color(0x5d9391);
      const cEdge = new THREE.Color(0x7eaaa2);
      const tmp = new THREE.Color();
      const colorFor = (f: number, n: number) => {
        if (f < 0.12) tmp.copy(cEdge).lerp(cShallow, Math.min(1, Math.max(0, f / 0.12)) * 0.8 + n * 0.2);
        else if (f < 0.4) tmp.copy(cShallow).lerp(cMid, ((f - 0.12) / 0.28) * 0.85 + n * 0.15);
        else tmp.copy(cMid).lerp(cDeep, Math.min(1, ((f - 0.4) / 0.45) * 0.9 + n * 0.1));
        return tmp.clone().multiplyScalar(0.975 + n * 0.04);
      };
      const pushV = (vx: number, vz: number, n: number) => {
        const c = colorFor(pondField(vx, vz), n);
        verts.push(vx, WATER_Y, vz);
        cols.push(c.r, c.g, c.b);
      };
      let idx = 0;
      for (let x = -4.4; x < 4.4; x += step) {
        for (let z = -4.4; z < 4.4; z += step) {
          const f00 = pondField(x, z);
          const f10 = pondField(x + step, z);
          const f11 = pondField(x + step, z + step);
          const f01 = pondField(x, z + step);
          if (f00 < 0.02 || f10 < 0.02 || f11 < 0.02 || f01 < 0.02) continue;
          const n1 = hash(idx++, 7);
          const n2 = hash(idx++, 9);
          pushV(x, z, n1);
          pushV(x, z + step, n1);
          pushV(x + step, z, n1);
          pushV(x + step, z, n2);
          pushV(x, z + step, n2);
          pushV(x + step, z + step, n2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, vcolMat(0.24, { side: THREE.DoubleSide, metalness: 0.05 }));
    };
    const waterMesh = buildWater();
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    // -----------------------------------------------------------------------
    // Rock mountain with two-tier waterfall
    // -----------------------------------------------------------------------
    const boulders: Array<[number, number, number, number, boolean?]> = [
      [-2.95, 2.0, 0.05, 0.56, true],
      [-2.5, 1.92, -0.46, 0.5, true],
      [-3.22, 1.6, 0.36, 0.42, true],
      [-2.15, 1.68, -0.52, 0.44, true],
      [-2.55, 1.32, -0.12, 0.46, true],
      [-2.9, 1.05, 0.72, 0.44, true],
      [-1.85, 1.3, -0.5, 0.42, true],
      [-1.45, 0.92, -0.46, 0.38, true],
      [-1.62, 0.42, -0.12, 0.4, true],
      [-2.92, 0.42, 0.96, 0.42, true],
      [-2.52, 0.3, 0.56, 0.42, true],
      [-2.2, 0.72, 0.02, 0.36, true],
      [-2.72, 0.66, 0.4, 0.36, true],
      [-2.38, 0.14, 0.74, 0.3, true],
      [-2.78, 0.06, 0.42, 0.3, true],
      [-1.32, 0.34, 0.1, 0.34, true],
      [-2.0, 1.98, 0.18, 0.4, true],
    ];
    for (let i = 0; i < boulders.length; i++) {
      const [bx, by, bz, br, moss] = boulders[i];
      const b = createBoulder(br, 11 + i * 3.7, moss !== false, 0.95, 'mountain');
      b.position.set(bx, by, bz);
      b.rotation.y = hash(i, 5) * Math.PI * 2;
      scene.add(b);
    }

    const wfTex = createWaterfallTexture();
    const wfMat = new THREE.MeshStandardMaterial({
      map: wfTex,
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.05,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      emissive: 0x2e8fa3,
      emissiveIntensity: 0.22,
    });
    const makeFall = (top: THREE.Vector3, bottom: THREE.Vector3, wTop: number, wBot: number, bulge: number) => {
      const cols = 2;
      const rows = 7;
      const verts: number[] = [];
      const uvs: number[] = [];
      const idx: number[] = [];
      const hx = Math.SQRT1_2;
      const hz = -Math.SQRT1_2;
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const w = wTop + (wBot - wTop) * v;
          const curve = Math.sin(v * Math.PI) * bulge + (u - 0.5) * (u - 0.5) * 0.1;
          const x = top.x + (bottom.x - top.x) * v + (u - 0.5) * w * hx + curve * hx;
          const y = top.y + (bottom.y - top.y) * v;
          const z = top.z + (bottom.z - top.z) * v + (u - 0.5) * w * hz + curve * hz;
          verts.push(x, y, z);
          uvs.push(u, 1 - v);
        }
      }
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const a = r * (cols + 1) + c;
          const b = a + 1;
          const d = a + cols + 1;
          const e = d + 1;
          idx.push(a, d, b, b, d, e);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, wfMat);
    };
    const upperFall = makeFall(new THREE.Vector3(-2.78, 1.58, -0.3), new THREE.Vector3(-2.62, 1.0, -0.22), 0.34, 0.44, 0.07);
    const lowerFall = makeFall(new THREE.Vector3(-2.36, 0.92, -0.17), new THREE.Vector3(-2.04, 0.05, -0.16), 0.4, 0.58, 0.11);
    scene.add(upperFall, lowerFall);

    const poolMat = mat(0x8fd3dc, 0.25, { emissive: 0x2c8a9c, emissiveIntensity: 0.18 });
    const topPool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 9), poolMat);
    topPool.scale.set(1.4, 1, 0.85);
    topPool.position.set(-2.8, 1.6, -0.31);
    const midPool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.05, 9), poolMat);
    midPool.scale.set(1.3, 1, 0.85);
    midPool.position.set(-2.64, 0.96, -0.24);
    scene.add(topPool, midPool);

    const foamMat = mat(0xe9f7f8, 0.5, { transparent: true, opacity: 0.9 });
    const foamBlobs: Array<{ mesh: THREE.Mesh; phase: number }> = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11 + hash(i, 4) * 0.06, 0), foamMat);
      const bx = -2.02 + Math.cos(a) * 0.28;
      const bz = -0.17 + Math.sin(a) * 0.22;
      m.position.set(bx, WATER_Y + 0.07, bz);
      m.scale.set(1.35, 0.68, 1.2);
      scene.add(m);
      foamBlobs.push({ mesh: m, phase: i * 1.1 });
    }
    const midFoam = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), foamMat);
    midFoam.position.set(-2.63, 0.99, -0.23);
    midFoam.scale.set(1.4, 0.55, 0.9);
    scene.add(midFoam);

    const rippleRings: Array<{ mesh: THREE.Mesh; phase: number; maxR: number }> = [];
    const rippleSpecs: Array<[number, number, number]> = [
      [-2.02, -0.16, 0.46],
      [-1.55, 0.5, 0.34],
      [1.15, 0.55, 0.38],
      [1.75, -0.35, 0.34],
      [1.7, 0.9, 0.3],
    ];
    rippleSpecs.forEach(([rx, rz, maxR], i) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.86, 1.0, 20),
        new THREE.MeshBasicMaterial({ color: 0xe6f7f7, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(rx, WATER_Y + 0.012, rz);
      scene.add(ring);
      rippleRings.push({ mesh: ring, phase: i * 0.23, maxR });
    });

    // -----------------------------------------------------------------------
    // Lily pads, lotus flowers, koi
    // -----------------------------------------------------------------------
    const pads: Array<{ mesh: THREE.Mesh; phase: number; baseY: number }> = [];
    const padSpecs: Array<[number, number, number, number]> = [
      [-1.95, 0.55, 0.2, 0x6f9d54],
      [-1.55, 0.98, 0.17, 0x7aa85c],
      [-1.28, 0.56, 0.16, 0x6a9852],
      [-1.9, 1.02, 0.15, 0x7eab60],
      [1.25, -0.35, 0.2, 0x74a259],
      [1.92, -0.2, 0.18, 0x6d9a55],
      [2.15, 0.55, 0.17, 0x7ba95e],
      [1.05, 0.75, 0.16, 0x6b9953],
      [1.7, 1.15, 0.15, 0x79a75c],
      [1.15, 0.05, 0.15, 0x6e9c55],
      [1.05, 1.22, 0.14, 0x7aa85c],
    ];
    padSpecs.forEach(([px, pz, pr, pc], i) => {
      const pad = createLilyPad(pr, hash(i, 3) * Math.PI * 2, pc);
      pad.position.set(px, WATER_Y + 0.035, pz);
      scene.add(pad);
      pads.push({ mesh: pad, phase: i * 1.3, baseY: WATER_Y + 0.035 });
    });
    const lotuses: Array<{ group: THREE.Group; phase: number }> = [];
    const lotusSpecs: Array<[number, number, number]> = [
      [-1.79, 0.71, 0.92],
      [1.55, -0.6, 1.0],
      [1.47, 0.95, 0.95],
    ];
    lotusSpecs.forEach(([lx, lz, ls], i) => {
      const l = createLotus(ls);
      l.position.set(lx, WATER_Y + 0.06, lz);
      scene.add(l);
      lotuses.push({ group: l, phase: i * 1.7 });
    });

    const kois: Array<{ group: THREE.Group; tail: THREE.Mesh; cx: number; cz: number; rx: number; rz: number; phase: number; dir: number; speed: number }> = [];
    const koiSpecs: Array<[number, number, number, number, number, number, number, number, number, number]> = [
      [1.42, 0.08, 0.72, 0.62, 0.4, 1, 0.42, 0xf8f3e8, 0xe8682c, 1.25],
      [1.42, 0.08, 0.52, 0.45, 2.3, -1, 0.5, 0xf8f3e8, 0xd94e26, 1.1],
      [1.42, 0.08, 0.82, 0.32, 4.1, 1, 0.36, 0xf08a3a, 0xf9f4ea, 1.2],
      [1.42, 0.08, 0.4, 0.75, 5.4, 1, 0.55, 0xf8f3e8, 0xef7b32, 1.0],
      [-1.45, 0.62, 0.42, 0.3, 1.2, 1, 0.42, 0xf8f3e8, 0xe8682c, 1.05],
    ];
    for (const [cx, cz, rx, rz, phase, dir, spd, bodyCol, patchCol, size] of koiSpecs) {
      const k = createKoi(bodyCol, patchCol, size);
      scene.add(k.group);
      kois.push({ group: k.group, tail: k.tail, cx, cz, rx, rz, phase, dir, speed: spd });
    }

    // -----------------------------------------------------------------------
    // Bridge, torii, stone lanterns, stepping stones
    // -----------------------------------------------------------------------
    const bridge = createBridge(2.34, 0.6, 0.7);
    bridge.position.set(0.28, 0.02, 0.455);
    bridge.rotation.y = -0.043;
    scene.add(bridge);

    const torii = createTorii();
    torii.position.set(0.6, terrainHeight(0.6, 3.42) - 0.01, 3.42);
    torii.rotation.y = 0.2;
    scene.add(torii);

    const lanternMats: THREE.MeshStandardMaterial[] = [];
    const lanternPositions: Array<[number, number, number, number]> = [
      [-0.3, 3.58, 0.72, 0.4],
      [1.58, 3.3, 0.78, -0.3],
      [2.13, -2.02, 0.74, 0.2],
    ];
    for (const [lx, lz, ls, ry] of lanternPositions) {
      const l = createStoneLantern(ls);
      l.group.position.set(lx, terrainHeight(lx, lz) - 0.01, lz);
      l.group.rotation.y = ry;
      scene.add(l.group);
      lanternMats.push(l.windowMat);
    }

    const stoneSpecs: Array<[number, number, number, number]> = [
      [0.17, 1.97, 0.32, 0.24],
      [0.53, 1.93, 0.28, 0.22],
      [0.33, 2.34, 0.3, 0.24],
      [0.66, 2.2, 0.27, 0.22],
      [0.5, 2.64, 0.31, 0.24],
      [0.8, 2.5, 0.26, 0.21],
      [0.64, 2.94, 0.3, 0.24],
      [0.57, 3.24, 0.32, 0.25],
      [0.51, 3.54, 0.3, 0.24],
      [0.33, 3.82, 0.32, 0.25],
      [0.63, 3.81, 0.28, 0.23],
      [0.97, 3.76, 0.27, 0.22],
      [1.01, 3.39, 0.28, 0.23],
      [0.96, 2.99, 0.3, 0.24],
    ];
    const stoneCols = [0x9aa3a6, 0x8e979b, 0xa6aeb1, 0x879094];
    stoneSpecs.forEach(([sx, sz, sw, sd], i) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.055, sd), mat(stoneCols[i % stoneCols.length], 0.93));
      slab.position.set(sx, terrainHeight(sx, sz) + 0.02, sz);
      slab.rotation.y = hash(i, 2) * 1.2 - 0.6;
      slab.receiveShadow = true;
      slab.castShadow = true;
      scene.add(slab);
    });

    // -----------------------------------------------------------------------
    // Shrine
    // -----------------------------------------------------------------------
    const shrine = createShrine();
    shrine.group.position.set(0.076, 0, -2.519);
    shrine.group.rotation.y = 0.171;
    scene.add(shrine.group);

    // -----------------------------------------------------------------------
    // Sakura trees
    // -----------------------------------------------------------------------
    const treeSpecs: SakuraSpec[] = [
      {
        x: -2.66,
        z: 1.76,
        seed: 3.1,
        trunk: [
          [0, 0, 0],
          [0.02, 0.48, 0.24],
          [0.16, 0.93, 0.49],
          [0.24, 1.18, 0.62],
        ],
        blobs: [
          [-0.48, 1.68, 0.43, 0.46],
          [-0.35, 1.83, 0.09, 0.42],
          [0.3, 1.63, 0.01, 0.4],
          [-0.32, 1.48, 0.99, 0.34],
          [0.43, 1.43, 0.25, 0.3],
          [-0.14, 1.58, 0.52, 0.36],
        ],
      },
      {
        x: -2.75,
        z: -2.9,
        seed: 8.4,
        trunk: [
          [0, 0, 0],
          [0.39, 0.59, 0.26],
          [0.85, 1.04, 0.53],
          [1.15, 1.39, 0.75],
        ],
        blobs: [
          [0.95, 2.29, 0.92, 0.48],
          [1.68, 2.04, 0.89, 0.32],
          [1.0, 1.99, 1.66, 0.3],
          [1.27, 2.04, 1.38, 0.34],
          [1.37, 2.14, 0.97, 0.36],
          [1.76, 1.94, 0.64, 0.28],
        ],
      },
      {
        x: 2.5,
        z: -2.7,
        seed: 15.2,
        trunk: [
          [0, 0, 0],
          [0, 0.46, 0.1],
          [0.05, 0.86, 0.2],
          [0.12, 1.11, 0.3],
        ],
        blobs: [
          [-0.16, 1.46, 0.63, 0.42],
          [-0.21, 1.61, 0.17, 0.4],
          [0.34, 1.41, -0.03, 0.34],
          [0.81, 1.26, 0.16, 0.28],
          [0.27, 1.26, 0.55, 0.3],
          [0.35, 1.36, 0.29, 0.3],
        ],
      },
      {
        x: 1.45,
        z: -3.1,
        seed: 21.7,
        trunk: [
          [0, 0, 0],
          [0.05, 0.7, -0.05],
          [0.1, 1.4, 0],
          [0.15, 1.9, -0.05],
        ],
        blobs: [
          [-0.45, 2.5, -0.32, 0.38],
          [0.08, 2.4, -0.44, 0.3],
          [0.31, 2.35, 0.19, 0.3],
          [0.58, 2.3, -0.02, 0.26],
          [-0.32, 2.4, 0.23, 0.32],
          [0.38, 2.3, -0.48, 0.24],
        ],
      },
    ];
    for (const spec of treeSpecs) {
      const t = createSakuraTree(spec);
      t.position.set(spec.x, terrainHeight(spec.x, spec.z) - 0.03, spec.z);
      scene.add(t);
    }

    // -----------------------------------------------------------------------
    // Bamboo clusters
    // -----------------------------------------------------------------------
    const bambooClusters: Array<{ pos: [number, number]; specs: Array<[number, number, number, number, number, number]>; seed: number }> = [
      {
        pos: [-3.45, 0.85],
        seed: 2,
        specs: [
          [-0.16, 0.06, 2.15, 0.034, -0.08, 0.04],
          [0.06, 0.12, 2.45, 0.038, 0.12, 0.08],
          [0.2, -0.04, 1.95, 0.032, 0.18, -0.05],
          [-0.02, -0.12, 2.3, 0.036, -0.02, -0.1],
          [0.32, 0.14, 1.7, 0.03, 0.22, 0.1],
        ],
      },
      {
        pos: [-2.3, -1.2],
        seed: 7,
        specs: [
          [-0.22, 0.0, 2.15, 0.04, -0.22, 0.05],
          [-0.04, 0.1, 2.45, 0.044, -0.1, 0.1],
          [0.16, -0.03, 2.0, 0.036, 0.15, -0.03],
          [0.28, 0.12, 2.25, 0.04, 0.24, 0.08],
          [-0.32, -0.14, 1.75, 0.032, -0.28, -0.1],
        ],
      },
      {
        pos: [-1.78, -1.28],
        seed: 11,
        specs: [
          [0.0, 0.0, 1.3, 0.03, 0.06, 0.03],
          [0.14, 0.08, 1.5, 0.032, 0.14, 0.08],
          [-0.12, -0.05, 1.15, 0.028, -0.12, -0.04],
          [0.04, -0.14, 1.4, 0.03, 0.03, -0.12],
        ],
      },
      {
        pos: [-1.83, 3.31],
        seed: 16,
        specs: [
          [-0.12, 0.04, 1.45, 0.03, -0.08, 0.04],
          [0.05, 0.1, 1.68, 0.032, 0.1, 0.08],
          [0.18, -0.04, 1.25, 0.028, 0.16, -0.04],
          [-0.02, -0.12, 1.55, 0.03, -0.02, -0.1],
        ],
      },
      {
        pos: [3.5, -1.05],
        seed: 20,
        specs: [
          [-0.08, 0.0, 1.05, 0.028, -0.08, 0.03],
          [0.06, 0.07, 1.28, 0.03, 0.1, 0.06],
          [0.16, -0.05, 0.92, 0.026, 0.14, -0.04],
          [-0.02, -0.1, 1.15, 0.028, -0.02, -0.08],
        ],
      },
    ];
    for (const c of bambooClusters) {
      const g = createBambooCluster(c.specs, c.seed);
      g.position.set(c.pos[0], terrainHeight(c.pos[0], c.pos[1]) - 0.02, c.pos[1]);
      scene.add(g);
    }

    // -----------------------------------------------------------------------
    // Parasol + bench, scattered boulders, reeds, grass tufts
    // -----------------------------------------------------------------------
    const parasol = createParasolBench();
    parasol.position.set(3.72, terrainHeight(3.72, 0.18) - 0.02, 0.18);
    parasol.rotation.y = 0.15;
    parasol.scale.setScalar(0.9);
    scene.add(parasol);

    const pondRocks: Array<[number, number, number, boolean?]> = [
      [-1.37, 3.16, 0.34, true],
      [1.25, 1.69, 0.3, true],
      [3.07, 1.42, 0.32, true],
      [1.82, -0.89, 0.26, true],
      [3.45, -0.72, 0.24, true],
      [1.55, 1.42, 0.18, true],
      [-0.85, 1.45, 0.22, true],
      [2.55, -1.3, 0.24, true],
    ];
    pondRocks.forEach(([rx, rz, rr, moss], i) => {
      const b = createBoulder(rr, 31 + i * 2.9, moss !== false, 0.8);
      const ty = terrainHeight(rx, rz);
      b.position.set(rx, Math.max(ty, WATER_Y - 0.03) + rr * 0.34, rz);
      b.rotation.y = hash(i, 8) * Math.PI * 2;
      scene.add(b);
    });

    const reeds: THREE.Group[] = [];
    const reedSpecs: Array<[number, number, number]> = [
      [1.7, 1.08, 1.0],
      [1.45, -0.94, 1.05],
      [1.33, 1.33, 0.9],
      [2.37, 0.29, 0.85],
      [0.86, 1.02, 0.8],
    ];
    for (const [rx, rz, rs] of reedSpecs) {
      const rg = new THREE.Group();
      const stemMat = mat(0x6a9a3f, 0.88);
      const tipMat = mat(0x7b5636, 0.9);
      for (let i = 0; i < 4; i++) {
        const h = 0.55 + hash(i, rx) * 0.45;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, h, 4), stemMat);
        stem.position.set((hash(i, rz) - 0.5) * 0.18, h / 2, (hash(i, rx + 3) - 0.5) * 0.18);
        stem.rotation.z = (hash(i, 7) - 0.5) * 0.3;
        stem.rotation.x = (hash(i, 9) - 0.5) * 0.3;
        rg.add(stem);
        if (i % 2 === 0) {
          const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 5), tipMat);
          tip.position.copy(stem.position);
          tip.position.y = h + 0.02;
          rg.add(tip);
        }
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.4, 3), mat(0x7db84a, 0.88));
        blade.scale.set(1, 1, 0.3);
        blade.position.set(stem.position.x + 0.06, h * 0.7, stem.position.z + 0.04);
        blade.rotation.z = -0.7;
        rg.add(blade);
      }
      rg.position.set(rx, Math.max(terrainHeight(rx, rz), WATER_Y - 0.04) + 0.02, rz);
      rg.scale.setScalar(rs);
      scene.add(rg);
      reeds.push(rg);
    }

    // Grass tufts scattered over open land
    const tuftMats = [mat(0x7fa64a, 0.9), mat(0x8fb257, 0.9), mat(0x6f9942, 0.9)];
    const bladeGeo = new THREE.ConeGeometry(0.032, 0.22, 3);
    for (let i = 0; i < 120; i++) {
      const a = hash(i, 51) * Math.PI * 2;
      const rr = Math.sqrt(hash(i, 52)) * (ISLAND_R - 0.45);
      const tx = Math.cos(a) * rr;
      const tz = Math.sin(a) * rr;
      if (pondField(tx, tz) > -0.1) continue;
      // keep the shrine footprint clear
      const sdx = tx - 0.076;
      const sdz = tz + 2.519;
      const lx = sdx * Math.cos(0.171) - sdz * Math.sin(0.171);
      const lz = sdx * Math.sin(0.171) + sdz * Math.cos(0.171);
      if (Math.abs(lx) < 1.15 && lz > -1.1 && lz < 1.5) continue;
      const tg = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const blade = new THREE.Mesh(bladeGeo, tuftMats[(i + k) % 3]);
        blade.position.set((hash(k, tx) - 0.5) * 0.14, 0.1, (hash(k, tz + 5) - 0.5) * 0.14);
        blade.rotation.set((hash(k, 3) - 0.5) * 0.5, k * 1.3, (hash(k, 4) - 0.5) * 0.5);
        blade.scale.setScalar(0.75 + hash(i, k, 9) * 0.55);
        tg.add(blade);
      }
      tg.position.set(tx, terrainHeight(tx, tz), tz);
      scene.add(tg);
    }

    // -----------------------------------------------------------------------
    // Petals: scattered on ground/water + animated falling petals
    // -----------------------------------------------------------------------
    const petalGeo = new THREE.PlaneGeometry(0.085, 0.055);
    const petalMats = [
      mat(0xf9c9d6, 0.8, { side: THREE.DoubleSide }),
      mat(0xfcdde7, 0.8, { side: THREE.DoubleSide }),
      mat(0xf4b3c6, 0.8, { side: THREE.DoubleSide }),
    ];
    for (let i = 0; i < 170; i++) {
      const theta = hash(i, 1) * Math.PI * 2;
      const rr = Math.sqrt(hash(i, 2)) * (ISLAND_R - 0.35);
      const px = Math.cos(theta) * rr;
      const pz = Math.sin(theta) * rr;
      const f = pondField(px, pz);
      if (f > 0.05 && hash(i, 3) > 0.55) continue;
      const onWater = f > 0.05;
      const py = onWater ? WATER_Y + 0.022 : terrainHeight(px, pz) + 0.016;
      const petal = new THREE.Mesh(petalGeo, petalMats[i % 3]);
      petal.position.set(px, py, pz);
      petal.rotation.set(-Math.PI / 2 + (hash(i, 4) - 0.5) * 0.3, hash(i, 5) * Math.PI * 2, 0);
      scene.add(petal);
    }

    const fallingPetals: Array<{ mesh: THREE.Mesh; x: number; z: number; y: number; speed: number; phase: number; drift: number }> = [];
    for (let i = 0; i < 22; i++) {
      const petal = new THREE.Mesh(petalGeo, petalMats[i % 3]);
      const x = (hash(i, 11) - 0.5) * 7.6;
      const z = (hash(i, 13) - 0.5) * 7.6;
      scene.add(petal);
      fallingPetals.push({
        mesh: petal,
        x,
        z,
        y: hash(i, 15) * 4.2 + 0.3,
        speed: 0.22 + hash(i, 17) * 0.22,
        phase: hash(i, 19) * 6.28,
        drift: 0.25 + hash(i, 21) * 0.3,
      });
    }

    // -----------------------------------------------------------------------
    // Fireflies & rain
    // -----------------------------------------------------------------------
    const fireflyCount = 26;
    const fireflyPos = new Float32Array(fireflyCount * 3);
    const fireflySeed: Array<[number, number, number, number]> = [];
    for (let i = 0; i < fireflyCount; i++) {
      const a = hash(i, 31) * Math.PI * 2;
      const r = 1.0 + hash(i, 33) * 3.2;
      fireflySeed.push([Math.cos(a) * r, 0.3 + hash(i, 35) * 1.9, Math.sin(a) * r, hash(i, 37) * 6.28]);
      fireflyPos[i * 3] = Math.cos(a) * r;
      fireflyPos[i * 3 + 1] = 0.3 + hash(i, 35) * 1.9;
      fireflyPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
    const fireflyMat = new THREE.PointsMaterial({ color: 0xffe98a, size: 0.13, transparent: true, opacity: 0, depthWrite: false });
    const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
    scene.add(fireflies);

    const rainCount = 240;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (hash(i, 41) - 0.5) * 12;
      rainPos[i * 3 + 1] = hash(i, 43) * 9;
      rainPos[i * 3 + 2] = (hash(i, 45) - 0.5) * 12;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xc6dcea, size: 0.1, transparent: true, opacity: 0.72 }));
    rain.visible = false;
    scene.add(rain);

    // -----------------------------------------------------------------------
    // Resize + render loop (software-GL-safe fence-sync scheduling)
    // -----------------------------------------------------------------------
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
        isNight ? (stage === 'dark' ? 0x0b1224 : 0x141d33) : isRain ? 0xb3c1cd : stage === 'dark' ? 0x111827 : 0xeff1f5,
      );
      bgColor.copy(targetBg);
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgColor);
      shadowDisc.visible = !isNight && !isRain;

      sun.intensity = THREE.MathUtils.lerp(sun.intensity, isNight ? 0.16 : isRain ? 0.7 : 1.85, Math.min(1, dt * 8));
      hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isNight ? 0.16 : isRain ? 0.5 : 0.78, Math.min(1, dt * 8));
      fill.intensity = THREE.MathUtils.lerp(fill.intensity, isNight ? 0.08 : isRain ? 0.22 : 0.28, Math.min(1, dt * 8));
      scene.environmentIntensity = THREE.MathUtils.lerp(scene.environmentIntensity, isNight ? 0.05 : isRain ? 0.14 : 0.22, Math.min(1, dt * 8));
      warmLight.intensity = THREE.MathUtils.lerp(warmLight.intensity, isNight ? 1.5 : 0.12, Math.min(1, dt * 5));
      (waterMesh.material as THREE.MeshStandardMaterial).roughness = isRain ? 0.15 : 0.3;

      wfTex.offset.y -= dt * (isPlaying ? spd : 0) * 0.85;
      foamBlobs.forEach((f, i) => {
        const s = 1 + Math.sin(elapsed * 3.2 + f.phase) * 0.16;
        f.mesh.scale.set(1.35 * s, 0.68 * (2 - s), 1.2 * s);
        f.mesh.position.y = WATER_Y + 0.06 + Math.sin(elapsed * 4 + i) * 0.012;
      });
      midFoam.scale.y = 0.55 + Math.sin(elapsed * 4.4) * 0.08;

      for (const r of rippleRings) {
        const p = (r.phase + elapsed * 0.22) % 1;
        const s = 0.15 + p * r.maxR;
        r.mesh.scale.set(s, s, 1);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.42;
      }

      for (const p of pads) {
        p.mesh.position.y = p.baseY + Math.sin(elapsed * 1.7 + p.phase) * 0.008;
        p.mesh.rotation.y += dt * 0.05 * (isPlaying ? spd : 0);
      }
      for (const l of lotuses) {
        l.group.rotation.y = Math.sin(elapsed * 0.6 + l.phase) * 0.12;
        l.group.position.y = WATER_Y + 0.06 + Math.sin(elapsed * 1.8 + l.phase) * 0.006;
      }

      for (const k of kois) {
        const a = k.phase + elapsed * k.speed * k.dir;
        const x = k.cx + Math.cos(a) * k.rx;
        const z = k.cz + Math.sin(a) * k.rz;
        const tx = -Math.sin(a) * k.rx * k.dir;
        const tz = Math.cos(a) * k.rz * k.dir;
        k.group.position.set(x, WATER_Y + 0.04 + Math.sin(elapsed * 1.5 + k.phase) * 0.01, z);
        k.group.rotation.y = Math.atan2(tx, tz);
        k.tail.rotation.z = Math.sin(elapsed * 7 + k.phase) * 0.35;
        k.group.rotation.z = Math.sin(elapsed * 2.2 + k.phase) * 0.05;
      }

      for (const p of fallingPetals) {
        if (isPlaying) {
          p.y -= dt * spd * p.speed;
          if (p.y < 0.06) p.y = 3.9 + hash(p.x, p.z) * 0.8;
        }
        const swayX = Math.sin(elapsed * 0.8 + p.phase) * p.drift;
        const swayZ = Math.cos(elapsed * 0.65 + p.phase * 1.3) * p.drift * 0.7;
        p.mesh.position.set(p.x + swayX, p.y, p.z + swayZ);
        p.mesh.rotation.set(elapsed * 1.2 + p.phase, elapsed * 0.9 + p.phase * 2, elapsed * 0.7);
      }

      for (let i = 0; i < reeds.length; i++) {
        reeds[i].rotation.z = Math.sin(elapsed * 1.3 + i * 1.1) * 0.04;
      }

      shrine.glowMats.forEach((m, i) => {
        const target = i === 0 ? (isNight ? 1.4 : 0.22) : isNight ? 2.2 : 0.55;
        m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, target, Math.min(1, dt * 5));
      });
      for (const lm of lanternMats) {
        lm.emissiveIntensity = THREE.MathUtils.lerp(lm.emissiveIntensity, isNight ? 1.8 : 0, Math.min(1, dt * 5));
      }

      fireflyMat.opacity = THREE.MathUtils.lerp(fireflyMat.opacity, isNight ? 0.9 : 0, Math.min(1, dt * 4));
      if (isNight) {
        const attr = fireflyGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < fireflyCount; i++) {
          const [bx, by, bz, ph] = fireflySeed[i];
          attr.setXYZ(
            i,
            bx + Math.sin(elapsed * 0.6 + ph) * 0.45,
            by + Math.sin(elapsed * 0.9 + ph * 1.7) * 0.25,
            bz + Math.cos(elapsed * 0.5 + ph) * 0.45,
          );
        }
        attr.needsUpdate = true;
      }

      rain.visible = isRain;
      if (isRain) {
        const attr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let ry = attr.getY(i) - (isPlaying ? dt * spd * 9 : 0);
          if (ry < -1.5) ry = 9;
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
      wfTex.dispose();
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
      data-testid="canvas-sakura-shrine"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default SakuraShrineDiorama;


