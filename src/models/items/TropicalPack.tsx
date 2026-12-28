import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface TropicalPackProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(Math.round(x * 1000) * 12.9898 + Math.round(y * 1000) * 78.233 + Math.round(z * 1000) * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function flatMat(color: number, roughness = 0.82, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness, ...extra });
}

/** Paints each triangle of a non-indexed geometry a slightly different shade of the base color. */
function paintFacets(geo: THREE.BufferGeometry, palette: number[], seed = 1): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) geo.dispose();
  nonIndexed.computeVertexNormals();
  const count = nonIndexed.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 3) {
    const fi = i / 3;
    const c = new THREE.Color(palette[Math.floor(hash3(fi, seed, 3.7) * palette.length) % palette.length]);
    c.offsetHSL(0, 0, (hash3(fi, seed, 8.1) - 0.5) * 0.045);
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIndexed;
}

function trisGeometry(tris: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]>): THREE.BufferGeometry {
  const arr: number[] = [];
  for (const [a, b, c] of tris) arr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  return geo;
}

/* ------------------------------------------------------------------ */
/* Banana leaf: broad, chunky, faceted arched blade with a V-shaped fold */
/* ------------------------------------------------------------------ */
function buildBananaLeaf(length: number, width: number, rise: number, drop: number, palette: number[]): THREE.Mesh {
  const cols = 4; // left edge, mid-left, midrib, mid-right, right edge
  const rows = 7;
  const grid: THREE.Vector3[][] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const halfW = (width / 2) * Math.pow(Math.sin(Math.pow(v, 0.62) * Math.PI), 0.62) * (1 - 0.12 * v);
    const yCenter = rise * Math.sin(v * Math.PI * 0.72) - drop * v * v;
    const zCenter = v * length * 0.96;
    const row: THREE.Vector3[] = [];
    for (let i = 0; i <= cols; i++) {
      const u = (i / cols) * 2 - 1; // -1..1
      const fold = Math.abs(u) * halfW * 0.24;
      const tipCurl = v > 0.72 ? (v - 0.72) * Math.abs(u) * 0.42 : 0;
      row.push(new THREE.Vector3(u * halfW, yCenter - fold - tipCurl, zCenter));
    }
    grid.push(row);
  }
  const tris: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = grid[j][i];
      const b = grid[j][i + 1];
      const c = grid[j + 1][i + 1];
      const d = grid[j + 1][i];
      if ((i + j) % 2 === 0) {
        tris.push([a, b, c], [a, c, d]);
      } else {
        tris.push([a, b, d], [b, c, d]);
      }
    }
  }
  const painted = paintFacets(trisGeometry(tris), palette, 2.3 + length * 4);
  const mesh = new THREE.Mesh(
    painted,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.68, side: THREE.DoubleSide }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Palm fan frond: radiating pointed leaflets on a short petiole        */
/* ------------------------------------------------------------------ */
function buildFanFrond(radius: number, palette: number[], seed: number): THREE.Group {
  const group = new THREE.Group();
  const petioleMat = flatMat(0x4d7c0f, 0.85);
  const petiole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.46, 5), petioleMat);
  petiole.rotation.x = Math.PI / 2;
  petiole.position.z = 0.23;
  group.add(petiole);

  const leafletCount = 15;
  const spread = Math.PI * 0.94; // ~170 degrees fan
  const tris: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [];
  const baseZ = 0.44;
  for (let i = 0; i < leafletCount; i++) {
    const u = (i / (leafletCount - 1)) * 2 - 1; // -1..1
    const angle = u * (spread / 2);
    const len = radius * (0.86 + 0.18 * Math.cos(angle * 0.7) + (hash3(i, seed, 1.2) - 0.5) * 0.12);
    const halfW = 0.105 + 0.03 * (1 - Math.abs(u));
    const dx = Math.sin(angle);
    const dz = Math.cos(angle);
    const px = dz;
    const pz = -dx;
    // Slight downward droop toward the outer tips and edges of the fan
    const droop = -0.12 * len * (0.35 + Math.abs(u) * 0.65);
    const start = new THREE.Vector3(0, 0.02, baseZ);
    const midL = new THREE.Vector3(dx * len * 0.45 + px * halfW, 0.05 + droop * 0.25, baseZ + dz * len * 0.45 + pz * halfW);
    const midR = new THREE.Vector3(dx * len * 0.45 - px * halfW, 0.05 + droop * 0.25, baseZ + dz * len * 0.45 - pz * halfW);
    const crest = new THREE.Vector3(dx * len * 0.48, 0.12 + droop * 0.2, baseZ + dz * len * 0.48);
    const tip = new THREE.Vector3(dx * len, droop, baseZ + dz * len);
    tris.push([start, midL, crest], [start, crest, midR], [midL, tip, crest], [crest, tip, midR]);
  }
  const painted = paintFacets(trisGeometry(tris), palette, seed);
  const blades = new THREE.Mesh(
    painted,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72, side: THREE.DoubleSide }),
  );
  blades.castShadow = true;
  group.add(blades);
  return group;
}

/* ------------------------------------------------------------------ */
/* Banana tree                                                         */
/* ------------------------------------------------------------------ */
function createBananaTree(): { group: THREE.Group; crown: THREE.Group } {
  const group = new THREE.Group();
  const trunkPalette = [0x14532d, 0x166534, 0x1b5e20, 0x15532b, 0x1a6232];
  const trunkMats = trunkPalette.map((c) => flatMat(c, 0.88));

  // Stacked dark-green pseudostem sheaths, wider at the base
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const h = 0.47;
    const rBot = 0.31 - t * 0.085;
    const rTop = 0.29 - t * 0.085;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 7), trunkMats[i % trunkMats.length]);
    seg.position.set(Math.sin(i * 0.5) * 0.012, 0.235 + i * 0.435, 0);
    seg.castShadow = true;
    seg.receiveShadow = true;
    group.add(seg);
    // A small overlapping sheath lip at each joint gives the layered look
    if (i > 0) {
      const lip = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop + 0.018, rBot + 0.012, 0.05, 7),
        trunkMats[(i + 2) % trunkMats.length],
      );
      lip.position.set(seg.position.x, seg.position.y - h / 2 + 0.02, 0);
      group.add(lip);
    }
  }

  const crown = new THREE.Group();
  crown.position.set(0, 3.12, 0);
  group.add(crown);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.36, 7), flatMat(0x15803d, 0.85));
  collar.position.y = -0.06;
  crown.add(collar);

  const leafPaletteLight = [0x10b981, 0x16a34a, 0x22c55e, 0x0ea56f, 0x1eb865];
  const leafPaletteDark = [0x059669, 0x0f9d58, 0x15803d, 0x0b8a55, 0x12a150];
  // Two whorls: upright arching leaves and wider drooping leaves
  const leafDefs: Array<{ yaw: number; pitch: number; len: number; wid: number; rise: number; drop: number; dark: boolean }> = [
    { yaw: 0.05, pitch: -0.44, len: 2.85, wid: 1.14, rise: 1.45, drop: 0.6, dark: false },
    { yaw: 0.78, pitch: -0.18, len: 2.85, wid: 1.12, rise: 1.05, drop: 0.95, dark: true },
    { yaw: 1.56, pitch: -0.5, len: 2.75, wid: 1.08, rise: 1.5, drop: 0.55, dark: false },
    { yaw: 2.34, pitch: -0.16, len: 2.82, wid: 1.14, rise: 1.06, drop: 0.95, dark: true },
    { yaw: 3.12, pitch: -0.46, len: 2.78, wid: 1.1, rise: 1.42, drop: 0.62, dark: false },
    { yaw: 3.9, pitch: -0.14, len: 2.82, wid: 1.14, rise: 1.02, drop: 1.0, dark: true },
    { yaw: 4.68, pitch: -0.48, len: 2.74, wid: 1.08, rise: 1.46, drop: 0.58, dark: false },
    { yaw: 5.46, pitch: -0.16, len: 2.8, wid: 1.12, rise: 1.04, drop: 0.96, dark: true },
    { yaw: 1.15, pitch: 0.24, len: 2.35, wid: 0.98, rise: 0.72, drop: 1.15, dark: false },
    { yaw: 4.02, pitch: 0.22, len: 2.3, wid: 0.96, rise: 0.74, drop: 1.12, dark: true },
    { yaw: 2.75, pitch: 0.28, len: 2.2, wid: 0.92, rise: 0.68, drop: 1.05, dark: true },
    { yaw: 5.9, pitch: 0.2, len: 2.25, wid: 0.94, rise: 0.7, drop: 1.08, dark: false },
  ];
  for (const d of leafDefs) {
    const pivot = new THREE.Group();
    pivot.rotation.y = d.yaw;
    pivot.rotation.x = d.pitch;
    pivot.add(buildBananaLeaf(d.len, d.wid, d.rise, d.drop, d.dark ? leafPaletteDark : leafPaletteLight));
    crown.add(pivot);
  }

  // Hanging banana bunch on a green stalk, 4 tiers of bright yellow fingers
  const bunch = new THREE.Group();
  bunch.position.set(0.24, -0.22, 0.3);
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 1.35, 5), flatMat(0x65a30d, 0.85));
  stalk.position.y = -0.55;
  bunch.add(stalk);

  const bananaMats = [flatMat(0xfacc15, 0.48), flatMat(0xfde047, 0.46), flatMat(0xeab308, 0.5)];
  for (let tier = 0; tier < 4; tier++) {
    const count = 7 - tier;
    const y = -0.16 - tier * 0.25;
    const hand = new THREE.Group();
    hand.position.y = y;
    for (let j = 0; j < count; j++) {
      const a = (j / (count - 1) - 0.5) * Math.PI * 1.1;
      // Each finger curves upward and outward from the central stalk
      const finger = new THREE.Group();
      finger.position.set(Math.sin(a) * 0.09, 0, Math.cos(a) * 0.09);
      finger.rotation.y = a;
      const f1 = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.18, 5), bananaMats[(j + tier) % 3]);
      f1.position.set(0, 0.09, 0.05);
      f1.rotation.x = -0.34;
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.14, 5), bananaMats[(j + tier + 1) % 3]);
      f2.position.set(0, 0.22, 0.11);
      f2.rotation.x = -0.62;
      finger.add(f1, f2);
      hand.add(finger);
    }
    bunch.add(hand);
  }
  const bud = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 5), flatMat(0xa21caf, 0.55));
  bud.position.y = -1.4;
  bud.rotation.x = Math.PI;
  bunch.add(bud);
  const budTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 5), flatMat(0x7e22ce, 0.55));
  budTip.position.y = -1.66;
  budTip.rotation.x = Math.PI;
  bunch.add(budTip);
  crown.add(bunch);

  return { group, crown };
}

/* ------------------------------------------------------------------ */
/* Coconut palm: curved ringed trunk + fan-shaped palmate fronds        */
/* ------------------------------------------------------------------ */
function createCoconutPalm(): { group: THREE.Group; crown: THREE.Group } {
  const group = new THREE.Group();
  const barkA = flatMat(0xa16232, 0.9);
  const barkB = flatMat(0x8a4e25, 0.92);
  const barkRing = flatMat(0x6e3d1c, 0.92);

  let x = 0;
  let y = 0;
  const segCount = 10;
  for (let i = 0; i < segCount; i++) {
    const h = 0.43;
    const t = i / (segCount - 1);
    const rBot = 0.255 - t * 0.085;
    const rTop = 0.235 - t * 0.085;
    const tilt = 0.05 + t * 0.27; // curving clearly to the right
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 8), i % 2 === 0 ? barkA : barkB);
    seg.position.set(x + Math.sin(tilt) * h * 0.45, y + h * 0.5, 0);
    seg.rotation.z = -tilt;
    seg.castShadow = true;
    seg.receiveShadow = true;
    group.add(seg);
    // Dark ring seam at the bottom of each segment
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(rBot + 0.008, rBot + 0.008, 0.038, 8), barkRing);
    ring.position.set(x, y + 0.02, 0);
    ring.rotation.z = -tilt;
    group.add(ring);
    x += Math.sin(tilt) * h * 0.92;
    y += Math.cos(tilt) * h * 0.96;
  }

  const crown = new THREE.Group();
  crown.position.set(x, y, 0);
  group.add(crown);

  const fanPaletteLight = [0x22c55e, 0x4ade80, 0x16a34a, 0x34d399, 0x2ecc71];
  const fanPaletteDark = [0x16a34a, 0x15803d, 0x22c55e, 0x12a150, 0x1db954];
  const fanDefs: Array<{ yaw: number; pitch: number; radius: number; dark: boolean; y: number }> = [
    { yaw: 0.0, pitch: -0.75, radius: 1.38, dark: false, y: 0.06 },
    { yaw: 0.9, pitch: -0.18, radius: 1.55, dark: true, y: 0.0 },
    { yaw: 1.8, pitch: -0.62, radius: 1.4, dark: false, y: 0.05 },
    { yaw: 2.7, pitch: 0.18, radius: 1.48, dark: true, y: -0.06 },
    { yaw: 3.6, pitch: -0.68, radius: 1.42, dark: false, y: 0.06 },
    { yaw: 4.5, pitch: 0.12, radius: 1.5, dark: true, y: -0.05 },
    { yaw: 5.4, pitch: -0.55, radius: 1.38, dark: false, y: 0.03 },
    { yaw: 0.45, pitch: 0.52, radius: 1.35, dark: true, y: -0.1 },
    { yaw: 2.25, pitch: 0.48, radius: 1.3, dark: false, y: -0.1 },
  ];
  for (let i = 0; i < fanDefs.length; i++) {
    const d = fanDefs[i];
    const pivot = new THREE.Group();
    pivot.position.y = d.y;
    pivot.rotation.y = d.yaw;
    pivot.rotation.x = d.pitch;
    pivot.add(buildFanFrond(d.radius, d.dark ? fanPaletteDark : fanPaletteLight, 7.1 + i * 3.3));
    crown.add(pivot);
  }

  // Coconuts tucked in the crown
  const nutMat = flatMat(0x7a4a24, 0.88);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    const nut = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), nutMat);
    nut.position.set(Math.cos(a) * 0.2, -0.17 - (i % 2) * 0.05, Math.sin(a) * 0.2);
    nut.castShadow = true;
    crown.add(nut);
  }

  return { group, crown };
}

/* ------------------------------------------------------------------ */
/* Ground plants                                                      */
/* ------------------------------------------------------------------ */
function createFern(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const rachisMat = flatMat(0x166534, 0.85);
  const leafletPalette = [0x15803d, 0x16a34a, 0x22c55e, 0x14532d];
  for (let i = 0; i < 11; i++) {
    const frond = new THREE.Group();
    frond.rotation.y = (i / 11) * Math.PI * 2 + (i % 2) * 0.12;
    const len = 0.9 + (i % 3) * 0.15;
    const lift = 0.36 + (i % 2) * 0.14;
    const rachis = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, len, 4), rachisMat);
    rachis.rotation.x = Math.PI / 2;
    rachis.position.z = len / 2;
    frond.add(rachis);
    const tris: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [];
    const pairs = 9;
    for (let p = 0; p < pairs; p++) {
      const t = 0.14 + (p / pairs) * 0.82;
      const z = t * len;
      const y = Math.sin(t * Math.PI * 0.72) * lift - t * t * 0.14;
      const leafLen = (0.2 + 0.12 * Math.sin(t * Math.PI)) * (1 - t * 0.35);
      const leafW = 0.055;
      for (const side of [-1, 1]) {
        const base = new THREE.Vector3(0, y, z);
        const tip = new THREE.Vector3(side * leafLen, y - 0.035, z + 0.07);
        const back = new THREE.Vector3(side * leafW, y + 0.015, z - leafW);
        const front = new THREE.Vector3(side * leafW, y + 0.015, z + leafW);
        tris.push([base, front, tip], [base, tip, back]);
      }
    }
    const painted = paintFacets(trisGeometry(tris), leafletPalette, 30 + i * 2.1);
    const leaflets = new THREE.Mesh(
      painted,
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, side: THREE.DoubleSide }),
    );
    leaflets.castShadow = true;
    frond.add(leaflets);
    g.add(frond);
  }
  g.scale.setScalar(scale);
  return g;
}

function createPottedPlant(): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.32, 8), flatMat(0xc2693c, 0.86));
  pot.position.y = 0.16;
  pot.castShadow = true;
  g.add(pot);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.06, 8), flatMat(0xd47b4a, 0.85));
  rim.position.y = 0.31;
  g.add(rim);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 8), flatMat(0x5b3a22, 0.95));
  soil.position.y = 0.34;
  g.add(soil);

  const leafPal = [0x16a34a, 0x22c55e, 0x4ade80, 0x15803d];
  for (let i = 0; i < 16; i++) {
    const a = hash3(i, 2.2, 4.4) * Math.PI * 2;
    const r = 0.05 + hash3(i, 5.1, 1.3) * 0.18;
    const h = 0.36 + hash3(i, 7.7, 3.2) * 0.28;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, h, 4), flatMat(0x15803d, 0.85));
    stem.position.set(Math.cos(a) * r * 0.55, 0.34 + h / 2, Math.sin(a) * r * 0.55);
    stem.rotation.z = -Math.cos(a) * 0.28;
    stem.rotation.x = Math.sin(a) * 0.28;
    g.add(stem);
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075 + hash3(i, 9.3, 2.8) * 0.035, 0), flatMat(leafPal[i % leafPal.length], 0.72));
    leaf.scale.set(1.15, 0.55, 0.85);
    leaf.position.set(Math.cos(a) * r, 0.34 + h, Math.sin(a) * r);
    leaf.rotation.y = a;
    g.add(leaf);
  }
  return g;
}

function createAgave(): THREE.Group {
  const g = new THREE.Group();
  const pal = [0x16a34a, 0x22c55e, 0x15803d, 0x4ade80];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    const len = 0.62 + (i % 2) * 0.14;
    const pivot = new THREE.Group();
    pivot.rotation.y = a;
    const tris: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(-0.12, 0.02, 0), new THREE.Vector3(0.12, 0.02, 0), new THREE.Vector3(0, 0.14, len * 0.5)],
      [new THREE.Vector3(-0.12, 0.02, 0), new THREE.Vector3(0, 0.14, len * 0.5), new THREE.Vector3(0, 0.02, len)],
      [new THREE.Vector3(0.12, 0.02, 0), new THREE.Vector3(0, 0.02, len), new THREE.Vector3(0, 0.14, len * 0.5)],
    ];
    const painted = paintFacets(trisGeometry(tris), pal, 50 + i);
    const blade = new THREE.Mesh(
      painted,
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, side: THREE.DoubleSide }),
    );
    blade.castShadow = true;
    pivot.add(blade);
    g.add(pivot);
  }
  return g;
}

function createBirdOfParadise(): THREE.Group {
  const g = new THREE.Group();
  // Broad basal leaves
  const leafPal = [0x15803d, 0x16a34a, 0x22c55e];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const pivot = new THREE.Group();
    pivot.rotation.y = a;
    pivot.add(buildBananaLeaf(0.62, 0.2, 0.22, 0.16, leafPal));
    g.add(pivot);
  }
  // Orange spikes with yellow tips on slender stems
  for (let i = 0; i < 3; i++) {
    const a = -0.6 + i * 0.65;
    const h = 0.62 + (i % 2) * 0.18;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, h, 4), flatMat(0x15803d, 0.85));
    stem.position.set(Math.sin(a) * 0.1, h / 2, Math.cos(a) * 0.1);
    stem.rotation.z = -Math.sin(a) * 0.28;
    g.add(stem);
    const bract = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 4), flatMat(i === 1 ? 0xf97316 : 0xea580c, 0.55));
    bract.position.set(Math.sin(a) * 0.18, h + 0.06, Math.cos(a) * 0.16);
    bract.rotation.z = -Math.sin(a) * 0.5 - 0.35;
    bract.rotation.x = 0.25;
    g.add(bract);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.13, 4), flatMat(0xfacc15, 0.5));
    tip.position.set(Math.sin(a) * 0.22, h + 0.17, Math.cos(a) * 0.18);
    tip.rotation.z = -Math.sin(a) * 0.5 - 0.35;
    g.add(tip);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */
export function TropicalPack({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: TropicalPackProps) {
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
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xd9dde1);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xd9dde1, 0.012);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.35;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, (container.clientWidth || 800) / (container.clientHeight || 500), 0.1, 100);
    const defaultCamPos = new THREE.Vector3(5.2, 4.05, 11.4);
    const defaultTarget = new THREE.Vector3(0.05, 1.85, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.copy(defaultTarget);
    controls.minDistance = 5;
    controls.maxDistance = 22;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    const hemi = new THREE.HemisphereLight(0xffffff, 0x8a94a0, 0.72);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff6e5, 2.1);
    sun.position.set(-5, 11, 7);
    sun.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -7;
      sun.shadow.camera.right = 7;
      sun.shadow.camera.top = 7;
      sun.shadow.camera.bottom = -7;
      sun.shadow.bias = -0.0005;
    }
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xd8ecff, 0.45);
    fill.position.set(6, 4, -6);
    scene.add(fill);

    // Smooth circular grey studio pedestal (matches reference)
    const pedestalSide = new THREE.Mesh(
      new THREE.CylinderGeometry(3.65, 3.68, 0.52, 36),
      flatMat(0xa9aeb4, 0.88),
    );
    pedestalSide.position.y = -0.26;
    pedestalSide.receiveShadow = true;
    scene.add(pedestalSide);
    const pedestalTop = new THREE.Mesh(
      new THREE.CylinderGeometry(3.63, 3.65, 0.06, 36),
      flatMat(0xdadde0, 0.9),
    );
    pedestalTop.position.y = 0.0;
    pedestalTop.receiveShadow = true;
    scene.add(pedestalTop);

    // Two hero trees, well separated like the reference
    const banana = createBananaTree();
    banana.group.position.set(-1.95, 0.03, -0.15);
    scene.add(banana.group);

    const palm = createCoconutPalm();
    palm.group.position.set(1.5, 0.03, 0.25);
    scene.add(palm.group);

    // Ground props matching the reference layout
    const fern = createFern(1.18);
    fern.position.set(-2.15, 0.03, 0.8);
    scene.add(fern);

    const potted = createPottedPlant();
    potted.position.set(-0.95, 0.03, 0.72);
    scene.add(potted);

    const agave = createAgave();
    agave.position.set(0.3, 0.03, 0.5);
    scene.add(agave);

    const coconuts = new THREE.Group();
    const nutMat = flatMat(0x8b562e, 0.9);
    const nutDefs: Array<[number, number, number, number]> = [
      [1.05, 0.22, 0.92, 0.24],
      [1.55, 0.17, 1.22, 0.21],
      [1.45, 0.14, 0.62, 0.18],
    ];
    for (const [nx, ny, nz, r] of nutDefs) {
      const n = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), nutMat);
      n.scale.set(1.05, 0.92, 1.0);
      n.position.set(nx, ny, nz);
      n.rotation.set(hash3(nx, ny, 1) * 2, hash3(nz, ny, 2) * 2, 0);
      n.castShadow = true;
      n.receiveShadow = true;
      coconuts.add(n);
    }
    scene.add(coconuts);

    const bird = createBirdOfParadise();
    bird.position.set(2.3, 0.03, 0.75);
    scene.add(bird);

    // Rain particles
    const rainCount = 220;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (hash3(i, 1, 2) - 0.5) * 10;
      rainPos[i * 3 + 1] = hash3(i, 3, 4) * 8;
      rainPos[i * 3 + 2] = (hash3(i, 5, 6) - 0.5) * 10;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.12, transparent: true, opacity: 0.82 }),
    );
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
        isNight ? 0x0f172a : isRain ? 0x94a3b8 : stage === 'dark' ? 0x111827 : 0xd9dde1,
      );
      bgColor.copy(targetBg);
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgColor);

      sun.intensity = THREE.MathUtils.lerp(sun.intensity, isNight ? 0.45 : isRain ? 1.1 : 2.1, Math.min(1, dt * 10));
      hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isNight ? 0.28 : 0.72, Math.min(1, dt * 10));

      const wind = isRain ? 0.065 : 0.028;
      banana.crown.rotation.z = Math.sin(elapsed * 1.6) * wind;
      banana.crown.rotation.x = Math.cos(elapsed * 1.2) * wind * 0.5;
      palm.crown.rotation.z = Math.cos(elapsed * 1.35) * wind * 1.2;
      palm.crown.rotation.x = Math.sin(elapsed * 1.1) * wind * 0.6;

      rain.visible = isRain;
      if (isRain) {
        const attr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let ry = attr.getY(i) - (isPlaying ? dt * spd * 9.0 : 0);
          if (ry < 0) ry = 8;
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
      data-testid="canvas-tropical-pack"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default TropicalPack;
