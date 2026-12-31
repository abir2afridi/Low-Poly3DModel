import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, useDiorama, hash2D,
  type DioramaProps, type Kit,
} from './dioramaKit';
import { addFence } from './floatingKit';

export interface AlpineSkiResortProps extends DioramaProps {}

const HC = 7.4;      // island half size
const CH = 2.4;      // corner chamfer
const BOT = -0.42;   // rock bottom at the side corners

const C_WOOD = '#a5764a';
const C_WOODD = '#84562f';
const C_WOODL = '#bb8c59';
const C_STONE = '#8f8b82';
const C_SNOW = '#f2f7fb';

interface Puff { m: THREE.Mesh; x: number; y: number; z: number; ph: number; sp: number; rise: number; r: number; }

function buildSkiResort(k: Kit) {
  // ------------------------------------------------------------------
  // math helpers
  // ------------------------------------------------------------------
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const sm = (t: number) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const curve = (u: number, pts: Array<[number, number]>) => {
    if (u <= pts[0][0]) return pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) {
      if (u <= pts[i + 1][0]) {
        const t = sm((u - pts[i][0]) / (pts[i + 1][0] - pts[i][0]));
        return mix(pts[i][1], pts[i + 1][1], t);
      }
    }
    return pts[pts.length - 1][1];
  };

  // ------------------------------------------------------------------
  // island shape + terrain
  // ------------------------------------------------------------------
  const octSDF = (x: number, z: number) => {
    const ax = Math.abs(x); const az = Math.abs(z);
    return Math.max(ax - HC, az - HC, (ax + az - (2 * HC - CH)) / Math.SQRT2);
  };

  const ridgeTbl: Array<[number, number]> = [
    [-3.2, 0.2], [0.3, 0.82], [2.3, 1.2], [4.1, 1.55], [6.0, 2.05],
    [7.7, 2.85], [8.9, 3.65], [9.9, 4.15], [10.4, 4.35],
  ];

  const streamLine: Array<[number, number]> = [
    [3.0, -4.2], [3.7, -3.65], [4.4, -3.25], [5.0, -2.9], [5.55, -2.4],
    [5.25, -1.6], [4.9, -0.75], [4.75, 0.1], [5.55, 0.7], [6.05, 1.6],
    [6.3, 2.7], [6.4, 3.9], [6.45, 5.0], [6.55, 5.9],
  ];
  const segDist = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => {
    const vx = bx - ax; const vz = bz - az;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    return Math.hypot(x - (ax + vx * t), z - (az + vz * t));
  };
  const streamSDF = (x: number, z: number) => {
    let d = 1e9;
    for (let i = 0; i < streamLine.length - 1; i++) {
      d = Math.min(d, segDist(x, z, streamLine[i][0], streamLine[i][1], streamLine[i + 1][0], streamLine[i + 1][1]));
    }
    const pond = Math.hypot((x - 3.0) / 1.0, (z + 4.2) / 0.8) - 1.0;
    return Math.min(d - 0.58, pond * 0.8);
  };
  const poolSDF = (x: number, z: number) => Math.hypot(x - 5.5, z + 2.4) - 1.05;
  const rinkSDF = (x: number, z: number) => Math.hypot((x - 4.95) / 1.36, (z - 6.05) / 0.66) - 1.0;

  const OCT: Array<[number, number]> = [
    [HC - CH, -HC], [HC, -HC + CH], [HC, HC - CH], [HC - CH, HC],
    [-HC + CH, HC], [-HC, HC - CH], [-HC, -HC + CH], [-HC + CH, -HC],
  ];
  // snow rim roll: raised at the two side corners, rolled down at the front corner
  const rimCorner = [0.15, 0.22, -0.52, -0.52, 0.34, 0.25, 0.20, 0.20];
  const rimSag = [0, 0, 0.20, 0, 0, 0, 0, 0];
  const rimOffset = (x: number, z: number) => {
    let best = -1e9; let bv = 0;
    for (let e = 0; e < 8; e++) {
      const a = OCT[e]; const b = OCT[(e + 1) % 8];
      const ex = b[0] - a[0]; const ez = b[1] - a[1];
      const el = Math.hypot(ex, ez);
      const d = ((x - a[0]) * ez - (z - a[1]) * ex) / el;
      if (d > best) {
        best = d;
        const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (el * el), 0, 1);
        bv = mix(rimCorner[e], rimCorner[(e + 1) % 8], t) + rimSag[e] * (1 - Math.abs(2 * t - 1));
      }
    }
    return bv;
  };

  const heightAt = (x: number, z: number): number => {
    const u = clamp(-z - 0.5 * x, -3.2, 10.4);
    let h = curve(u, ridgeTbl);
    const ds = Math.hypot(x + 2.1, z + 4.5);
    h += 2.05 * sm((3.62 - ds) / 2.2);
    // melt-water channel + pond
    h = mix(h, 0.02, 1 - sm(streamSDF(x, z) / 0.5));
    // hot spring shelf + bowl
    const shelf = sm((1.9 - Math.hypot(x - 5.5, z + 2.4)) / 0.6);
    h = mix(h, 0.6, shelf);
    h = mix(h, 0.1, 1 - sm(poolSDF(x, z) / 0.3));
    // skating rink flat
    h = mix(h, 0.17, 1 - sm(rinkSDF(x, z) / 0.28));
    // rolled snow rim
    const gate = sm((octSDF(x, z) + 0.6) / 0.6);
    return h + gate * rimOffset(x, z);
  };

  // ------------------------------------------------------------------
  // octagon boundary
  // ------------------------------------------------------------------
  interface BS { x: number; z: number; nx: number; nz: number; e: number; t: number; }
  const boundary: BS[] = [];
  {
    const counts = [6, 9, 6, 11, 6, 9, 6, 11];
    for (let e = 0; e < 8; e++) {
      const a = OCT[e]; const b = OCT[(e + 1) % 8];
      const ex = b[0] - a[0]; const ez = b[1] - a[1];
      const el = Math.hypot(ex, ez);
      const nx = ez / el; const nz = -ex / el;
      const n = counts[e];
      for (let i = 0; i < n; i++) {
        const t = i / n;
        boundary.push({ x: a[0] + ex * t, z: a[1] + ez * t, nx, nz, e, t });
      }
    }
  }
  const octPoint = (edge: number, t: number): BS => {
    const a = OCT[edge]; const b = OCT[(edge + 1) % 8];
    const ex = b[0] - a[0]; const ez = b[1] - a[1];
    const el = Math.hypot(ex, ez);
    return { x: a[0] + ex * t, z: a[1] + ez * t, nx: ez / el, nz: -ex / el, e: edge, t };
  };

  // bottom edge dips toward the camera-facing corners
  const frontness = (b: BS) => Math.max(0, (b.nx + b.nz) / Math.SQRT2);
  const botSag = [0, 0, 0, 0, 0.46, 0, 0, 0];
  const botY = (b: BS) => BOT - 0.78 * Math.pow(frontness(b), 2.6) - botSag[b.e] * (1 - Math.abs(2 * b.t - 1));
  // snow lip thickness (thin on the side edges, thicker at the front chamfer)
  const lipT = (b: BS) => 0.13 + 0.24 * sm((frontness(b) - 0.75) / 0.25);
  const tBand = [0, 0.2, 0.5, 0.78, 1.0];
  const sBand = [1.015, 1.03, 1.015, 0.985, 0.95];

  k.addShadow(0.7, 24);

  // ------------------------------------------------------------------
  // ROCK SKIRT + SNOW LIP
  // ------------------------------------------------------------------
  {
    const pos: number[] = []; const col: number[] = [];
    const lipPos: number[] = []; const lipCol: number[] = [];
    const band: Array<[string, string]> = [
      ['#c0a077', '#b1906a'], ['#9c8161', '#8c7253'], ['#7a6650', '#6c5a46'], ['#6b6258', '#7a7167'],
    ];
    const NB = boundary.length;
    const ringPts: Array<Array<[number, number, number]>> = [];
    const lipInfo: Array<{ oT: [number, number, number]; oB: [number, number, number]; iT: [number, number, number]; cT: THREE.Color; cF: THREE.Color }> = [];
    for (let i = 0; i < NB; i++) {
      const b = boundary[i];
      const ho = heightAt(b.x + b.nx * 0.12, b.z + b.nz * 0.12);
      const ring: Array<[number, number, number]> = [];
      for (let j = 0; j < tBand.length; j++) {
        const h1 = hash2D(i * 1.7 + 0.3, j * 2.3 + 1.1);
        const h2 = hash2D(i * 2.9 + 2.1, j * 1.3 + 0.4);
        const sc = sBand[j] + (j > 0 && j < 4 ? (h1 - 0.5) * 0.05 : 0);
        const y = mix(ho - lipT(b) + 0.02, botY(b), tBand[j]) + (j > 0 && j < 4 ? (h2 - 0.5) * 0.13 : 0);
        ring.push([b.x * sc, y, b.z * sc]);
      }
      ringPts.push(ring);
      const hi = heightAt(b.x - b.nx * 0.14, b.z - b.nz * 0.14);
      lipInfo.push({
        oT: [b.x + b.nx * 0.12, ho + 0.03, b.z + b.nz * 0.12],
        oB: [b.x + b.nx * 0.16, ho - lipT(b), b.z + b.nz * 0.16],
        iT: [b.x - b.nx * 0.14, hi + 0.02, b.z - b.nz * 0.14],
        cT: new THREE.Color(hash2D(i * 0.7, 3.3) > 0.5 ? '#f7fbfd' : '#eef5fa'),
        cF: new THREE.Color(hash2D(i * 1.1, 5.3) > 0.5 ? '#d3e1ec' : '#c6d6e3'),
      });
    }
    for (let i = 0; i < NB; i++) {
      const i2 = (i + 1) % NB;
      const a = lipInfo[i]; const b2 = lipInfo[i2];
      k.pushTri(lipPos, lipCol, a.oT, a.iT, b2.iT, a.cT);
      k.pushTri(lipPos, lipCol, a.oT, b2.iT, b2.oT, a.cT.clone().multiplyScalar(0.98));
      k.pushTri(lipPos, lipCol, a.oT, a.oB, b2.oB, a.cF);
      k.pushTri(lipPos, lipCol, a.oT, b2.oB, b2.oT, a.cF.clone().multiplyScalar(0.96));
    }
    for (let i = 0; i < NB; i++) {
      const i2 = (i + 1) % NB;
      for (let j = 0; j < tBand.length - 1; j++) {
        const A = ringPts[i][j]; const B = ringPts[i2][j];
        const Cc = ringPts[i2][j + 1]; const D = ringPts[i][j + 1];
        const hj = hash2D(i * 1.3 + j * 3.7, 9.1);
        const c = new THREE.Color(band[j][hj > 0.5 ? 0 : 1]);
        c.offsetHSL(0, 0, (hj - 0.5) * 0.06);
        k.pushTri(pos, col, A, B, Cc, c);
        k.pushTri(pos, col, A, Cc, D, c.clone().multiplyScalar(0.95));
      }
    }
    const botC = new THREE.Color('#5f584f');
    for (let i = 0; i < NB; i++) {
      const i2 = (i + 1) % NB;
      k.pushTri(pos, col, [0, BOT - 0.62, 0], ringPts[i][tBand.length - 1], ringPts[i2][tBand.length - 1], botC);
    }
    k.root.add(new THREE.Mesh(k.finishGeo(pos, col), k.vcMatDS));
    const lipMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, flatShading: true, side: THREE.DoubleSide });
    const lip = new THREE.Mesh(k.finishGeo(lipPos, lipCol), lipMat);
    lip.castShadow = true; lip.receiveShadow = true;
    k.root.add(lip);
  }

  // ------------------------------------------------------------------
  // ICE WINDOWS ON THE ROCK FACE
  // ------------------------------------------------------------------
  const addIcePatch = (edge: number, t0: number, t1: number, dTop: number, dBot: number) => {
    const mid = octPoint(edge, (t0 + t1) / 2);
    const hoM = heightAt(mid.x + mid.nx * 0.12, mid.z + mid.nz * 0.12);
    const yTop = hoM - lipT(mid) + 0.02 - dTop;
    const yBot = botY(mid) + dBot;
    const pos: number[] = []; const col: number[] = [];
    const cA = new THREE.Color('#d4edf6'); const cB = new THREE.Color('#a9d6e6');
    const N = 4;
    const rockScale = (q: BS, y: number) => {
      const ho = heightAt(q.x + q.nx * 0.12, q.z + q.nz * 0.12);
      const top = ho - lipT(q) + 0.02; const bot = botY(q);
      const u = clamp((top - y) / Math.max(0.05, top - bot), 0, 1);
      let f = sBand[sBand.length - 1];
      for (let j = 0; j < tBand.length - 1; j++) {
        if (u <= tBand[j + 1]) { f = mix(sBand[j], sBand[j + 1], (u - tBand[j]) / (tBand[j + 1] - tBand[j])); break; }
      }
      return f;
    };
    const pt = (t: number, y: number): [number, number, number] => {
      const q = octPoint(edge, t);
      const f = rockScale(q, y) + 0.008;
      return [q.x * f, y, q.z * f];
    };
    for (let i = 0; i < N; i++) {
      const ta = mix(t0, t1, i / N); const tb = mix(t0, t1, (i + 1) / N);
      const A = pt(ta, yTop); const B = pt(tb, yTop); const Cc = pt(tb, yBot); const D = pt(ta, yBot);
      const j = hash2D(i * 2.1 + edge, 4.4);
      k.pushTri(pos, col, A, B, Cc, j > 0.5 ? cA : cB);
      k.pushTri(pos, col, A, Cc, D, cB.clone().multiplyScalar(0.92));
      if (i % 2 === 0) {
        const q = octPoint(edge, mix(ta, tb, 0.5));
        const f = rockScale(q, yTop) + 0.02;
        const len = 0.12 + hash2D(i * 1.9 + edge, 7.7) * 0.08;
        k.addCyl(k.root, 0.012, 0.04, len, 5, q.x * f, yTop - len / 2 + 0.02, q.z * f, '#cfeaf5', { cast: false, rough: 0.4 });
      }
    }
    const mesh = new THREE.Mesh(k.finishGeo(pos, col), new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.3, flatShading: true, side: THREE.DoubleSide,
      emissive: new THREE.Color('#3c6e80'), emissiveIntensity: 0.22,
    }));
    k.root.add(mesh);
  };
  addIcePatch(4, 0.28, 0.44, 0.06, 0.14);    // front-left chamfer ice cave
  addIcePatch(3, 0.35, 0.48, 0.06, 0.22);    // front edge ice cave
  addIcePatch(2, 0.52, 0.68, 0.06, 0.22);    // front-right chamfer (stream outlet)
  addIcePatch(5, 0.44, 0.58, 0.06, 0.14);    // left edge

  // ------------------------------------------------------------------
  // TERRAIN (snow)
  // ------------------------------------------------------------------
  {
    const G = 88;
    const step = (2 * HC) / G;
    const hG: number[][] = [];
    for (let iz = 0; iz <= G; iz++) {
      const row: number[] = [];
      for (let ix = 0; ix <= G; ix++) row.push(heightAt(-HC + ix * step, -HC + iz * step));
      hG.push(row);
    }
    const cSnowA = new THREE.Color('#f1f6fa');
    const cSnowB = new THREE.Color('#e4edf5');
    const cSnowC = new THREE.Color('#d4e1ec');
    const cShade = new THREE.Color('#c2d2e0');
    const pos: number[] = []; const col: number[] = [];
    const triColor = (h: number, slope: number, j: number) => {
      const base = h < 0.28 ? (j > 0.55 ? cSnowA : cSnowB) : (j > 0.6 ? cSnowA : j > 0.3 ? cSnowB : cSnowC);
      const sh = clamp((slope - 0.1) * 0.9, 0, 0.42);
      return base.clone().lerp(cShade, sh);
    };
    for (let iz = 0; iz < G; iz++) {
      for (let ix = 0; ix < G; ix++) {
        const x0 = -HC + ix * step; const x1 = x0 + step;
        const z0 = -HC + iz * step; const z1 = z0 + step;
        if (octSDF((x0 + x1) / 2, (z0 + z1) / 2) > 0.03) continue;
        const h00 = hG[iz][ix]; const h10 = hG[iz][ix + 1];
        const h01 = hG[iz + 1][ix]; const h11 = hG[iz + 1][ix + 1];
        const j1 = hash2D(ix * 1.7 + 3.1, iz * 2.1 + 1.7);
        const j2 = hash2D(ix * 2.3 + 0.7, iz * 1.9 + 4.3);
        const s1 = Math.max(Math.abs(h00 - h10), Math.abs(h10 - h11), Math.abs(h11 - h00)) / step;
        const s2 = Math.max(Math.abs(h00 - h11), Math.abs(h11 - h01), Math.abs(h01 - h00)) / step;
        k.pushTri(pos, col, [x0, h00, z0], [x1, h10, z0], [x1, h11, z1], triColor((h00 + h10 + h11) / 3, s1, j1));
        k.pushTri(pos, col, [x0, h00, z0], [x1, h11, z1], [x0, h01, z1], triColor((h00 + h11 + h01) / 3, s2, j2));
      }
    }
    const terr = new THREE.Mesh(k.finishGeo(pos, col), k.vcMatDS);
    terr.receiveShadow = true; terr.castShadow = true;
    k.root.add(terr);
  }

  // ski track ribbons on the slope
  const addTrack = (pts: Array<[number, number]>, w: number, color: string) => {
    const pos: number[] = []; const col: number[] = [];
    const c = new THREE.Color(color);
    for (let s = 0; s < pts.length - 1; s++) {
      const [ax, az] = pts[s]; const [bx, bz] = pts[s + 1];
      const dx = bx - ax; const dz = bz - az; const l = Math.hypot(dx, dz);
      const nx = -dz / l * w / 2; const nz = dx / l * w / 2;
      const A: [number, number, number] = [ax + nx, heightAt(ax + nx, az + nz) + 0.014, az + nz];
      const B: [number, number, number] = [ax - nx, heightAt(ax - nx, az - nz) + 0.014, az - nz];
      const Cc: [number, number, number] = [bx - nx, heightAt(bx - nx, bz - nz) + 0.014, bz - nz];
      const D: [number, number, number] = [bx + nx, heightAt(bx + nx, bz + nz) + 0.014, bz + nz];
      k.pushTri(pos, col, A, B, Cc, c);
      k.pushTri(pos, col, A, Cc, D, c);
    }
    const m = new THREE.Mesh(k.finishGeo(pos, col), new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    k.root.add(m);
  };
  addTrack([[-2.6, -3.9], [-2.2, -2.9], [-1.5, -1.9], [-0.6, -0.9], [0.3, 0.3], [1.1, 1.5], [1.5, 2.8], [1.3, 4.0]], 0.2, '#d5e3ee');
  addTrack([[-3.2, -3.6], [-2.7, -2.5], [-1.9, -1.4], [-0.9, -0.4], [0.0, 0.8], [0.6, 2.0], [0.8, 3.3], [0.5, 4.6]], 0.18, '#dbe8f1');
  addTrack([[-3.8, -2.8], [-3.2, -1.8], [-2.3, -0.6], [-1.3, 0.6], [-0.5, 1.9], [-0.1, 3.3], [-0.2, 5.0]], 0.16, '#d3e1ec');

  // ------------------------------------------------------------------
  // WATER: melt stream, pond, hot spring, rink
  // ------------------------------------------------------------------
  {
    const pos: number[] = []; const col: number[] = [];
    const cA = new THREE.Color('#4fb6c2'); const cB = new THREE.Color('#8fd8da'); const cF = new THREE.Color('#e6f8f8');
    for (let s = 0; s < streamLine.length - 1; s++) {
      const [ax, az] = streamLine[s]; const [bx, bz] = streamLine[s + 1];
      const dx = bx - ax; const dz = bz - az; const l = Math.hypot(dx, dz);
      const nx = -dz / l; const nz = dx / l;
      const w = 0.3; const y = 0.09; const f = 0.09;
      const A: [number, number, number] = [ax + nx * w, y, az + nz * w];
      const B: [number, number, number] = [ax - nx * w, y, az - nz * w];
      const Cc: [number, number, number] = [bx - nx * w, y, bz - nz * w];
      const D: [number, number, number] = [bx + nx * w, y, bz + nz * w];
      k.pushQuadUp(pos, col, A, B, Cc, D, s % 2 ? cA : cB);
      k.pushQuadUp(pos, col, [ax + nx * (w + f), y + 0.004, az + nz * (w + f)], A, D, [bx + nx * (w + f), y + 0.004, bz + nz * (w + f)], cF);
      k.pushQuadUp(pos, col, B, [ax - nx * (w + f), y + 0.004, az - nz * (w + f)], [bx - nx * (w + f), y + 0.004, bz - nz * (w + f)], Cc, cF);
    }
    const m = new THREE.Mesh(k.finishGeo(pos, col), new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.16, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: 0.9,
    }));
    k.root.add(m);
    const pond = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.86, 0.05, 10), new THREE.MeshStandardMaterial({
      color: '#5fc2c8', roughness: 0.16, transparent: true, opacity: 0.9, flatShading: true,
    }));
    pond.scale.set(1.0, 1, 0.8);
    pond.position.set(3.0, 0.12, -4.2);
    k.root.add(pond);
  }
  // hot spring
  {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.06, 0.2, 16), k.mat('#a8a9a4', 0.9));
    rim.scale.set(1.32, 1, 0.92);
    rim.position.set(5.5, 0.54, -2.4);
    rim.receiveShadow = true;
    k.root.add(rim);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.07, 16), new THREE.MeshStandardMaterial({
      color: '#36b3ad', roughness: 0.12, emissive: new THREE.Color('#1f807c'), emissiveIntensity: 0.4,
    }));
    w.scale.set(1.44, 1, 0.98);
    w.position.set(5.5, 0.66, -2.4);
    k.root.add(w);
    const w2 = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.075, 12), new THREE.MeshStandardMaterial({
      color: '#7ad9cc', roughness: 0.1, emissive: new THREE.Color('#3f9a92'), emissiveIntensity: 0.32,
    }));
    w2.scale.set(1.5, 1, 0.98);
    w2.position.set(5.42, 0.672, -2.36);
    k.root.add(w2);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.3;
      const r = 0.95 + hash2D(i * 1.3, 2.7) * 0.14;
      k.addRock(k.root, 0.13 + hash2D(i, 5.5) * 0.08, 5.5 + Math.cos(a) * r * 1.32, 0.7, -2.4 + Math.sin(a) * r * 0.92,
        i % 2 ? '#9aa0a4' : '#878d92', 1, 0.7, 1, i);
    }
  }
  // skating rink (draped over the rolled front rim)
  {
    const rinkMesh = (cx: number, cz: number, rx: number, rz: number, lift: number, cOut: string, cIn: string, emissive: string, emI: number) => {
      const N = 28; const R = [0, 0.45, 0.78, 1.0];
      const pos: number[] = []; const col: number[] = [];
      const cA = new THREE.Color(cOut); const cB = new THREE.Color(cIn);
      const pt = (ring: number, i: number): [number, number, number] => {
        const a = (i / N) * Math.PI * 2;
        const x = cx + Math.cos(a) * rx * ring; const z = cz + Math.sin(a) * rz * ring;
        return [x, heightAt(x, z) + lift, z];
      };
      const ctr: [number, number, number] = [cx, heightAt(cx, cz) + lift, cz];
      for (let i = 0; i < N; i++) {
        k.pushTri(pos, col, ctr, pt(R[1], i), pt(R[1], i + 1), cB);
        for (let r = 1; r < R.length - 1; r++) {
          const A = pt(R[r], i); const B = pt(R[r], i + 1); const Cc = pt(R[r + 1], i + 1); const D = pt(R[r + 1], i);
          const c = cB.clone().lerp(cA, (r - 1) / (R.length - 2));
          k.pushTri(pos, col, A, B, Cc, c);
          k.pushTri(pos, col, A, Cc, D, c.clone().multiplyScalar(0.97));
        }
      }
      const m = new THREE.Mesh(k.finishGeo(pos, col), new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: 0.14, flatShading: true, side: THREE.DoubleSide,
        emissive: new THREE.Color(emissive), emissiveIntensity: emI,
      }));
      m.receiveShadow = true;
      k.root.add(m);
    };
    rinkMesh(4.95, 6.05, 1.36, 0.66, 0.03, '#74c3e0', '#a4daee', '#3d88a8', 0.3);
    rinkMesh(4.86, 6.07, 0.9, 0.4, 0.045, '#93d2ea', '#c6eaf7', '#4a94b2', 0.18);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rx2 = 4.95 + Math.cos(a) * 1.42; const rz2 = 6.05 + Math.sin(a) * 0.72;
      k.addRock(k.root, 0.14 + hash2D(i, 3.1) * 0.06, rx2, heightAt(rx2, rz2) + 0.03, rz2, '#f4f9fc', 1.3, 0.5, 1.2, i);
    }
  }

  // ------------------------------------------------------------------
  // generic building helpers
  // ------------------------------------------------------------------
  const addWin = (parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, face: 'x' | 'z', lit = true) => {
    const th = 0.04;
    if (face === 'z') {
      k.addBox(parent, w, h, th, x, y, z, lit ? k.glassMat : '#5a6b78', { cast: false });
      k.addBox(parent, w + 0.08, 0.05, th + 0.03, x, y + h / 2 + 0.02, z, C_WOODD, { cast: false });
      k.addBox(parent, w + 0.08, 0.05, th + 0.03, x, y - h / 2 - 0.02, z, C_WOODD, { cast: false });
      k.addBox(parent, 0.035, h, th + 0.02, x, y, z, C_WOODD, { cast: false });
    } else {
      k.addBox(parent, th, h, w, x, y, z, lit ? k.glassMat : '#5a6b78', { cast: false });
      k.addBox(parent, th + 0.03, 0.05, w + 0.08, x, y + h / 2 + 0.02, z, C_WOODD, { cast: false });
      k.addBox(parent, th + 0.03, 0.05, w + 0.08, x, y - h / 2 - 0.02, z, C_WOODD, { cast: false });
      k.addBox(parent, th + 0.02, h, 0.035, x, y, z, C_WOODD, { cast: false });
    }
  };

  interface ChaletOpts {
    wall?: string; roofPitch?: number; ov?: number; stoneH?: number;
    winZ?: number[]; winX?: number[]; winY?: number; door?: 'x' | 'z' | null; doorX?: number;
    ry?: number; winW?: number; winH?: number; trim?: boolean;
  }
  const chalet = (x: number, y: number, z: number, w: number, d: number, wallH: number, o: ChaletOpts = {}) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = o.ry ?? 0;
    k.root.add(g);
    const sh = o.stoneH ?? 0.28;
    const wall = o.wall ?? C_WOOD;
    k.addBox(g, w + 0.1, sh, d + 0.1, 0, sh / 2, 0, C_STONE);
    k.addBox(g, w, wallH, d, 0, sh + wallH / 2, 0, wall);
    if (o.trim !== false) {
      k.addBox(g, w + 0.02, 0.05, d + 0.02, 0, sh + wallH * 0.55, 0, C_WOODD, { cast: false });
      k.addBox(g, w + 0.02, 0.05, d + 0.02, 0, sh + wallH * 0.2, 0, C_WOODD, { cast: false });
    }
    const topY = sh + wallH;
    const pitch = o.roofPitch ?? 0.62;
    const ov = o.ov ?? 0.24;
    const s = d / 2 + ov;
    const rise = s * pitch;
    const len = Math.hypot(s, rise);
    const ang = Math.atan2(rise, s);
    const ridgeY = topY + rise;
    const rw = w + 2 * ov * 0.85;
    for (const sg of [-1, 1]) {
      k.addBox(g, rw, 0.09, len, 0, (topY + ridgeY) / 2 - 0.03, sg * s / 2, C_WOODD, { rx: sg * ang });
      k.addBox(g, rw - 0.06, 0.15, len * 0.93, 0, (topY + ridgeY) / 2 + 0.085, sg * s / 2 * 0.96, C_SNOW, { rx: sg * ang, rough: 0.9 });
    }
    k.addBox(g, rw, 0.12, 0.18, 0, ridgeY + 0.11, 0, '#f7fbfd');
    const gp: number[] = []; const gc: number[] = [];
    const wc = new THREE.Color(wall);
    for (const sx of [-1, 1]) {
      k.pushTri(gp, gc, [sx * w / 2, topY, -d / 2], [sx * w / 2, topY, d / 2], [sx * w / 2, ridgeY - 0.02, 0], wc);
    }
    g.add(new THREE.Mesh(k.finishGeo(gp, gc), k.vcMatDS));
    const wy = o.winY ?? (sh + wallH * 0.56);
    const ww = o.winW ?? 0.26;
    const wh = o.winH ?? 0.28;
    if (o.winZ) for (const wx of o.winZ) addWin(g, wx, wy, d / 2 + 0.025, ww, wh, 'z');
    if (o.winX) for (const wz of o.winX) addWin(g, w / 2 + 0.025, wy, wz, ww, wh, 'x');
    if (o.door === 'z') {
      const dx = o.doorX ?? 0;
      k.addBox(g, 0.28, 0.46, 0.05, dx, sh + 0.23, d / 2 + 0.03, C_WOODD, { cast: false });
      k.addBox(g, 0.17, 0.28, 0.055, dx, sh + 0.29, d / 2 + 0.035, '#6f4526', { cast: false });
    }
    if (o.door === 'x') {
      const dz = o.doorX ?? 0;
      k.addBox(g, 0.05, 0.46, 0.28, w / 2 + 0.03, sh + 0.23, dz, C_WOODD, { cast: false });
      k.addBox(g, 0.055, 0.28, 0.17, w / 2 + 0.035, sh + 0.29, dz, '#6f4526', { cast: false });
    }
    return g;
  };

  const puffs: Puff[] = [];
  const addSmoke = (x: number, y: number, z: number, n: number, spread: number, color: string, r0: number) => {
    for (let i = 0; i < n; i++) {
      const m = k.addRock(k.root, r0, x, y, z, color, 1, 0.9, 1, i * 1.3);
      puffs.push({
        m, x: x + (hash2D(i * 1.7, 2.2) - 0.5) * spread, y, z: z + (hash2D(i * 2.3, 5.1) - 0.5) * spread,
        ph: i / n, sp: 0.11 + hash2D(i, 9.1) * 0.04, rise: 1.3 + hash2D(i, 4.2) * 0.6, r: r0,
      });
    }
  };

  // ------------------------------------------------------------------
  // MAIN LODGE
  // ------------------------------------------------------------------
  const LODGE = { x: 0.25, z: -0.15 };
  const ly = heightAt(LODGE.x, LODGE.z) - 0.06;
  {
    const gx = LODGE.x; const gz = LODGE.z;
    const main = chalet(gx, ly, gz, 2.7, 1.75, 0.86, {
      wall: '#96663c', stoneH: 0.3, roofPitch: 0.82, ov: 0.32,
      winZ: [-0.95, -0.1, 0.75], winX: [-0.45, 0.4], winY: 0.98, winW: 0.3, winH: 0.32,
    });
    // cross wing on the right (ridge along z, gable faces the viewer)
    const wing = new THREE.Group();
    wing.position.set(0.86, 0.0, 0.12);
    wing.rotation.y = Math.PI / 2;
    main.add(wing);
    {
      const w = 1.9; const d = 1.24; const wallH = 0.8; const sh = 0.3;
      k.addBox(wing, w + 0.08, sh, d + 0.08, 0, sh / 2, 0, C_STONE);
      k.addBox(wing, w, wallH, d, 0, sh + wallH / 2, 0, '#8f5f38');
      const topY = sh + wallH; const ov = 0.28; const s = d / 2 + ov; const rise = s * 0.82; const len = Math.hypot(s, rise); const ang = Math.atan2(rise, s);
      for (const sg of [-1, 1]) {
        k.addBox(wing, w + 0.46, 0.09, len, 0, topY + rise / 2 - 0.03, sg * s / 2, C_WOODD, { rx: sg * ang });
        k.addBox(wing, w + 0.4, 0.16, len * 0.93, 0, topY + rise / 2 + 0.085, sg * s / 2 * 0.96, C_SNOW, { rx: sg * ang, rough: 0.9 });
      }
      k.addBox(wing, w + 0.46, 0.12, 0.18, 0, topY + rise + 0.11, 0, '#f7fbfd');
      const gp: number[] = []; const gc: number[] = [];
      for (const sx of [-1, 1]) k.pushTri(gp, gc, [sx * w / 2, topY, -d / 2], [sx * w / 2, topY, d / 2], [sx * w / 2, topY + rise - 0.02, 0], new THREE.Color('#8f5f38'));
      wing.add(new THREE.Mesh(k.finishGeo(gp, gc), k.vcMatDS));
      // front gable faces the viewer at local -x
      addWin(wing, -(w / 2 + 0.03), topY + 0.26, 0, 0.2, 0.2, 'x');
      addWin(wing, -(w / 2 + 0.03), sh + wallH * 0.56, -0.5, 0.24, 0.3, 'x');
      addWin(wing, -(w / 2 + 0.03), sh + wallH * 0.56, 0.5, 0.24, 0.3, 'x');
      addWin(wing, 0.42, sh + wallH * 0.56, d / 2 + 0.03, 0.26, 0.3, 'z');
      addWin(wing, -0.42, sh + wallH * 0.56, d / 2 + 0.03, 0.26, 0.3, 'z');
      // weathervane on the wing ridge
      k.addCyl(wing, 0.018, 0.018, 0.42, 5, -(w / 2 - 0.18), topY + rise + 0.26, 0, '#4a4038', { cast: false });
      k.addBox(wing, 0.26, 0.05, 0.03, -(w / 2 - 0.18), topY + rise + 0.42, 0, '#3f3a36', { cast: false });
      k.addBox(wing, 0.1, 0.14, 0.04, -(w / 2 - 0.18) - 0.08, topY + rise + 0.48, 0, '#b8452f', { cast: false });
    }
    // dormer on the main roof
    {
      const dg = new THREE.Group();
      dg.position.set(-0.55, 1.62, 0.42);
      main.add(dg);
      k.addBox(dg, 0.56, 0.44, 0.52, 0, 0.12, 0, '#8f5f38');
      for (const sg of [-1, 1]) {
        k.addBox(dg, 0.66, 0.07, 0.42, 0, 0.42, sg * 0.16, C_WOODD, { rx: sg * 0.62 });
        k.addBox(dg, 0.62, 0.11, 0.38, 0, 0.5, sg * 0.15, C_SNOW, { rx: sg * 0.62, rough: 0.9 });
      }
      addWin(dg, 0, 0.16, 0.27, 0.18, 0.2, 'z');
    }
    // stone chimney with smoke
    k.addBox(main, 0.36, 1.35, 0.36, -0.95, 1.85, -0.32, '#8f8c88');
    k.addBox(main, 0.44, 0.1, 0.44, -0.95, 2.55, -0.32, '#a19e99');
    k.addBox(main, 0.44, 0.12, 0.44, -0.95, 2.63, -0.32, C_SNOW);
    addSmoke(gx - 0.95, ly + 2.8, gz - 0.32, 5, 0.1, '#eef2f5', 0.12);

    // porch: low deck along the front with railing and steps
    const deckY = 0.12;
    k.addBox(main, 2.1, 0.09, 0.56, -0.4, deckY, 1.12, C_WOODL);
    for (const px of [-1.42, -0.62, 0.18, 0.62]) k.addBox(main, 0.07, 0.62, 0.07, px, 0.31, 1.36, C_WOODD);
    k.addBox(main, 2.12, 0.06, 0.07, -0.4, 0.64, 1.36, '#c1925c');
    for (let i = 0; i < 11; i++) k.addBox(main, 0.045, 0.34, 0.045, -1.36 + i * 0.19, 0.45, 1.36, C_WOODL, { cast: false });
    // railing return on the right side of the porch
    k.addBox(main, 0.07, 0.62, 0.07, 0.62, 0.31, 0.88, C_WOODD);
    k.addBox(main, 0.06, 0.06, 0.52, 0.62, 0.64, 1.12, '#c1925c');
    for (let i = 0; i < 3; i++) k.addBox(main, 0.045, 0.34, 0.045, 0.62, 0.45, 0.95 + i * 0.15, C_WOODL, { cast: false });
    // steps at the left end
    for (let i = 0; i < 2; i++) k.addBox(main, 0.5, 0.07, 0.26, -1.62 - i * 0.06, 0.1 - i * 0.05, 1.5 + i * 0.22, C_WOODL);
    k.addBox(main, 0.08, 0.14, 0.08, 0.55, 0.95, 1.1, k.glassMat, { cast: false });
    k.addGlow(gx + 0.55, ly + 0.95, gz + 1.1, 0.7, 0.28);

    // skis leaning on the porch corner (right side)
    const skiCols = ['#c84a3a', '#4a9a55', '#3f7fc4', '#d1652f'];
    for (let i = 0; i < 4; i++) {
      k.addBox(main, 0.06, 0.52, 0.03, 1.28 + (i % 2) * 0.09 + i * 0.03, 0.42, 1.24 - (i % 2) * 0.05, skiCols[i], { rz: 0.16, cast: false });
    }
    // warm bulbs along the eaves
    for (let i = 0; i < 7; i++) {
      k.addBox(main, 0.07, 0.07, 0.07, -1.25 + i * 0.42, 1.14 - Math.abs(i - 3) * 0.02, 1.04, k.glassMat, { cast: false });
    }
  }

  // ------------------------------------------------------------------
  // LIGHT STRING POLES near the lodge
  // ------------------------------------------------------------------
  const lightPole = (x: number, z: number, h: number) => {
    const y = heightAt(x, z);
    k.addCyl(k.root, 0.035, 0.05, h, 5, x, y + h / 2, z, '#7a5a3a');
    k.addBox(k.root, 0.1, 0.06, 0.1, x, y + h + 0.02, z, C_WOODD);
    return new THREE.Vector3(x, y + h, z);
  };
  const stringLights = (a: THREE.Vector3, b: THREE.Vector3, sag: number, n: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      pts.push(p);
    }
    for (let i = 0; i < n; i++) k.addRod(k.root, pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z, 0.012, '#4a4038', false);
    for (let i = 1; i < n; i++) {
      k.addBox(k.root, 0.06, 0.08, 0.06, pts[i].x, pts[i].y - 0.05, pts[i].z, k.glassMat, { cast: false });
    }
  };
  {
    const p1 = lightPole(-2.35, 1.2, 1.25);
    const p2 = lightPole(-2.75, -0.1, 1.25);
    stringLights(p1, p2, 0.1, 4);
    stringLights(p1, new THREE.Vector3(LODGE.x - 1.35, ly + 1.5, LODGE.z + 0.9), 0.14, 5);
    const p3 = lightPole(2.55, 1.7, 1.2);
    stringLights(p3, new THREE.Vector3(LODGE.x + 1.6, ly + 1.5, LODGE.z + 0.75), 0.12, 5);
  }

  // ------------------------------------------------------------------
  // BARN + FIREWOOD + SNOWMOBILE + SLED
  // ------------------------------------------------------------------
  {
    const bx = -5.4; const bz = 3.7;
    const by = heightAt(bx, bz) - 0.04;
    const barn = chalet(bx, by, bz, 1.5, 1.2, 0.56, {
      wall: '#8a5c34', stoneH: 0.16, roofPitch: 0.66, ov: 0.22, ry: 0.16,
      winZ: [-0.45, 0.42], winX: [], winY: 0.5, winW: 0.2, winH: 0.2,
    });
    k.addBox(barn, 0.06, 0.42, 0.44, 0.78, 0.44, -0.04, '#6f4526');
    k.addBox(barn, 0.065, 0.04, 0.46, 0.79, 0.44, -0.04, '#9a6c40', { cast: false });
    k.addBox(barn, 0.065, 0.42, 0.04, 0.79, 0.44, -0.04, '#9a6c40', { cast: false });
    k.addBox(barn, 0.065, 0.05, 0.4, 0.795, 0.44, -0.04, '#9a6c40', { cast: false, rx: 0.78 });
    // firewood stack beside the barn
    const fy = heightAt(-6.2, 3.35);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4 - r; c++) {
        k.addCyl(k.root, 0.055, 0.055, 0.42, 6, -6.3 + (c - (3 - r) / 2) * 0.115 + r * 0.06, fy + 0.07 + r * 0.105, 3.35, r % 2 ? '#b08a5a' : '#96703f', { rx: Math.PI / 2, cast: false });
      }
    }
    k.addBox(k.root, 0.6, 0.05, 0.44, -6.2, fy + 0.36, 3.35, C_SNOW);
    k.addCyl(k.root, 0.11, 0.095, 0.26, 7, -6.05, heightAt(-6.05, 4.05) + 0.13, 4.05, '#8a5c34');
    addFence(k, -4.75, 4.45, -3.6, 4.25, heightAt(-4.2, 4.35) - 0.02, '#8a5c34');
    addFence(k, -6.6, 4.3, -5.75, 4.6, heightAt(-6.2, 4.45) - 0.02, '#8a5c34');

    // snowmobile
    const sx = -4.2; const sz = 3.2;
    const sy = heightAt(sx, sz);
    const sm2 = new THREE.Group();
    sm2.position.set(sx, sy, sz);
    sm2.rotation.y = -0.5;
    sm2.scale.setScalar(0.82);
    k.root.add(sm2);
    k.addBox(sm2, 0.72, 0.2, 0.34, 0, 0.3, 0, '#e0b23f');
    k.addBox(sm2, 0.42, 0.14, 0.3, 0.28, 0.45, 0, '#d9a736');
    k.addBox(sm2, 0.5, 0.08, 0.26, -0.25, 0.44, 0, '#3a3f45');
    k.addBox(sm2, 0.62, 0.2, 0.26, -0.34, 0.17, 0, '#2c3138');
    k.addBox(sm2, 0.06, 0.26, 0.06, 0.3, 0.6, 0, '#2c3138', { cast: false });
    k.addBox(sm2, 0.05, 0.05, 0.42, 0.3, 0.72, 0, '#2c3138', { cast: false });
    for (const s2 of [-1, 1]) {
      k.addBox(sm2, 0.55, 0.05, 0.07, 0.48, 0.08, s2 * 0.2, '#2c3138', { cast: false });
      k.addBox(sm2, 0.06, 0.14, 0.06, 0.42, 0.18, s2 * 0.2, '#8a8f96', { cast: false });
    }
    k.addBox(sm2, 0.16, 0.08, 0.05, 0.45, 0.5, 0, '#9fd3e6', { cast: false, rz: -0.3 });

    // wooden sled + log bench
    const sled = new THREE.Group();
    sled.position.set(-4.6, heightAt(-4.6, 4.5), 4.5);
    sled.rotation.y = 0.3;
    sled.scale.setScalar(0.85);
    k.root.add(sled);
    for (const s2 of [-1, 1]) {
      k.addBox(sled, 0.7, 0.05, 0.05, 0, 0.05, s2 * 0.16, '#8a5c34', { cast: false });
      k.addBox(sled, 0.05, 0.12, 0.05, 0.3, 0.11, s2 * 0.16, '#8a5c34', { cast: false });
      k.addBox(sled, 0.05, 0.12, 0.05, -0.3, 0.11, s2 * 0.16, '#8a5c34', { cast: false });
    }
    k.addBox(sled, 0.66, 0.04, 0.36, 0, 0.18, 0, '#b5834e', { cast: false });
    k.addBox(sled, 0.04, 0.16, 0.36, -0.32, 0.28, 0, '#b5834e', { cast: false });
    const bench = new THREE.Group();
    bench.position.set(-5.35, heightAt(-5.35, 4.6), 4.6);
    bench.scale.setScalar(0.85);
    k.root.add(bench);
    k.addBox(bench, 0.7, 0.07, 0.24, 0, 0.22, 0, '#b5834e');
    for (const s2 of [-1, 1]) k.addBox(bench, 0.08, 0.2, 0.22, s2 * 0.27, 0.1, 0, '#8a5c34');
  }

  // ------------------------------------------------------------------
  // SKI LIFT (base kiosk, towers, cables, chairs, top station)
  // ------------------------------------------------------------------
  const LIFT_B = new THREE.Vector2(-5.3, 1.95);
  const LIFT_T = new THREE.Vector2(-6.3, -5.9);
  {
    const hB = heightAt(LIFT_B.x, LIFT_B.y);
    const hT = heightAt(LIFT_T.x, LIFT_T.y);
    const kb = new THREE.Group();
    kb.position.set(LIFT_B.x + 0.1, hB, LIFT_B.y + 0.15);
    k.root.add(kb);
    k.addBox(kb, 0.78, 0.12, 0.7, 0, 0.06, 0, C_STONE);
    k.addBox(kb, 0.64, 0.42, 0.56, 0, 0.33, 0, '#e6dfd2');
    k.addBox(kb, 0.66, 0.07, 0.58, 0, 0.57, 0, '#c4473a');
    const kr = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.24, 4), k.mat('#c4473a', 0.8));
    kr.position.set(0, 0.72, 0); kr.rotation.y = Math.PI / 4; kr.castShadow = true;
    kb.add(kr);
    const kr2 = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.14, 4), k.mat(C_SNOW, 0.88));
    kr2.position.set(0, 0.82, 0); kr2.rotation.y = Math.PI / 4;
    kb.add(kr2);
    addWin(kb, 0, 0.36, 0.3, 0.28, 0.24, 'z');
    addWin(kb, 0.34, 0.36, 0, 0.24, 0.24, 'x');
    k.addGlow(LIFT_B.x + 0.5, hB + 0.4, LIFT_B.y + 0.5, 0.8, 0.22);

    const dir = new THREE.Vector2().subVectors(LIFT_T, LIFT_B);
    const len2 = dir.length();
    dir.normalize();
    const perp = new THREE.Vector2(-dir.y, dir.x);
    const cableY = (u: number) => mix(hB + 0.75, hT + 0.62, u) + Math.sin(u * Math.PI) * 0.1;
    const cablePt = (u: number, side: number) => {
      const bx = LIFT_B.x + dir.x * len2 * u + perp.x * 0.26 * side;
      const bz = LIFT_B.y + dir.y * len2 * u + perp.y * 0.26 * side;
      return new THREE.Vector3(bx, cableY(u), bz);
    };
    for (const u of [0.2, 0.45, 0.7, 0.9]) {
      const tx = LIFT_B.x + dir.x * len2 * u;
      const tz = LIFT_B.y + dir.y * len2 * u;
      const ty = heightAt(tx, tz);
      const topY = cableY(u) - 0.02;
      k.addBox(k.root, 0.09, topY - ty + 0.12, 0.09, tx, (ty + topY) / 2 + 0.04, tz, '#8b9199');
      k.addBox(k.root, 0.78, 0.07, 0.07, tx, topY + 0.02, tz, '#8b9199', { ry: Math.atan2(perp.x, perp.y) + Math.PI / 2 });
      for (const s of [-1, 1]) {
        k.addBox(k.root, 0.1, 0.1, 0.26, tx + perp.x * 0.26 * s, topY - 0.05, tz + perp.y * 0.26 * s, '#5f666e', { ry: Math.atan2(dir.x, dir.y), cast: false });
      }
      k.addRock(k.root, 0.18, tx, ty + 0.04, tz, C_SNOW, 1.2, 0.5, 1.2, u * 7);
    }
    for (const s of [-1, 1]) {
      const N = 22;
      for (let i = 0; i < N; i++) {
        const a = cablePt(i / N, s); const b = cablePt((i + 1) / N, s);
        k.addRod(k.root, a.x, a.y, a.z, b.x, b.y, b.z, 0.018, '#3d434a', false);
      }
    }
    // top station: small T pole with snow canopy
    const ts = new THREE.Group();
    ts.position.set(LIFT_T.x, hT, LIFT_T.y);
    k.root.add(ts);
    k.addBox(ts, 0.95, 0.1, 0.8, 0.1, 0.06, 0.12, '#9a6d42');
    k.addBox(ts, 0.88, 0.09, 0.74, 0.1, 0.15, 0.12, C_SNOW);
    k.addBox(ts, 0.11, 0.62, 0.11, 0.0, 0.42, 0.0, '#8b9199');
    k.addBox(ts, 0.08, 0.08, 0.9, 0.0, 0.66, 0.0, '#8b9199');
    k.addBox(ts, 0.28, 0.1, 1.0, 0.0, 0.75, 0.0, '#a7adb3');
    k.addBox(ts, 0.32, 0.08, 1.05, 0.0, 0.82, 0.0, C_SNOW);
    // chairs
    const chairs: Array<{ g: THREE.Group; side: number; ph: number }> = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      k.addBox(g, 0.03, 0.28, 0.03, 0, -0.14, 0, '#4a5058', { cast: false });
      k.addBox(g, 0.34, 0.05, 0.2, 0, -0.3, 0, '#c9503c');
      k.addBox(g, 0.34, 0.22, 0.045, 0, -0.19, -0.09, '#c9503c');
      k.addBox(g, 0.28, 0.045, 0.17, 0, -0.27, 0, C_SNOW, { cast: false });
      k.root.add(g);
      chairs.push({ g, side: i % 2 === 0 ? 1 : -1, ph: (Math.floor(i / 2) / 3 + (i % 2) * 0.17) });
    }
    k.ticks.push(({ t }) => {
      for (const c of chairs) {
        const u = ((t * 0.032 + c.ph) % 1 + 1) % 1;
        const p = cablePt(c.side > 0 ? u : 1 - u, c.side);
        c.g.position.copy(p);
        c.g.rotation.y = Math.atan2(dir.x, dir.y);
      }
    });
  }

  // ------------------------------------------------------------------
  // SUMMIT ROCK + TUNNEL
  // ------------------------------------------------------------------
  const TUN = { x: 0.05, z: -3.65 };
  {
    // snow-capped outcrop on the right flank of the summit, around the portal
    const rocks: Array<[number, number, number, number, number]> = [
      [-1.35, -4.4, 0.44, 0.95, 0.6], [-0.9, -4.55, 0.56, 1.05, 0.72], [-0.35, -4.78, 0.6, 1.0, 0.7],
      [0.25, -4.82, 0.52, 1.0, 0.66], [-0.6, -4.08, 0.46, 1.0, 0.62], [0.0, -4.28, 0.5, 1.0, 0.66],
      [0.55, -4.38, 0.44, 0.95, 0.6], [0.78, -3.88, 0.36, 0.95, 0.55],
    ];
    for (let i = 0; i < rocks.length; i++) {
      const [rx, rz, rr, sx, sy] = rocks[i];
      const ty = heightAt(rx, rz);
      const col = i % 3 === 0 ? '#8a847c' : i % 3 === 1 ? '#989188' : '#7d776f';
      k.addRock(k.root, rr, rx, ty + rr * 0.05, rz, col, sx, sy, 1, i * 0.7);
      k.addRock(k.root, rr * 0.88, rx, ty + rr * 0.05 + rr * sy * 0.42, rz, C_SNOW, sx * 1.0, 0.34, 1.0, i * 1.1 + 0.4);
    }
    // tunnel portal: masonry body, dark opening, stone arch ring, snow cap
    const gy = heightAt(TUN.x, TUN.z);
    const py = gy - 0.05;
    const g = new THREE.Group();
    g.position.set(TUN.x, py, TUN.z);
    g.rotation.y = 0.22;
    k.root.add(g);
    k.addBox(g, 0.34, 1.02, 1.12, -0.08, 0.5, 0, '#8b857d');
    k.addBox(g, 0.1, 0.9, 0.68, 0.09, 0.45, 0, '#141a22', { cast: false, rough: 0.95 });
    for (const s of [-1, 1]) {
      k.addBox(g, 0.16, 0.66, 0.18, 0.14, 0.33, s * 0.44, '#a39c92');
      k.addBox(g, 0.2, 0.1, 0.2, 0.14, 0.02, s * 0.44, '#8d867d');
    }
    const archRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.115, 6, 10, Math.PI), k.mat('#a39c92', 0.9));
    archRing.rotation.y = Math.PI / 2;
    archRing.position.set(0.14, 0.66, 0);
    archRing.castShadow = true;
    g.add(archRing);
    k.addBox(g, 0.4, 0.16, 1.2, -0.06, 1.1, 0, '#97918a');
    k.addBox(g, 0.36, 0.1, 1.12, -0.06, 1.22, 0, C_SNOW);
    k.addBox(g, 0.42, 0.12, 0.5, -0.06, 1.3, -0.2, C_SNOW);
  }

  // weathervane on the slope behind the lodge
  {
    const wx = -0.15; const wz = -2.3;
    const wy = heightAt(wx, wz);
    k.addCyl(k.root, 0.03, 0.04, 1.35, 5, wx, wy + 0.67, wz, '#5f666e', { cast: false });
    k.addBox(k.root, 0.62, 0.035, 0.035, wx, wy + 1.28, wz, '#4a5058', { cast: false, ry: 0.5 });
    k.addBox(k.root, 0.3, 0.18, 0.03, wx + 0.05, wy + 1.16, wz, '#4a5058', { cast: false, ry: 0.5 });
    k.addBox(k.root, 0.09, 0.22, 0.04, wx + 0.14, wy + 1.31, wz - 0.05, '#4a5058', { cast: false, ry: 0.5 });
    k.addBox(k.root, 0.44, 0.035, 0.035, wx, wy + 1.03, wz, '#4a5058', { cast: false, ry: -0.6 });
  }

  // ------------------------------------------------------------------
  // RAILWAY (tunnel -> trestle curve -> front track -> left edge)
  // ------------------------------------------------------------------
  {
    const ctrl: Array<[number, number, number]> = [
      [0.3, 2.92, -3.65], [1.4, 2.6, -4.25], [2.45, 2.2, -4.35], [3.3, 1.72, -3.85],
      [3.85, 1.35, -3.05], [4.25, 1.05, -2.0], [4.52, 0.88, -1.1], [4.6, 0.78, -0.05],
      [4.25, 0.68, 0.6], [3.3, 0.55, 1.0], [2.2, 0.44, 1.4], [1.2, 0.39, 1.9], [0.4, 0.36, 2.3],
      [-0.7, 0.33, 3.1], [-1.6, 0.3, 4.0], [-2.1, 0.28, 4.8], [-2.35, 0.27, 5.6],
      [-2.45, 0.26, 6.6],
    ];
    const pts = ctrl.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const rc = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    const N = 150;
    const samples: Array<{ p: THREE.Vector3; tg: THREE.Vector3 }> = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      samples.push({ p: rc.getPointAt(u), tg: rc.getTangentAt(u).normalize() });
    }
    for (let i = 0; i < N; i++) {
      const a = samples[i]; const b = samples[i + 1];
      const nx = a.tg.z; const nz = -a.tg.x;
      for (const s of [-1, 1]) {
        k.addRod(k.root, a.p.x + nx * 0.16 * s, a.p.y + 0.05, a.p.z + nz * 0.16 * s,
          b.p.x + nx * 0.16 * s, b.p.y + 0.05, b.p.z + nz * 0.16 * s, 0.026, '#6f6a64', false);
      }
      const segLen = a.p.distanceTo(b.p);
      const elev = a.p.y - heightAt(a.p.x, a.p.z);
      if (i % 2 === 0) {
        k.addBox(k.root, 0.56, 0.045, 0.1, a.p.x, a.p.y, a.p.z, '#8a6644', { ry: Math.atan2(a.tg.x, a.tg.z), cast: false });
      }
      if (elev > 0.34) {
        k.addBox(k.root, 0.62, 0.07, segLen * 1.15, (a.p.x + b.p.x) / 2, a.p.y - 0.075, (a.p.z + b.p.z) / 2, '#8a5f3a', { ry: Math.atan2(a.tg.x, a.tg.z) });
      }
    }
    for (let i = 6; i < N - 4; i += 8) {
      const s = samples[i];
      const gy = heightAt(s.p.x, s.p.z);
      const h = s.p.y - 0.1 - gy;
      if (h < 0.4) continue;
      const nx = s.tg.z; const nz = -s.tg.x;
      for (const sd of [-1, 1]) {
        k.addBox(k.root, 0.1, h, 0.1, s.p.x + nx * 0.28 * sd, gy + h / 2, s.p.z + nz * 0.28 * sd, '#7a5333');
      }
      k.addBox(k.root, 0.72, 0.09, 0.11, s.p.x, s.p.y - 0.12, s.p.z, '#84593a', { ry: Math.atan2(s.tg.x, s.tg.z) });
      const y1 = gy + h * 0.12; const y2 = gy + h * 0.82;
      k.addRod(k.root, s.p.x + nx * 0.28, y1, s.p.z + nz * 0.28, s.p.x - nx * 0.28, y2, s.p.z - nz * 0.28, 0.032, '#84593a', false);
      k.addRod(k.root, s.p.x - nx * 0.28, y1, s.p.z - nz * 0.28, s.p.x + nx * 0.28, y2, s.p.z + nz * 0.28, 0.032, '#84593a', false);
      k.addRock(k.root, 0.16, s.p.x + nx * 0.28, gy + 0.05, s.p.z + nz * 0.28, '#8f959c', 1, 0.7, 1, i);
      k.addRock(k.root, 0.16, s.p.x - nx * 0.28, gy + 0.05, s.p.z - nz * 0.28, '#8f959c', 1, 0.7, 1, i + 3);
    }

    // train parked on the trestle apex
    const trainU = 0.4;
    const placeCar = (g: THREE.Group, u: number) => {
      const p = rc.getPointAt(clamp(u, 0, 1));
      const tg = rc.getTangentAt(clamp(u, 0, 1)).normalize();
      g.position.set(p.x, p.y + 0.06, p.z);
      g.rotation.y = Math.atan2(tg.x, tg.z);
      k.root.add(g);
    };
    {
      const g = new THREE.Group();
      k.addBox(g, 0.4, 0.16, 0.86, 0, 0.2, 0, '#3a3f45');
      k.addCyl(g, 0.19, 0.19, 0.62, 8, 0, 0.46, 0.05, '#c44434', { rx: Math.PI / 2 });
      k.addCyl(g, 0.09, 0.11, 0.34, 6, 0, 0.72, 0.32, '#2c3138');
      k.addCyl(g, 0.14, 0.14, 0.06, 8, 0, 0.86, 0.32, '#2c3138');
      k.addBox(g, 0.44, 0.5, 0.34, 0, 0.55, -0.26, '#c44434');
      k.addBox(g, 0.46, 0.07, 0.42, 0, 0.83, -0.26, '#e9eef2');
      k.addBox(g, 0.04, 0.2, 0.24, 0.23, 0.58, -0.26, '#2c3138', { cast: false });
      k.addBox(g, 0.04, 0.2, 0.24, -0.23, 0.58, -0.26, '#2c3138', { cast: false });
      k.addCyl(g, 0.1, 0.1, 0.06, 8, 0, 0.32, 0.44, '#f2c14e', { rx: Math.PI / 2 });
      k.addBox(g, 0.44, 0.05, 0.06, 0, 0.2, 0.44, '#2c3138', { cast: false });
      for (const s of [-1, 1]) {
        k.addCyl(g, 0.11, 0.11, 0.05, 8, s * 0.2, 0.11, 0.22, '#2c3138', { rz: Math.PI / 2, cast: false });
        k.addCyl(g, 0.13, 0.13, 0.05, 8, s * 0.2, 0.13, -0.28, '#2c3138', { rz: Math.PI / 2, cast: false });
      }
      placeCar(g, trainU);
      const st = rc.getPointAt(trainU);
      const tg = rc.getTangentAt(trainU).normalize();
      const stackX = st.x + tg.x * 0.32; const stackZ = st.z + tg.z * 0.32;
      const baseY = st.y + 1.0;
      const startIdx = puffs.length;
      addSmoke(stackX, baseY, stackZ, 5, 0.04, '#f0f3f6', 0.1);
      for (let i = startIdx; i < puffs.length; i++) { puffs[i].x = stackX; puffs[i].z = stackZ; }
    }
    {
      const g = new THREE.Group();
      k.addBox(g, 0.4, 0.16, 0.8, 0, 0.2, 0, '#3a3f45');
      k.addBox(g, 0.44, 0.42, 0.74, 0, 0.5, 0, '#c44434');
      k.addBox(g, 0.46, 0.07, 0.78, 0, 0.74, 0, '#eef2f5');
      k.addBox(g, 0.46, 0.05, 0.7, 0, 0.36, 0, '#e7d9b8', { cast: false });
      for (const wz of [-0.22, 0.02, 0.26]) {
        k.addBox(g, 0.03, 0.16, 0.16, 0.225, 0.54, wz, k.glassMat, { cast: false });
        k.addBox(g, 0.03, 0.16, 0.16, -0.225, 0.54, wz, k.glassMat, { cast: false });
      }
      for (const s of [-1, 1]) for (const wz of [-0.26, 0.26]) k.addCyl(g, 0.1, 0.1, 0.05, 8, s * 0.2, 0.11, wz, '#2c3138', { rz: Math.PI / 2, cast: false });
      placeCar(g, trainU - 0.044);
    }
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      k.addBox(g, 0.4, 0.16, 0.78, 0, 0.2, 0, '#3a3f45');
      k.addBox(g, 0.44, 0.36, 0.72, 0, 0.46, 0, i === 0 ? '#8a5a34' : '#a0683c');
      k.addBox(g, 0.46, 0.08, 0.74, 0, 0.67, 0, '#eef2f5');
      for (const s of [-1, 1]) for (const wz of [-0.24, 0.24]) k.addCyl(g, 0.1, 0.1, 0.05, 8, s * 0.2, 0.11, wz, '#2c3138', { rz: Math.PI / 2, cast: false });
      placeCar(g, trainU - 0.086 - i * 0.04);
    }
  }

  // ------------------------------------------------------------------
  // HOT SPRING DECK + STEAM + BOULDERS
  // ------------------------------------------------------------------
  {
    const deckA = new THREE.Group();
    deckA.position.set(6.25, 0.78, -2.95);
    deckA.rotation.y = 0.35;
    k.root.add(deckA);
    for (let i = 0; i < 4; i++) k.addBox(deckA, 0.2, 0.06, 0.82, -0.3 + i * 0.2, 0, 0, i % 2 ? '#b5834e' : '#a87746');
    for (const s of [-1, 1]) {
      k.addBox(deckA, 0.84, 0.07, 0.07, 0, -0.05, s * 0.36, '#8a5c34');
      for (const px of [-0.36, 0.36]) k.addBox(deckA, 0.07, 0.5, 0.07, px, -0.27, s * 0.36, '#8a5c34');
    }
    for (let i = 0; i < 3; i++) k.addBox(deckA, 0.05, 0.34, 0.05, -0.36 + i * 0.36, 0.2, -0.38, '#a87746', { cast: false });
    k.addBox(deckA, 0.8, 0.05, 0.06, 0, 0.38, -0.38, '#c1925c', { cast: false });

    const deckB = new THREE.Group();
    deckB.position.set(6.5, 0.66, -1.8);
    deckB.rotation.y = 0.55;
    k.root.add(deckB);
    for (let i = 0; i < 4; i++) k.addBox(deckB, 0.19, 0.06, 0.66, -0.29 + i * 0.19, 0, 0, i % 2 ? '#b5834e' : '#a87746');
    for (const s of [-1, 1]) {
      k.addBox(deckB, 0.84, 0.07, 0.07, 0, -0.05, s * 0.32, '#8a5c34');
      for (const px of [-0.36, 0.36]) k.addBox(deckB, 0.07, 0.36, 0.07, px, -0.2, s * 0.32, '#8a5c34');
    }
    for (let i = 0; i < 3; i++) k.addBox(deckB, 0.05, 0.3, 0.05, 0.4, 0.18, -0.3 + i * 0.3, '#a87746', { cast: false });
    k.addBox(deckB, 0.06, 0.05, 0.68, 0.4, 0.34, 0, '#c1925c', { cast: false });

    const walk = new THREE.Group();
    walk.position.set(6.3, 0.7, -2.35);
    walk.rotation.y = 0.45;
    k.root.add(walk);
    for (let i = 0; i < 4; i++) k.addBox(walk, 0.5, 0.05, 0.14, 0, 0, -0.24 + i * 0.16, i % 2 ? '#b5834e' : '#a87746', { cast: false });

    for (let i = 0; i < 5; i++) {
      const m = k.addRock(k.root, 0.19 + i * 0.025, 5.5, 0.8, -2.4, '#f1f6f8', 1, 0.75, 1, i * 1.7);
      puffs.push({ m, x: 5.4 + Math.sin(i * 2.1) * 0.3, y: 0.72, z: -2.4 + Math.cos(i * 1.7) * 0.3, ph: i / 5, sp: 0.09, rise: 1.1, r: 0.2 });
    }
    const bl: Array<[number, number, number, number]> = [
      [4.55, -3.1, 0.34, 1.0], [4.8, -3.55, 0.24, 0.9], [4.4, -2.2, 0.3, 1.0], [4.65, -1.65, 0.24, 0.85],
      [4.3, -2.65, 0.26, 0.9], [4.2, -3.4, 0.22, 0.8],
    ];
    for (let i = 0; i < bl.length; i++) {
      const [bx, bz, br, bs] = bl[i];
      const by = heightAt(bx, bz);
      k.addRock(k.root, br, bx, by + br * 0.35, bz, i % 2 ? '#9aa0a4' : '#878d92', bs, 0.85, bs, i * 0.8);
      k.addRock(k.root, br * 0.8, bx, by + br * 0.85, bz, C_SNOW, bs * 0.95, 0.4, bs * 0.95, i);
    }
    for (let i = 0; i < 4; i++) {
      const tx = 5.1 + i * 0.1; const tz = -3.6 + (i % 2) * 0.12;
      k.addCyl(k.root, 0.01, 0.018, 0.3, 4, tx, heightAt(tx, tz) + 0.14, tz, '#9a8a6a', { rz: (i - 1.5) * 0.25, cast: false });
    }
  }

  // ------------------------------------------------------------------
  // CLOCK TOWER + ANNEXES
  // ------------------------------------------------------------------
  {
    const cx = 4.55; const cz = 1.78;
    const cy = heightAt(cx, cz) - 0.02;
    const g = new THREE.Group();
    g.position.set(cx, cy, cz);
    k.root.add(g);
    k.addBox(g, 0.86, 0.36, 0.86, 0, 0.18, 0, '#b3a892');
    k.addBox(g, 0.76, 0.4, 0.76, 0, 0.56, 0, '#d8c9ad');
    k.addBox(g, 0.72, 0.92, 0.72, 0, 1.22, 0, '#d6c39f');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addBox(g, 0.09, 0.92, 0.09, sx * 0.34, 1.22, sz * 0.34, '#8a5c34');
    for (const face of ['z', 'x'] as const) {
      const fx = face === 'x' ? 0.38 : 0; const fz = face === 'z' ? 0.38 : 0;
      k.addCyl(g, 0.24, 0.24, 0.05, 12, fx, 1.62, fz, '#6a5a48', { rx: face === 'z' ? Math.PI / 2 : 0, rz: face === 'x' ? Math.PI / 2 : 0 });
      k.addCyl(g, 0.2, 0.2, 0.06, 12, fx, 1.62, fz, '#f4efe2', { rx: face === 'z' ? Math.PI / 2 : 0, rz: face === 'x' ? Math.PI / 2 : 0, cast: false });
      if (face === 'z') {
        k.addBox(g, 0.03, 0.12, 0.03, 0.0, 1.66, 0.415, '#3a3a3a', { cast: false });
        k.addBox(g, 0.1, 0.03, 0.03, 0.04, 1.62, 0.415, '#3a3a3a', { cast: false });
      } else {
        k.addBox(g, 0.03, 0.12, 0.03, 0.415, 1.66, 0.0, '#3a3a3a', { cast: false });
        k.addBox(g, 0.03, 0.03, 0.1, 0.415, 1.62, 0.04, '#3a3a3a', { cast: false });
      }
    }
    k.addBox(g, 0.84, 0.08, 0.84, 0, 1.86, 0, '#8a5c34');
    k.addBox(g, 0.9, 0.06, 0.9, 0, 1.93, 0, C_SNOW);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.72, 4), k.mat('#5e6a76', 0.8));
    sp.position.set(0, 2.3, 0); sp.rotation.y = Math.PI / 4; sp.castShadow = true;
    g.add(sp);
    const sp2 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.4, 4), k.mat('#eef4f8', 0.88));
    sp2.position.set(0, 2.52, 0); sp2.rotation.y = Math.PI / 4;
    g.add(sp2);
    k.addCyl(g, 0.015, 0.015, 0.26, 4, 0, 2.8, 0, '#4a5058', { cast: false });
    k.addBox(g, 0.13, 0.04, 0.03, 0, 2.84, 0, '#4a5058', { cast: false, ry: 0.6 });
    k.addBox(g, 0.24, 0.36, 0.04, 0, 0.56, 0.39, '#6f4526', { cast: false });
    addWin(g, 0, 1.05, 0.38, 0.18, 0.22, 'z');
    addWin(g, 0.38, 1.05, 0, 0.18, 0.22, 'x');

    chalet(cx - 1.05, cy, cz - 0.2, 0.95, 0.86, 0.4, {
      wall: '#c9a578', stoneH: 0.16, roofPitch: 0.66, ov: 0.18, winZ: [-0.2], winX: [0.08], winY: 0.4, winW: 0.2, winH: 0.22, door: 'z', doorX: 0.24,
    });
    chalet(cx + 0.62, cy, cz - 0.42, 0.9, 0.82, 0.38, {
      wall: '#c19b6e', stoneH: 0.15, roofPitch: 0.68, ov: 0.18, winZ: [0.16], winX: [-0.1], winY: 0.38, winW: 0.2, winH: 0.22,
    });
    k.addBox(k.root, 0.17, 0.18, 0.17, cx - 1.5, cy + 0.1, cz + 0.35, '#4a8a5a');
    k.addBox(k.root, 0.19, 0.04, 0.19, cx - 1.5, cy + 0.21, cz + 0.35, '#eef2f5');
    const lp = new THREE.Vector3(cx + 0.78, cy, cz + 0.55);
    k.addCyl(k.root, 0.028, 0.04, 0.82, 5, lp.x, lp.y + 0.41, lp.z, '#3f4348');
    k.addBox(k.root, 0.13, 0.16, 0.13, lp.x, lp.y + 0.88, lp.z, k.glassMat, { cast: false });
    k.addBox(k.root, 0.16, 0.045, 0.16, lp.x, lp.y + 0.98, lp.z, '#3f4348', { cast: false });
    k.addGlow(lp.x, lp.y + 0.88, lp.z, 0.8, 0.3);
  }

  // ------------------------------------------------------------------
  // WAFFLE HUT
  // ------------------------------------------------------------------
  {
    const hx = 3.82; const hz = 6.2;
    const hy = heightAt(hx, hz) - 0.02;
    const hut = chalet(hx, hy, hz, 1.08, 0.86, 0.4, {
      wall: '#8a5c34', stoneH: 0.14, roofPitch: 0.66, ov: 0.2, winZ: [-0.24], winX: [], winY: 0.38, winW: 0.2, winH: 0.2,
    });
    k.addBox(hut, 0.05, 0.24, 0.42, 0.58, 0.38, 0.0, k.glassMat, { cast: false });
    k.addBox(hut, 0.13, 0.045, 0.5, 0.65, 0.26, 0.0, C_WOODL, { cast: false });
    for (let i = 0; i < 4; i++) {
      k.addBox(hut, 0.22, 0.04, 0.12, 0.68, 0.54 + (i % 2) * 0.02, -0.18 + i * 0.12, i % 2 ? '#f1ece2' : '#c4473a', { rz: 0.35, cast: false });
    }
    k.addBox(hut, 0.56, 0.15, 0.05, 0, 0.6, 0.45, '#c4473a', { cast: false });
    k.addBox(hut, 0.42, 0.06, 0.055, 0, 0.6, 0.455, '#f4e9d2', { cast: false });
    k.addCyl(hut, 0.045, 0.045, 0.34, 6, -0.3, 0.95, -0.2, '#6a7076');
    k.addBox(hut, 0.14, 0.045, 0.14, -0.3, 1.13, -0.2, C_SNOW);
    addSmoke(hx - 0.3, hy + 1.2, hz - 0.2, 3, 0.05, '#eef2f5', 0.08);
    k.addGlow(hx + 0.64, hy + 0.42, hz + 0.05, 0.85, 0.32);
    k.addBox(k.root, 0.5, 0.055, 0.18, hx - 0.55, hy + 0.16, hz + 0.48, C_WOODL);
    k.addBox(k.root, 0.07, 0.15, 0.16, hx - 0.74, hy + 0.075, hz + 0.48, C_WOODD);
    k.addBox(k.root, 0.07, 0.15, 0.16, hx - 0.36, hy + 0.075, hz + 0.48, C_WOODD);
  }

  // ------------------------------------------------------------------
  // SKATERS ON THE RINK
  // ------------------------------------------------------------------
  {
    const skaters: Array<{ g: THREE.Group; a0: number; sp: number; rx: number; rz: number; cx: number; cz: number; coat: string }> = [
      { g: new THREE.Group(), a0: 0.4, sp: 0.55, rx: 0.72, rz: 0.32, cx: 4.9, cz: 6.05, coat: '#3f7fc4' },
      { g: new THREE.Group(), a0: 2.6, sp: 0.42, rx: 0.5, rz: 0.23, cx: 4.86, cz: 6.07, coat: '#c84a3a' },
      { g: new THREE.Group(), a0: 4.6, sp: 0.48, rx: 0.8, rz: 0.34, cx: 4.94, cz: 6.03, coat: '#4a9a55' },
    ];
    for (const s of skaters) {
      const g = s.g;
      k.addCyl(g, 0.04, 0.07, 0.22, 6, 0, 0.22, 0, s.coat, { cast: false });
      k.addCyl(g, 0.05, 0.05, 0.09, 6, 0, 0.39, 0, '#e8c9a8', { cast: false });
      k.addCyl(g, 0.055, 0.055, 0.05, 6, 0, 0.45, 0, s.coat === '#c84a3a' ? '#e9eef2' : '#c4473a', { cast: false });
      k.addBox(g, 0.045, 0.03, 0.11, -0.03, 0.02, 0.02, '#3a3f45', { cast: false });
      k.addBox(g, 0.045, 0.03, 0.11, 0.03, 0.02, -0.02, '#3a3f45', { cast: false });
      k.root.add(g);
    }
    k.ticks.push(({ t }) => {
      for (const s of skaters) {
        const a = s.a0 + t * s.sp;
        const px = s.cx + Math.cos(a) * s.rx; const pz = s.cz + Math.sin(a) * s.rz;
        s.g.position.set(px, heightAt(px, pz) + 0.05, pz);
        s.g.rotation.y = Math.atan2(-Math.sin(a) * s.rx, Math.cos(a) * s.rz);
      }
    });
  }

  // ------------------------------------------------------------------
  // SNOWMEN, LAMPS, FENCES, SIGNS, CAMPFIRE
  // ------------------------------------------------------------------
  const snowman = (x: number, z: number, s = 1) => {
    const y = heightAt(x, z);
    k.addCyl(k.root, 0.13 * s, 0.17 * s, 0.26 * s, 8, x, y + 0.13 * s, z, '#f4f9fc');
    k.addCyl(k.root, 0.1 * s, 0.115 * s, 0.2 * s, 8, x, y + 0.34 * s, z, '#f4f9fc');
    k.addCyl(k.root, 0.075 * s, 0.075 * s, 0.15 * s, 8, x, y + 0.52 * s, z, '#f4f9fc');
    k.addCyl(k.root, 0.06 * s, 0.06 * s, 0.045 * s, 8, x, y + 0.62 * s, z, '#2c3138');
    k.addCyl(k.root, 0.028 * s, 0.028 * s, 0.055 * s, 6, x, y + 0.66 * s, z, '#2c3138');
    k.addBox(k.root, 0.045 * s, 0.035 * s, 0.14 * s, x, y + 0.52 * s, z + 0.11 * s, '#e08a3a', { cast: false });
    k.addBox(k.root, 0.26 * s, 0.028 * s, 0.028 * s, x, y + 0.39 * s, z, '#6b4a2c', { cast: false, rz: 0.3 });
    k.addBox(k.root, 0.028 * s, 0.028 * s, 0.24 * s, x + 0.04 * s, y + 0.38 * s, z, '#6b4a2c', { cast: false, rx: -0.4 });
  };
  snowman(6.2, 5.35, 1.0);
  snowman(6.78, 4.45, 0.85);
  snowman(3.02, 6.05, 0.8);

  const lamp = (x: number, z: number, h = 0.8) => {
    const y = heightAt(x, z);
    k.addCyl(k.root, 0.028, 0.045, h, 5, x, y + h / 2, z, '#3f4348');
    k.addBox(k.root, 0.14, 0.17, 0.14, x, y + h + 0.05, z, k.glassMat, { cast: false });
    k.addBox(k.root, 0.17, 0.045, 0.17, x, y + h + 0.16, z, '#3f4348', { cast: false });
    k.addBox(k.root, 0.16, 0.045, 0.16, x, y + h + 0.2, z, C_SNOW, { cast: false });
    k.addGlow(x, y + h + 0.05, z, 0.75, 0.28);
  };
  lamp(-2.35, 1.2, 1.25);
  lamp(-2.75, -0.1, 1.25);
  lamp(2.55, 1.7, 1.2);
  lamp(3.3, 4.3, 0.85);
  lamp(5.95, 5.3, 0.85);
  lamp(0.85, 4.6, 0.85);

  const fenceRun = (ax: number, az: number, bx: number, bz: number, color = '#8a5c34') => {
    const len = Math.hypot(bx - ax, bz - az);
    const ry = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
    const n = Math.max(2, Math.round(len / 0.42));
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = ax + (bx - ax) * t; const z = az + (bz - az) * t;
      const y = heightAt(x, z);
      pts.push([x, y, z]);
      k.addBox(k.root, 0.05, 0.42, 0.05, x, y + 0.19, z, color, { cast: false });
    }
    for (let i = 0; i < n; i++) {
      const [x1, y1, z1] = pts[i]; const [x2, y2, z2] = pts[i + 1];
      const seg = Math.hypot(x2 - x1, z2 - z1);
      k.addBox(k.root, 0.05, 0.05, seg * 1.02, (x1 + x2) / 2, (y1 + y2) / 2 + 0.32, (z1 + z2) / 2, color, { ry, cast: false });
    }
  };
  fenceRun(3.5, 7.0, 5.1, 7.08);
  fenceRun(6.35, 4.15, 6.55, 3.35);
  fenceRun(2.95, 4.75, 3.0, 5.55);

  // orange trail signs along the slope
  const sign = (x: number, z: number, ry: number, col: string) => {
    const y = heightAt(x, z);
    k.addCyl(k.root, 0.025, 0.035, 0.64, 5, x, y + 0.32, z, '#7a5a3a', { cast: false });
    k.addBox(k.root, 0.38, 0.22, 0.04, x, y + 0.56, z, col, { ry, cast: false });
    k.addBox(k.root, 0.26, 0.05, 0.045, x, y + 0.56, z, '#f4e9d2', { ry, cast: false });
  };
  sign(-4.5, -1.2, 0.5, '#e08a2e');
  sign(-3.6, -2.8, 0.4, '#e08a2e');
  sign(-2.5, -5.2, 0.3, '#e08a2e');
  sign(-4.9, -4.5, 0.5, '#e08a2e');
  sign(1.35, 3.4, 0.2, '#c9503c');

  // campfire in front of the lodge
  {
    const fx = 0.85; const fz = 1.6;
    const fy = heightAt(fx, fz);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.addRock(k.root, 0.09, fx + Math.cos(a) * 0.32, fy + 0.06, fz + Math.sin(a) * 0.32, '#8f8b84', 1, 0.8, 1, i);
    }
    for (let i = 0; i < 3; i++) {
      k.addCyl(k.root, 0.045, 0.045, 0.44, 5, fx, fy + 0.11 + i * 0.03, fz, '#6f4a2c', { rz: Math.PI / 2, ry: i * 1.05, cast: false });
    }
    const flames: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.1 - i * 0.022, 0.3 - i * 0.05, 5), k.mat(i === 0 ? '#ff9b2c' : i === 1 ? '#ffc247' : '#ffe08a', 0.6, 0.6));
      f.position.set(fx + (i - 1) * 0.06, fy + 0.23 + (i % 2) * 0.04, fz + (i % 2 ? 0.05 : -0.04));
      k.root.add(f);
      flames.push(f);
    }
    k.addGlow(fx, fy + 0.3, fz, 1.15, 0.38);
    k.addCyl(k.root, 0.08, 0.08, 0.56, 6, fx - 0.56, fy + 0.1, fz + 0.3, '#7a5333', { rz: Math.PI / 2, ry: 0.9 });
    k.addCyl(k.root, 0.08, 0.08, 0.54, 6, fx + 0.4, fy + 0.1, fz + 0.5, '#7a5333', { rz: Math.PI / 2, ry: 0.4 });
    k.ticks.push(({ t }) => {
      for (let i = 0; i < flames.length; i++) {
        const s = 0.86 + 0.2 * Math.sin(t * 7 + i * 2.1);
        flames[i].scale.set(1, s, 1);
      }
    });
  }

  // ------------------------------------------------------------------
  // SNOW PINES
  // ------------------------------------------------------------------
  const pines: Array<[number, number, number]> = [
    [-6.55, 4.3, 1.0], [-6.2, 5.4, 0.9], [-5.5, 5.95, 0.85], [-6.85, 3.35, 0.85], [-4.7, 6.3, 0.8], [-6.5, 6.3, 0.8],
    [-4.4, -2.6, 0.7], [-4.9, -3.9, 0.75], [-4.1, -4.9, 0.8], [-5.2, -5.6, 0.8], [-3.6, -6.0, 0.8], [-5.6, -1.4, 0.65],
    [-2.4, -6.2, 0.75], [-1.2, -6.0, 0.8], [0.3, -5.3, 0.8], [1.4, -4.6, 0.75],
    [4.0, -4.6, 0.8], [5.0, -4.7, 0.85], [6.0, -5.55, 0.85], [6.5, -5.25, 0.85], [6.95, -4.85, 0.82], [7.0, -3.4, 0.8],
    [6.98, 2.25, 0.68],
    [2.85, 5.55, 0.85], [2.05, 6.15, 0.7], [1.15, 5.65, 0.75], [2.55, 7.0, 0.6], [5.0, 4.6, 0.65],
  ];
  const pine = (x: number, z: number, s: number, tone: number) => {
    const g = new THREE.Group();
    g.position.set(x, heightAt(x, z) - 0.03, z);
    g.scale.setScalar(s);
    k.root.add(g);
    k.addCyl(g, 0.06, 0.085, 0.45, 6, 0, 0.22, 0, '#7a5533');
    const greens = tone % 2 ? [0x4f8d78, 0x5c9a84, 0x6aa791] : [0x468270, 0x538f7b, 0x609c88];
    for (let i = 0; i < 4; i++) {
      const r = 0.54 - i * 0.1;
      const h = 0.62 - i * 0.05;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), k.mat(greens[i % 3], 0.92));
      cone.position.y = 0.48 + i * 0.34;
      cone.rotation.y = i * 0.45;
      cone.castShadow = true;
      g.add(cone);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.7, h * 0.48, 7), k.mat(i % 2 ? '#eef5f9' : '#e6eff5', 0.86));
      cap.position.y = 0.48 + i * 0.34 + h * 0.3;
      cap.rotation.y = i * 0.45;
      g.add(cap);
    }
  };
  for (let i = 0; i < pines.length; i++) {
    const [px, pz, ps] = pines[i];
    if (octSDF(px, pz) > -0.15) continue;
    pine(px, pz, ps * 0.85, i);
  }

  // ------------------------------------------------------------------
  // PUFF ANIMATION (smoke / steam)
  // ------------------------------------------------------------------
  k.ticks.push(({ t }) => {
    for (const p of puffs) {
      const u = ((t * p.sp + p.ph) % 1 + 1) % 1;
      p.m.position.set(p.x + Math.sin(u * 5 + p.ph * 9) * 0.14 * (0.4 + u), p.y + u * p.rise, p.z + Math.cos(u * 4 + p.ph * 7) * 0.1 * (0.4 + u));
      const sc = (0.55 + u * 1.35) * (1 - sm((u - 0.72) / 0.28) * 0.75);
      p.m.scale.setScalar(sc);
    }
  });
}

export function AlpineSkiResort({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: AlpineSkiResortProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [23.9, 7.6, 23.9], target: [0, 0.6, 0], fov: 20, bg: '#e9e2d5' },
    buildSkiResort,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Alpine Ski Resort diorama" />;
}

export default AlpineSkiResort;
