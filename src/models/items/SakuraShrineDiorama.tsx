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
// Island layout & terrain heightfield
// ---------------------------------------------------------------------------
const ISLAND_R = 4.25;
const WATER_Y = -0.08;
const BOTTOM_Y = -1.55;

function islandRadius(theta: number): number {
  return (
    ISLAND_R +
    0.2 * Math.sin(theta * 3 + 0.5) +
    0.12 * Math.sin(theta * 5 + 1.4) +
    0.08 * Math.sin(theta * 7 + 2.2)
  );
}

// Signed "inside-ness" of the two koi ponds plus the channel under the bridge
function pondField(x: number, z: number): number {
  const ax = (x + 1.02) / 1.14;
  const az = (z - 1.02) / 0.9;
  const a = 1 - Math.sqrt(ax * ax + az * az) + 0.09 * Math.sin(x * 3.3 + z * 2.1);
  const bx = (x - 1.3) / 1.56;
  const bz = (z + 0.18) / 1.05;
  const b = 1 - Math.sqrt(bx * bx + bz * bz) + 0.08 * Math.sin(x * 2.7 - z * 3.1 + 1.2);
  const cx = (x - 0.14) / 0.4;
  const cz = (z + 0.12) / 1.18;
  const c = (1 - Math.sqrt(cx * cx + cz * cz)) * 0.92;
  return Math.max(a, b, c);
}

function landHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const dome = 0.17 * (1 - Math.min(1, r / ISLAND_R) ** 1.4);
  const rockMound = 0.42 * Math.exp(-((x + 1.95) ** 2 + (z - 0.1) ** 2) / 1.45);
  const shrineMound = 0.2 * Math.exp(-((x - 0.4) ** 2 + (z + 2.2) ** 2) / 1.4);
  const ripple = 0.045 * Math.sin(x * 1.6 + z * 0.9) + 0.03 * Math.sin(x * 2.3 - z * 1.7 + 1.0);
  return dome + rockMound + shrineMound + ripple;
}

function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const R = islandRadius(Math.atan2(z, x));
  const edge = smoothstep(R, R - 0.28, r);
  const land = landHeight(x, z) * edge;
  const f = pondField(x, z);
  const mask = smoothstep(0.0, 0.34, f);
  return land * (1 - mask) + (-0.52 - 0.14 * Math.min(1, f)) * mask;
}

// ---------------------------------------------------------------------------
// Faceted boulder with mossy top
// ---------------------------------------------------------------------------
function createBoulder(radius: number, seed: number, moss = true, heightScale = 0.9): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 0.84 + hash(x * 3.1 + seed, y * 3.3, z * 2.9) * 0.34;
    pos.setXYZ(i, x * k, y * k * heightScale, z * k);
  }
  const grey = [0x8c949a, 0x7a8288, 0x9ba3a8, 0x6b7379, 0x848c92];
  const mossCols = [0x7cab44, 0x8cbb4f, 0x6d9a3d];
  const colored = facetGeo(geo, (_cx, _cy, _cz, nx, ny, nz, idx) => {
    const up = ny * 0.92 + nz * 0.1 + nx * 0.05;
    if (moss && up > 0.46 && hash(idx, seed, 3) > 0.18) {
      return new THREE.Color(mossCols[Math.floor(hash(idx, seed, 5) * mossCols.length)]);
    }
    const base = grey[Math.floor(hash(idx, seed, 1) * grey.length)];
    const shade = 0.9 + Math.max(0, nx * 0.35 - nz * 0.2 + ny * 0.25) * 0.2;
    return new THREE.Color(base).multiplyScalar(shade);
  });
  geo.dispose();
  const mesh = new THREE.Mesh(colored, vcolMat(0.94));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Sakura tree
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
  const pinks = [0xef9db6, 0xf5b4c8, 0xe58aa5, 0xfac6d6, 0xea93ae];
  const colored = facetGeo(geo, (_cx, _cy, _cz, nx, ny, nz, idx) => {
    const base = pinks[Math.floor(hash(idx, seed, 2) * pinks.length)];
    const light = 0.92 + Math.max(0, nx * 0.3 - nz * 0.22 + ny * 0.36) * 0.22;
    return new THREE.Color(base).multiplyScalar(light);
  });
  geo.dispose();
  const m = new THREE.Mesh(colored, vcolMat(0.9));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

interface SakuraSpec {
  x: number;
  z: number;
  trunk: Array<[number, number, number]>;
  blobs: Array<[number, number, number, number]>;
  seed: number;
  scale?: number;
}

function createSakuraTree(spec: SakuraSpec): THREE.Group {
  const g = new THREE.Group();
  const bark = mat(0x6b4a38, 0.94);
  const barkDark = mat(0x54382b, 0.94);

  const pts = spec.trunk.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const radii = [0.16, 0.13, 0.1, 0.075];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const d = new THREE.Vector3().subVectors(b, a);
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(radii[i + 1] ?? 0.07, radii[i] ?? 0.1, d.length() * 1.06, 6),
      i === 0 ? bark : barkDark,
    );
    seg.position.copy(a).add(b).multiplyScalar(0.5);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    seg.castShadow = true;
    g.add(seg);
  }
  const rootBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.22, 6), bark);
  rootBase.position.set(pts[0].x, 0.08, pts[0].z);
  g.add(rootBase);

  const topPt = pts[pts.length - 1];
  for (let i = 0; i < spec.blobs.length; i++) {
    const [bx, by, bz, br] = spec.blobs[i];
    const target = new THREE.Vector3(bx, by, bz);
    const from = new THREE.Vector3(
      topPt.x + (bx - topPt.x) * 0.12,
      topPt.y - 0.25 - (i % 2) * 0.12,
      topPt.z + (bz - topPt.z) * 0.12,
    );
    const d = new THREE.Vector3().subVectors(target, from);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.075, d.length(), 5), barkDark);
    branch.position.copy(from).add(target).multiplyScalar(0.5);
    branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    branch.castShadow = true;
    g.add(branch);

    const blob = createBlossomBlob(br, spec.seed + i * 7.3);
    blob.position.set(bx, by, bz);
    g.add(blob);
    const puff = createBlossomBlob(br * 0.62, spec.seed + i * 3.1 + 40);
    puff.position.set(
      bx + (hash(i, spec.seed, 1) - 0.5) * br * 0.8,
      by + br * 0.34,
      bz + (hash(i, spec.seed, 2) - 0.5) * br * 0.7,
    );
    g.add(puff);
  }
  if (spec.scale) g.scale.setScalar(spec.scale);
  return g;
}

// ---------------------------------------------------------------------------
// Bamboo
// ---------------------------------------------------------------------------
function createBambooStalk(height: number, thickness: number, leanX: number, leanZ: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const stalkMat = mat(0x6fa544, 0.86);
  const nodeMat = mat(0x4f7f33, 0.9);
  const leafMats = [mat(0x7db84a, 0.85), mat(0x649c3c, 0.85)];
  const segs = Math.max(3, Math.round(height / 0.52));
  const segLen = height / segs;
  thickness *= 1.15;
  let px = 0;
  let pz = 0;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const cx = leanX * t * t;
    const cz = leanZ * t * t;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(thickness * (1 - t * 0.45), thickness * (1 - t * 0.4), segLen, 5),
      stalkMat,
    );
    seg.position.set(cx, segLen * (i + 0.5), cz);
    seg.rotation.z = -leanX * 0.12 * t;
    seg.rotation.x = leanZ * 0.12 * t;
    seg.castShadow = true;
    g.add(seg);
    const node = new THREE.Mesh(
      new THREE.CylinderGeometry(thickness * (1 - t * 0.4) + 0.012, thickness * (1 - t * 0.4) + 0.012, 0.035, 5),
      nodeMat,
    );
    node.position.set(cx, segLen * (i + 1), cz);
    g.add(node);
    px = cx;
    pz = cz;
    if (i >= Math.max(1, segs - 3)) {
      const leaves = 3 + Math.floor(hash(i, seed) * 2);
      for (let k = 0; k < leaves; k++) {
        const a = hash(i, k, seed) * Math.PI * 2;
        const leaf = new THREE.Mesh(
          new THREE.ConeGeometry(0.07, 0.44 + hash(i, k, seed + 2) * 0.18, 4),
          leafMats[(i + k) % 2],
        );
        leaf.scale.set(1, 1, 0.32);
        leaf.position.set(px + Math.cos(a) * 0.16, segLen * (i + 0.85), pz + Math.sin(a) * 0.16);
        leaf.rotation.set(Math.sin(a) * 1.15 + 0.35, -a, Math.cos(a) * 1.15);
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
  const red = mat(0xd94b2a, 0.72);
  const redDark = mat(0xbc3c1f, 0.75);
  const capMat = mat(0x3a3f47, 0.82);
  const black = mat(0x2b2f36, 0.86);
  const gold = mat(0xe0b24a, 0.42, { metalness: 0.45 });

  const halfW = 0.56;
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.092, 1.52, 8), red);
    pillar.position.set(s * halfW, 0.82, 0);
    pillar.rotation.z = s * 0.028;
    pillar.castShadow = true;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.2, 8), black);
    foot.position.set(s * (halfW - 0.012), 0.1, 0);
    g.add(pillar, foot);
  }

  const nuki = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.105, 0.1), red);
  nuki.position.y = 1.2;
  nuki.castShadow = true;
  g.add(nuki);
  for (const s of [-1, 1]) {
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.12), redDark);
    wedge.position.set(s * 0.66, 1.2, 0);
    g.add(wedge);
  }

  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.08), redDark);
  strut.position.y = 1.4;
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.05), gold);
  plaque.position.set(0, 1.4, 0.055);
  const plaqueInset = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.02), mat(0x8a6428, 0.6));
  plaqueInset.position.set(0, 1.4, 0.082);
  g.add(strut, plaque, plaqueInset);

  const makeCurvedBeam = (y: number, width: number, h: number, d: number, material: THREE.Material, lift: number) => {
    const grp = new THREE.Group();
    const center = new THREE.Mesh(new THREE.BoxGeometry(width * 0.66, h, d), material);
    center.position.y = y;
    grp.add(center);
    for (const s of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.BoxGeometry(width * 0.24, h, d), material);
      end.position.set(s * width * 0.43, y + lift, 0);
      end.rotation.z = s * 0.2;
      grp.add(end);
    }
    return grp;
  };
  const kasagiRed = makeCurvedBeam(1.72, 1.62, 0.11, 0.17, red, 0.075);
  const kasagiCap = makeCurvedBeam(1.8, 1.78, 0.075, 0.22, capMat, 0.085);
  kasagiRed.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  g.add(kasagiRed, kasagiCap);

  const shimaki = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.075, 0.13), redDark);
  shimaki.position.y = 1.6;
  g.add(shimaki);
  return g;
}

// ---------------------------------------------------------------------------
// Stone lantern (toro)
// ---------------------------------------------------------------------------
function createStoneLantern(scale = 1): { group: THREE.Group; windowMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const stone = mat(0x9aa1a6, 0.92);
  const stoneDark = mat(0x7e858a, 0.92);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 0.4), stoneDark);
  base.position.y = 0.045;
  const step = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.3), stone);
  step.position.y = 0.13;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.4, 6), stone);
  post.position.y = 0.37;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.34), stoneDark);
  plate.position.y = 0.6;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.26), stone);
  box.position.y = 0.75;
  const windowMat = mat(0x4a4f55, 0.6, { emissive: 0xffc76b, emissiveIntensity: 0 });
  for (const [wx, wz, ry] of [
    [0, 0.135, 0],
    [0, -0.135, 0],
    [0.135, 0, Math.PI / 2],
    [-0.135, 0, Math.PI / 2],
  ] as Array<[number, number, number]>) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.015), windowMat);
    w.position.set(wx, 0.76, wz);
    w.rotation.y = ry;
    g.add(w);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.2, 4), stoneDark);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.96;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), stone);
  finial.position.y = 1.09;
  base.castShadow = step.castShadow = post.castShadow = box.castShadow = roof.castShadow = true;
  g.add(base, step, post, plate, box, roof, finial);
  g.scale.setScalar(scale);
  return { group: g, windowMat };
}

// ---------------------------------------------------------------------------
// Arched vermilion drum bridge
// ---------------------------------------------------------------------------
function bridgeArchY(z: number, length: number, rise: number): number {
  const t = Math.max(-1, Math.min(1, z / (length / 2)));
  return 0.06 + rise * Math.cos((t * Math.PI) / 2) ** 1.15;
}

function createBridge(length: number, rise: number, width: number): THREE.Group {
  const g = new THREE.Group();
  const red = mat(0xd94b2a, 0.72);
  const redDark = mat(0xbb3a1e, 0.75);
  const wood = [mat(0xc48852, 0.88), mat(0xb87a47, 0.88), mat(0xcf9560, 0.88)];
  const gold = mat(0xe3b54d, 0.4, { metalness: 0.5 });

  const half = length / 2;
  const nPlanks = 15;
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
      const str = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, (length / nStr) * 1.1), redDark);
      str.position.set(s * (width / 2 - 0.02), y - 0.06, z);
      str.rotation.x = -Math.atan(slope);
      g.add(str);
    }
  }
  for (const z of [-0.72, 0, 0.72]) {
    const y = bridgeArchY(z, length, rise) - 0.16;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.09, 0.12), redDark);
    cross.position.set(0, y, z);
    g.add(cross);
  }

  const postZ = [-half + 0.1, -half * 0.5, 0, half * 0.5, half - 0.1];
  const railH = 0.44;
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.02);
    for (const z of postZ) {
      const y = bridgeArchY(z, length, rise);
      const isEnd = Math.abs(z) > half - 0.2;
      const ph = isEnd ? 0.52 : 0.42;
      const post = new THREE.Mesh(new THREE.BoxGeometry(isEnd ? 0.085 : 0.065, ph, isEnd ? 0.085 : 0.065), red);
      post.position.set(x, y + ph / 2, z);
      post.castShadow = true;
      g.add(post);
      const fin = new THREE.Mesh(new THREE.SphereGeometry(isEnd ? 0.062 : 0.048, 7, 6), gold);
      fin.position.set(x, y + ph + (isEnd ? 0.045 : 0.035), z);
      g.add(fin);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(isEnd ? 0.028 : 0.02, isEnd ? 0.08 : 0.055, 6), gold);
      tip.position.set(x, y + ph + (isEnd ? 0.12 : 0.095), z);
      g.add(tip);
    }
    const nRail = 12;
    for (let i = 0; i < nRail; i++) {
      const z = -half + ((i + 0.5) / nRail) * length;
      const y = bridgeArchY(z, length, rise);
      const slope = (bridgeArchY(z + 0.06, length, rise) - bridgeArchY(z - 0.06, length, rise)) / 0.12;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, (length / nRail) * 1.08), red);
      topRail.position.set(x, y + railH, z);
      topRail.rotation.x = -Math.atan(slope);
      g.add(topRail);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, (length / nRail) * 1.08), redDark);
      midRail.position.set(x, y + railH * 0.55, z);
      midRail.rotation.x = -Math.atan(slope);
      g.add(midRail);
      if (i % 2 === 1) {
        const bal = new THREE.Mesh(new THREE.BoxGeometry(0.035, railH * 0.52, 0.035), red);
        bal.position.set(x, y + railH * 0.58, z);
        g.add(bal);
      }
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Shrine building
// ---------------------------------------------------------------------------
function createShrine(): { group: THREE.Group; glowMats: THREE.MeshStandardMaterial[]; lanterns: THREE.Mesh[] } {
  const g = new THREE.Group();
  const red = mat(0xd44a28, 0.74);
  const redDark = mat(0xb63a1d, 0.78);
  const cream = mat(0xf0e2c2, 0.88);
  const shoji = mat(0xffe8b8, 0.82, { emissive: 0xffb95e, emissiveIntensity: 0.22 });
  const wood = mat(0xb87b4c, 0.88);
  const woodDark = mat(0x8f5c36, 0.9);
  const stone = mat(0x9aa1a5, 0.92);
  const stoneDark = mat(0x838a8f, 0.92);
  const slate = mat(0x3f4c62, 0.8);
  const slateDark = mat(0x323e52, 0.82);
  const slateLight = mat(0x51617a, 0.78);
  const gold = mat(0xe3b54d, 0.4, { metalness: 0.5 });
  const glowMats: THREE.MeshStandardMaterial[] = [shoji];
  const lanterns: THREE.Mesh[] = [];

  // ---- Stone platform ----
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.16, 2.95), stoneDark);
  base.position.y = 0.08;
  const plat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 2.65), stone);
  plat.position.y = 0.34;
  base.receiveShadow = plat.receiveShadow = true;
  base.castShadow = plat.castShadow = true;
  g.add(base, plat);
  for (let i = 0; i < 5; i++) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.36, 0.02), stoneDark);
    seam.position.set(-1.28 + i * 0.64, 0.34, 1.33);
    g.add(seam);
  }
  for (const s of [-1, 1]) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.36, 0.035), stoneDark);
    seam.position.set(s * 1.605, 0.34, 0);
    g.add(seam);
  }
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.07, 2.72), stoneDark);
  topTrim.position.y = 0.545;
  g.add(topTrim);

  // ---- Front stone stairs ----
  const stairX = -0.72;
  const stairW = 1.08;
  for (let i = 0; i < 5; i++) {
    const y = 0.5 - i * 0.095;
    const step = new THREE.Mesh(new THREE.BoxGeometry(stairW, 0.09, 0.22), i % 2 ? stone : stoneDark);
    step.position.set(stairX, y - 0.04, 1.4 + i * 0.2);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 1.16), stoneDark);
    rail.position.set(stairX + s * (stairW / 2 + 0.07), 0.25, 1.85);
    rail.rotation.x = 0.42;
    rail.castShadow = true;
    g.add(rail);
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.34, 0.2), stone);
    block.position.set(stairX + s * (stairW / 2 + 0.07), 0.17, 2.42);
    block.castShadow = true;
    g.add(block);
  }

  // ---- Veranda deck ----
  const deckY = 0.68;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.1, 2.1), wood);
  deck.position.y = deckY - 0.05;
  deck.castShadow = deck.receiveShadow = true;
  g.add(deck);
  for (let i = -2; i <= 2; i++) {
    const plankSeam = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.015, 0.025), woodDark);
    plankSeam.position.set(0, deckY + 0.004, i * 0.4);
    g.add(plankSeam);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.11), woodDark);
      post.position.set(sx * 1.2, 0.61, sz * 0.92);
      g.add(post);
    }
  }
  for (const sz of [-1, 1]) {
    const midPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), woodDark);
    midPost.position.set(0, 0.61, sz * 0.92);
    g.add(midPost);
  }

  // ---- Veranda railing (red, open at front stairs) ----
  const railH = 0.4;
  const vx = 1.3;
  const vz = 1.02;
  const railSeg = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const ang = Math.atan2(x2 - x1, z2 - z1);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, len), red);
    top.position.set(cx, deckY + railH, cz);
    top.rotation.y = ang;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, len), redDark);
    mid.position.set(cx, deckY + railH * 0.55, cz);
    mid.rotation.y = ang;
    const low = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, len), red);
    low.position.set(cx, deckY + 0.06, cz);
    low.rotation.y = ang;
    g.add(top, mid, low);
    const n = Math.max(1, Math.round(len / 0.2));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.035, railH * 0.86, 0.035), red);
      bal.position.set(x1 + (x2 - x1) * t, deckY + railH * 0.5, z1 + (z2 - z1) * t);
      g.add(bal);
    }
  };
  const cornerPost = (x: number, z: number, h = railH) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.075, h, 0.075), red);
    p.position.set(x, deckY + h / 2, z);
    p.castShadow = true;
    g.add(p);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 6), gold);
    fin.position.set(x, deckY + h + 0.04, z);
    g.add(fin);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.06, 6), gold);
    tip.position.set(x, deckY + h + 0.1, z);
    g.add(tip);
  };
  cornerPost(-vx, vz);
  cornerPost(-1.26, vz);
  cornerPost(-0.16, vz);
  cornerPost(vx, vz);
  railSeg(-vx, vz, -1.26, vz);
  railSeg(-0.16, vz, vx, vz);
  cornerPost(-vx, -vz);
  cornerPost(vx, -vz);
  railSeg(-vx, -vz, -vx, vz);
  railSeg(vx, -vz, vx, vz);
  for (const s of [-1, 1]) {
    cornerPost(s * vx, 0, railH * 0.9);
  }

  // ---- Core building walls ----
  const wallBase = deckY;
  const wallTop = 1.98;
  const hw = 1.02;
  const hd = 0.74;
  const wallH = wallTop - wallBase;
  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, wallH, 0.07), cream);
  wallBack.position.set(0, wallBase + wallH / 2, -hd);
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.07, wallH, hd * 2), cream);
  wallLeft.position.set(-hw, wallBase + wallH / 2, 0);
  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(0.07, wallH, hd * 2), cream);
  wallRight.position.set(hw, wallBase + wallH / 2, 0);
  const wallFront = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, wallH, 0.06), cream);
  wallFront.position.set(0, wallBase + wallH / 2, hd);
  wallBack.castShadow = wallFront.castShadow = wallRight.castShadow = wallLeft.castShadow = true;
  g.add(wallBack, wallLeft, wallRight, wallFront);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, wallH + 0.04, 0.11), red);
      post.position.set(sx * hw, wallBase + wallH / 2, sz * hd);
      post.castShadow = true;
      g.add(post);
    }
  }
  for (const sz of [-1, 1]) {
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.12, 0.12, 0.11), red);
    beamTop.position.set(0, wallTop - 0.02, sz * hd);
    const beamMid = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.06, 0.08, 0.09), red);
    beamMid.position.set(0, wallBase + 0.62, sz * hd);
    const beamBot = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.1, 0.12, 0.11), redDark);
    beamBot.position.set(0, wallBase + 0.05, sz * hd);
    g.add(beamTop, beamMid, beamBot);
  }
  for (const sx of [-1, 1]) {
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, hd * 2 + 0.12), red);
    beamTop.position.set(sx * hw, wallTop - 0.02, 0);
    const beamMid = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, hd * 2 + 0.06), red);
    beamMid.position.set(sx * hw, wallBase + 0.62, 0);
    const beamBot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, hd * 2 + 0.1), redDark);
    beamBot.position.set(sx * hw, wallBase + 0.05, 0);
    g.add(beamTop, beamMid, beamBot);
  }

  // Front door + shoji panels
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.0, 0.05), woodDark);
  door.position.set(0, wallBase + 0.56, hd + 0.045);
  g.add(door);
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.96, 0.02), wood);
    slat.position.set(i * 0.085, wallBase + 0.56, hd + 0.075);
    g.add(slat);
  }
  for (const sx of [-1, 1]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.12, 0.09), red);
    frame.position.set(sx * 0.28, wallBase + 0.6, hd + 0.04);
    g.add(frame);
  }
  const doorTop = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.09, 0.1), red);
  doorTop.position.set(0, wallBase + 1.18, hd + 0.04);
  g.add(doorTop);

  for (const sx of [-1, 1]) {
    const cx = sx * 0.65;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.02, 0.05), shoji);
    panel.position.set(cx, wallBase + 0.6, hd + 0.045);
    g.add(panel);
    for (let i = -1; i <= 1; i++) {
      const vb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.0, 0.03), wood);
      vb.position.set(cx + i * 0.15, wallBase + 0.6, hd + 0.075);
      g.add(vb);
    }
    for (let j = 0; j < 4; j++) {
      const hb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.03), wood);
      hb.position.set(cx, wallBase + 0.22 + j * 0.26, hd + 0.075);
      g.add(hb);
    }
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.12, 0.1), red);
    fr.position.set(sx * 0.97, wallBase + 0.6, hd + 0.04);
    g.add(fr);
  }

  // Right side (+x) panels
  for (const sz of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.56), mat(0xf3e8cc, 0.88));
    panel.position.set(hw + 0.045, wallBase + 0.95, sz * 0.36);
    g.add(panel);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.4), shoji);
    win.position.set(hw + 0.045, wallBase + 0.36, sz * 0.36);
    g.add(win);
    for (let i = -1; i <= 1; i++) {
      const vb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.022), wood);
      vb.position.set(hw + 0.075, wallBase + 0.36, sz * 0.36 + i * 0.11);
      g.add(vb);
    }
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.14, 0.07), red);
    fr.position.set(hw + 0.03, wallBase + 0.6, sz * 0.72);
    g.add(fr);
  }
  const sideMidPost = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.14, 0.07), red);
  sideMidPost.position.set(hw + 0.03, wallBase + 0.6, 0);
  g.add(sideMidPost);

  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.04), gold);
  plaque.position.set(0, wallTop - 0.28, hd + 0.085);
  g.add(plaque);

  // ---- Roof ----
  const eaveY = 1.96;
  const eaveX = 1.66;
  const eaveZ = 1.34;
  const ridgeY = 3.24;
  const ridgeX = 0.86;
  const roofGroup = new THREE.Group();
  g.add(roofGroup);

  const eaveEdgeY = (x: number) => eaveY + 0.17 * Math.pow(Math.abs(x) / eaveX, 4);

  const buildSlope = (side: 1 | -1, cols: number, rows: number) => {
    const verts: number[] = [];
    const cols3: number[] = [];
    const point = (u: number, v: number) => {
      const xe = -eaveX + 2 * eaveX * u;
      const xr = -ridgeX + 2 * ridgeX * u;
      const x = xe + (xr - xe) * v;
      const z = side * eaveZ * (1 - v);
      const ye = eaveEdgeY(xe);
      const y = ye + (ridgeY - ye) * Math.pow(v, 0.82);
      return new THREE.Vector3(x, y, z);
    };
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const u0 = i / cols;
        const u1 = (i + 1) / cols;
        const v0 = j / rows;
        const v1 = (j + 1) / rows;
        const a = point(u0, v0);
        const b = point(u1, v0);
        const c = point(u1, v1);
        const d = point(u0, v1);
        const baseCol = side > 0 ? 0x4e5e7c : 0x44526c;
        const shade = 0.9 + hash(i, j, side) * 0.22;
        const col = new THREE.Color(baseCol).multiplyScalar(shade);
        const push = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3) => {
          verts.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
          for (let k = 0; k < 3; k++) cols3.push(col.r, col.g, col.b);
        };
        if (side > 0) {
          push(a, c, b);
          push(a, d, c);
        } else {
          push(a, b, c);
          push(a, c, d);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols3, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, vcolMat(0.8, { side: THREE.DoubleSide }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    roofGroup.add(mesh);
  };
  buildSlope(1, 8, 4);
  buildSlope(-1, 8, 4);

  const buildHip = (side: 1 | -1) => {
    const verts: number[] = [];
    const cols3: number[] = [];
    const p0 = new THREE.Vector3(side * eaveX, eaveEdgeY(side * eaveX), -eaveZ);
    const p1 = new THREE.Vector3(side * eaveX, eaveEdgeY(side * eaveX), eaveZ);
    const p2 = new THREE.Vector3(side * ridgeX, ridgeY, 0);
    const col = new THREE.Color(side > 0 ? 0x3d4a60 : 0x37435a);
    verts.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    for (let k = 0; k < 3; k++) cols3.push(col.r, col.g, col.b);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols3, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, vcolMat(0.8, { side: THREE.DoubleSide }));
    mesh.castShadow = true;
    roofGroup.add(mesh);
  };
  buildHip(1);
  buildHip(-1);

  for (const side of [-1, 1] as Array<-1 | 1>) {
    const gx = side * 0.92;
    const gBaseY = 2.42;
    const gHalfZ = 0.62;
    const gTri = new THREE.BufferGeometry();
    gTri.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([
        gx, gBaseY, -gHalfZ,
        gx, gBaseY, gHalfZ,
        gx, ridgeY - 0.04, 0,
      ], 3),
    );
    gTri.computeVertexNormals();
    const gMesh = new THREE.Mesh(gTri, mat(0xf0e2c2, 0.88, { side: THREE.DoubleSide }));
    roofGroup.add(gMesh);
    for (const s of [-1, 1]) {
      const from = new THREE.Vector3(gx + side * 0.03, gBaseY, s * gHalfZ);
      const to = new THREE.Vector3(gx + side * 0.03, ridgeY - 0.04, 0);
      const d = new THREE.Vector3().subVectors(to, from);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, d.length()), red);
      board.position.copy(from).add(to).multiplyScalar(0.5);
      board.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
      roofGroup.add(board);
    }
    const orn = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), gold);
    orn.position.set(gx + side * 0.07, gBaseY + 0.28, 0);
    roofGroup.add(orn);
    const gBeam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, gHalfZ * 2 + 0.1), redDark);
    gBeam.position.set(gx + side * 0.01, gBaseY, 0);
    roofGroup.add(gBeam);
  }

  const ribCount = 9;
  for (const side of [-1, 1] as Array<-1 | 1>) {
    for (let i = 0; i < ribCount; i++) {
      const u = (i + 0.5) / ribCount;
      const xe = -eaveX + 2 * eaveX * u;
      const xr = -ridgeX + 2 * ridgeX * u;
      const ye = eaveEdgeY(xe);
      const from = new THREE.Vector3(xe, ye + 0.035, side * eaveZ);
      const to = new THREE.Vector3(xr, ridgeY + 0.03, 0);
      const d = new THREE.Vector3().subVectors(to, from);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, d.length()), slateDark);
      rib.position.copy(from).add(to).multiplyScalar(0.5);
      rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
      roofGroup.add(rib);
    }
    for (const v of [0.3, 0.58, 0.82]) {
      const xe = eaveX * (1 - v) + ridgeX * v;
      const y = eaveY + 0.04 + (ridgeY - eaveY) * Math.pow(v, 0.82);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(xe * 2 + 0.05, 0.045, 0.07), slateLight);
      bar.position.set(0, y, side * eaveZ * (1 - v));
      bar.rotation.x = side * 0.72;
      roofGroup.add(bar);
    }
  }

  const fasciaFront = new THREE.Mesh(new THREE.BoxGeometry(eaveX * 2 + 0.08, 0.09, 0.1), slateDark);
  fasciaFront.position.set(0, eaveY - 0.02, eaveZ);
  const fasciaBack = fasciaFront.clone();
  fasciaBack.position.z = -eaveZ;
  roofGroup.add(fasciaFront, fasciaBack);
  for (const s of [-1, 1]) {
    const fasciaSide = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, eaveZ * 2 + 0.08), slateDark);
    fasciaSide.position.set(s * eaveX, eaveY - 0.02, 0);
    roofGroup.add(fasciaSide);
    for (const sz of [-1, 1]) {
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.16), slateDark);
      up.position.set(s * (eaveX + 0.03), eaveY + 0.17, sz * (eaveZ + 0.02));
      up.rotation.z = s * 0.3;
      up.rotation.x = -sz * 0.28;
      roofGroup.add(up);
    }
  }

  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(ridgeX * 2 + 0.14, 0.13, 0.2), slateDark);
  ridgeCap.position.set(0, ridgeY + 0.05, 0);
  ridgeCap.castShadow = true;
  roofGroup.add(ridgeCap);
  const ridgeTop = new THREE.Mesh(new THREE.BoxGeometry(ridgeX * 2 + 0.02, 0.06, 0.1), slateLight);
  ridgeTop.position.set(0, ridgeY + 0.14, 0);
  roofGroup.add(ridgeTop);
  for (const s of [-1, 1]) {
    const orn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.24), slateDark);
    orn.position.set(s * (ridgeX + 0.09), ridgeY + 0.12, 0);
    orn.rotation.z = s * 0.22;
    roofGroup.add(orn);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), gold);
    fin.position.set(s * (ridgeX + 0.13), ridgeY + 0.27, 0);
    roofGroup.add(fin);
  }

  // Front entrance porch gable (projects over the stairs, facing +z)
  const canopy = new THREE.Group();
  const cW = 1.04;
  const cZ0 = 1.12;
  const cZ1 = 1.74;
  const cEaveY = 1.8;
  const cApexY = 2.18;
  {
    // two sloped roof planes meeting at ridge (ridge runs along z)
    for (const s of [-1, 1]) {
      const len = Math.hypot(cW / 2, cApexY - cEaveY);
      const ang = Math.atan2(cApexY - cEaveY, cW / 2);
      const plane = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, cZ1 - cZ0), slate);
      plane.position.set(s * (cW / 4), (cApexY + cEaveY) / 2 + 0.03, (cZ0 + cZ1) / 2);
      plane.rotation.z = -s * ang;
      plane.castShadow = true;
      canopy.add(plane);
    }
    // front gable triangle (cream) + red bargeboards
    const gTri = new THREE.BufferGeometry();
    gTri.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([
        -cW / 2 + 0.04, cEaveY + 0.02, cZ1 - 0.01,
        cW / 2 - 0.04, cEaveY + 0.02, cZ1 - 0.01,
        0, cApexY - 0.02, cZ1 - 0.01,
      ], 3),
    );
    gTri.computeVertexNormals();
    canopy.add(new THREE.Mesh(gTri, mat(0xf0e2c2, 0.88, { side: THREE.DoubleSide })));
    for (const s of [-1, 1]) {
      const from = new THREE.Vector3(s * (cW / 2), cEaveY + 0.01, cZ1 + 0.02);
      const to = new THREE.Vector3(0, cApexY, cZ1 + 0.02);
      const d = new THREE.Vector3().subVectors(to, from);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, d.length()), red);
      board.position.copy(from).add(to).multiplyScalar(0.5);
      board.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
      canopy.add(board);
    }
    const orn = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), gold);
    orn.position.set(0, cEaveY + 0.15, cZ1 + 0.03);
    canopy.add(orn);
    const cRidge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, cZ1 - cZ0 + 0.06), slateDark);
    cRidge.position.set(0, cApexY + 0.05, (cZ0 + cZ1) / 2);
    canopy.add(cRidge);
  }
  canopy.position.x = stairX;
  roofGroup.add(canopy);
  for (const s of [-1, 1]) {
    const cpost = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.1, 0.07), red);
    cpost.position.set(stairX + s * (cW / 2 - 0.08), deckY + 0.55, cZ0 + 0.08);
    cpost.castShadow = true;
    g.add(cpost);
    const cfin = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), gold);
    cfin.position.set(stairX + s * (cW / 2 - 0.08), deckY + 1.12, cZ0 + 0.08);
    g.add(cfin);
  }

  // ---- Hanging paper lanterns ----
  const lanternPos: Array<[number, number, number]> = [
    [-1.42, 1.66, 1.08],
    [0.95, 1.52, 1.26],
    [1.62, 1.72, 0.35],
  ];
  const lanternMat = mat(0xffe6a8, 0.6, { emissive: 0xffb44a, emissiveIntensity: 0.55 });
  glowMats.push(lanternMat);
  for (const [lx, ly, lz] of lanternPos) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.25, 8), lanternMat);
    body.position.set(lx, ly, lz);
    const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.045, 8), mat(0x3a2c22, 0.8));
    capT.position.set(lx, ly + 0.145, lz);
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.04, 8), mat(0x3a2c22, 0.8));
    capB.position.set(lx, ly - 0.14, lz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 4), mat(0x3a2c22, 0.8));
    cord.position.set(lx, ly + 0.27, lz);
    g.add(body, capT, capB, cord);
    lanterns.push(body);
  }

  return { group: g, glowMats, lanterns };
}

// ---------------------------------------------------------------------------
// Parasol, bench & tea set
// ---------------------------------------------------------------------------
function createParasolBench(): THREE.Group {
  const g = new THREE.Group();
  const red = mat(0xdc3a30, 0.76, { side: THREE.DoubleSide });
  const redDark = mat(0xb52d24, 0.8);
  const pole = mat(0x6b4a33, 0.9);
  const wood = mat(0xb87c4b, 0.88);
  const woodDark = mat(0x8f5c36, 0.9);

  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.26, 14, 1, true), red);
  canopy.position.y = 1.42;
  canopy.castShadow = true;
  const underside = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 0.25, 14, 1, true),
    mat(0xb93024, 0.85, { side: THREE.BackSide }),
  );
  underside.position.y = 1.415;
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.07, 8), redDark);
  topCap.position.y = 1.57;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 6), redDark);
  tip.position.y = 1.65;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.42, 6), pole);
  shaft.position.y = 0.71;
  shaft.castShadow = true;
  g.add(canopy, underside, topCap, tip, shaft);

  const bench = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.045, 0.085), i % 2 ? wood : mat(0xc48a57, 0.88));
    slat.position.set(0, 0.27, -0.15 + i * 0.1);
    slat.castShadow = true;
    bench.add(slat);
  }
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.27, 0.34), woodDark);
    leg.position.set(s * 0.42, 0.135, 0);
    bench.add(leg);
  }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.09, 7), mat(0xf4f1ea, 0.6));
  pot.position.set(0.18, 0.34, 0.02);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), mat(0xf4f1ea, 0.6));
  lid.position.set(0.18, 0.39, 0.02);
  bench.add(pot, lid);
  bench.position.set(0.04, 0, 0.36);
  bench.rotation.y = 0.45;
  g.add(bench);
  return g;
}

// ---------------------------------------------------------------------------
// Koi fish
// ---------------------------------------------------------------------------
function createKoi(bodyColor: number, patchColor: number, size = 1): { group: THREE.Group; tail: THREE.Mesh } {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat(bodyColor, 0.55));
  body.scale.set(0.62, 0.42, 1.75);
  const patch1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), mat(patchColor, 0.55));
  patch1.scale.set(0.72, 0.5, 1.0);
  patch1.position.set(0.015, 0.035, 0.03);
  const patch2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), mat(patchColor, 0.55));
  patch2.scale.set(0.72, 0.5, 1.0);
  patch2.position.set(-0.02, 0.03, -0.08);
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), mat(patchColor, 0.55));
  head.scale.set(0.9, 0.6, 0.9);
  head.position.set(0, 0.01, 0.13);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 4), mat(bodyColor, 0.6));
  tail.rotation.x = -Math.PI / 2;
  tail.scale.set(1, 1, 0.24);
  tail.position.set(0, 0, -0.24);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 3), mat(bodyColor, 0.6));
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
  const petalOuter = mat(0xf7a8c2, 0.78);
  const petalInner = mat(0xfcd3e0, 0.78);
  const center = mat(0xf6cf5c, 0.7);
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 8 : 5;
    const len = ring === 0 ? 0.15 : 0.1;
    const tilt = ring === 0 ? 1.15 : 0.75;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.4;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(0.045, len, 4), ring === 0 ? petalOuter : petalInner);
      petal.scale.set(1, 1, 0.45);
      petal.position.set(Math.cos(a) * 0.055, 0.05 + (ring === 0 ? 0 : 0.025), Math.sin(a) * 0.055);
      petal.rotation.set(Math.sin(a) * tilt, -a, -Math.cos(a) * tilt);
      g.add(petal);
    }
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), center);
  core.position.y = 0.06;
  g.add(core);
  g.scale.setScalar(scale);
  return g;
}

function createLilyPad(radius: number, notchAngle: number): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radius, radius, 0.02, 9, 1, false, notchAngle, Math.PI * 2 - 0.55);
  const m = new THREE.Mesh(geo, mat(0x5f9e4a, 0.82));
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
    grad.addColorStop(0, '#6fc2cf');
    grad.addColorStop(0.3, '#9bdbe2');
    grad.addColorStop(0.55, '#c9f0f2');
    grad.addColorStop(0.8, '#8fd3dc');
    grad.addColorStop(1, '#5fb4c4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 9; i++) {
      const x = 4 + hash(i, 3) * 56;
      const y = hash(i, 5) * 128;
      const h = 18 + hash(i, 7) * 34;
      ctx.fillRect(x, y, 2 + hash(i, 9) * 3, h);
      ctx.fillRect(x, y - 128, 2 + hash(i, 9) * 3, h);
    }
    ctx.fillStyle = 'rgba(190,238,244,0.6)';
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(2 + hash(i, 11) * 58, hash(i, 13) * 128, 2, 26);
      ctx.fillRect(2 + hash(i, 11) * 58, hash(i, 13) * 128 - 128, 2, 26);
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
    const bgColor = new THREE.Color(0xeff1f5);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xeff1f5, 0.006);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.3;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(22, (container.clientWidth || 800) / (container.clientHeight || 560), 0.1, 180);
    const defaultCamPos = new THREE.Vector3(13.8, 15.0, 13.8);
    const defaultTarget = new THREE.Vector3(0, 0.65, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.copy(defaultTarget);
    controls.minDistance = 8;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    const hemi = new THREE.HemisphereLight(0xf3f6fb, 0x5e6658, 0.55);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff3de, 2.15);
    sun.position.set(-10, 17, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    sun.shadow.camera.left = -7;
    sun.shadow.camera.right = 7;
    sun.shadow.camera.top = 7;
    sun.shadow.camera.bottom = -7;
    sun.shadow.bias = -0.0006;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xd9e6f7, 0.4);
    fill.position.set(9, 8, -7);
    scene.add(fill);

    // Soft studio contact shadow
    const sCanvas = document.createElement('canvas');
    sCanvas.width = sCanvas.height = 256;
    const sctx = sCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 20, 128, 128, 126);
      grad.addColorStop(0, 'rgba(70,76,86,0.32)');
      grad.addColorStop(0.58, 'rgba(70,76,86,0.14)');
      grad.addColorStop(1, 'rgba(70,76,86,0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = new THREE.CanvasTexture(sCanvas);
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.9 }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0.5, BOTTOM_Y - 0.04, 0.5);
    scene.add(shadowDisc);

    // -----------------------------------------------------------------------
    // Island terrain: grass top (polar grid) + cutaway strata side
    // -----------------------------------------------------------------------
    const SEG = 88;
    const RINGS = 13;
    const buildGrass = () => {
      const verts: number[] = [];
      const cols: number[] = [];
      const greens = [0x8cc04d, 0x96c955, 0x84b847, 0x9dd05c, 0x8fc551];
      const bankCols = [0xc79a62, 0xbb8c55, 0xd0a56d];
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
        if (f > -0.16 && f < 0.3) {
          col = new THREE.Color(bankCols[Math.floor(hash(idx, 3) * bankCols.length)]);
        } else {
          col = new THREE.Color(greens[Math.floor(hash(idx, 1, Math.floor(cx * 1.3)) * greens.length)]);
          const shade = 0.92 + (hash(idx, 2) - 0.5) * 0.12 + Math.min(0.1, cy * 0.12);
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
      const mesh = new THREE.Mesh(geo, vcolMat(0.94));
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      return mesh;
    };
    scene.add(buildGrass());

    const buildCutaway = () => {
      const N = 46;
      const bands: Array<{ y0: number; y1: number; cols: number[]; inset: number }> = [
        { y0: 0.0, y1: -0.08, cols: [0x6a9a3c, 0x5f8d36], inset: 0 },
        { y0: -0.08, y1: -0.28, cols: [0xcb9c60, 0xc29155, 0xd3a66c], inset: 0.02 },
        { y0: -0.28, y1: -0.5, cols: [0xb07a47, 0xa56f3e, 0xb98350], inset: 0.05 },
        { y0: -0.5, y1: -0.68, cols: [0x92613b, 0x885934, 0x9b6a41], inset: 0.09 },
        { y0: -0.68, y1: -1.0, cols: [0x505a64, 0x444d56, 0x5b656f], inset: 0.14 },
        { y0: -1.0, y1: -1.3, cols: [0x444d56, 0x3a424a, 0x4d565f], inset: 0.24 },
        { y0: -1.3, y1: BOTTOM_Y, cols: [0x363e46, 0x2f363d, 0x3d454e], inset: 0.42 },
      ];
      const verts: number[] = [];
      const cols: number[] = [];
      const ringPoint = (i: number, y: number, inset: number) => {
        const theta = ((i % N) / N) * Math.PI * 2;
        const jitter = 1 + (hash(i, Math.round(y * 100)) - 0.5) * 0.045;
        const rr = islandRadius(theta) * jitter - inset;
        const yy = y + (hash(i, Math.round(y * 50), 3) - 0.5) * 0.045;
        return new THREE.Vector3(Math.cos(theta) * rr, yy, Math.sin(theta) * rr);
      };
      for (let b = 0; b < bands.length; b++) {
        const band = bands[b];
        for (let i = 0; i < N; i++) {
          const a0 = ringPoint(i, band.y0, band.inset);
          const a1 = ringPoint(i + 1, band.y0, band.inset);
          const b0 = ringPoint(i, band.y1, band.inset + (b === bands.length - 1 ? 0.1 : 0.02));
          const b1 = ringPoint(i + 1, band.y1, band.inset + (b === bands.length - 1 ? 0.1 : 0.02));
          const c1 = new THREE.Color(band.cols[Math.floor(hash(i, b, 1) * band.cols.length)]).multiplyScalar(0.92 + hash(i, b, 2) * 0.16);
          const c2 = new THREE.Color(band.cols[Math.floor(hash(i, b, 4) * band.cols.length)]).multiplyScalar(0.9 + hash(i, b, 5) * 0.18);
          verts.push(a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, b1.x, b1.y, b1.z);
          for (let k = 0; k < 3; k++) cols.push(c1.r, c1.g, c1.b);
          verts.push(a0.x, a0.y, a0.z, b1.x, b1.y, b1.z, a1.x, a1.y, a1.z);
          for (let k = 0; k < 3; k++) cols.push(c2.r, c2.g, c2.b);
        }
      }
      const bottomCenter = new THREE.Vector3(0, BOTTOM_Y - 0.06, 0);
      for (let i = 0; i < N; i++) {
        const p0 = ringPoint(i, BOTTOM_Y, 0.52);
        const p1 = ringPoint(i + 1, BOTTOM_Y, 0.52);
        const c1 = new THREE.Color(0x2f363d);
        verts.push(bottomCenter.x, bottomCenter.y, bottomCenter.z, p1.x, p1.y, p1.z, p0.x, p0.y, p0.z);
        for (let k = 0; k < 3; k++) cols.push(c1.r, c1.g, c1.b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, vcolMat(0.94, { side: THREE.DoubleSide }));
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      return mesh;
    };
    scene.add(buildCutaway());

    // -----------------------------------------------------------------------
    // Water surface (grid cells clipped by pond field)
    // -----------------------------------------------------------------------
    const buildWater = () => {
      const step = 0.1;
      const verts: number[] = [];
      const cols: number[] = [];
      const cDeep = new THREE.Color(0x2f8b9e);
      const cMid = new THREE.Color(0x45a6b2);
      const cShallow = new THREE.Color(0x74c9c8);
      const cEdge = new THREE.Color(0x9edcd7);
      const tmp = new THREE.Color();
      const colorFor = (f: number, n: number) => {
        if (f < 0.16) tmp.copy(cEdge).lerp(cShallow, n);
        else if (f < 0.42) tmp.copy(cShallow).lerp(cMid, ((f - 0.16) / 0.26) * 0.7 + n * 0.3);
        else tmp.copy(cMid).lerp(cDeep, Math.min(1, ((f - 0.42) / 0.5) * 0.82 + n * 0.22));
        return tmp.clone().multiplyScalar(0.93 + n * 0.14);
      };
      let idx = 0;
      for (let x = -4.5; x < 4.5; x += step) {
        for (let z = -4.5; z < 4.5; z += step) {
          const f00 = pondField(x, z);
          const f10 = pondField(x + step, z);
          const f11 = pondField(x + step, z + step);
          const f01 = pondField(x, z + step);
          if (f00 < 0.015 || f10 < 0.015 || f11 < 0.015 || f01 < 0.015) continue;
          const avg = (f00 + f10 + f11 + f01) / 4;
          const jy = (hash(idx, 3) - 0.5) * 0.012;
          const y = WATER_Y + jy;
          const p00: [number, number, number] = [x, y, z];
          const p10: [number, number, number] = [x + step, y, z];
          const p11: [number, number, number] = [x + step, y, z + step];
          const p01: [number, number, number] = [x, y, z + step];
          const c1 = colorFor(avg, hash(idx++, 7));
          const c2 = colorFor(avg, hash(idx++, 9));
          verts.push(...p00, ...p01, ...p10);
          for (let k = 0; k < 3; k++) cols.push(c1.r, c1.g, c1.b);
          verts.push(...p10, ...p01, ...p11);
          for (let k = 0; k < 3; k++) cols.push(c2.r, c2.g, c2.b);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, vcolMat(0.32, { side: THREE.DoubleSide }));
    };
    const waterMesh = buildWater();
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    // -----------------------------------------------------------------------
    // Rock mountain with waterfall
    // -----------------------------------------------------------------------
    const boulders: Array<[number, number, number, number, boolean?]> = [
      [-2.45, 1.85, 0.35, 0.78, true],
      [-1.85, 2.12, 0.15, 0.72, true],
      [-1.15, 1.95, 0.2, 0.78, true],
      [-2.7, 1.2, 0.85, 0.64, true],
      [-2.15, 1.15, 0.95, 0.56, false],
      [-0.92, 1.2, 0.5, 0.58, true],
      [-0.7, 0.95, 0.15, 0.66, true],
      [-2.85, 0.42, 1.3, 0.58, true],
      [-2.42, 0.38, 1.3, 0.56, true],
      [-0.72, 0.42, 0.85, 0.5, true],
      [-0.55, 0.25, 0.42, 0.46, false],
      [-3.0, 0.08, 0.6, 0.44, true],
      [-1.25, 0.15, 0.2, 0.48, false],
      [-1.95, 1.5, 0.35, 0.5, true],
      [-2.0, 0.1, 1.55, 0.3, true],
      [-1.08, 1.5, 0.3, 0.42, true],
    ];
    for (let i = 0; i < boulders.length; i++) {
      const [bx, by, bz, br, moss] = boulders[i];
      const b = createBoulder(br, 11 + i * 3.7, moss !== false, 0.92);
      b.position.set(bx, by, bz);
      b.rotation.y = hash(i, 5) * Math.PI * 2;
      scene.add(b);
    }

    // Waterfall (two tiers) with scrolling streak texture
    const wfTex = createWaterfallTexture();
    const wfMat = new THREE.MeshStandardMaterial({
      map: wfTex,
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.05,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      emissive: 0x2e8fa3,
      emissiveIntensity: 0.25,
    });
    const makeFall = (top: THREE.Vector3, bottom: THREE.Vector3, wTop: number, wBot: number, bulge: number) => {
      const cols = 2;
      const rows = 7;
      const verts: number[] = [];
      const uvs: number[] = [];
      const idx: number[] = [];
      // Width runs along screen-horizontal (x - z) so the sheet faces the camera
      const hx = Math.SQRT1_2;
      const hz = -Math.SQRT1_2;
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const w = wTop + (wBot - wTop) * v;
          const curve = Math.sin(v * Math.PI) * bulge + (u - 0.5) * (u - 0.5) * 0.12;
          const x = top.x + (bottom.x - top.x) * v + (u - 0.5) * w * hx + curve * hx;
          const y = top.y + (bottom.y - top.y) * v;
          const z = top.z + (bottom.z - top.z) * v + (u - 0.5) * w * hz + curve * hx;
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
    const upperFall = makeFall(new THREE.Vector3(-1.66, 2.2, 0.5), new THREE.Vector3(-1.64, 1.28, 0.85), 0.42, 0.5, 0.1);
    const lowerFall = makeFall(new THREE.Vector3(-1.64, 1.24, 0.92), new THREE.Vector3(-1.62, 0.0, 1.2), 0.54, 0.74, 0.14);
    scene.add(upperFall, lowerFall);

    const poolMat = mat(0x8fd3dc, 0.25, { emissive: 0x2c8a9c, emissiveIntensity: 0.2 });
    const topPool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 9), poolMat);
    topPool.scale.set(1.35, 1, 0.85);
    topPool.position.set(-1.65, 2.22, 0.45);
    const midPool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 9), poolMat);
    midPool.scale.set(1.3, 1, 0.85);
    midPool.position.set(-1.64, 1.25, 0.88);
    scene.add(topPool, midPool);

    const foamMat = mat(0xe9f7f8, 0.5, { transparent: true, opacity: 0.9 });
    const foamBlobs: Array<{ mesh: THREE.Mesh; phase: number }> = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13 + hash(i, 4) * 0.07, 0), foamMat);
      const bx = -1.54 + Math.cos(a) * 0.32;
      const bz = 1.36 + Math.sin(a) * 0.24;
      m.position.set(bx, WATER_Y + 0.07, bz);
      m.scale.set(1.35, 0.68, 1.2);
      scene.add(m);
      foamBlobs.push({ mesh: m, phase: i * 1.1 });
    }
    const midFoam = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), foamMat);
    midFoam.position.set(-1.64, 1.29, 0.9);
    midFoam.scale.set(1.4, 0.55, 0.9);
    scene.add(midFoam);

    const rippleRings: Array<{ mesh: THREE.Mesh; phase: number; maxR: number }> = [];
    const rippleSpecs: Array<[number, number, number]> = [
      [-1.62, 1.28, 0.52],
      [-1.2, 0.85, 0.36],
      [0.1, 0.1, 0.4],
      [1.0, 0.5, 0.34],
      [1.75, -0.5, 0.3],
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
    const padSpecs: Array<[number, number, number]> = [
      [-1.22, 0.74, 0.21],
      [-0.6, 0.98, 0.16],
      [0.72, 0.24, 0.19],
      [1.42, -0.52, 0.22],
      [1.86, 0.08, 0.16],
      [0.98, 0.36, 0.15],
      [1.1, -0.68, 0.13],
    ];
    padSpecs.forEach(([px, pz, pr], i) => {
      const pad = createLilyPad(pr, hash(i, 3) * Math.PI * 2);
      pad.position.set(px, WATER_Y + 0.035, pz);
      scene.add(pad);
      pads.push({ mesh: pad, phase: i * 1.3, baseY: WATER_Y + 0.035 });
    });
    const lotuses: Array<{ group: THREE.Group; phase: number }> = [];
    const lotusSpecs: Array<[number, number, number]> = [
      [-1.22, 0.74, 0.95],
      [1.42, -0.52, 1.0],
      [1.0, 0.36, 0.8],
    ];
    lotusSpecs.forEach(([lx, lz, ls], i) => {
      const l = createLotus(ls);
      l.position.set(lx, WATER_Y + 0.06, lz);
      scene.add(l);
      lotuses.push({ group: l, phase: i * 1.7 });
    });

    const kois: Array<{ group: THREE.Group; tail: THREE.Mesh; cx: number; cz: number; rx: number; rz: number; phase: number; dir: number; speed: number }> = [];
    const koiSpecs: Array<[number, number, number, number, number, number, number, number, number, number]> = [
      [1.32, -0.18, 0.95, 0.52, 0.3, 1, 0.42, 0xf8f3e8, 0xe8682c, 1.3],
      [1.4, -0.2, 0.72, 0.42, 2.2, 1, 0.5, 0xf8f3e8, 0xd94e26, 1.15],
      [1.28, -0.12, 1.05, 0.36, 4.1, -1, 0.36, 0xf08a3a, 0xf9f4ea, 1.3],
      [1.36, -0.22, 0.55, 0.46, 5.4, 1, 0.55, 0xf8f3e8, 0xef7b32, 1.05],
      [-1.02, 0.94, 0.52, 0.28, 1.2, 1, 0.42, 0xf8f3e8, 0xe8682c, 1.1],
    ];
    for (const [cx, cz, rx, rz, phase, dir, spd, bodyCol, patchCol, size] of koiSpecs) {
      const k = createKoi(bodyCol, patchCol, size);
      scene.add(k.group);
      kois.push({ group: k.group, tail: k.tail, cx, cz, rx, rz, phase, dir, speed: spd });
    }

    // -----------------------------------------------------------------------
    // Bridge, torii, stone lanterns, stepping stones
    // -----------------------------------------------------------------------
    const bridge = createBridge(2.62, 0.82, 0.86);
    bridge.position.set(0.02, 0.02, -0.08);
    scene.add(bridge);

    const torii = createTorii();
    torii.position.set(-0.72, 0.04, 2.52);
    torii.rotation.y = 0.31;
    torii.scale.setScalar(0.95);
    scene.add(torii);

    const lanternMats: THREE.MeshStandardMaterial[] = [];
    const lanternPositions: Array<[number, number, number, number]> = [
      [-0.64, 3.43, 1.05, 0.6],
      [1.11, 2.84, 0.92, -0.3],
      [1.71, -2.29, 1.0, 0.2],
    ];
    for (const [lx, lz, ls, ry] of lanternPositions) {
      const l = createStoneLantern(ls);
      l.group.position.set(lx, terrainHeight(lx, lz) - 0.01, lz);
      l.group.rotation.y = ry;
      scene.add(l.group);
      lanternMats.push(l.windowMat);
    }

    const stoneSpecs: Array<[number, number, number, number]> = [
      [0.05, 3.35, 0.34, 0.26],
      [0.42, 3.1, 0.3, 0.24],
      [0.62, 2.78, 0.32, 0.25],
      [0.5, 2.4, 0.28, 0.22],
      [0.42, 2.02, 0.3, 0.24],
      [0.3, 1.66, 0.3, 0.24],
      [0.18, 1.32, 0.3, 0.24],
      [0.78, 2.62, 0.26, 0.22],
      [0.95, 2.3, 0.24, 0.2],
      [-0.35, 3.6, 0.26, 0.22],
    ];
    const stoneCols = [0xa9afb3, 0x9aa1a5, 0xb4babe, 0x8f969a];
    stoneSpecs.forEach(([sx, sz, sw, sd], i) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.06, sd), mat(stoneCols[i % stoneCols.length], 0.93));
      slab.position.set(sx, terrainHeight(sx, sz) + 0.025, sz);
      slab.rotation.y = hash(i, 2) * 1.2 - 0.6;
      slab.receiveShadow = true;
      slab.castShadow = true;
      scene.add(slab);
    });

    // -----------------------------------------------------------------------
    // Shrine
    // -----------------------------------------------------------------------
    const shrine = createShrine();
    shrine.group.position.set(0.4, 0.1, -2.25);
    shrine.group.scale.setScalar(1.06);
    scene.add(shrine.group);

    // -----------------------------------------------------------------------
    // Sakura trees
    // -----------------------------------------------------------------------
    const treeSpecs: SakuraSpec[] = [
      {
        x: -2.85,
        z: 2.2,
        seed: 3.1,
        trunk: [
          [0, 0, 0],
          [0.06, 0.72, 0.02],
          [0.26, 1.28, 0.06],
          [0.6, 1.68, 0.12],
        ],
        blobs: [
          [0.52, 2.1, 0.28, 0.82],
          [-0.5, 2.16, 0.2, 0.78],
          [1.12, 1.9, 0.24, 0.62],
          [-0.12, 2.6, -0.05, 0.56],
          [0.34, 1.78, -0.42, 0.58],
          [-0.92, 1.76, 0.28, 0.5],
        ],
      },
      {
        x: -1.72,
        z: -2.0,
        seed: 8.4,
        trunk: [
          [0, 0, 0],
          [0.1, 0.9, 0.02],
          [-0.04, 1.6, 0.06],
          [-0.16, 2.1, 0.08],
        ],
        blobs: [
          [-0.62, 2.78, 0.12, 0.86],
          [0.46, 2.84, 0.16, 0.8],
          [-0.12, 3.34, -0.04, 0.64],
          [0.98, 2.52, 0.12, 0.62],
          [-0.98, 2.36, 0.16, 0.56],
          [0.2, 2.34, 0.32, 0.52],
        ],
      },
      {
        x: 2.95,
        z: -2.05,
        seed: 15.2,
        trunk: [
          [0, 0, 0],
          [-0.1, 0.8, 0.02],
          [-0.32, 1.5, 0.06],
          [-0.55, 1.98, 0.1],
        ],
        blobs: [
          [-0.95, 2.55, 0.18, 0.84],
          [-0.05, 2.68, 0.14, 0.8],
          [-1.42, 2.1, 0.24, 0.62],
          [0.42, 2.2, 0.08, 0.6],
          [-0.55, 3.0, -0.04, 0.54],
          [-0.25, 2.1, 0.38, 0.5],
        ],
      },
      {
        x: 1.35,
        z: -3.2,
        seed: 21.7,
        trunk: [
          [0, 0, 0],
          [0.05, 0.8, 0],
          [0.02, 1.5, 0.04],
        ],
        blobs: [
          [-0.12, 2.28, 0.02, 0.68],
          [0.52, 2.16, 0.06, 0.56],
          [-0.6, 2.1, 0.08, 0.52],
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
        pos: [-2.86, 1.05],
        seed: 2,
        specs: [
          [-0.18, 0.05, 2.55, 0.036, -0.1, 0.05],
          [0.05, 0.12, 2.95, 0.04, 0.12, 0.1],
          [0.22, -0.05, 2.35, 0.034, 0.2, -0.06],
          [-0.02, -0.14, 2.75, 0.038, -0.02, -0.12],
          [0.34, 0.14, 1.95, 0.03, 0.25, 0.12],
        ],
      },
      {
        pos: [-1.15, -0.55],
        seed: 7,
        specs: [
          [-0.3, 0.0, 3.65, 0.048, -0.3, 0.06],
          [-0.05, 0.12, 4.05, 0.052, -0.12, 0.14],
          [0.2, -0.04, 3.3, 0.042, 0.18, -0.04],
          [0.36, 0.16, 3.55, 0.045, 0.3, 0.1],
          [-0.42, -0.18, 2.7, 0.036, -0.35, -0.14],
        ],
      },
      {
        pos: [2.2, -2.68],
        seed: 12,
        specs: [
          [0.0, 0.0, 2.3, 0.036, 0.08, 0.04],
          [0.16, 0.1, 2.65, 0.038, 0.2, 0.1],
          [-0.16, -0.06, 2.05, 0.032, -0.16, -0.04],
          [0.05, -0.18, 2.5, 0.034, 0.04, -0.16],
        ],
      },
      {
        pos: [3.78, -0.66],
        seed: 18,
        specs: [
          [-0.12, 0.0, 1.5, 0.03, -0.1, 0.04],
          [0.05, 0.08, 1.82, 0.032, 0.12, 0.08],
          [0.2, -0.06, 1.32, 0.026, 0.2, -0.06],
          [-0.02, -0.14, 1.65, 0.028, -0.02, -0.12],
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
    parasol.position.set(3.02, terrainHeight(3.02, -0.72) - 0.02, -0.72);
    parasol.rotation.y = 0.15;
    scene.add(parasol);

    const pondRocks: Array<[number, number, number, boolean?]> = [
      [-1.95, 0.86, 0.34, true],
      [0.58, 1.22, 0.36, true],
      [2.52, 0.74, 0.38, true],
      [1.78, -1.3, 0.32, false],
      [-1.82, 2.82, 0.4, true],
      [2.05, 0.45, 0.22, true],
      [-0.62, 1.35, 0.2, false],
      [0.78, -1.28, 0.24, true],
      [-3.35, 0.15, 0.34, true],
      [3.42, 1.2, 0.24, true],
      [1.0, 2.05, 0.18, true],
      [-1.1, -3.15, 0.26, true],
      [0.95, 3.02, 0.2, true],
      [1.72, 2.55, 0.22, true],
      [-2.3, 3.25, 0.24, true],
    ];
    pondRocks.forEach(([rx, rz, rr, moss], i) => {
      const b = createBoulder(rr, 31 + i * 2.9, moss !== false, 0.8);
      b.position.set(rx, terrainHeight(rx, rz) + rr * 0.34, rz);
      b.rotation.y = hash(i, 8) * Math.PI * 2;
      scene.add(b);
    });

    const reeds: THREE.Group[] = [];
    const reedSpecs: Array<[number, number, number]> = [
      [-2.05, 0.7, 1.0],
      [1.1, 1.0, 0.95],
      [1.62, -1.1, 1.05],
      [0.32, 0.86, 0.85],
      [2.7, 0.25, 0.9],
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
      rg.position.set(rx, terrainHeight(rx, rz) + 0.02, rz);
      rg.scale.setScalar(rs);
      scene.add(rg);
      reeds.push(rg);
    }

    const tufts: Array<[number, number, number]> = [
      [-2.1, 2.55, 1], [-1.2, 2.2, 0.85], [2.0, 2.4, 0.9], [2.75, 1.55, 0.8],
      [3.2, -1.55, 0.9], [0.9, -1.9, 0.85], [-0.6, -2.6, 0.8], [-3.1, -1.2, 0.85],
      [2.2, -1.6, 0.8], [1.75, 1.9, 0.75], [-0.15, 2.2, 0.8], [-3.3, 1.8, 0.8],
    ];
    for (const [tx, tz, ts] of tufts) {
      const tg = new THREE.Group();
      const tm = mat(0x6ea23c, 0.9);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.24 + hash(i, tx) * 0.1, 3), tm);
        blade.position.set((hash(i, tz) - 0.5) * 0.14, 0.11, (hash(i, tx + 5) - 0.5) * 0.14);
        blade.rotation.set((hash(i, 3) - 0.5) * 0.5, i * 1.3, (hash(i, 4) - 0.5) * 0.5);
        tg.add(blade);
      }
      tg.position.set(tx, terrainHeight(tx, tz), tz);
      tg.scale.setScalar(ts);
      scene.add(tg);
    }

    // -----------------------------------------------------------------------
    // Petals: scattered on ground/water + animated falling petals
    // -----------------------------------------------------------------------
    const petalGeo = new THREE.PlaneGeometry(0.09, 0.058);
    const petalMats = [
      mat(0xf9c3d4, 0.8, { side: THREE.DoubleSide }),
      mat(0xfcdde7, 0.8, { side: THREE.DoubleSide }),
      mat(0xf4a9c0, 0.8, { side: THREE.DoubleSide }),
    ];
    for (let i = 0; i < 150; i++) {
      const theta = hash(i, 1) * Math.PI * 2;
      const rr = Math.sqrt(hash(i, 2)) * (ISLAND_R - 0.35);
      const px = Math.cos(theta) * rr;
      const pz = Math.sin(theta) * rr;
      const f = pondField(px, pz);
      if (f > 0.05 && hash(i, 3) > 0.55) continue;
      const onWater = f > 0.05;
      const py = onWater ? WATER_Y + 0.02 : terrainHeight(px, pz) + 0.015;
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

      sun.intensity = THREE.MathUtils.lerp(sun.intensity, isNight ? 0.2 : isRain ? 1.1 : 2.15, Math.min(1, dt * 8));
      hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isNight ? 0.13 : isRain ? 0.52 : 0.55, Math.min(1, dt * 8));
      fill.intensity = THREE.MathUtils.lerp(fill.intensity, isNight ? 0.1 : 0.4, Math.min(1, dt * 8));
      scene.environmentIntensity = THREE.MathUtils.lerp(scene.environmentIntensity, isNight ? 0.04 : 0.3, Math.min(1, dt * 8));
      (waterMesh.material as THREE.MeshStandardMaterial).roughness = isRain ? 0.15 : 0.32;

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
