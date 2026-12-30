import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface CityParkPackProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------
function hash(a: number, b = 0, c = 0): number {
  const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function shade(hex: number, f: number): number {
  return new THREE.Color(hex).multiplyScalar(f).getHex();
}

const mat = (color: number, roughness = 0.9, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, flatShading: true, ...extra });

// ---------------------------------------------------------------------------
// Rounded-square geometry helpers (road loop, curbs, plinth)
// ---------------------------------------------------------------------------
function traceRounded(target: THREE.Shape | THREE.Path, half: number, r: number) {
  const a = half - r;
  target.moveTo(-a, -half);
  target.lineTo(a, -half);
  target.absarc(a, -a, r, -Math.PI / 2, 0, false);
  target.lineTo(half, a);
  target.absarc(a, a, r, 0, Math.PI / 2, false);
  target.lineTo(-a, half);
  target.absarc(-a, a, r, Math.PI / 2, Math.PI, false);
  target.lineTo(-half, -a);
  target.absarc(-a, -a, r, Math.PI, Math.PI * 1.5, false);
  target.closePath();
}

function roundedShape(half: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  traceRounded(s, half, r);
  return s;
}

function roundedPath(half: number, r: number): THREE.Path {
  const p = new THREE.Path();
  traceRounded(p, half, r);
  return p;
}

function makePlate(
  half: number,
  r: number,
  y: number,
  thick: number,
  material: THREE.Material | THREE.Material[],
  hole?: [number, number],
): THREE.Mesh {
  const shape = roundedShape(half, r);
  if (hole) shape.holes.push(roundedPath(hole[0], hole[1]));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 20 });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

// Perimeter sampler for the rounded-square road centreline, parameterised by arc length.
// Order: left straight (+b) -> bottom-left straight (+a) -> bottom-right (-b) -> top (-a).
const LANE_H = 4.88;
const LANE_R = 2.265;
const LANE_C = LANE_H - LANE_R;
const ROAD_STRAIGHT = 2 * LANE_C;
const ROAD_ARC = (Math.PI / 2) * LANE_R;
const ROAD_PERIMETER = 4 * (ROAD_STRAIGHT + ROAD_ARC);

function sampleRoad(sIn: number): { x: number; z: number; tx: number; tz: number } {
  let s = ((sIn % ROAD_PERIMETER) + ROAD_PERIMETER) % ROAD_PERIMETER;
  const H = LANE_H;
  const R = LANE_R;
  const c = LANE_C;
  if (s < ROAD_STRAIGHT) return { x: -H, z: -c + s, tx: 0, tz: 1 };
  s -= ROAD_STRAIGHT;
  if (s < ROAD_ARC) {
    const th = Math.PI - s / R;
    return { x: -c + R * Math.cos(th), z: c + R * Math.sin(th), tx: Math.sin(th), tz: -Math.cos(th) };
  }
  s -= ROAD_ARC;
  if (s < ROAD_STRAIGHT) return { x: -c + s, z: H, tx: 1, tz: 0 };
  s -= ROAD_STRAIGHT;
  if (s < ROAD_ARC) {
    const th = Math.PI / 2 - s / R;
    return { x: c + R * Math.cos(th), z: c + R * Math.sin(th), tx: Math.sin(th), tz: -Math.cos(th) };
  }
  s -= ROAD_ARC;
  if (s < ROAD_STRAIGHT) return { x: H, z: c - s, tx: 0, tz: -1 };
  s -= ROAD_STRAIGHT;
  if (s < ROAD_ARC) {
    const th = -s / R;
    return { x: c + R * Math.cos(th), z: -c + R * Math.sin(th), tx: Math.sin(th), tz: -Math.cos(th) };
  }
  s -= ROAD_ARC;
  if (s < ROAD_STRAIGHT) return { x: c - s, z: -H, tx: -1, tz: 0 };
  s -= ROAD_STRAIGHT;
  const th = -Math.PI / 2 - s / R;
  return { x: -c + R * Math.cos(th), z: -c + R * Math.sin(th), tx: Math.sin(th), tz: -Math.cos(th) };
}

// ---------------------------------------------------------------------------
// Low-poly props
// ---------------------------------------------------------------------------
function createCar(colorHex: number): {
  group: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
} {
  const g = new THREE.Group();
  const paint = mat(colorHex, 0.42, { flatShading: false, metalness: 0.06 });
  const paintDark = mat(shade(colorHex, 0.72), 0.5, { flatShading: false });
  const glassLight = mat(0x7f97b0, 0.25, { flatShading: false, metalness: 0.12 });
  const glassDark = mat(0x2c3644, 0.22, { flatShading: false, metalness: 0.12 });
  const dark = mat(0x272b32, 0.85, { flatShading: false });
  const tire = mat(0x1b1e23, 0.95, { flatShading: false });
  const hub = mat(0xc3c9d0, 0.5, { flatShading: false });

  // Local +Z is the driving direction.
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.19, 0.84), paint);
  body.position.set(0, 0.2, 0);
  body.castShadow = true;
  g.add(body);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.055, 0.24), paint);
  hood.position.set(0, 0.305, 0.295);
  hood.castShadow = true;
  g.add(hood);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.17, 0.47), paint);
  cabin.position.set(0, 0.375, -0.085);
  cabin.castShadow = true;
  g.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.385, 0.03, 0.46), paint);
  roof.position.set(0, 0.47, -0.085);
  roof.castShadow = true;
  g.add(roof);

  // Glazing
  const wind = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.19, 0.025), glassLight);
  wind.position.set(0, 0.385, 0.148);
  wind.rotation.x = -0.5;
  const rear = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.14, 0.022), glassDark);
  rear.position.set(0, 0.39, -0.305);
  rear.rotation.x = 0.18;
  g.add(wind, rear);
  for (const s of [-1, 1]) {
    for (const [wz, wl] of [
      [0.015, 0.155],
      [-0.17, 0.135],
    ] as Array<[number, number]>) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.115, wl), glassDark);
      side.position.set(s * 0.192, 0.39, wz);
      g.add(side);
    }
  }

  // Wheels + hubcaps
  for (const sx of [-1, 1]) {
    for (const sz of [-0.25, 0.255]) {
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.07, 12), tire);
      tyre.rotation.z = Math.PI / 2;
      tyre.position.set(sx * 0.195, 0.088, sz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.075, 8), hub);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(sx * 0.195, 0.088, sz);
      g.add(tyre, cap);
    }
  }

  // Bumpers, grille, lights
  for (const s of [-1, 1]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.05), dark);
    bumper.position.set(0, 0.135, s * 0.415);
    g.add(bumper);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.018), paintDark);
  grille.position.set(0, 0.185, 0.43);
  g.add(grille);

  const headlightMat = mat(0xfff6d8, 0.3, { emissive: 0xffe9a8, emissiveIntensity: 0.15 });
  const taillightMat = mat(0xe8483c, 0.4, { emissive: 0xff4a3a, emissiveIntensity: 0.15 });
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.022), headlightMat);
    hl.position.set(s * 0.135, 0.255, 0.428);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.022), taillightMat);
    tl.position.set(s * 0.14, 0.26, -0.428);
    g.add(hl, tl);
  }
  g.scale.set(1.18, 1.12, 1.24);
  return { group: g, headlightMat, taillightMat };
}

function createStreetLamp(): {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  haloMat: THREE.MeshBasicMaterial;
} {
  const g = new THREE.Group();
  const metal = mat(0x3d3b3c, 0.6, { metalness: 0.25 });
  const metalLight = mat(0x565250, 0.65, { metalness: 0.2 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.082, 0.2, 6), metal);
  base.position.y = 0.1;
  base.castShadow = true;
  const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.05, 0.045, 6), metalLight);
  baseRing.position.y = 0.215;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.03, 0.68, 6), metal);
  pole.position.y = 0.55;
  pole.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.026, 0.04, 6), metal);
  collar.position.y = 0.91;
  g.add(base, baseRing, pole, collar);

  const bulbMat = mat(0xfff0b8, 0.42, { emissive: 0xffc65a, emissiveIntensity: 0.34 });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.062, 0.22, 4, 1, false), bulbMat);
  lantern.rotation.y = Math.PI / 4;
  lantern.position.y = 1.04;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.022, 0.132), metal);
  rim.position.y = 1.158;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.132, 0.105, 4), metal);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 1.222;
  cap.castShadow = true;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.02, 5, 4), metal);
  finial.position.y = 1.288;
  g.add(lantern, rim, cap, finial);

  const haloMat = new THREE.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, opacity: 0, depthWrite: false });
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), haloMat);
  halo.position.y = 1.04;
  g.add(halo);
  return { group: g, bulbMat, haloMat };
}

function createBench(): THREE.Group {
  const g = new THREE.Group();
  const woodA = mat(0xd9ae79, 0.88, { flatShading: false });
  const woodB = mat(0xcb9c64, 0.88, { flatShading: false });
  const iron = mat(0x4a4d56, 0.62, { metalness: 0.28 });

  // Seat slats (local +Z faces forward)
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.028, 0.068), i % 2 ? woodB : woodA);
    slat.position.set(0, 0.245, -0.06 + i * 0.085);
    slat.castShadow = true;
    g.add(slat);
  }
  // Backrest slats
  for (let i = 0; i < 2; i++) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.028), i % 2 ? woodB : woodA);
    back.position.set(0, 0.325 + i * 0.088, -0.128 - i * 0.016);
    back.rotation.x = -0.16;
    back.castShadow = true;
    g.add(back);
  }
  for (const s of [-1, 1]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.24, 0.034), iron);
    legF.position.set(s * 0.36, 0.12, 0.075);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.44, 0.034), iron);
    legB.position.set(s * 0.36, 0.215, -0.128);
    legB.rotation.x = -0.16;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.245), iron);
    frame.position.set(s * 0.385, 0.235, 0.005);
    legF.castShadow = true;
    legB.castShadow = true;
    g.add(legF, legB, frame);
  }
  return g;
}

function createRoundTree(h: number, w: number, tint: number, seed = 0): THREE.Group {
  const g = new THREE.Group();
  const trunkH = Math.min(0.46, h * 0.32);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.078, trunkH + 0.18, 6),
    mat(0x72452a, 0.95, { flatShading: false }),
  );
  trunk.position.y = (trunkH + 0.18) / 2 - 0.02;
  trunk.castShadow = true;
  g.add(trunk);

  const ico = new THREE.IcosahedronGeometry(1, 1);
  const rot = hash(seed, 7) * Math.PI * 2;
  const canopyBottom = 0.16;
  const ch = h - canopyBottom;
  const sideSign = seed % 2 === 0 ? 1 : -1;

  // Wide lower body of the egg-shaped canopy
  const main = new THREE.Mesh(ico, mat(tint, 0.93));
  main.position.set(0, canopyBottom + ch * 0.43, 0);
  main.scale.set(w * 0.47, ch * 0.44, w * 0.45);
  main.rotation.set(0.22 + hash(seed, 1) * 0.25, rot, 0.12 + hash(seed, 2) * 0.2);
  main.castShadow = true;
  g.add(main);

  // Rounded top lobe forming the crown
  const top = new THREE.Mesh(ico, mat(shade(tint, 1.08), 0.93));
  top.position.set((hash(seed, 3) - 0.5) * w * 0.12, h - ch * 0.34, (hash(seed, 4) - 0.5) * w * 0.1);
  top.scale.set(w * 0.33, ch * 0.35, w * 0.32);
  top.rotation.set(hash(seed, 5) * 0.6, rot + 1.1, hash(seed, 6) * 0.6);
  top.castShadow = true;
  g.add(top);

  // Bulging side lobe for an irregular silhouette
  const side = new THREE.Mesh(ico, mat(shade(tint, 0.94), 0.93));
  side.position.set(sideSign * w * 0.2, canopyBottom + ch * 0.42, -sideSign * w * 0.08);
  side.scale.set(w * 0.28, ch * 0.33, w * 0.27);
  side.rotation.set(hash(seed, 8) * 0.7, rot + 2.3, hash(seed, 9) * 0.7);
  side.castShadow = true;
  g.add(side);

  // Small far-side lobe near the top
  const lobe = new THREE.Mesh(ico, mat(shade(tint, 1.02), 0.93));
  lobe.position.set(-sideSign * w * 0.15, canopyBottom + ch * 0.6, sideSign * w * 0.12);
  lobe.scale.set(w * 0.23, ch * 0.26, w * 0.22);
  lobe.rotation.set(0.5, rot + 3.4, 0.4);
  lobe.castShadow = true;
  g.add(lobe);
  return g;
}

function createPine(h: number, w: number, tint: number, seed = 0): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.062, 0.36, 6),
    mat(0x6a4024, 0.95, { flatShading: false }),
  );
  trunk.position.y = 0.18;
  trunk.castShadow = true;
  g.add(trunk);

  const baseR = w * 0.5;
  const tiers = 4;
  const ch = h * 0.43;
  const apexFracs = [0.56, 0.72, 0.87, 1.0];
  const radFracs = [1.0, 0.8, 0.6, 0.38];
  for (let i = 0; i < tiers; i++) {
    const apex = h * apexFracs[i];
    const r = baseR * radFracs[i];
    const tierH = ch * (1 - 0.07 * i);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r, tierH, 7),
      mat(shade(tint, 0.86 + i * 0.065), 0.93),
    );
    cone.position.y = apex - tierH / 2;
    cone.rotation.y = seed * 0.83 + i * 0.62;
    cone.castShadow = true;
    g.add(cone);
  }
  return g;
}

interface PersonOpts {
  shirt: number;
  pants?: number;
  hair?: number;
  skin?: number;
  sitting?: boolean;
  child?: boolean;
  stride?: number;
  facing?: number;
  longPants?: boolean;
  scale?: number;
}

function createPerson(o: PersonOpts): THREE.Group {
  const g = new THREE.Group();
  const skin = mat(o.skin ?? 0xf0c39c, 0.85);
  const hair = mat(o.hair ?? 0x5b3c26, 0.92);
  const top = mat(o.shirt, 0.86);
  const bottom = mat(o.pants ?? 0x3f5d84, 0.9);
  const shoe = mat(0x5a3b2b, 0.9);

  const addHead = (hy: number, hz: number) => {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.105, 0.105), skin);
    head.position.set(0, hy, hz);
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.117, 0.045, 0.117), hair);
    hairTop.position.set(0, hy + 0.062, hz);
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.117, 0.105, 0.036), hair);
    hairBack.position.set(0, hy + 0.008, hz - 0.056);
    g.add(head, hairTop, hairBack);
  };

  if (o.sitting) {
    for (const s of [-1, 1]) {
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.062, 0.19), bottom);
      thigh.position.set(s * 0.04, 0.25, 0.075);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.23, 0.056), bottom);
      shin.position.set(s * 0.04, 0.13, 0.16);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.04, 0.09), shoe);
      foot.position.set(s * 0.04, 0.022, 0.175);
      g.add(thigh, shin, foot);
    }
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.22, 0.085), top);
    torso.position.set(0, 0.375, -0.02);
    g.add(torso);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.18, 0.046), top);
      arm.position.set(s * 0.088, 0.365, 0.026);
      arm.rotation.x = -0.55;
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.04), skin);
      forearm.position.set(s * 0.088, 0.28, 0.105);
      forearm.rotation.x = -0.55;
      g.add(arm, forearm);
    }
    addHead(0.545, -0.02);
  } else {
    const stride = o.stride ?? 0;
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.15, 0.064), bottom);
      leg.position.set(s * 0.04, 0.295, Math.sin(s * stride) * 0.03);
      leg.rotation.x = s * stride;
      const shinMat = o.longPants ? bottom : skin;
      const shin = new THREE.Mesh(new THREE.BoxGeometry(o.longPants ? 0.05 : 0.042, 0.18, 0.046), shinMat);
      shin.position.set(s * 0.04, 0.14, 0.02 + Math.sin(s * stride) * 0.045);
      shin.rotation.x = s * stride * 0.7;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.04, 0.088), shoe);
      foot.position.set(s * 0.04, 0.022, 0.03 + Math.sin(s * stride) * 0.075);
      g.add(leg, shin, foot);
    }
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.235, 0.082), top);
    torso.position.set(0, 0.445, 0);
    g.add(torso);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.13, 0.046), top);
      arm.position.set(s * 0.088, 0.475, 0);
      arm.rotation.x = -s * stride * 0.85;
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.04), skin);
      forearm.position.set(s * 0.088, 0.36, Math.sin(s * stride) * 0.05);
      forearm.rotation.x = s * stride * 0.6;
      g.add(arm, forearm);
    }
    addHead(0.625, 0);
  }
  if (o.child) g.scale.multiplyScalar(0.68);
  if (o.scale) g.scale.multiplyScalar(o.scale);
  if (o.facing) g.rotation.y = o.facing;
  g.traverse((m) => {
    if (m instanceof THREE.Mesh) m.castShadow = true;
  });
  return g;
}

function createGazebo(): THREE.Group {
  const g = new THREE.Group();
  const wood = mat(0xb4886b, 0.9, { flatShading: false });
  const woodLight = mat(0xbd9274, 0.9, { flatShading: false });
  const woodDark = mat(0x63483a, 0.92, { flatShading: false });
  const woodFloor = mat(0x8f6a4c, 0.92, { flatShading: false });
  const cream = mat(0xe7ddca, 0.88, { flatShading: false });
  const creamDark = mat(0xd3c3a9, 0.9, { flatShading: false });
  const roofMat = mat(0xb08e82, 0.9, { flatShading: true });
  const eaveMat = mat(0xdac5aa, 0.9, { flatShading: false });
  const roofDark = mat(0x8e7067, 0.9, { flatShading: true });

  // Octagonal wooden deck
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.555, 0.6, 0.15, 8), wood);
  deck.rotation.y = Math.PI / 8;
  deck.position.y = 0.075;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.475, 0.475, 0.012, 8), woodFloor);
  floor.rotation.y = Math.PI / 8;
  floor.position.y = 0.152;
  g.add(floor);

  // Wide stairs on the +b face and a small side step on the +a face
  const stepDefs: Array<[number, number, number]> = [
    [0.42, 0.1, 0.6],
    [0.46, 0.065, 0.705],
    [0.5, 0.032, 0.795],
  ];
  for (const [sw, sh, sz] of stepDefs) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.13), woodLight);
    step.position.set(0, sh / 2, sz);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }
  const sideStep = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.32), woodLight);
  sideStep.position.set(0.6, 0.035, 0.06);
  sideStep.castShadow = true;
  sideStep.receiveShadow = true;
  g.add(sideStep);

  // 8 slim cream posts
  const postR = 0.475;
  for (let i = 0; i < 8; i++) {
    const ang = ((22.5 + i * 45) * Math.PI) / 180;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.8, 0.058), cream);
    post.position.set(Math.cos(ang) * postR, 0.55, Math.sin(ang) * postR);
    post.rotation.y = -ang;
    post.castShadow = true;
    g.add(post);
  }

  // Octagonal walls: dark wood lower panels, cream lattice upper bands
  const railR = postR * Math.cos(Math.PI / 8);
  const chord = 2 * postR * Math.sin(Math.PI / 8);
  const addBar = (beta: number, ry: number, off: number, y: number, h: number, matUsed: THREE.Material, w = 0.03) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), matUsed);
    const tx = Math.cos(beta + Math.PI / 2);
    const tz = Math.sin(beta + Math.PI / 2);
    bar.position.set(Math.cos(beta) * railR + tx * off, y, Math.sin(beta) * railR + tz * off);
    bar.rotation.y = ry;
    g.add(bar);
  };
  for (let i = 0; i < 8; i++) {
    const beta = (i * 45 * Math.PI) / 180;
    const ry = Math.PI / 2 - beta;
    const mx = Math.cos(beta) * railR;
    const mz = Math.sin(beta) * railR;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(chord + 0.055, 0.062, 0.045), cream);
    beam.position.set(mx, 0.905, mz);
    beam.rotation.y = ry;
    g.add(beam);

    if (i === 1) {
      // Front opening: low cream balustrade across the doorway, open above
      const lowRail = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.9, 0.04, 0.045), cream);
      lowRail.position.set(mx, 0.445, mz);
      lowRail.rotation.y = ry;
      const botRail = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.9, 0.035, 0.04), creamDark);
      botRail.position.set(mx, 0.18, mz);
      botRail.rotation.y = ry;
      g.add(lowRail, botRail);
      for (let k = 0; k < 5; k++) {
        addBar(beta, ry, (k - 2) * chord * 0.165, 0.315, 0.25, cream, 0.026);
      }
      continue;
    }

    if (i === 2) {
      // Stairs face: partial side walls either side of the stair opening
      for (const side of [-1, 1]) {
        const off = side * chord * 0.36;
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.26, 0.28, 0.04), woodDark);
        skirt.position.set(mx + Math.cos(beta + Math.PI / 2) * off, 0.29, mz + Math.sin(beta + Math.PI / 2) * off);
        skirt.rotation.y = ry;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.28, 0.045, 0.045), cream);
        rail.position.set(mx + Math.cos(beta + Math.PI / 2) * off, 0.47, mz + Math.sin(beta + Math.PI / 2) * off);
        rail.rotation.y = ry;
        g.add(skirt, rail);
        for (let k = 0; k < 2; k++) {
          addBar(beta, ry, off + (k - 0.5) * chord * 0.09, 0.66, 0.33, cream, 0.026);
        }
      }
      continue;
    }

    if (i === 0) {
      // Solid brown side wall with a narrow upper lattice
      const panel = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.98, 0.55, 0.04), woodDark);
      panel.position.set(mx, 0.44, mz);
      panel.rotation.y = ry;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.86, 0.04, 0.045), creamDark);
      rail.position.set(mx, 0.755, mz);
      rail.rotation.y = ry;
      g.add(panel, rail);
      for (let k = 0; k < 3; k++) {
        addBar(beta, ry, (k - 1) * chord * 0.22, 0.815, 0.1, cream, 0.042);
      }
      continue;
    }

    // Remaining faces: dark brown lower skirt + cream upper balustrade
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.96, 0.38, 0.04), woodDark);
    skirt.position.set(mx, 0.34, mz);
    skirt.rotation.y = ry;
    const lowRail = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.9, 0.042, 0.048), cream);
    lowRail.position.set(mx, 0.545, mz);
    lowRail.rotation.y = ry;
    g.add(skirt, lowRail);
    for (let k = 0; k < 4; k++) {
      addBar(beta, ry, (k - 1.5) * chord * 0.2, 0.71, 0.31, cream, 0.026);
    }
  }

  // Interior: dark backdrop, wooden kiosk counter, shelf/door on the left
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.7, 0.035), woodDark);
  backWall.position.set(0.185, 0.49, 0.185);
  backWall.rotation.y = Math.PI / 4;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.11), mat(0xc1996f, 0.9, { flatShading: false }));
  counter.position.set(0.225, 0.43, 0.225);
  counter.rotation.y = Math.PI / 4;
  counter.castShadow = true;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.145), creamDark);
  counterTop.position.set(0.225, 0.596, 0.225);
  counterTop.rotation.y = Math.PI / 4;
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.04), mat(0x4a3836, 0.92, { flatShading: false }));
  doorPanel.position.set(0.115, 0.39, 0.275);
  doorPanel.rotation.y = Math.PI / 4;
  const shelfMat = mat(0xb4886b, 0.9, { flatShading: false });
  for (let k = 0; k < 3; k++) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.045), shelfMat);
    board.position.set(0.09, 0.28 + k * 0.11, 0.245 + k * 0.03);
    board.rotation.y = Math.PI / 4;
    g.add(board);
  }
  g.add(backWall, counter, counterTop, doorPanel);

  // Eave band, roof cone, dark vent cupola + finial
  const fascia = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 8), creamDark);
  fascia.rotation.y = Math.PI / 8;
  fascia.position.y = 0.945;
  const eave = new THREE.Mesh(new THREE.CylinderGeometry(0.638, 0.61, 0.045, 8), eaveMat);
  eave.rotation.y = Math.PI / 8;
  eave.position.y = 0.978;
  eave.castShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.638, 0.29, 8), roofMat);
  roof.rotation.y = Math.PI / 8;
  roof.position.y = 0.985 + 0.145;
  roof.castShadow = true;
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.065, 8), roofDark);
  vent.rotation.y = Math.PI / 8;
  vent.position.y = 1.275;
  const finialCap = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.11, 8), roofDark);
  finialCap.rotation.y = Math.PI / 8;
  finialCap.position.y = 1.36;
  finialCap.castShadow = true;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), roofDark);
  knob.position.y = 1.425;
  g.add(fascia, eave, roof, vent, finialCap, knob);
  return g;
}

function createFountain(): THREE.Group {
  const g = new THREE.Group();
  const stone = mat(0xd8dbdb, 0.82, { flatShading: false });
  const stoneLight = mat(0xe7e9e9, 0.8, { flatShading: false });
  const water = mat(0x62a6d8, 0.3, { flatShading: false, metalness: 0.05 });
  const waterDark = mat(0x3f73b5, 0.35, { flatShading: false, metalness: 0.05 });

  const ringShape = (outer: number, inner: number) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, outer, 0, Math.PI * 2, false);
    const h = new THREE.Path();
    h.absarc(0, 0, inner, 0, Math.PI * 2, true);
    s.holes.push(h);
    return s;
  };

  // Basin wall (hollow ring) with flat water inside
  const basinGeo = new THREE.ExtrudeGeometry(ringShape(0.335, 0.268), { depth: 0.115, bevelEnabled: false, curveSegments: 18 });
  basinGeo.rotateX(-Math.PI / 2);
  const basin = new THREE.Mesh(basinGeo, stone);
  basin.castShadow = true;
  basin.receiveShadow = true;
  const rimGeo = new THREE.ExtrudeGeometry(ringShape(0.345, 0.272), { depth: 0.028, bevelEnabled: false, curveSegments: 18 });
  rimGeo.rotateX(-Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, stoneLight);
  rim.position.y = 0.108;
  rim.castShadow = true;
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.02, 20), water);
  pool.position.y = 0.104;
  const poolDeep = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.01, 16), waterDark);
  poolDeep.position.set(-0.075, 0.113, -0.025);
  g.add(basin, rim, pool, poolDeep);

  // Octagonal pedestal, flared support and hollow bowl
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.078, 0.31, 8), stone);
  pedestal.position.y = 0.255;
  pedestal.castShadow = true;
  const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.062, 0.07, 10), stone);
  flare.position.y = 0.44;
  flare.castShadow = true;
  const bowlGeo = new THREE.ExtrudeGeometry(ringShape(0.19, 0.152), { depth: 0.085, bevelEnabled: false, curveSegments: 14 });
  bowlGeo.rotateX(-Math.PI / 2);
  const bowl = new THREE.Mesh(bowlGeo, stoneLight);
  bowl.position.y = 0.47;
  bowl.castShadow = true;
  const bowlFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.12, 0.03, 14), stone);
  bowlFloor.position.y = 0.485;
  const bowlWater = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.156, 0.018, 14), water);
  bowlWater.position.y = 0.538;
  const jetBase = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.05, 0.05, 8), stone);
  jetBase.position.y = 0.555;
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.075, 8), stoneLight);
  jet.position.y = 0.605;
  const jetTip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), stoneLight);
  jetTip.position.y = 0.655;
  g.add(pedestal, flare, bowl, bowlFloor, bowlWater, jetBase, jet, jetTip);
  return g;
}

function createFlowerBed(radius: number, angle: number, halfAngleDeg: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  g.rotation.y = -angle;
  const half = (halfAngleDeg * Math.PI) / 180;
  const T = 0.3;
  const Ro = radius + T / 2;
  const Ri = radius - T / 2;
  const rimMat = mat(0x8a6d52, 0.92, { flatShading: false });
  const sideMat = mat(0x755d47, 0.92, { flatShading: false });
  const soilMat = mat(0x3f3a2b, 0.95, { flatShading: false });

  // Curved raised planter box
  const shape = new THREE.Shape();
  shape.absarc(0, 0, Ro, -half, half, false);
  shape.lineTo(Math.cos(half) * Ri, Math.sin(half) * Ri);
  shape.absarc(0, 0, Ri, half, -half, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false, curveSegments: 16 });
  geo.rotateX(-Math.PI / 2);
  const bed = new THREE.Mesh(geo, [rimMat, sideMat]);
  bed.castShadow = true;
  bed.receiveShadow = true;
  g.add(bed);

  // Dark soil inset on top
  const soilShape = new THREE.Shape();
  const Ro2 = Ro - 0.03;
  const Ri2 = Ri + 0.03;
  const h2 = half * 0.985;
  soilShape.absarc(0, 0, Ro2, -h2, h2, false);
  soilShape.lineTo(Math.cos(h2) * Ri2, Math.sin(h2) * Ri2);
  soilShape.absarc(0, 0, Ri2, h2, -h2, true);
  soilShape.closePath();
  const soilGeo = new THREE.ShapeGeometry(soilShape, 12);
  soilGeo.rotateX(-Math.PI / 2);
  const soil = new THREE.Mesh(soilGeo, soilMat);
  soil.position.y = 0.083;
  soil.receiveShadow = true;
  g.add(soil);

  const leafPalette = [0x2f6b2a, 0x3a7a30, 0x468636, 0x337030, 0x4f8c3a, 0x2c6528];
  const bloomPalette = [
    0xdc8ea6, 0xc96a86, 0xe6cf78, 0xebe4d2, 0xbc4d45, 0xd58a54, 0x9c84b5, 0xd8b4c0, 0xc7b466, 0xe2dac6, 0xb85a6e,
  ];
  const cols = 46;
  const rows = 3;
  const perSpot = 3;

  const leafGeo = new THREE.IcosahedronGeometry(1, 0);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, flatShading: true });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, cols * rows + 16);
  const bloomGeo = new THREE.IcosahedronGeometry(1, 0);
  const bloomMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true });
  const blooms = new THREE.InstancedMesh(bloomGeo, bloomMat, cols * rows * perSpot + 24);

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let li = 0;
  let bi = 0;
  const addLeaf = (phi: number, r: number, y: number, s: number, ci: number) => {
    dummy.position.set(Math.cos(phi) * r, y, Math.sin(phi) * r);
    dummy.scale.set(s, s * 0.85, s);
    dummy.rotation.set(hash(seed, li, 1) * 3, hash(seed, li, 2) * 3, 0);
    dummy.updateMatrix();
    leaves.setMatrixAt(li, dummy.matrix);
    leaves.setColorAt(li, col.setHex(leafPalette[ci % leafPalette.length]));
    li++;
  };
  const addBloom = (phi: number, r: number, y: number, s: number, ci: number) => {
    dummy.position.set(Math.cos(phi) * r, y, Math.sin(phi) * r);
    dummy.scale.setScalar(s);
    dummy.rotation.set(hash(seed, bi, 3) * 3, hash(seed, bi, 4) * 3, 0);
    dummy.updateMatrix();
    blooms.setMatrixAt(bi, dummy.matrix);
    blooms.setColorAt(bi, col.setHex(bloomPalette[ci % bloomPalette.length]));
    bi++;
  };

  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const h1 = hash(seed, i * 3 + 1, j * 7 + 2);
      const h2 = hash(seed, i * 5 + 2, j * 11 + 3);
      const h3 = hash(seed, i * 7 + 4, j * 13 + 5);
      const h4 = hash(seed, i * 11 + 6, j * 17 + 7);
      const phi = -half * 0.965 + ((i + 0.5 + (h1 - 0.5) * 0.5) / cols) * 2 * half * 0.965;
      const r = radius + (j - 1) * 0.082 + (h2 - 0.5) * 0.04;
      addLeaf(phi, r, 0.1 + h3 * 0.015, 0.04 + h4 * 0.016, i + j * 2);
      for (let k = 0; k < perSpot; k++) {
        const hb = hash(seed, i * 13 + k * 29, j * 19 + k * 7);
        const hr = hash(seed, i * 17 + k * 31, j * 23 + k * 11);
        const hs = hash(seed, i * 23 + k * 37, j * 29 + k * 13);
        const bp = phi + (hb - 0.5) * 0.045;
        const br = r + (hr - 0.5) * 0.095;
        addBloom(bp, br, 0.118 + hs * 0.03, 0.014 + h4 * 0.011, Math.floor(h1 * 100) + k * 3 + j);
      }
    }
  }
  // Extra foliage tufts near the ends
  for (let k = 0; k < 16; k++) {
    const side = k % 2 === 0 ? 1 : -1;
    const phi = side * half * (0.86 + hash(seed, k, 71) * 0.1);
    const r = radius + (hash(seed, k, 73) - 0.5) * 0.14;
    addLeaf(phi, r, 0.105, 0.04 + hash(seed, k, 75) * 0.018, k);
  }
  leaves.count = li;
  blooms.count = bi;
  leaves.instanceMatrix.needsUpdate = true;
  blooms.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  if (blooms.instanceColor) blooms.instanceColor.needsUpdate = true;
  g.add(leaves, blooms);
  return g;
}

function createDuck(): THREE.Group {
  const g = new THREE.Group();
  const white = mat(0xe6e2d8, 0.82, { flatShading: false });
  const grey = mat(0x9aa0a4, 0.85, { flatShading: false });
  const brown = mat(0x8c7a64, 0.85, { flatShading: false });
  const green = mat(0x2c6e4a, 0.78, { flatShading: false });
  const orange = mat(0xd9862f, 0.8, { flatShading: false });

  const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.062, 0), white);
  body.scale.set(1.2, 0.75, 0.95);
  body.position.y = 0.026;
  const wing = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), grey);
  wing.scale.set(1.0, 0.55, 1.15);
  wing.position.set(0.01, 0.046, -0.013);
  const back = new THREE.Mesh(new THREE.DodecahedronGeometry(0.036, 0), brown);
  back.scale.set(0.9, 0.5, 1.2);
  back.position.set(-0.013, 0.047, -0.027);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.023, 0.05, 4), white);
  tail.rotation.x = -2.1;
  tail.position.set(0, 0.058, -0.062);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.026, 0.052, 6), white);
  neck.position.set(0, 0.066, 0.042);
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.033, 0), green);
  head.position.set(0, 0.102, 0.05);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.042, 4), orange);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.098, 0.093);
  g.add(body, wing, back, tail, neck, head, beak);
  return g;
}

function createTuft(color = 0x2f7a34): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(0.027, 0.2, 3);
  const m = mat(color, 0.93, { flatShading: true });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const blade = new THREE.Mesh(geo, m);
    blade.scale.setScalar(0.75 + hash(i, 4) * 0.45);
    blade.position.set(Math.cos(a) * 0.032, 0.09, Math.sin(a) * 0.032);
    blade.rotation.set(Math.sin(a) * 0.45, a, -Math.cos(a) * 0.52);
    blade.castShadow = true;
    g.add(blade);
  }
  return g;
}

// Corner station: slim white pylon on a brown pedestal, dark post, two lime hedge planters.
// Local +X = screen-right (a-b), local +Z = screen-down (a+b). mirror = -1 flips local X.
function createStation(mirror: number): THREE.Group {
  const g = new THREE.Group();
  const white = mat(0xefe8e6, 0.82, { flatShading: false });
  const brown = mat(0xbd907a, 0.88, { flatShading: false });
  const postMat = mat(0x332525, 0.82, { flatShading: false });
  const slab = mat(0xc9ced8, 0.9, { flatShading: false });
  const troughMat = mat(0xcfd1d9, 0.88, { flatShading: false });
  const shrubA = mat(0x6fae3f, 0.86, { flatShading: false });
  const shrubB = mat(0x67a53a, 0.86, { flatShading: false });
  const soilMat = mat(0x4a3b2c, 0.95, { flatShading: false });
  const capMat = mat(0xa9a7ad, 0.85, { flatShading: false });

  // Light base slab under the column + planters
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.064, 0.34), slab);
  base.position.set(0.07 * mirror, 0.032, -0.05);
  base.receiveShadow = true;
  base.castShadow = true;
  g.add(base);

  // Brown pedestal + white sign pylon
  const baseBox = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.8, 0.115), brown);
  baseBox.position.set(0, 0.4, 0);
  baseBox.castShadow = true;
  const column = new THREE.Mesh(new THREE.BoxGeometry(0.115, 1.38, 0.09), white);
  column.position.set(0, 1.49, 0);
  g.add(baseBox, column);

  // Tall dark post beside the pylon with a grey cap
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.046, 1.9, 0.046), postMat);
  post.position.set(0.105 * mirror, 0.95, -0.012);
  const postCap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.075, 0.07), capMat);
  postCap.position.set(0.105 * mirror, 1.94, -0.012);
  g.add(post, postCap);

  // Arch-shaped hedge profile extruded along local Z
  const arch = new THREE.Shape();
  const hw = 0.085;
  const ah = 0.36;
  arch.moveTo(-hw, 0);
  arch.lineTo(-hw, ah - hw);
  arch.absarc(0, ah - hw, hw, Math.PI, 0, true);
  arch.lineTo(hw, 0);
  arch.closePath();
  const archGeo = new THREE.ExtrudeGeometry(arch, { depth: 0.105, bevelEnabled: false, curveSegments: 8 });
  archGeo.translate(0, 0, -0.0525);

  // Two hedge planters trailing along the corner margin (-Z = screen up)
  for (const [pz, idx] of [
    [-1.55, 0],
    [-0.48, 1],
  ] as Array<[number, number]>) {
    const px = 0.205 * mirror;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.085, 0.155), troughMat);
    box.position.set(px, 0.0905, pz);
    box.castShadow = true;
    box.receiveShadow = true;
    const soil = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.012, 0.13), soilMat);
    soil.position.set(px, 0.134, pz);
    const shrub = new THREE.Mesh(archGeo, idx === 0 ? shrubA : shrubB);
    shrub.position.set(px, 0.133, pz);
    shrub.castShadow = true;
    g.add(box, soil, shrub);
  }
  return g;
}
// ---------------------------------------------------------------------------
const ROUND_TREES: Array<[number, number, number, number, number, number]> = [
  // x, z, height, width, tint, seed
  [-2.86, 3.16, 1.50, 0.94, 0x92c64a, 1],
  [-3.39, 2.22, 1.38, 0.86, 0x84c142, 2],
  [-2.48, 1.96, 1.44, 0.82, 0x9aca54, 3],
  [-1.99, 3.33, 1.28, 0.80, 0x88c346, 4],
  [2.15, -3.06, 1.38, 0.86, 0x86c244, 5],
  [3.15, -2.95, 1.46, 0.92, 0x90c64a, 6],
  [1.16, 3.13, 1.25, 0.80, 0x90c64a, 7],
  [1.95, 2.96, 1.42, 0.80, 0x9dcd57, 8],
  [2.20, 2.13, 1.25, 0.78, 0x80bf46, 9],
  [3.11, 1.15, 1.28, 0.80, 0x8ac448, 10],
  [-2.49, -2.61, 1.50, 0.94, 0x90c64a, 11],
  [-2.28, -3.37, 1.32, 0.78, 0x98c950, 12],
];

const PINE_TREES: Array<[number, number, number, number, number, number]> = [
  // x, z, height, width, tint, seed
  [-2.54, 2.32, 1.98, 0.70, 0x3a8c42, 13],
  [-2.81, 1.18, 1.72, 0.62, 0x227a37, 14],
  [3.44, -2.14, 1.80, 0.66, 0x247c39, 15],
  [3.17, 3.22, 2.08, 0.72, 0x1f7535, 16],
  [3.24, 2.36, 1.90, 0.64, 0x7fb63a, 17],
  [-3.12, -1.05, 1.74, 0.62, 0x217737, 18],
  [-3.09, -1.66, 2.02, 0.68, 0x84b743, 19],
  [-0.77, -2.99, 1.84, 0.64, 0x237b38, 20],
];

const BENCHES: Array<[number, number, number]> = [
  [-2.2, 0.92, Math.PI / 2],
  [-1.31, -0.59, Math.PI / 2],
  [-0.53, -1.37, Math.PI / 2],
  [-1.3, 3.39, Math.PI / 2],
  [1.25, 3.38, Math.PI / 2],
  [3.37, 1.13, Math.PI / 2],
  [1.06, -3.48, 0],
  [3.41, -1.36, Math.PI / 2],
];

const LAMPS: Array<[number, number]> = [
  [-3.44, -0.49],
  [-3.42, 0.49],
  [-0.38, -3.55],
  [0.63, -3.52],
  [-0.39, 3.68],
  [3.78, -0.41],
  [0.67, 3.66],
  [3.78, 0.61],
  [2.57, 3.79],
  [3.82, 2.54],
];

const POND_POLY: Array<[number, number]> = [
  [-1.22, -2.17],
  [-1.39, -2.01],
  [-1.54, -1.91],
  [-1.67, -1.86],
  [-1.77, -1.79],
  [-1.85, -1.67],
  [-1.99, -1.41],
  [-2.25, -1.19],
  [-2.58, -1.14],
  [-2.66, -1.5],
  [-2.7, -1.76],
  [-2.84, -1.95],
  [-2.59, -2.17],
  [-2.5, -2.31],
  [-2.46, -2.45],
  [-2.42, -2.61],
  [-2.34, -2.78],
  [-2.18, -2.91],
  [-1.99, -2.98],
  [-1.76, -3.03],
  [-1.51, -3.01],
  [-1.28, -2.88],
  [-1.12, -2.67],
  [-1.12, -2.41],
];

function smoothClosedPolygon(poly: Array<[number, number]>, samples = 96): Array<[number, number]> {
  const curve = new THREE.CatmullRomCurve3(
    poly.map(([a, b]) => new THREE.Vector3(a, 0, b)),
    true,
    'catmullrom',
    0.5,
  );
  return curve.getPoints(samples).slice(0, samples).map((p) => [p.x, p.z] as [number, number]);
}

function clipPolygon(
  poly: Array<[number, number]>,
  f: (a: number, b: number) => number,
): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const fp = f(p[0], p[1]);
    const fq = f(q[0], q[1]);
    if (fp <= 0) out.push(p);
    if ((fp <= 0 && fq > 0) || (fp > 0 && fq <= 0)) {
      const t = fp / (fp - fq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

function makeGroundPolygon(
  pts: Array<[number, number]>,
  y: number,
  material: THREE.Material,
  scale = 1,
  center: [number, number] = [-1.97, -2.12],
): THREE.Mesh {
  const shape = new THREE.Shape();
  pts.forEach(([a, b], i) => {
    const x = center[0] + (a - center[0]) * scale;
    const z = center[1] + (b - center[1]) * scale;
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 4);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export function CityParkPack({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: CityParkPackProps) {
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
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xf3efee);
    scene.background = bgColor;

    // --- Calibrated orthographic camera (matches reference framing at 1200x896) ---
    const REF_HALF_H = 6.593;
    const REF_HALF_W = 8.83;
    const camera = new THREE.OrthographicCamera(-REF_HALF_W, REF_HALF_W, REF_HALF_H, -REF_HALF_H, 0.1, 140);
    const defaultTarget = new THREE.Vector3(0.3, 0, 0.3);
    const viewDir = new THREE.Vector3(0.5633, 0.6052, 0.5633).normalize();
    const defaultCamPos = defaultTarget.clone().addScaledVector(viewDir, 42);
    camera.position.copy(defaultCamPos);
    camera.lookAt(defaultTarget);

    const applyFrustum = (w: number, h: number) => {
      const aspect = w / h;
      const halfH = Math.max(REF_HALF_H, REF_HALF_W / aspect);
      const halfW = halfH * aspect;
      camera.left = -halfW;
      camera.right = halfW;
      camera.top = halfH;
      camera.bottom = -halfH;
      camera.updateProjectionMatrix();
    };
    applyFrustum(container.clientWidth || 800, container.clientHeight || 560);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.target.copy(defaultTarget);
    controls.minZoom = 0.55;
    controls.maxZoom = 4.5;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    // --- Lighting (soft cool ambient + warm sun from the left, shadow to +a/-b) ---
    const ambient = new THREE.AmbientLight(0xf3f4ff, 1.42);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xfff8ee, 2.3);
    sun.position.set(-10.89, 22.2, 16.98);
    sun.castShadow = true;
    sun.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    sun.shadow.camera.left = -10.5;
    sun.shadow.camera.right = 10.5;
    sun.shadow.camera.top = 10.5;
    sun.shadow.camera.bottom = -10.5;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 65;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    sun.target.position.set(0, 0, 0);
    scene.add(sun, sun.target);

    // Cast shadow on the flat backdrop
    const groundShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.ShadowMaterial({ color: 0x4d6499, opacity: 0.78 }),
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.y = -0.782;
    groundShadow.receiveShadow = true;
    scene.add(groundShadow);

    // --- Plinth with speckled concrete top ---
    const texCanvas = document.createElement('canvas');
    texCanvas.width = texCanvas.height = 512;
    const tctx = texCanvas.getContext('2d');
    if (tctx) {
      tctx.fillStyle = '#dcd4cf';
      tctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 70; i++) {
        const x = hash(i, 1) * 512;
        const y = hash(i, 2) * 512;
        const rr = 20 + hash(i, 3) * 55;
        const grad = tctx.createRadialGradient(x, y, 0, x, y, rr);
        const dark = hash(i, 4) > 0.5;
        grad.addColorStop(0, dark ? 'rgba(160,150,144,0.07)' : 'rgba(255,252,248,0.08)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        tctx.fillStyle = grad;
        tctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      for (let i = 0; i < 1500; i++) {
        const x = hash(i, 5) * 512;
        const y = hash(i, 6) * 512;
        const rr = 0.5 + hash(i, 7) * 1.4;
        const light = hash(i, 8) > 0.45;
        tctx.fillStyle = light ? 'rgba(255,251,246,0.22)' : 'rgba(150,140,134,0.16)';
        tctx.beginPath();
        tctx.arc(x, y, rr, 0, Math.PI * 2);
        tctx.fill();
      }
    }
    const speckleTex = new THREE.CanvasTexture(texCanvas);
    speckleTex.colorSpace = THREE.SRGBColorSpace;
    speckleTex.wrapS = speckleTex.wrapT = THREE.RepeatWrapping;
    speckleTex.repeat.set(1 / 12, 1 / 12);
    speckleTex.offset.set(0.5, 0.5);
    speckleTex.anisotropy = 4;

    const concreteSide = mat(0xd8cfc9, 0.95, { flatShading: false });
    const concreteRim = mat(0xe0d8d2, 0.93, { flatShading: false });
    const concreteTop = new THREE.MeshStandardMaterial({
      map: speckleTex,
      roughness: 0.95,
      metalness: 0,
    });

    const plinth = makePlate(6.0, 0.34, -0.78, 0.752, [concreteSide, concreteSide]);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const plinthRim = makePlate(6.0, 0.34, -0.03, 0.03, concreteRim, [5.915, 0.255]);
    plinthRim.receiveShadow = true;
    scene.add(plinthRim);

    const plinthTop = makePlate(5.915, 0.255, -0.03, 0.026, [concreteTop, concreteRim]);
    plinthTop.receiveShadow = true;
    scene.add(plinthTop);

    // --- Road loop, curbs, lawn ---
    const asphaltMat = mat(0x625a5a, 0.93, { flatShading: false });
    const road = makePlate(5.64, 3.02, -0.004, 0.02, asphaltMat, [4.12, 1.51]);
    road.receiveShadow = true;
    scene.add(road);

    const innerCurb = makePlate(4.12, 1.51, -0.004, 0.06, mat(0xf4efec, 0.9, { flatShading: false }), [3.96, 1.35]);
    innerCurb.receiveShadow = true;
    scene.add(innerCurb);
    const outerCurb = makePlate(5.8, 3.18, -0.004, 0.06, mat(0xfffbf8, 0.9, { flatShading: false }), [5.64, 3.02]);
    outerCurb.receiveShadow = true;
    scene.add(outerCurb);

    const lawn = makePlate(3.96, 1.35, -0.004, 0.04, mat(0x5fb94b, 0.95, { flatShading: false }));
    lawn.receiveShadow = true;
    scene.add(lawn);

    // Dashed centre line
    const dashGeo = new THREE.BoxGeometry(0.075, 0.008, 0.36);
    const dashMat = mat(0xfaf8f5, 0.88, { flatShading: false });
    const DASH_COUNT = 42;
    for (let i = 0; i < DASH_COUNT; i++) {
      const p = sampleRoad(((i + 0.35) / DASH_COUNT) * ROAD_PERIMETER);
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.position.set(p.x, 0.02, p.z);
      dash.rotation.y = Math.atan2(p.tx, p.tz);
      scene.add(dash);
    }

    // Sandy paths + central plaza
    const pathMat = mat(0xf0d2a8, 0.93, { flatShading: false });
    const pathA = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.014, 0.47), pathMat);
    pathA.position.set(0.02, 0.043, 0.02);
    const pathB = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.014, 7.9), pathMat);
    pathB.position.set(0.02, 0.043, 0.02);
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.014, 28), pathMat);
    plaza.position.set(0, 0.043, 0);
    for (const m of [pathA, pathB, plaza]) {
      m.receiveShadow = true;
      scene.add(m);
    }

    // --- Pond ---
    const pondPts = smoothClosedPolygon(POND_POLY, 96);
    const pondBank = makeGroundPolygon(pondPts, 0.037, mat(0x998a66, 0.95, { flatShading: false }), 1.065);
    const pondRim = makeGroundPolygon(pondPts, 0.04, mat(0x7b6b51, 0.95, { flatShading: false }), 1.032);
    const pondWater = makeGroundPolygon(pondPts, 0.043, mat(0x70a8ca, 0.35, { flatShading: false }), 1);
    const darkPts = clipPolygon(pondPts, (a, b) => a - (-2.4 + 0.11 * Math.sin((b + 1.9) * 5.0)));
    const pondDeep = makeGroundPolygon(darkPts, 0.0445, mat(0x3f73b0, 0.35, { flatShading: false }), 1);
    scene.add(pondBank, pondRim, pondWater, pondDeep);

    // --- Gazebo + fountain + flower beds ---
    const gazebo = createGazebo();
    gazebo.position.set(0, 0.05, 0);
    scene.add(gazebo);

    const fountain = createFountain();
    fountain.position.set(1.87, 0.038, -2.01);
    scene.add(fountain);

    const beds: Array<[number, number, number, number]> = [
      [1.45, (130.65 * Math.PI) / 180, 27.5, 1],
      [1.49, (-38.1 * Math.PI) / 180, 27.5, 2],
      [1.45, Math.PI / 4, 27.5, 3],
    ];
    for (const [r, ang, span, seed] of beds) {
      const bed = createFlowerBed(r, ang, span, seed);
      bed.position.y = 0.05;
      scene.add(bed);
    }

    // --- Trees ---
    for (const [x, z, h, w, tint, seed] of ROUND_TREES) {
      const tree = createRoundTree(h, w, tint, seed);
      tree.position.set(x, 0.036, z);
      scene.add(tree);
    }
    for (const [x, z, h, w, tint, seed] of PINE_TREES) {
      const pine = createPine(h, w, tint, seed);
      pine.position.set(x, 0.036, z);
      scene.add(pine);
    }

    // --- Benches + sitting people ---
    let sitBench: THREE.Group | null = null;
    for (const [x, z, ry] of BENCHES) {
      const bench = createBench();
      bench.position.set(x, 0.04, z);
      bench.rotation.y = ry;
      scene.add(bench);
      if (Math.abs(x + 2.2) < 0.01) sitBench = bench;
    }
    if (sitBench) {
      const sitter = createPerson({ shirt: 0xf1eee8, pants: 0x4b6b98, hair: 0xd9b46a, sitting: true });
      sitter.position.set(0.12, 0, -0.03);
      sitBench.add(sitter);
    }

    // --- Street lamps ---
    const lamps: Array<{ bulbMat: THREE.MeshStandardMaterial; haloMat: THREE.MeshBasicMaterial }> = [];
    const lampLights: THREE.PointLight[] = [];
    for (const [x, z] of LAMPS) {
      const l = createStreetLamp();
      l.group.position.set(x, 0.04, z);
      scene.add(l.group);
      lamps.push({ bulbMat: l.bulbMat, haloMat: l.haloMat });
      const pt = new THREE.PointLight(0xffd27a, 0, 4.5, 2);
      pt.position.set(x, 1.18, z);
      scene.add(pt);
      lampLights.push(pt);
    }

    // --- Bins, tufts, ducks ---
    const binWood = new THREE.Group();
    const binCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.094, 0.28, 10), mat(0xb07c50, 0.9, { flatShading: false }));
    binCyl.position.y = 0.14;
    binCyl.castShadow = true;
    const binInner = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 10), mat(0x2d2622, 0.95, { flatShading: false }));
    binInner.position.y = 0.28;
    const binRim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.016, 5, 12), mat(0x7a5a3e, 0.85, { flatShading: false }));
    binRim.rotation.x = Math.PI / 2;
    binRim.position.y = 0.28;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.27, 0.02), mat(0x7c5738, 0.92, { flatShading: false }));
      slat.position.set(Math.cos(a) * 0.096, 0.14, Math.sin(a) * 0.096);
      slat.rotation.y = -a;
      binWood.add(slat);
    }
    binWood.add(binCyl, binInner, binRim);
    binWood.position.set(-1.75, 0.038, 2.22);
    scene.add(binWood);
    const binTeal = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.11), mat(0x4f97a6, 0.85, { flatShading: false }));
    binTeal.position.set(-1.48, 0.128, 2.13);
    binTeal.rotation.y = 0.35;
    binTeal.castShadow = true;
    const binTealLid = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.03, 0.125), mat(0xa8ccd4, 0.8, { flatShading: false }));
    binTealLid.position.set(-1.48, 0.228, 2.13);
    binTealLid.rotation.y = 0.35;
    scene.add(binTeal, binTealLid);

    const tufts: Array<[number, number, number]> = [
      [-1.28, 2.0, 0x2f7a34],
      [0.8, -1.68, 0x3b8838],
      [-0.74, -2.55, 0x2f7a34],
    ];
    for (const [x, z, c] of tufts) {
      const t = createTuft(c);
      t.position.set(x, 0.038, z);
      scene.add(t);
    }

    const ducks: Array<{ mesh: THREE.Group; bx: number; bz: number; phase: number }> = [];
    const duckCoords: Array<[number, number, number]> = [
      [-2.16, -1.78, 0.5],
      [-1.72, -2.3, 2.4],
      [-1.33, -2.58, 1.2],
    ];
    for (const [x, z, ry] of duckCoords) {
      const d = createDuck();
      d.position.set(x, 0.05, z);
      d.rotation.y = ry;
      d.scale.setScalar(0.9);
      scene.add(d);
      ducks.push({ mesh: d, bx: x, bz: z, phase: hash(x, z) * 6 });
    }

    // --- People ---
    const people: Array<{ p: THREE.Group; x: number; z: number; ry: number }> = [
      {
        p: createPerson({ shirt: 0xdde3e8, pants: 0x3f5d84, hair: 0xc99655, stride: 0.34 }),
        x: -1.48,
        z: 0.02,
        ry: -Math.PI / 2,
      },
      {
        p: createPerson({ shirt: 0x3f8fd6, pants: 0x33465e, hair: 0x5a3d28, stride: -0.32 }),
        x: 0.02,
        z: -2.62,
        ry: 0,
      },
      {
        p: createPerson({ shirt: 0xf0eee9, pants: 0x46638f, hair: 0x8a6a3e, stride: 0.3 }),
        x: 0.02,
        z: 2.72,
        ry: 0,
      },
      {
        p: createPerson({ shirt: 0xef8a52, pants: 0x3a3d48, hair: 0x6b4426, scale: 0.82 }),
        x: 4.55,
        z: -5.36,
        ry: 0.2,
      },
      {
        p: createPerson({ shirt: 0xf2f0ea, pants: 0x3d5a80, hair: 0xcf9c58, child: true }),
        x: -1.9,
        z: 0.82,
        ry: Math.PI / 2,
      },
    ];
    for (const item of people) {
      item.p.position.set(item.x, 0.05, item.z);
      item.p.rotation.y = item.ry;
      scene.add(item.p);
    }

    // --- Corner stations ---
    const stationL = createStation(1);
    stationL.position.set(-4.66, 0, 5.74);
    stationL.rotation.y = Math.PI / 4;
    const stationR = createStation(-1);
    stationR.position.set(5.78, 0, -4.6);
    stationR.rotation.y = Math.PI / 4;
    scene.add(stationL, stationR);

    // Blue-grey / navy shade decals beside the corner stations
    const addDecal = (pts: Array<[number, number]>, y: number, color: number) => {
      const shape = new THREE.Shape();
      pts.forEach(([a, b], i) => {
        if (i === 0) shape.moveTo(a, -b);
        else shape.lineTo(a, -b);
      });
      shape.closePath();
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat(color, 1, { flatShading: false }));
      m.position.y = y;
      m.receiveShadow = true;
      scene.add(m);
    };
    addDecal(
      [
        [-5.75, 4.5],
        [-5.29, 4.04],
        [-4.0, 5.33],
        [-4.46, 5.79],
      ],
      0.02,
      0x5a6782,
    );
    addDecal(
      [
        [-5.13, 4.6],
        [-4.94, 4.41],
        [-4.17, 5.19],
        [-4.36, 5.37],
      ],
      0.0205,
      0x64738e,
    );
    addDecal(
      [
        [-5.34, 4.16],
        [-5.07, 3.89],
        [-3.82, 5.14],
        [-4.09, 5.41],
      ],
      0.022,
      0x20283b,
    );
    addDecal(
      [
        [4.63, -5.9],
        [5.54, -5.91],
        [5.915, -5.6],
        [5.9, -4.62],
      ],
      0.02,
      0x5a6884,
    );
    addDecal(
      [
        [4.85, -5.7],
        [5.45, -5.72],
        [5.75, -5.35],
        [5.72, -4.85],
      ],
      0.0205,
      0x657592,
    );

    // --- Cars ---
    const cars = [
      { ...createCar(0xe85a4f), s: 1.02, speed: 0.95 },
      { ...createCar(0x629ce8), s: 13.0, speed: 0.95 },
      { ...createCar(0xf8de4a), s: 18.7, speed: 0.95 },
    ];
    for (const c of cars) scene.add(c.group);

    // --- Rain ---
    const rainCount = 220;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (hash(i, 1, 2) - 0.5) * 15;
      rainPos[i * 3 + 1] = hash(i, 3, 4) * 9;
      rainPos[i * 3 + 2] = (hash(i, 5, 6) - 0.5) * 15;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xc9dfeb, size: 0.1, transparent: true, opacity: 0.75, depthWrite: false }),
    );
    rain.visible = false;
    scene.add(rain);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        applyFrustum(w, h);
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    const tmpColor = new THREE.Color();
    const tmpSun = new THREE.Color();
    const shadowMat = groundShadow.material as THREE.ShadowMaterial;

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

      const k = Math.min(1, dt * 7);
      const bgHex = isNight
        ? stage === 'dark'
          ? 0x0b1224
          : 0x16223c
        : isRain
          ? 0xa9b8c2
          : stage === 'dark'
            ? 0x111827
            : 0xf3efee;
      bgColor.lerp(tmpColor.setHex(bgHex), k);
      (scene.background as THREE.Color).copy(bgColor);

      ambient.intensity += ((isNight ? 0.68 : isRain ? 1.76 : 1.42) - ambient.intensity) * k;
      sun.intensity += ((isNight ? 0.38 : isRain ? 1.05 : 2.3) - sun.intensity) * k;
      sun.color.lerp(tmpSun.setHex(isNight ? 0xbcd0ff : isRain ? 0xe8eefc : 0xfff8ee), k);
      shadowMat.opacity += ((isNight ? 0.3 : isRain ? 0.36 : 0.78) - shadowMat.opacity) * k;
      asphaltMat.roughness += ((isRain ? 0.32 : 0.93) - asphaltMat.roughness) * k;

      const bulbTarget = isNight ? 2.6 : 0.22;
      const haloTarget = isNight ? 0.22 : 0;
      const ptTarget = isNight ? 2.2 : 0;
      for (let i = 0; i < lamps.length; i++) {
        lamps[i].bulbMat.emissiveIntensity += (bulbTarget - lamps[i].bulbMat.emissiveIntensity) * k;
        lamps[i].haloMat.opacity += (haloTarget - lamps[i].haloMat.opacity) * k;
        lampLights[i].intensity += (ptTarget - lampLights[i].intensity) * k;
      }

      // Cars follow the rounded-square loop
      for (const c of cars) {
        const p = sampleRoad(c.s + elapsed * c.speed);
        c.group.position.set(p.x, 0.018, p.z);
        c.group.rotation.y = Math.atan2(p.tx, p.tz);
        c.headlightMat.emissiveIntensity += ((isNight ? 2.6 : 0.15) - c.headlightMat.emissiveIntensity) * k;
        c.taillightMat.emissiveIntensity += ((isNight ? 2.1 : 0.15) - c.taillightMat.emissiveIntensity) * k;
      }

      // Ducks bob gently on the pond
      for (const d of ducks) {
        d.mesh.position.set(
          d.bx + Math.sin(elapsed * 0.8 + d.phase) * 0.05,
          0.05 + Math.sin(elapsed * 2.1 + d.phase) * 0.01,
          d.bz + Math.cos(elapsed * 0.65 + d.phase) * 0.045,
        );
        d.mesh.rotation.y = Math.sin(elapsed * 0.45 + d.phase) * 0.3;
      }

      rain.visible = isRain;
      if (isRain) {
        const attr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let ry = attr.getY(i) - (isPlaying ? dt * spd * 9 : 0);
          if (ry < 0) ry = 9;
          attr.setY(i, ry);
        }
        attr.needsUpdate = true;
      }

      if (resetActive) {
        const t = Math.min(1, dt * 7);
        camera.position.lerp(defaultCamPos, t);
        controls.target.lerp(defaultTarget, t);
        camera.zoom += (1 - camera.zoom) * t;
        camera.updateProjectionMatrix();
        if (camera.position.distanceTo(defaultCamPos) < 0.05 && Math.abs(camera.zoom - 1) < 0.01) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultTarget);
          camera.zoom = 1;
          camera.updateProjectionMatrix();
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
      speckleTex.dispose();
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
      data-testid="canvas-city-park"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default CityParkPack;


