import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface MountainRiverCampProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

function hash(a: number, b = 0, c = 0): number {
  const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function facetColors(
  geometry: THREE.BufferGeometry,
  colorFn: (cx: number, cy: number, cz: number, nx: number, ny: number, nz: number, idx: number) => THREE.Color,
): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  g.computeVertexNormals();
  const pos = g.attributes.position;
  const norm = g.attributes.normal;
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

const mat = (color: number, roughness = 0.86, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness, ...extra });

const vcolMat = (roughness = 0.88, doubleSided = false) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness, side: doubleSided ? THREE.DoubleSide : THREE.FrontSide });

// ---------------------------------------------------------------------------
// Low-poly faceted mountain peak with a diagonal two-tone cap
// ---------------------------------------------------------------------------
function createPeak(opts: {
  radius: number;
  height: number;
  seed: number;
  greens: number[];
  cap: number[];
  capSplit?: number;
  capStart?: number;
  sides?: number;
}): THREE.Mesh {
  const { radius, height, seed, greens, cap, capSplit = 0.02, capStart = 0.64, sides = 6 } = opts;
  const base: THREE.Vector3[] = [];
  const mid: THREE.Vector3[] = [];
  const ringY = height * capStart;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + hash(seed, i, 1) * 0.14;
    const rb = radius * (0.88 + hash(seed, i, 2) * 0.24);
    base.push(new THREE.Vector3(Math.cos(a) * rb, 0, Math.sin(a) * rb));
    const am = a + 0.12;
    const rm = radius * (0.42 + hash(seed, i, 3) * 0.16);
    mid.push(new THREE.Vector3(Math.cos(am) * rm, ringY * (0.9 + hash(seed, i, 4) * 0.2), Math.sin(am) * rm));
  }
  const apex = new THREE.Vector3(
    (hash(seed, 9, 1) - 0.5) * radius * 0.14,
    height,
    (hash(seed, 9, 2) - 0.5) * radius * 0.14,
  );

  const verts: number[] = [];
  const cols: number[] = [];
  const pushTri = (a: THREE.Vector3, bIn: THREE.Vector3, cIn: THREE.Vector3, color: number) => {
    const b = cIn;
    const c = bIn;
    const ab = new THREE.Vector3().subVectors(b, a);
    const ac = new THREE.Vector3().subVectors(c, a);
    const n = new THREE.Vector3().crossVectors(ab, ac).normalize();
    const col = new THREE.Color(color);
    // Slight per-face light variation to emphasize crisp facets
    const shade = 0.92 + Math.max(0, n.x * 0.5 - n.z * 0.4 + n.y * 0.25) * 0.16;
    col.multiplyScalar(shade);
    verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
  };

  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const f1 = hash(seed, i, 10);
    const f2 = hash(seed, i, 11);
    const c1 = greens[Math.floor(f1 * greens.length) % greens.length];
    const c2 = greens[Math.floor(f2 * greens.length) % greens.length];
    pushTri(base[i], base[j], mid[i], c1);
    pushTri(base[j], mid[j], mid[i], c2);

    const nApex = new THREE.Vector3().subVectors(apex, mid[i]).normalize();
    const capIdx = nApex.x - nApex.z > capSplit ? 1 : 0;
    const capColor = cap[capIdx % cap.length];
    pushTri(mid[i], mid[j], apex, capColor);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, vcolMat(0.93));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Layered pine tree
// ---------------------------------------------------------------------------
function createPine(scale = 1, tone = 0): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.09, 0.42, 6),
    mat(0x6b4423, 0.95),
  );
  trunk.position.y = 0.21;
  trunk.castShadow = true;
  g.add(trunk);

  const palettes = [
    [0x1f5941, 0x25664a, 0x2e7850, 0x3a8a52],
    [0x1c503c, 0x225e45, 0x2b6e4b, 0x357e50],
    [0x2c6b40, 0x367b46, 0x418a4b, 0x4d9a50],
  ];
  const pal = palettes[tone % palettes.length];
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const r = (0.52 - i * 0.095) * (0.96 + tone * 0.03);
    const h = 0.58 - i * 0.045;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7, 1), mat(pal[i], 0.9));
    cone.position.y = 0.44 + i * 0.34;
    cone.rotation.y = i * 0.42;
    cone.castShadow = true;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  return g;
}

function createRock(scale: number, tone = 0): THREE.Mesh {
  const geo = new THREE.DodecahedronGeometry(scale, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const s = 0.86 + hash(i, Math.round(scale * 100), tone) * 0.28;
    pos.setXYZ(i, pos.getX(i) * s, pos.getY(i) * s * 0.78, pos.getZ(i) * s);
  }
  const c = facetColors(geo, (_x, _y, _z, _nx, ny, _nz, idx) =>
    new THREE.Color([0xb9c0c2, 0xa4adb0, 0x909b9e, 0xc6cbcc][(idx + tone) % 4]).multiplyScalar(
      ny > 0.3 ? 1.04 : 0.94,
    ),
  );
  geo.dispose();
  const mesh = new THREE.Mesh(c, vcolMat(0.95));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createBush(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const parts: Array<[number, number, number, number, number]> = [
    [0, 0.2, 0, 0.24, 0x4f9444],
    [-0.16, 0.15, 0.08, 0.18, 0x3d7f3e],
    [0.17, 0.16, -0.06, 0.17, 0x67a94b],
  ];
  for (const [x, y, z, r, c] of parts) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(c, 0.92));
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

function createGrassTuft(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const m = mat(0x3f8442, 0.92);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26 + hash(i, 3) * 0.12, 3), m);
    blade.position.set((hash(i, 1) - 0.5) * 0.18, 0.14, (hash(i, 2) - 0.5) * 0.18);
    blade.rotation.set((hash(i, 4) - 0.5) * 0.45, i * 1.3, (hash(i, 5) - 0.5) * 0.45);
    g.add(blade);
  }
  g.scale.setScalar(scale);
  return g;
}

function createFlower(color: number): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.24, 4), mat(0x3c8b40));
  stem.position.y = 0.12;
  g.add(stem);
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 3), mat(0x4b9d46));
  leaf.position.set(0.045, 0.1, 0);
  leaf.rotation.z = -0.9;
  g.add(leaf);
  const center = new THREE.Mesh(new THREE.DodecahedronGeometry(0.038, 0), mat(0xf4c430, 0.7));
  center.position.y = 0.25;
  g.add(center);
  const petalMat = mat(color, 0.72);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), petalMat);
    p.scale.set(1, 0.45, 0.85);
    p.position.set(Math.cos(a) * 0.065, 0.25, Math.sin(a) * 0.065);
    p.rotation.y = -a;
    g.add(p);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Faceted ribbon builder for river, sandy trails and dark bank borders
// ---------------------------------------------------------------------------
function buildRibbon(opts: {
  curve: THREE.CatmullRomCurve3;
  segments: number;
  cross: number;
  width: (u: number) => number;
  y: number;
  color: (u: number, v: number, idx: number) => number;
  jitter?: number;
  clamp?: number;
}): THREE.BufferGeometry {
  const { curve, segments, cross, width, y, color, jitter = 0, clamp = 0 } = opts;
  const verts: number[] = [];
  const cols: number[] = [];
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();

  const pointAt = (u: number, v: number): THREE.Vector3 => {
    curve.getPointAt(Math.min(1, Math.max(0, u)), p);
    curve.getTangentAt(Math.min(1, Math.max(0, u)), t);
    const nx = -t.z;
    const nz = t.x;
    const len = Math.hypot(nx, nz) || 1;
    const off = v * width(u) * 0.5;
    const jy = jitter ? (hash(Math.round(u * 1000), Math.round(v * 100), 7) - 0.5) * jitter : 0;
    const vx = p.x + (nx / len) * off;
    const vz = p.z + (nz / len) * off;
    return new THREE.Vector3(
      clamp ? Math.max(-clamp, Math.min(clamp, vx)) : vx,
      y + jy,
      clamp ? Math.max(-clamp, Math.min(clamp, vz)) : vz,
    );
  };

  for (let i = 0; i < segments; i++) {
    const u0 = i / segments;
    const u1 = (i + 1) / segments;
    for (let j = 0; j < cross; j++) {
      const v0 = -1 + (2 * j) / cross;
      const v1 = -1 + (2 * (j + 1)) / cross;
      const a = pointAt(u0, v0);
      const b = pointAt(u1, v0);
      const c = pointAt(u1, v1);
      const d = pointAt(u0, v1);
      const idx = i * cross + j;
      const c1 = new THREE.Color(color((u0 + u1) / 2, (v0 + v1) / 2, idx * 2));
      const c2 = new THREE.Color(color((u0 + u1) / 2, (v0 + v1) / 2, idx * 2 + 1));
      verts.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
      for (let k = 0; k < 3; k++) cols.push(c1.r, c1.g, c1.b);
      verts.push(a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z);
      for (let k = 0; k < 3; k++) cols.push(c2.r, c2.g, c2.b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Wooden props
// ---------------------------------------------------------------------------
function createLog(length: number, radius: number, bark = 0x9b6b40, cut = 0xe2c297): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 7), mat(bark, 0.92));
  body.rotation.z = Math.PI / 2;
  body.castShadow = true;
  g.add(body);
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.92, 7), mat(cut, 0.9));
    cap.position.x = s * (length / 2 + 0.004);
    cap.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(cap);
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.52, radius * 0.68, 7), mat(0xc99d6d, 0.95));
    ring.position.x = s * (length / 2 + 0.006);
    ring.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(ring);
  }
  return g;
}

function createLogPile(): THREE.Group {
  const g = new THREE.Group();
  const coords: Array<[number, number, number]> = [
    [0, 0.09, -0.21],
    [0, 0.09, -0.07],
    [0, 0.09, 0.07],
    [0, 0.09, 0.21],
    [0, 0.24, -0.14],
    [0, 0.24, 0],
    [0, 0.24, 0.14],
    [0, 0.39, -0.07],
    [0, 0.39, 0.07],
  ];
  for (const [x, y, z] of coords) {
    const l = createLog(0.72, 0.072);
    l.position.set(x, y, z);
    l.rotation.y = (hash(z * 100, 3) - 0.5) * 0.09;
    g.add(l);
  }
  return g;
}

function createCanoe(withPaddle: boolean): THREE.Group {
  const g = new THREE.Group();
  const hullMat = mat(0xb2814e, 0.82);
  const innerMat = mat(0x6e4528, 0.92);
  const rimMat = mat(0xe6c79b, 0.85);
  const L = 1.18;
  const W = 0.34;

  // tapered hull built from explicit vertices (pointed bow + stern)
  const shape = new THREE.Shape();
  shape.moveTo(0, -L / 2);
  shape.lineTo(W / 2, -L * 0.3);
  shape.lineTo(W / 2, L * 0.3);
  shape.lineTo(0, L / 2);
  shape.lineTo(-W / 2, L * 0.3);
  shape.lineTo(-W / 2, -L * 0.3);
  shape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
  hullGeo.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.castShadow = true;
  g.add(hull);

  const innerShape = new THREE.Shape();
  innerShape.moveTo(0, -L * 0.39);
  innerShape.lineTo(W * 0.35, -L * 0.24);
  innerShape.lineTo(W * 0.35, L * 0.24);
  innerShape.lineTo(0, L * 0.39);
  innerShape.lineTo(-W * 0.35, L * 0.24);
  innerShape.lineTo(-W * 0.35, -L * 0.24);
  innerShape.closePath();
  const innerGeo = new THREE.ExtrudeGeometry(innerShape, { depth: 0.01, bevelEnabled: false });
  innerGeo.rotateX(-Math.PI / 2);
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.y = 0.145;
  g.add(inner);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.028, L * 0.62), rimMat);
  rim.position.y = 0.15;
  // two thin gunwales instead of a solid top plate
  rim.visible = false;
  for (const s of [-1, 1]) {
    const gunwale = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, L * 0.62), rimMat);
    gunwale.position.set(s * (W * 0.44), 0.15, 0);
    g.add(gunwale);
  }
  for (const z of [-0.22, 0.22]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(W * 0.78, 0.024, 0.08), rimMat);
    seat.position.set(0, 0.155, z);
    g.add(seat);
  }

  if (withPaddle) {
    const paddle = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 5), mat(0xe3c69b, 0.8));
    shaft.rotation.z = Math.PI / 2;
    paddle.add(shaft);
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.1), mat(0xd9b888, 0.82));
      blade.position.x = s * 0.56;
      paddle.add(blade);
    }
    paddle.position.y = 0.2;
    paddle.rotation.y = 0.28;
    g.add(paddle);
  }
  return g;
}

// ---------------------------------------------------------------------------
// A-frame tent with open doorway, flaps and guy ropes
// ---------------------------------------------------------------------------
function createTent(): THREE.Group {
  const g = new THREE.Group();
  const L = 1.85; // ridge length along X
  const W = 1.7; // base width along Z
  const H = 1.62;

  const backA = new THREE.Vector3(-L / 2, H, 0);
  const frontA = new THREE.Vector3(L / 2, H, 0);
  const bL = new THREE.Vector3(-L / 2, 0, -W / 2);
  const bR = new THREE.Vector3(-L / 2, 0, W / 2);
  const fL = new THREE.Vector3(L / 2, 0, -W / 2);
  const fR = new THREE.Vector3(L / 2, 0, W / 2);

  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, col: number) => {
    const verts = [
      a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z,
      a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z,
    ];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    const c1 = new THREE.Color(col);
    const colors: number[] = [];
    for (let i = 0; i < 6; i++) colors.push(c1.r, c1.g, c1.b);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return new THREE.Mesh(geo, vcolMat(0.78, true));
  };

  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, col: number) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z], 3));
    geo.computeVertexNormals();
    const c1 = new THREE.Color(col);
    const colors: number[] = [];
    for (let i = 0; i < 3; i++) colors.push(c1.r, c1.g, c1.b);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return new THREE.Mesh(geo, vcolMat(0.78, true));
  };

  const roofZ = quad(backA, bR, fR, frontA, 0xea8a2b); // big visible orange roof
  const roofNegZ = quad(backA, frontA, fL, bL, 0xd9761e);
  const frontGable = tri(frontA, fR, fL, 0xf5a134);
  const backGable = tri(backA, bL, bR, 0xc96818);
  for (const m of [roofZ, roofNegZ, frontGable, backGable]) {
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }

  // Dark triangular opening on the front gable + folded yellow flap
  const dTop = new THREE.Vector3(L / 2 + 0.006, H * 0.82, 0);
  const dL = new THREE.Vector3(L / 2 + 0.006, 0.02, -0.31);
  const dR = new THREE.Vector3(L / 2 + 0.006, 0.02, 0.31);
  const door = tri(dTop, dL, dR, 0x5b2c0c);
  const flap = tri(dTop, dR, new THREE.Vector3(L / 2 + 0.012, 0.05, 0.52), 0xffc451);
  g.add(door, flap);

  // Ridge poles poking out
  const poleMat = mat(0x8f5c30, 0.9);
  for (const s of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 5), poleMat);
    pole.rotation.z = Math.PI / 2;
    pole.position.set(s * (L / 2 + 0.08), H - 0.015, 0);
    g.add(pole);
  }

  // Yellow guy ropes & pegs
  const ropeMat = mat(0xe8c65a, 0.8);
  const pegMat = mat(0x8a6238, 0.9);
  const anchors: Array<[THREE.Vector3, number, number]> = [
    [backA, -L / 2 - 0.36, -W / 2 - 0.28],
    [backA, -L / 2 - 0.36, W / 2 + 0.28],
    [frontA, L / 2 + 0.36, -W / 2 - 0.28],
    [frontA, L / 2 + 0.36, W / 2 + 0.28],
  ];
  for (const [from, px, pz] of anchors) {
    const to = new THREE.Vector3(px, 0.02, pz);
    const d = new THREE.Vector3().subVectors(to, from);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, d.length(), 4), ropeMat);
    rope.position.copy(from).add(to).multiplyScalar(0.5);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    g.add(rope);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.09, 4), pegMat);
    peg.position.copy(to);
    peg.rotation.z = 0.3;
    g.add(peg);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Campers
// ---------------------------------------------------------------------------
function createStandingCamper(): { group: THREE.Group; arm: THREE.Group; can: THREE.Group } {
  const g = new THREE.Group();
  const skin = mat(0xf7c99e, 0.78);
  const pants = mat(0x24466e, 0.9);
  const shirt = mat(0x2b86d1, 0.82);
  const boot = mat(0x7a4a28, 0.9);
  const cap = mat(0xe63b34, 0.75);
  const hair = mat(0x3b2a22, 0.9);

  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.36, 0.16), pants);
    leg.position.set(s * 0.095, 0.24, 0);
    leg.castShadow = true;
    g.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.24), boot);
    shoe.position.set(s * 0.095, 0.05, 0.04);
    g.add(shoe);
  }
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.38, 0.22), shirt);
  torso.position.y = 0.6;
  torso.castShadow = true;
  g.add(torso);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.11), skin);
  neck.position.y = 0.82;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.23), skin);
  head.position.y = 0.96;
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.1, 0.08), hair);
  hairBack.position.set(0, 1.02, -0.1);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.13, 8), cap);
  capTop.position.y = 1.13;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 8), cap);
  brim.position.set(0, 1.08, 0.06);
  brim.scale.set(1, 1, 0.85);
  g.add(neck, head, hairBack, capTop, brim);

  // Left arm holds the watering can forward
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.21, 0.74, 0);
  const laMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.1), shirt);
  laMesh.position.y = -0.13;
  leftArm.add(laMesh);
  const lh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), skin);
  lh.position.y = -0.3;
  leftArm.add(lh);
  leftArm.rotation.x = -0.75;
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.21, 0.74, 0);
  const raMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.1), shirt);
  raMesh.position.y = -0.13;
  const rh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), skin);
  rh.position.y = -0.3;
  rightArm.add(raMesh, rh);
  rightArm.rotation.x = -0.75;
  g.add(rightArm);

  const can = new THREE.Group();
  const canMat = mat(0x8f9fa8, 0.55, { metalness: 0.25 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.19, 8), canMat);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.24, 6), canMat);
  spout.position.set(-0.15, 0.05, 0.04);
  spout.rotation.z = 0.85;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.04, 0.05, 7), canMat);
  rose.position.set(-0.25, 0.12, 0.04);
  rose.rotation.z = 0.85;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 4, 7, Math.PI * 1.2), canMat);
  handle.position.set(0.08, 0.07, 0);
  handle.rotation.z = -0.3;
  can.add(body, spout, rose, handle);
  can.position.set(-0.24, 0.48, 0.3);
  g.add(can);

  return { group: g, arm: rightArm, can };
}

function createKneelingCamper(): { group: THREE.Group; arm: THREE.Group } {
  const g = new THREE.Group();
  const skin = mat(0xf7c9a0, 0.78);
  const shirt = mat(0xf2d23b, 0.82);
  const pants = mat(0x2f8c4f, 0.9);
  const boot = mat(0x7c4d2b, 0.9);
  const hair = mat(0x5a3d26, 0.9);

  // kneeling legs
  const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.32), pants);
  thigh.position.set(-0.08, 0.17, 0.02);
  const shin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.28), pants);
  shin.position.set(-0.08, 0.08, -0.19);
  const kneeLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.16), pants);
  kneeLeg.position.set(0.11, 0.18, 0.07);
  const shoe1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.22), boot);
  shoe1.position.set(-0.08, 0.05, -0.3);
  const shoe2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.22), boot);
  shoe2.position.set(0.11, 0.05, 0.15);
  g.add(thigh, shin, kneeLeg, shoe1, shoe2);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.22), shirt);
  torso.position.set(0, 0.47, 0);
  torso.rotation.x = 0.16;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.23), skin);
  head.position.set(0, 0.79, 0.04);
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.26), hair);
  hairTop.position.set(0, 0.92, 0.02);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.08), hair);
  hairBack.position.set(0, 0.8, -0.1);
  g.add(head, hairTop, hairBack);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), shirt);
  leftArm.position.set(-0.2, 0.42, 0.09);
  leftArm.rotation.x = -0.7;
  g.add(leftArm);

  const arm = new THREE.Group();
  arm.position.set(0.2, 0.6, 0);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), shirt);
  upper.position.set(0, -0.12, 0.04);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), skin);
  hand.position.set(0, -0.28, 0.08);
  arm.add(upper, hand);
  arm.rotation.x = -0.65;
  g.add(arm);

  // Hand rake
  const rake = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 5), mat(0xb98a55, 0.88));
  handle.position.y = -0.22;
  const headBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), mat(0x7d8790, 0.6, { metalness: 0.3 }));
  headBar.position.y = -0.5;
  rake.add(handle, headBar);
  for (let i = -2; i <= 2; i++) {
    const tine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.09, 0.018), mat(0x7d8790, 0.6, { metalness: 0.3 }));
    tine.position.set(i * 0.033, -0.56, 0);
    rake.add(tine);
  }
  rake.position.set(0.02, -0.26, 0.14);
  rake.rotation.x = 0.32;
  arm.add(rake);

  return { group: g, arm };
}

function createSapling(): THREE.Group {
  const g = new THREE.Group();
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 7), mat(0x7d5435, 0.95));
  mound.position.y = 0.03;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.46, 5), mat(0x7a5434, 0.95));
  trunk.position.y = 0.27;
  g.add(mound, trunk);
  const leafMat = mat(0x4e9a44, 0.85);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.35;
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), leafMat);
    leaf.scale.set(1.3, 0.5, 0.9);
    leaf.position.set(Math.cos(a) * 0.1, 0.38 + (i % 3) * 0.09, Math.sin(a) * 0.1);
    g.add(leaf);
  }
  return g;
}

function createCampfire(): { group: THREE.Group; flame: THREE.Mesh; inner: THREE.Mesh } {
  const g = new THREE.Group();
  const patch = new THREE.Mesh(new THREE.CircleGeometry(0.72, 12), mat(0xdac09b, 0.96));
  patch.rotation.x = -Math.PI / 2;
  patch.position.y = 0.01;
  g.add(patch);

  const stone = mat(0xa9b1b4, 0.95);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.115 + hash(i, 7) * 0.04, 0), stone);
    r.scale.set(1.15, 0.78, 1);
    r.position.set(Math.cos(a) * 0.42, 0.06, Math.sin(a) * 0.42);
    r.rotation.set(i, a, 0);
    r.castShadow = true;
    g.add(r);
  }
  const logMat = mat(0x8a5c35, 0.92);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.46, 6), logMat);
    l.position.set(Math.cos(a) * 0.11, 0.16, Math.sin(a) * 0.11);
    l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    g.add(l);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.19, 0.56, 5),
    mat(0xf58b28, 0.5, { emissive: 0xf26d0e, emissiveIntensity: 1.0 }),
  );
  flame.position.y = 0.39;
  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.34, 5),
    new THREE.MeshBasicMaterial({ color: 0xffe47a }),
  );
  inner.position.y = 0.32;
  g.add(flame, inner);
  return { group: g, flame, inner };
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export function MountainRiverCamp({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: MountainRiverCampProps) {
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
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xe4e5e2);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xe4e5e2, 0.008);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.3;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(22, (container.clientWidth || 800) / (container.clientHeight || 600), 0.1, 160);
    const defaultCamPos = new THREE.Vector3(31.6, 24.7, 31.6);
    const defaultTarget = new THREE.Vector3(0, 1.15, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.copy(defaultTarget);
    controls.minDistance = 9;
    controls.maxDistance = 34;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    const hemi = new THREE.HemisphereLight(0xf4f7f2, 0x5c6656, 0.56);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff3de, 1.95);
    sun.position.set(11, 16, 7);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.bias = -0.0008;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xd7e8f5, 0.45);
    fill.position.set(-9, 7, -6);
    scene.add(fill);

    // Soft studio contact shadow under the plinth
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = shadowCanvas.height = 256;
    const sctx = shadowCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 20, 128, 128, 126);
      grad.addColorStop(0, 'rgba(52,46,40,0.34)');
      grad.addColorStop(0.55, 'rgba(52,46,40,0.16)');
      grad.addColorStop(1, 'rgba(52,46,40,0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.9 }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(-0.55, -0.94, 0.55);
    scene.add(shadowDisc);

    // -----------------------------------------------------------------------
    // Square diorama plinth: dark brown foot, sandy soil band, green grass top
    // -----------------------------------------------------------------------
    const foot = new THREE.Mesh(new THREE.BoxGeometry(12.24, 0.22, 12.24), mat(0x655141, 0.95));
    foot.position.y = -0.81;
    foot.receiveShadow = true;
    scene.add(foot);

    const soil = new THREE.Mesh(new THREE.BoxGeometry(12.14, 0.44, 12.14), mat(0xc7a47b, 0.95));
    soil.position.y = -0.48;
    soil.receiveShadow = true;
    scene.add(soil);

    const grassSlab = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.22, 12.0), mat(0x5c9640, 0.94));
    grassSlab.position.y = -0.11;
    grassSlab.receiveShadow = true;
    scene.add(grassSlab);

    // -----------------------------------------------------------------------
    // Horseshoe of faceted mountain peaks framing the back
    // -----------------------------------------------------------------------
    const darkGreens = [0x2d6b4e, 0x3b7d4c, 0x4d9547, 0x66ab48];
    const brightGreens = [0x56983f, 0x69aa46, 0x7cb84a, 0x4a8c40];
    const slateCap = [0x7e95a3, 0xa0b2bc];
    const tealCap = [0x2d5e52, 0x4a7c6a];

    const peaks: Array<{
      x: number; z: number; r: number; h: number; seed: number;
      greens: number[]; cap: number[]; capStart?: number; capSplit?: number;
    }> = [
      { x: -5.6, z: 4.2, r: 2.2, h: 3.35, seed: 1, greens: [0x3e8646, 0x63a848, 0x2d6e4b], cap: tealCap, capStart: 0.52 },
      { x: -5.45, z: 0.55, r: 2.3, h: 4.35, seed: 2, greens: brightGreens, cap: [0x76b64a, 0x8fc752], capStart: 0.72, capSplit: 2 },
      { x: -4.9, z: 2.15, r: 1.65, h: 2.65, seed: 3, greens: [0x245c46, 0x2f7050, 0x3d8256], cap: tealCap, capStart: 0.58 },
      { x: -5.1, z: -2.0, r: 2.05, h: 3.8, seed: 4, greens: [0x3d8545, 0x65aa48, 0x2a704b], cap: [0x8ea2ae, 0x6a8492], capStart: 0.62 },
      { x: -4.3, z: -4.3, r: 2.55, h: 5.4, seed: 5, greens: [0x4c9644, 0x78b74a, 0x398249], cap: [0x7eb84b, 0x8299a6], capStart: 0.66, capSplit: 0.06 },
      { x: -2.2, z: -4.5, r: 2.1, h: 4.1, seed: 6, greens: [0x1f4d3f, 0x2a5e4b, 0x357056], cap: slateCap, capStart: 0.58 },
      { x: -0.9, z: -5.35, r: 2.35, h: 4.3, seed: 7, greens: [0x1d4c42, 0x2b6354, 0x397766], cap: slateCap, capStart: 0.62 },
      { x: 1.15, z: -5.85, r: 2.25, h: 4.1, seed: 8, greens: [0x2b6c4b, 0x4c9446, 0x69ad47], cap: tealCap, capStart: 0.6 },
      { x: 3.0, z: -5.1, r: 2.0, h: 3.1, seed: 9, greens: darkGreens, cap: tealCap, capStart: 0.62 },
    ];
    for (const p of peaks) {
      const m = createPeak({
        radius: p.r,
        height: p.h,
        seed: p.seed,
        greens: p.greens,
        cap: p.cap,
        capStart: p.capStart,
        capSplit: p.capSplit,
      });
      m.position.set(p.x, 0, p.z);
      scene.add(m);
    }

    // -----------------------------------------------------------------------
    // Winding turquoise river (dark bank rim + faceted water)
    // -----------------------------------------------------------------------
    const riverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.9, 0, -1.85),
      new THREE.Vector3(-4.5, 0, -1.5),
      new THREE.Vector3(-2.9, 0, -0.95),
      new THREE.Vector3(-1.4, 0, -0.6),
      new THREE.Vector3(0.2, 0, -0.55),
      new THREE.Vector3(1.7, 0, -0.25),
      new THREE.Vector3(3.0, 0, 0.35),
      new THREE.Vector3(4.3, 0, 1.15),
      new THREE.Vector3(5.5, 0, 2.15),
      new THREE.Vector3(7.4, 0, 4.2),
    ]);
    const riverWidth = (u: number) => 1.05 + u * 0.78 + Math.sin(u * 7) * 0.07;

    const bankRim = new THREE.Mesh(
      buildRibbon({
        curve: riverCurve,
        segments: 34,
        cross: 3,
        width: (u) => riverWidth(u) + 0.2,
        y: 0.022,
        clamp: 5.96,
        color: (_u, _v, idx) => [0x2c6b5c, 0x2f7363, 0x286254][idx % 3],
      }),
      vcolMat(0.9),
    );
    bankRim.receiveShadow = true;
    scene.add(bankRim);

    const waterColors = [0x3dbcb7, 0x4cc8c1, 0x36b0ac];
    const water = new THREE.Mesh(
      buildRibbon({
        curve: riverCurve,
        segments: 24,
        cross: 2,
        width: riverWidth,
        y: 0.048,
        jitter: 0.004,
        clamp: 5.96,
        color: (u, v, idx) =>
          waterColors[Math.floor(hash(Math.floor(u * 14), Math.round(v * 2), idx % 3) * waterColors.length)],
      }),
      vcolMat(0.45),
    );
    water.receiveShadow = true;
    scene.add(water);

    // Animated pale water streaks
    const ripples: Array<{ mesh: THREE.Mesh; u: number; off: number }> = [];
    const rippleMat = new THREE.MeshBasicMaterial({ color: 0xa9e7e0, transparent: true, opacity: 0.3 });
    for (let i = 0; i < 9; i++) {
      const w = 0.12 + hash(i, 2) * 0.14;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.055, w), rippleMat);
      m.rotation.x = -Math.PI / 2;
      scene.add(m);
      ripples.push({ mesh: m, u: i / 9, off: (hash(i, 5) - 0.5) * 0.8 });
    }

    // -----------------------------------------------------------------------
    // Sandy path arcing along the right bank + campfire clearing
    // -----------------------------------------------------------------------
    const pathCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.5, 0, -0.55),
      new THREE.Vector3(0.85, 0, -1.25),
      new THREE.Vector3(2.15, 0, -1.65),
      new THREE.Vector3(3.45, 0, -1.45),
      new THREE.Vector3(4.45, 0, -0.75),
      new THREE.Vector3(5.15, 0, 0.3),
      new THREE.Vector3(5.85, 0, 1.1),
    ]);
    const trail = new THREE.Mesh(
      buildRibbon({
        curve: pathCurve,
        segments: 32,
        cross: 2,
        width: (u) => 1.05 - u * 0.18,
        y: 0.016,
        clamp: 5.96,
        color: (_u, _v, idx) => [0xd9be98, 0xd3b68f, 0xdec5a1][idx % 3],
      }),
      vcolMat(0.96),
    );
    trail.receiveShadow = true;
    scene.add(trail);

    const leftClearing = new THREE.Mesh(new THREE.CircleGeometry(0.55, 10), mat(0xd9be98, 0.96));
    leftClearing.rotation.x = -Math.PI / 2;
    leftClearing.scale.set(1.15, 1, 0.72);
    leftClearing.position.set(-1.5, 0.014, -0.5);
    scene.add(leftClearing);

    const topClearing = new THREE.Mesh(new THREE.CircleGeometry(0.42, 9), mat(0xd9be98, 0.96));
    topClearing.rotation.x = -Math.PI / 2;
    topClearing.scale.set(1.4, 1, 0.7);
    topClearing.position.set(0.85, 0.014, -1.25);
    scene.add(topClearing);

    // -----------------------------------------------------------------------
    // Log footbridge across the river
    // -----------------------------------------------------------------------
    const bridge = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const l = createLog(2.9, 0.095, i % 2 ? 0xb88452 : 0x9d6a3d, 0xe7c9a1);
      l.position.set(0, 0.21 + (hash(i, 2) - 0.5) * 0.012, (i - 1.5) * 0.25);
      bridge.add(l);
    }
    for (const s of [-1, 1]) {
      const support = createLog(0.95, 0.07, 0x8c5e36, 0xd8b68c);
      support.position.set(s * 0.85, 0.07, 0);
      support.rotation.y = Math.PI / 2;
      bridge.add(support);
    }
    bridge.position.set(-0.25, 0, -0.55);
    bridge.rotation.y = Math.PI / 4;
    scene.add(bridge);

    // -----------------------------------------------------------------------
    // Canoes
    // -----------------------------------------------------------------------
    const canoeUpper = createCanoe(false);
    canoeUpper.position.set(-3.55, 0.06, -1.2);
    canoeUpper.rotation.y = -0.18;
    scene.add(canoeUpper);

    const canoeLower = createCanoe(true);
    canoeLower.position.set(1.55, 0.06, -0.18);
    canoeLower.rotation.y = -0.32;
    scene.add(canoeLower);

    // -----------------------------------------------------------------------
    // Small plank dock on the right bank
    // -----------------------------------------------------------------------
    const dock = new THREE.Group();
    const deckMat = mat(0xb58250, 0.9);
    for (let i = 0; i < 6; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 1.15), deckMat);
      plank.position.set((i - 2.5) * 0.18, 0.16, 0);
      plank.castShadow = true;
      dock.add(plank);
    }
    for (const [px, pz] of [
      [-0.6, -0.45],
      [-0.6, 0.45],
      [0.6, -0.45],
      [0.6, 0.45],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.34, 6), mat(0x8b5d36, 0.92));
      post.position.set(px, 0.03, pz);
      dock.add(post);
    }
    dock.position.set(3.95, 0, -0.05);
    dock.rotation.y = 0.18;
    scene.add(dock);

    // -----------------------------------------------------------------------
    // Camp: tent, campfire, firewood, sapling, campers, flowers
    // -----------------------------------------------------------------------
    const tent = createTent();
    tent.position.set(-1.05, 0, 3.4);
    tent.rotation.y = -0.35;
    tent.scale.setScalar(1.45);
    scene.add(tent);

    const fire = createCampfire();
    fire.group.position.set(1.15, 0, 3.42);
    scene.add(fire.group);

    const fireLight = new THREE.PointLight(0xff9a3c, 1.1, 6);
    fireLight.position.set(1.15, 0.65, 3.42);
    scene.add(fireLight);

    const smokePuffs: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
    for (let i = 0; i < 4; i++) {
      const sm = new THREE.MeshBasicMaterial({ color: 0xe6e8e6, transparent: true, opacity: 0.34 });
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), sm);
      scene.add(puff);
      smokePuffs.push({ mesh: puff, mat: sm, phase: i / 4 });
    }

    const firewood = createLogPile();
    firewood.position.set(0.18, 0, 4.45);
    firewood.rotation.y = -0.95;
    scene.add(firewood);

    const spareLog1 = createLog(0.48, 0.055);
    spareLog1.position.set(0.5, 0.055, 4.75);
    spareLog1.rotation.y = 0.25;
    const spareLog2 = createLog(0.42, 0.05);
    spareLog2.position.set(0.72, 0.05, 4.72);
    spareLog2.rotation.y = 0.12;
    scene.add(spareLog1, spareLog2);

    const rightLogPile = createLogPile();
    rightLogPile.scale.setScalar(0.95);
    rightLogPile.position.set(1.45, 0, -3.65);
    rightLogPile.rotation.y = -1.05;
    scene.add(rightLogPile);

    const sapling = createSapling();
    sapling.position.set(2.35, 0, 2.35);
    scene.add(sapling);

    const standing = createStandingCamper();
    standing.group.position.set(2.55, 0, 1.72);
    standing.group.rotation.y = -0.35;
    standing.group.scale.setScalar(1.18);
    scene.add(standing.group);

    // Watering droplets from the can spout toward the sapling
    const droplets: THREE.Mesh[] = [];
    const dropMat = new THREE.MeshBasicMaterial({ color: 0x9adbe4, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 3; i++) {
      const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), dropMat);
      scene.add(d);
      droplets.push(d);
    }

    const kneeling = createKneelingCamper();
    kneeling.group.position.set(2.55, 0, 4.12);
    kneeling.group.rotation.y = 0.75;
    kneeling.group.scale.setScalar(1.2);
    scene.add(kneeling.group);

    // Extra rake lying on the ground near the kneeling camper
    const groundRake = new THREE.Group();
    const grHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.38, 5), mat(0xb98a55, 0.9));
    grHandle.rotation.z = Math.PI / 2;
    const grHead = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.16), mat(0x7d8790, 0.6, { metalness: 0.3 }));
    grHead.position.x = 0.2;
    groundRake.add(grHandle, grHead);
    groundRake.position.set(2.15, 0.025, 4.35);
    groundRake.rotation.y = 0.35;
    scene.add(groundRake);

    // Flower patch in front of the campers
    const flowerSpecs: Array<[number, number, number]> = [
      [3.05, 3.55, 0x9b59d0], [3.3, 3.42, 0xf2c53d], [3.52, 3.62, 0x4a8ce0],
      [3.18, 3.88, 0xa76bd8], [3.48, 3.95, 0xf5d04c], [3.75, 3.78, 0xf2f2ee],
      [2.88, 3.92, 0x8d5cd0], [3.22, 4.18, 0x4a8ce0], [3.55, 4.25, 0xf2c53d],
      [3.85, 4.08, 0x9b59d0], [2.98, 4.35, 0xf2f2ee], [3.35, 4.48, 0x4a8ce0],
      [3.68, 4.45, 0xf5d04c], [3.95, 4.3, 0xf2c53d], [2.75, 4.08, 0xa76bd8],
      [3.05, 3.35, 0x9b59d0], [3.65, 3.35, 0xf2f2ee], [3.15, 4.62, 0xf5d04c],
      [3.82, 4.58, 0x4a8ce0], [2.65, 4.35, 0xa76bd8],
    ];
    const flowerGroups: THREE.Group[] = [];
    for (const [fx, fz, col] of flowerSpecs) {
      const f = createFlower(col);
      f.position.set(fx, 0, fz);
      f.scale.setScalar(1.05 + hash(fx * 10, fz * 10) * 0.42);
      f.rotation.y = hash(fx, fz) * Math.PI * 2;
      scene.add(f);
      flowerGroups.push(f);
    }

    // -----------------------------------------------------------------------
    // Pines, boulders, bushes and grass tufts
    // -----------------------------------------------------------------------
    const pines: Array<[number, number, number, number]> = [
      [-3.6, 3.9, 1.45, 0],
      [-3.3, 5.0, 0.95, 2],
      [-3.75, 1.95, 1.28, 1],
      [-3.4, 0.45, 1.42, 0],
      [-2.2, -2.2, 1.5, 1],
      [-1.45, -2.25, 1.18, 0],
      [-0.75, -2.3, 1.25, 2],
      [-0.45, -2.95, 1.05, 1],
      [0.3, -2.9, 1.3, 0],
      [1.2, -3.15, 1.0, 2],
      [3.95, -2.4, 1.45, 0],
      [4.25, -3.85, 1.5, 1],
      [4.1, -5.0, 1.28, 2],
      [3.85, -1.55, 0.98, 0],
      [-4.7, -0.15, 1.18, 1],
      [-2.95, 2.95, 0.82, 2],
      [0.95, -2.35, 0.92, 1],
      [3.4, -3.5, 0.88, 2],
    ];
    for (const [x, z, s, tone] of pines) {
      const p = createPine(s, tone);
      p.position.set(x, 0, z);
      scene.add(p);
    }

    const rocks: Array<[number, number, number, number]> = [
      [-3.9, -0.55, 0.22, 0], [-3.65, 0.05, 0.18, 1], [-2.8, -1.85, 0.24, 0],
      [-2.2, 0.15, 0.26, 2], [-1.85, 0.45, 0.17, 1], [-1.4, -1.65, 0.22, 0],
      [-1.05, -1.95, 0.16, 1], [-1.3, 0.95, 0.26, 2], [-0.55, 0.75, 0.18, 0],
      [-0.2, 1.55, 0.28, 1], [0.35, 1.85, 0.18, 2], [0.9, -0.15, 0.22, 0],
      [1.35, -1.15, 0.24, 1], [2.0, -1.45, 0.2, 2], [2.45, -0.95, 0.22, 0],
      [3.15, -0.5, 0.24, 1], [3.55, 0.55, 0.26, 2], [3.8, 1.55, 0.24, 0],
      [4.55, 1.75, 0.28, 1], [3.4, 2.55, 0.2, 2], [3.1, 3.2, 0.24, 0],
      [4.15, 2.9, 0.18, 1], [-2.6, 2.45, 0.2, 0], [-2.4, 4.95, 0.14, 1],
      [2.9, -3.65, 0.2, 2], [-1.3, -3.2, 0.19, 0],
    ];
    for (const [x, z, s, tone] of rocks) {
      const r = createRock(s * 1.22, tone);
      r.position.set(x, s * 0.52, z);
      r.rotation.y = hash(x * 10, z * 10) * Math.PI;
      scene.add(r);
    }

    const bushes: Array<[number, number, number]> = [
      [-2.75, -2.3, 0.9], [-1.9, -2.75, 0.7], [1.8, -2.7, 0.75],
      [2.3, -2.85, 0.6], [4.55, -2.15, 0.85], [4.8, -1.75, 0.65],
      [-2.1, 0.65, 0.6], [-1.7, 0.35, 0.5], [3.0, 1.85, 0.55],
    ];
    for (const [x, z, s] of bushes) {
      const b = createBush(s);
      b.position.set(x, 0, z);
      scene.add(b);
    }

    const tufts: Array<[number, number, number]> = [
      [-3.0, -1.2, 1], [-2.35, -0.55, 0.85], [-1.75, -1.15, 1.1],
      [-0.85, -0.15, 0.9], [-0.35, 1.05, 1], [0.6, -1.4, 0.9],
      [1.35, -1.9, 1.15], [2.1, -1.6, 0.95], [2.65, -2.1, 0.85],
      [3.75, -0.95, 1], [4.75, 0.35, 0.95], [4.7, 1.25, 0.8],
      [3.15, 2.0, 1], [-2.8, 3.8, 0.9], [-2.15, 2.05, 0.8],
      [-1.9, 1.6, 0.75], [3.5, 4.75, 0.8], [2.2, 5.1, 0.9],
    ];
    for (const [x, z, s] of tufts) {
      const t = createGrassTuft(s);
      t.position.set(x, 0, z);
      scene.add(t);
    }

    // Rain
    const rainCount = 260;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (hash(i, 1, 2) - 0.5) * 14;
      rainPos[i * 3 + 1] = hash(i, 3, 4) * 10;
      rainPos[i * 3 + 2] = (hash(i, 5, 6) - 0.5) * 14;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xc4dce8, size: 0.11, transparent: true, opacity: 0.75 }),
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
    const tmpPt = new THREE.Vector3();
    const tmpTan = new THREE.Vector3();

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
        isNight ? (stage === 'dark' ? 0x0b1224 : 0x16223c) : isRain ? 0xa9b8c2 : stage === 'dark' ? 0x111827 : 0xe4e5e2,
      );
      bgColor.copy(targetBg);
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgColor);
      shadowDisc.visible = !isNight && !isRain;

      sun.intensity = THREE.MathUtils.lerp(sun.intensity, isNight ? 0.28 : isRain ? 1.05 : 1.95, Math.min(1, dt * 10));
      hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isNight ? 0.18 : 0.56, Math.min(1, dt * 10));
      scene.environmentIntensity = THREE.MathUtils.lerp(scene.environmentIntensity, isNight ? 0.05 : 0.3, Math.min(1, dt * 10));

      // Campfire flicker, smoke and light
      const flick = 1 + Math.sin(elapsed * 13) * 0.12 + Math.sin(elapsed * 21) * 0.05;
      fire.flame.scale.set(1, flick, 1);
      fire.inner.scale.set(1, flick * 0.96, 1);
      fireLight.intensity = (isNight ? 4.2 : 1.0) * flick;
      for (const s of smokePuffs) {
        const p = (s.phase + elapsed * 0.28) % 1;
        s.mesh.position.set(
          1.15 + Math.sin(elapsed * 1.6 + s.phase * 6) * 0.14 * p,
          0.55 + p * 1.5,
          3.42 + Math.cos(elapsed * 1.3 + s.phase * 5) * 0.12 * p,
        );
        s.mesh.scale.setScalar(0.55 + p * 1.25);
        s.mat.opacity = (1 - p) * (isRain ? 0.12 : 0.34);
      }

      // Flowing river streaks
      for (const r of ripples) {
        const u = (r.u + elapsed * 0.09) % 1;
        riverCurve.getPointAt(u, tmpPt);
        riverCurve.getTangentAt(u, tmpTan);
        const nx = -tmpTan.z;
        const nz = tmpTan.x;
        const len = Math.hypot(nx, nz) || 1;
        const half = riverWidth(u) * 0.5 * r.off;
        r.mesh.position.set(tmpPt.x + (nx / len) * half, 0.062, tmpPt.z + (nz / len) * half);
        r.mesh.rotation.set(-Math.PI / 2, 0, -Math.atan2(tmpTan.z, tmpTan.x) + Math.PI / 2);
      }

      // Gently bobbing canoes
      canoeUpper.position.y = 0.06 + Math.sin(elapsed * 1.9 + 1) * 0.014;
      canoeUpper.rotation.z = Math.sin(elapsed * 1.4 + 1) * 0.025;
      canoeLower.position.y = 0.06 + Math.sin(elapsed * 2.1) * 0.014;
      canoeLower.rotation.z = Math.sin(elapsed * 1.6) * 0.028;

      // Camper actions
      standing.arm.rotation.x = -0.72 + Math.sin(elapsed * 3.1) * 0.16;
      standing.can.rotation.z = -0.1 + Math.sin(elapsed * 3.1) * 0.12;
      kneeling.arm.rotation.x = -0.62 + Math.sin(elapsed * 3.6) * 0.2;
      for (let i = 0; i < droplets.length; i++) {
        const p = (elapsed * 1.6 + i / droplets.length) % 1;
        droplets[i].position.set(2.4 - p * 0.05, 0.58 - p * 0.46, 2.32 - p * 0.04);
        droplets[i].scale.setScalar(0.7 + p * 0.4);
      }

      // Subtle flower sway
      for (let i = 0; i < flowerGroups.length; i++) {
        flowerGroups[i].rotation.z = Math.sin(elapsed * 2.0 + i * 0.7) * 0.055;
      }

      rain.visible = isRain;
      if (isRain) {
        const attr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let ry = attr.getY(i) - (isPlaying ? dt * spd * 9 : 0);
          if (ry < 0) ry = 10;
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
      data-testid="canvas-mountain-river-camp"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default MountainRiverCamp;
