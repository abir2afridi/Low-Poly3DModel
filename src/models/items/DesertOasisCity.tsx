import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, useDiorama, hash2D,
  type DioramaProps, type Kit,
} from './dioramaKit';

export interface DesertOasisCityProps extends DioramaProps {}

// ----------------------------------------------------------------------
// palette
// ----------------------------------------------------------------------
const C_SAND = '#f2c68a';
const C_SANDL = '#f8d39a';
const C_SANDD = '#dda568';
const C_STONE = '#d2915c';
const C_STONE_L = '#e0a870';
const C_STONE_D = '#b37444';
const C_STONE_DD = '#95592f';
const C_DOME = '#f6e3c2';
const C_DOMED = '#e2c69c';
const C_WOOD = '#8a5a33';
const C_WOODD = '#5e3a1d';
const C_WOODL = '#b47a45';
const C_WATER_D = '#2e7d84';
const C_WATER_L = '#7cc0b8';
const C_GREEN = '#5a8a3e';
const C_GREEN_D = '#3f6a30';
const C_GREEN_L = '#79a04e';
const C_DARK = '#3d2a1c';
const C_CLOUD = '#f6f1e6';

type P3 = [number, number, number];

function buildOasisCity(k: Kit) {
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
  const col = (hex: string) => new THREE.Color(hex);
  const vary = (base: THREE.Color, amt: number, seed: number) => {
    const c = base.clone();
    c.offsetHSL((seed - 0.5) * 0.01, (seed - 0.5) * amt * 0.35, (seed - 0.5) * amt);
    return c;
  };

  // ------------------------------------------------------------------
  // island outline + terrain
  // ------------------------------------------------------------------
  const R_TBL: Array<[number, number]> = [
    [-180, 7.8], [-60, 7.8], [-29, 7.8], [-23, 7.62], [-13, 7.32], [-4, 7.0], [4, 6.72],
    [17, 6.25], [30, 5.95], [44, 5.85], [58, 5.87], [71, 6.15], [77, 6.2], [84, 6.5],
    [92, 6.75], [99, 7.0], [108, 7.25], [122, 7.8], [180, 7.8],
  ];
  const rOf = (th: number) => {
    let deg = (th * 180) / Math.PI;
    if (deg > 180) deg -= 360; else if (deg < -180) deg += 360;
    return curve(deg, R_TBL) + 0.06 * Math.sin(th * 5 + 1.2) + 0.035 * Math.sin(th * 9 + 0.4);
  };

  const ell = (x: number, z: number, cx: number, cz: number, rx: number, rz: number, rot: number) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    const dx = x - cx, dz = z - cz;
    const u = (dx * c + dz * s) / rx, v = (-dx * s + dz * c) / rz;
    return Math.hypot(u, v) - 1;
  };
  const poolSDF = (x: number, z: number) => Math.min(
    ell(x, z, 0.85, 4.85, 1.3, 0.8, 0.3),
    ell(x, z, 2.2, 3.45, 1.55, 1.15, -0.55),
    ell(x, z, 2.65, 1.6, 0.85, 0.8, -0.15),
    ell(x, z, -0.5, 3.55, 0.8, 0.4, -0.3),
    ell(x, z, 1.45, 5.45, 0.7, 0.86, 0.4),
  );
  const streamPts: Array<[number, number]> = [[-3.55, 2.66], [-3.42, 3.06], [-2.85, 3.08], [-2.25, 3.0], [-1.7, 3.08], [-1.15, 3.28], [-0.75, 3.5]];
  const segD = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => {
    const vx = bx - ax, vz = bz - az;
    const l2 = vx * vx + vz * vz || 1;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1);
    return Math.hypot(x - (ax + vx * t), z - (az + vz * t));
  };
  const streamSDF = (x: number, z: number) => {
    let d = 1e9;
    for (let i = 0; i < streamPts.length - 1; i++) {
      d = Math.min(d, segD(x, z, streamPts[i][0], streamPts[i][1], streamPts[i + 1][0], streamPts[i + 1][1]));
    }
    return d - 0.27;
  };
  const upSDF = (x: number, z: number) => ell(x, z, -3.62, 2.1, 0.42, 0.3, 0.15);

  const rimLift = (x: number, z: number) => {
    const th = Math.atan2(z, x);
    const deg = (th * 180) / Math.PI;
    const w = sm((deg - 100) / 30) * (1 - sm((deg - 208) / 28));
    const r = Math.hypot(x, z), rr = rOf(th);
    return 0.92 * w * sm((r - (rr - 2.3)) / 2.0);
  };

  const heightAt = (x: number, z: number): number => {
    let h = 0.1 + 0.035 * Math.sin(x * 1.3 + 0.4) * Math.cos(z * 1.1 + 0.7);
    // rocky hill (back-left); the right flank drops steeply toward the city
    const dxh = x + 3.95;
    const dH = Math.hypot(dxh > 0 ? dxh * 1.2 + 0.55 : dxh, (z - 0.45) * 0.95);
    // terraced rock: flat ledges separated by steep risers (4 levels)
    const thH = Math.atan2(z - 0.45, x + 3.95);
    const tH = clamp((3.55 - dH + 0.1 * Math.sin(thH * 3.0 + 0.6)) / 2.15, 0, 1);
    const tq = tH * 4;
    const tf = Math.floor(tq);
    const tStep = (tf + sm((tq - tf) / 0.6)) / 4;
    let hh = 2.42 * Math.min(1, tStep);
    // cave ledge above the upper pool
    const dF = Math.hypot(x + 4.55, z - 1.95);
    hh = Math.max(hh, 1.95 * sm((0.85 - dF) / 0.4));
    const dT = Math.hypot(x + 3.5, z - 0.55);
    hh = mix(hh, 2.42, sm((1.25 - dT) / 0.4));
    h = Math.max(h, hh, rimLift(x, z));
    // cave mouth niche cut into the front of the hill
    h = mix(h, 1.78, sm((0.44 - Math.hypot(x + 4.2, (z - 1.95) * 1.1)) / 0.2));
    // small flat shelf for the upper pool, cut into the hillside
    const dP = Math.hypot(x + 3.6, (z - 1.95) * 1.3);
    h = mix(h, 1.3, sm((0.62 - dP) / 0.25));
    // city terraces
    const d1 = Math.hypot((x - 0.45) * 0.92, (z + 0.5) * 1.05);
    h = Math.max(h, 0.66 * sm((2.8 - d1) / 1.1));
    const d2 = Math.hypot(x - 0.85, z + 2.4);
    h = Math.max(h, 1.38 * sm((2.0 - d2) / 0.9));
    const d3 = Math.hypot(x - 2.75, z + 2.5);
    h = Math.max(h, 0.74 * sm((1.3 - d3) / 0.6));
    const dD = Math.hypot(x - 4.7, z + 4.3);
    h = Math.max(h, 0.5 * sm((2.3 - dD) / 1.2));
    // pool basin
    const p = poolSDF(x, z);
    h = mix(h, -0.42, sm(-p / 0.18));
    // stream channel
    const s = streamSDF(x, z);
    h = mix(h, 0.03, 1 - sm(s / 0.3));
    // upper pool (sits flush on the mid ledge)
    const u = upSDF(x, z);
    h = mix(h, 1.26, sm(-u / 0.2));
    return h;
  };

  const inIsland = (x: number, z: number, inset = 0) => Math.hypot(x, z) < rOf(Math.atan2(z, x)) - inset;

  // ------------------------------------------------------------------
  // cliff / rock skirt
  // ------------------------------------------------------------------
  {
    const N = 150;
    const depthTbl: Array<[number, number]> = [
      [-180, 1.62], [-90, 1.35], [-30, 1.2], [0, 1.25], [30, 1.48], [70, 1.86], [110, 2.0], [150, 2.05], [180, 1.78],
    ];
    const tBand = [0, 0.09, 0.28, 0.52, 0.78, 1.0];
    const sBand = [1.004, 1.03, 1.028, 1.0, 0.955, 0.875];
    const bandCols = [col('#e8b074'), col('#cf8a52'), col('#b8713f'), col('#9c5a31'), col('#814727'), col('#66361d')];
    const pos: number[] = [];
    const cols: number[] = [];
    const ring: Array<Array<P3>> = [];
    const tops: P3[] = [];
    for (let i = 0; i < N; i++) {
      const th = -Math.PI + (2 * Math.PI * i) / N;
      const deg = (th * 180) / Math.PI;
      const r = rOf(th);
      const bx = Math.cos(th) * r, bz = Math.sin(th) * r;
      const gap = sm((deg - 66) / 4) * (1 - sm((deg - 86) / 4));
      const hTop = mix(heightAt(bx * 0.992, bz * 0.992), -0.08, gap);
      const yBot = -curve(deg, depthTbl);
      const rr: Array<P3> = [];
      for (let j = 0; j < tBand.length; j++) {
        const j1 = hash2D(i * 1.9 + 0.3, j * 2.7 + 1.1);
        const j2 = hash2D(i * 3.1 + 2.3, j * 1.3 + 0.5);
        const sc = sBand[j] + (j > 0 && j < 4 ? (j1 - 0.5) * 0.05 : 0);
        const y = mix(hTop, yBot, tBand[j]) + (j > 0 && j < 4 ? (j2 - 0.5) * 0.14 : 0);
        rr.push([bx * sc, y, bz * sc]);
      }
      ring.push(rr);
      tops.push([bx, hTop, bz]);
    }
    for (let i = 0; i < N; i++) {
      const i2 = (i + 1) % N;
      const seg = Math.floor((i / N) * 8);
      for (let j = 0; j < tBand.length - 1; j++) {
        const a = ring[i][j], b = ring[i2][j], c = ring[i2][j + 1], d = ring[i][j + 1];
        const h1 = hash2D(i * 2.3 + seg, j * 1.7 + 0.8);
        const h2 = hash2D(i * 1.1 + 4.2, j * 3.1 + 2.6);
        const ca = vary(bandCols[j], 0.11, h1);
        const cb = vary(bandCols[j + 1], 0.11, h2);
        const cc = vary(bandCols[j], 0.11, h2);
        k.pushTri(pos, cols, a, b, c, ca);
        k.pushTri(pos, cols, a, c, d, cc.lerp(cb, 0.5));
      }
      // bottom cap
      const bc = vary(col('#6b442e'), 0.08, hash2D(i * 1.3, 9.1));
      k.pushTri(pos, cols, ring[i][tBand.length - 1], [0, -2.2, 0], ring[i2][tBand.length - 1], bc);
    }
    const cliff = new THREE.Mesh(k.finishGeo(pos, cols), k.vcMat);
    cliff.castShadow = true;
    cliff.receiveShadow = true;
    k.root.add(cliff);
  }

  // ------------------------------------------------------------------
  // top surface
  // ------------------------------------------------------------------
  {
    const cSandA = col(C_SAND);
    const cSandB = col(C_SANDL);
    const cSandC = col(C_SANDD);
    const cRock = [col('#d0915e'), col('#bb7b4c'), col('#d99e68'), col('#a8683f')];
    const cPlaza = col('#eec690');
    const cWet = col('#c99a68');
    const pos: number[] = [];
    const cols: number[] = [];
    const STEP = 0.105;
    const R = 8.15;
    const N = Math.ceil((2 * R) / STEP);
    const gx = (i: number) => -R + i * STEP;
    const hAt = (x: number, z: number) => heightAt(x, z);
    const yAt = (x: number, z: number, y: number) => {
      // the pool interior is cut out; the water mesh fills it
      return y;
    };
    const triColor = (x: number, z: number, h: number, slope: number, j: number): THREE.Color => {
      const p = poolSDF(x, z);
      const s = streamSDF(x, z);
      if (p < 0.02 || s < -0.02) return cWet.clone();
      // wet margin around the pool
      if (p < 0.24 || s < 0.14) return cWet.clone().lerp(cSandA, 0.4);
      // rock on the hill and steep slopes
      const rockAmt = Math.max(sm((h - 0.5) / 0.28), sm((slope - 0.55) / 0.28));
      if (rockAmt > 0.02) {
        const band = Math.floor((h * 2.4 + Math.sin(x * 1.7 + z * 0.9) * 0.25) % 4);
        const rc = cRock[(band + 4) % 4].clone();
        return vary(rc, 0.07, j).lerp(vary(cSandB.clone(), 0.07, j), 1 - rockAmt);
      }
      // paved city terrace
      const d1 = Math.hypot(x - 0.75, z + 0.8);
      const pave = sm((2.6 - d1) / 0.9);
      let base = j > 0.62 ? cSandB.clone() : j > 0.3 ? cSandA.clone() : cSandC.clone().lerp(cSandA, 0.5);
      base = base.lerp(cPlaza, pave * 0.8);
      return vary(base, 0.05, j);
    };
    for (let iz = 0; iz < N; iz++) {
      for (let ix = 0; ix < N; ix++) {
        const x0 = gx(ix), x1 = x0 + STEP;
        const z0 = gx(iz), z1 = z0 + STEP;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (!inIsland(cx, cz, 0.1)) continue;
        const h00 = hAt(x0, z0), h10 = hAt(x1, z0), h11 = hAt(x1, z1), h01 = hAt(x0, z1);
        const hc = (h00 + h10 + h11 + h01) / 4;
        const slope = Math.max(Math.abs(h10 - h00), Math.abs(h11 - h10), Math.abs(h01 - h00), Math.abs(h11 - h01)) / STEP;
        const pMid = poolSDF(cx, cz);
        if (pMid < -0.04 || upSDF(cx, cz) < -0.04) continue;
        const j = hash2D(ix * 1.7 + 0.3, iz * 2.1 + 1.4);
        const cc = triColor(cx, cz, hc, slope, j);
        const A: P3 = [x0, h00, z0], B: P3 = [x1, h10, z0], Cc: P3 = [x1, h11, z1], D: P3 = [x0, h01, z1];
        k.pushQuadUp(pos, cols, A, B, Cc, D, cc);
      }
    }
    const top = new THREE.Mesh(k.finishGeo(pos, cols), k.vcMat);
    top.receiveShadow = true;
    top.castShadow = true;
    k.root.add(top);
  }

  // ------------------------------------------------------------------
  // water: pool, stream, upper pool, waterfalls
  // ------------------------------------------------------------------
  const waterMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.34, flatShading: true,
    emissive: new THREE.Color('#154a4e'), emissiveIntensity: 0.22,
  });
  {
    // pool surface
    const pos: number[] = [];
    const cols: number[] = [];
    const cDeep = col('#2a6f72');
    const cMid = col('#3d8a86');
    const cShal = col('#79b0a0');
    const STEP = 0.085;
    const x0 = -2.0, x1 = 4.0, z0 = 0.2, z1 = 6.4;
    const nx = Math.ceil((x1 - x0) / STEP), nz = Math.ceil((z1 - z0) / STEP);
    const WY = 0.035;
    const wcol = (x: number, z: number, j: number) => {
      const d = -poolSDF(x, z);
      const c = cDeep.clone().lerp(cMid, sm(d / 0.45)).lerp(cShal, sm((d - 0.55) / 0.8) * 0.7);
      return vary(c, 0.05, j);
    };
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const xa = x0 + ix * STEP, xb = xa + STEP;
        const za = z0 + iz * STEP, zb = za + STEP;
        if (poolSDF(xa, za) > 0.03 || poolSDF(xb, za) > 0.03 || poolSDF(xb, zb) > 0.03 || poolSDF(xa, zb) > 0.03) continue;
        const j = hash2D(ix * 1.3 + 0.7, iz * 1.9 + 0.2);
        k.pushQuadUp(pos, cols, [xa, WY, za], [xb, WY, za], [xb, WY, zb], [xa, WY, zb], wcol((xa + xb) / 2, (za + zb) / 2, j));
      }
    }
    const pool = new THREE.Mesh(k.finishGeo(pos, cols), waterMat);
    pool.receiveShadow = true;
    k.root.add(pool);

    // stream ribbon from the waterfall base to the pool
    const sPos: number[] = [];
    const sCol: number[] = [];
    const w = 0.3;
    for (let i = 0; i < streamPts.length - 1; i++) {
      const a = streamPts[i], b = streamPts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      const nx2 = -dz / l * w, nz2 = dx / l * w;
      const cc = i % 2 ? col('#4f9da2') : col('#66b2b0');
      k.pushQuadUp(sPos, sCol, [a[0] - nx2, 0.05, a[1] - nz2], [b[0] - nx2, 0.05, b[1] - nz2], [b[0] + nx2, 0.05, b[1] + nz2], [a[0] + nx2, 0.05, a[1] + nz2], cc);
    }
    const st = new THREE.Mesh(k.finishGeo(sPos, sCol), waterMat);
    k.root.add(st);

    // upper pool (on the shelf below the cave)
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 14), k.mat('#2f868e', 0.16, 0.26));
    up.scale.set(1.0, 1, 0.74);
    up.position.set(-3.62, 1.32, 2.1);
    k.root.add(up);
    const up2 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.052, 12), k.mat('#6fb5ad', 0.14, 0.22));
    up2.scale.set(1.05, 1, 0.78);
    up2.position.set(-3.68, 1.322, 2.14);
    k.root.add(up2);
  }

  // waterfall helper: ribbon falling from (x,y,z) down h units, drifting outward along (dx,dz)
  const fallMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.2, flatShading: true, side: THREE.DoubleSide,
    transparent: true, opacity: 0.93, emissive: new THREE.Color('#3a6f78'), emissiveIntensity: 0.25,
  });
  const waterfall = (x: number, yTop: number, z: number, w: number, h: number, dx: number, dz: number) => {
    const pos: number[] = [];
    const cols: number[] = [];
    const N = 9;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N;
      const ya = yTop - t0 * h, yb = yTop - t1 * h;
      const oa = Math.pow(t0, 1.7) * 0.3, ob = Math.pow(t1, 1.7) * 0.3;
      const xa = x + dx * oa, za = z + dz * oa, xb = x + dx * ob, zb = z + dz * ob;
      const wa = w * (0.9 + t0 * 0.3), wb = w * (0.9 + t1 * 0.3);
      const cc = i % 2 ? col('#dff3f3') : col('#9ad6da');
      k.pushQuadUp(pos, cols, [xa - wa, ya, za], [xa + wa, ya, za], [xb + wb, yb, zb], [xb - wb, yb, zb], cc);
    }
    const m = new THREE.Mesh(k.finishGeo(pos, cols), fallMat);
    k.root.add(m);
  };
  // cave fall -> upper pool
  waterfall(-4.0, 1.98, 2.12, 0.14, 0.68, 0.12, 0.04);
  // upper pool -> lower stream
  waterfall(-3.58, 1.32, 2.38, 0.3, 1.28, 0.03, 0.26);
  // pool spill over the front rim (two streams split by a rock)
  waterfall(1.08, 0.04, 6.14, 0.21, 2.34, 0.18, 0.3);
  waterfall(1.68, 0.04, 5.9, 0.2, 2.4, 0.24, 0.2);

  // ------------------------------------------------------------------
  // prop helpers
  // ------------------------------------------------------------------
  const win = (parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, face: 'x' | 'z', sign = 1, sill = true) => {
    if (face === 'z') {
      k.addBox(parent, w, h, 0.03, x, y, z + sign * 0.012, '#4a382c', { cast: false });
      if (sill) k.addBox(parent, w + 0.05, 0.03, 0.05, x, y - h / 2 - 0.01, z + sign * 0.02, '#f4ddb2', { cast: false });
    } else {
      k.addBox(parent, 0.03, h, w, x + sign * 0.012, y, z, '#4a382c', { cast: false });
      if (sill) k.addBox(parent, 0.05, 0.03, w + 0.05, x + sign * 0.02, y - h / 2 - 0.01, z, '#f4ddb2', { cast: false });
    }
  };
  const doorway = (parent: THREE.Object3D, x: number, yBase: number, z: number, w: number, h: number, face: 'x' | 'z', sign = 1, color = '#463222') => {
    if (face === 'z') {
      k.addBox(parent, w, h, 0.04, x, yBase + h / 2, z + sign * 0.012, color, { cast: false });
      k.addCyl(parent, w / 2, w / 2, 0.04, 10, x, yBase + h, z + sign * 0.012, color, { cast: false, rx: Math.PI / 2 });
    } else {
      k.addBox(parent, 0.04, h, w, x + sign * 0.012, yBase + h / 2, z, color, { cast: false });
      k.addCyl(parent, w / 2, w / 2, 0.04, 10, x + sign * 0.012, yBase + h, z, color, { cast: false, rz: Math.PI / 2 });
    }
  };
  const archRing = (parent: THREE.Object3D, r: number, tube: number, color: string, x: number, y: number, z: number, face: 'x' | 'z', sign = 1) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 4, 9, Math.PI), k.mat(color, 0.9));
    m.position.set(x, y, z);
    if (face === 'z') m.rotation.y = sign > 0 ? 0 : Math.PI;
    else m.rotation.y = sign > 0 ? Math.PI / 2 : -Math.PI / 2;
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const crenel = (parent: THREE.Object3D, w: number, d: number, y: number, color: string, nx: number, nz: number) => {
    for (let i = 0; i < nx; i++) {
      const x = -w / 2 + (i + 0.5) * (w / nx);
      k.addBox(parent, (w / nx) * 0.5, 0.075, 0.06, x, y + 0.038, d / 2 - 0.03, color);
      k.addBox(parent, (w / nx) * 0.5, 0.075, 0.06, x, y + 0.038, -d / 2 + 0.03, color);
    }
    for (let i = 0; i < nz; i++) {
      const z = -d / 2 + (i + 0.5) * (d / nz);
      k.addBox(parent, 0.06, 0.075, (d / nz) * 0.5, w / 2 - 0.03, y + 0.038, z, color);
      k.addBox(parent, 0.06, 0.075, (d / nz) * 0.5, -w / 2 + 0.03, y + 0.038, z, color);
    }
  };
  const building = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, yBase: number, z: number, color: string, opts: { parapet?: boolean; top?: string; plain?: boolean } = {}) => {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    parent.add(g);
    k.addBox(g, w, h, d, 0, h / 2, 0, color);
    if (!opts.plain) k.addBox(g, w + 0.06, 0.06, d + 0.06, 0, h + 0.01, 0, opts.top ?? C_STONE_L, { cast: false });
    if (opts.parapet) crenel(g, w + 0.04, d + 0.04, h + 0.04, opts.top ?? C_STONE_L, Math.max(2, Math.round(w / 0.17)), Math.max(2, Math.round(d / 0.17)));
    return g;
  };
  const dome = (parent: THREE.Object3D, r: number, x: number, y: number, z: number, color = C_DOME, drumH = 0.14) => {
    // drum with small arched niches
    k.addCyl(parent, r * 1.04, r * 1.08, drumH, 12, x, y + drumH / 2, z, C_DOMED);
    const nWin = Math.max(4, Math.round(r * 14));
    for (let i = 0; i < nWin; i++) {
      const a = (i / nWin) * Math.PI * 2 + 0.2;
      const wx = x + Math.sin(a) * r * 1.04, wz = z + Math.cos(a) * r * 1.04;
      k.addBox(parent, r * 0.22, drumH * 0.5, 0.03, wx, y + drumH * 0.5, wz, '#4a382c', { ry: a, cast: false });
    }
    k.addCyl(parent, r * 1.0, r * 1.04, 0.04, 12, x, y + drumH + 0.01, z, color, { cast: false });
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), k.mat(color, 0.82));
    m.position.set(x, y + drumH + 0.02, z);
    m.scale.y = 0.96;
    m.castShadow = true;
    parent.add(m);
    k.addCyl(parent, 0.016, 0.028, 0.1, 5, x, y + drumH + 0.02 + r * 0.96 + 0.04, z, '#c9a25e');
  };
  const awning = (parent: THREE.Object3D, w: number, d: number, x: number, y: number, z: number, ry: number, colA: string, colB: string, slope = 0.26, postH = 0.42) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    parent.add(g);
    const n = Math.max(4, Math.round(w / 0.12));
    const sw = w / n;
    for (let i = 0; i < n; i++) {
      k.addBox(g, sw * 1.03, 0.035, d, -w / 2 + (i + 0.5) * sw, 0, 0, i % 2 ? colA : colB, { rx: slope, cast: false });
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const topY = sz * d / 2 * Math.tan(slope) * -1;
        k.addBox(g, 0.035, postH, 0.035, sx * (w / 2 - 0.04), topY - postH / 2 + 0.02, sz * (d / 2 - 0.04), C_WOODD, { cast: false });
      }
    }
    return g;
  };
  const person = (x: number, y: number, z: number, robe: string, ry = 0, s = 0.92, hat = '#eadfc6') => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.scale.setScalar(s);
    k.root.add(g);
    k.addCyl(g, 0.072, 0.112, 0.34, 6, 0, 0.17, 0, robe);
    k.addCyl(g, 0.084, 0.076, 0.1, 6, 0, 0.39, 0, robe);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.062, 0), k.mat('#d7a577', 0.8));
    head.position.set(0, 0.49, 0);
    head.castShadow = true;
    g.add(head);
    k.addCyl(g, 0.028, 0.072, 0.075, 6, 0, 0.555, 0, hat, { cast: false });
    return g;
  };
  const acacia = (x: number, y: number, z: number, s = 1, tone = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    g.rotation.y = hash2D(x * 3.1, z * 1.7) * 6.28;
    k.root.add(g);
    const h1 = 0.55, h2 = 0.42;
    k.addRod(g, 0, 0, 0, 0.06, h1, 0.02, 0.06, '#7a5232');
    k.addRod(g, 0.06, h1, 0.02, -0.08, h1 + h2, 0.04, 0.048, '#7a5232');
    const greens = tone ? ['#6a9a44', '#7aa84e', '#588640'] : ['#588a3e', '#689846', '#4a7836'];
    const pads: Array<[number, number, number, number]> = [
      [0.02, h1 + h2 + 0.17, 0, 0.62],
      [-0.42, h1 + h2 + 0.03, 0.2, 0.44],
      [0.44, h1 + h2 + 0.06, -0.16, 0.46],
      [0.1, h1 + h2 - 0.02, 0.42, 0.36],
    ];
    for (let i = 0; i < pads.length; i++) {
      const [px, py, pz, r] = pads[i];
      k.addRod(g, -0.06 + i * 0.02, h1 + h2 - 0.05, 0.02, px * 0.8, py - 0.1, pz * 0.8, 0.026, '#7a5232');
      k.addRock(g, r, px, py, pz, greens[i % 3], 1.25, 0.3, 1.15, i * 1.3);
    }
    return g;
  };
  const bush = (x: number, y: number, z: number, s = 1, flower = '') => {
    k.addRock(k.root, 0.2 * s, x, y + 0.12 * s, z, '#4f8a3c', 1.2, 0.8, 1.1, x * 2.1);
    k.addRock(k.root, 0.14 * s, x + 0.16 * s, y + 0.1 * s, z + 0.1 * s, '#5e9a46', 1.1, 0.8, 1.0, z * 1.3);
    if (flower) {
      for (let i = 0; i < 3; i++) {
        k.addRock(k.root, 0.045 * s, x + (hash2D(i, x) - 0.5) * 0.32 * s, y + 0.25 * s, z + (hash2D(i + 3, z) - 0.5) * 0.32 * s, flower, 1, 1, 1, i);
      }
    }
  };
  const lily = (x: number, y: number, z: number, s = 1, flower = '') => {
    k.addCyl(k.root, 0.13 * s, 0.13 * s, 0.012, 8, x, y, z, '#4c8a42', { cast: false });
    if (flower) k.addCyl(k.root, 0.05 * s, 0.02 * s, 0.055, 6, x, y + 0.035, z, flower, { cast: false });
  };
  const reeds = (x: number, y: number, z: number, s = 1, n = 6) => {
    for (let i = 0; i < n; i++) {
      const a = hash2D(i * 1.7, x) * 6.28, r = hash2D(i * 2.3, z) * 0.17 * s;
      const h = (0.28 + hash2D(i, x + z) * 0.32) * s;
      k.addRod(k.root, x + Math.cos(a) * r, y, z + Math.sin(a) * r,
        x + Math.cos(a) * r + (hash2D(i, 7) - 0.5) * 0.12, y + h, z + Math.sin(a) * r + (hash2D(i, 9) - 0.5) * 0.12, 0.013, i % 3 ? '#5c8a40' : '#76a04c', false);
    }
  };
  const pot = (x: number, y: number, z: number, s = 1, c = '#b6784a', parent: THREE.Object3D = k.root) => {
    k.addCyl(parent, 0.07 * s, 0.1 * s, 0.16 * s, 7, x, y + 0.08 * s, z, c, { cast: false });
    k.addCyl(parent, 0.085 * s, 0.05 * s, 0.06 * s, 7, x, y + 0.18 * s, z, c, { cast: false });
  };
  const cloudPuff = (x: number, y: number, z: number, s: number, seed: number, color = C_CLOUD) => {
    const parts: Array<[number, number, number, number]> = [
      [0, 0, 0, 0.62], [-0.5, -0.1, 0.1, 0.46], [0.52, -0.06, -0.06, 0.5], [0.12, 0.26, 0.1, 0.42], [-0.24, 0.18, -0.2, 0.38],
    ];
    for (let i = 0; i < parts.length; i++) {
      const [px, py, pz, r] = parts[i];
      k.addRock(k.root, r * s, x + px * s, y + py * s, z + pz * s, i % 2 ? color : '#e7e2d8', 1.1, 0.82, 1.0, seed + i * 1.7);
    }
  };

  // deep-olive date palm (local variant of addPalm so the fronds match the cover palette)
  const oasisPalm = (x: number, y: number, z: number, scale = 1, lean = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    g.rotation.z = lean;
    k.root.add(g);
    for (let i = 0; i < 5; i++) {
      k.addCyl(g, 0.08 - i * 0.008, 0.1 - i * 0.008, 0.5, 6, Math.sin(i * 0.4) * 0.05, 0.25 + i * 0.46, 0, i % 2 ? '#8a6038' : '#7a5330');
    }
    const topY = 2.42;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const frond = new THREE.Group();
      frond.position.set(0, topY, 0);
      frond.rotation.y = a;
      frond.rotation.x = i % 2 ? 0.14 : -0.08;
      g.add(frond);
      const pos: number[] = [];
      const cols: number[] = [];
      const c = col(i % 2 ? '#4a7a36' : '#5c8e40');
      const c2 = col(i % 2 ? '#3f6c30' : '#4e8038');
      const mid = [0, 0.15, 0.5];
      const tip = [0, -0.26, 1.2];
      for (const s of [-1, 1]) {
        k.pushTri(pos, cols, [0, 0, 0], [s * 0.17, 0.07, 0.46], mid, c);
        k.pushTri(pos, cols, [s * 0.17, 0.07, 0.46], [s * 0.12, -0.07, 0.95], tip, c2);
      }
      frond.add(new THREE.Mesh(k.finishGeo(pos, cols), k.vcMatDS));
    }
    for (let i = 0; i < 3; i++) {
      const nut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), k.mat('#7a4e26', 0.85));
      nut.position.set(Math.cos(i * 2.1) * 0.13, topY - 0.12, Math.sin(i * 2.1) * 0.13);
      g.add(nut);
    }
    return g;
  };

  // ------------------------------------------------------------------
  // hill summit: observatory tower + armillary sphere + ruins + stairs
  // ------------------------------------------------------------------
  {
    const sx = -3.1, sz = 0.9, sy = 2.42;
    // plinth + octagonal tower
    k.addCyl(k.root, 0.52, 0.56, 0.12, 8, sx, sy + 0.05, sz, C_STONE);
    k.addCyl(k.root, 0.41, 0.45, 0.44, 8, sx, sy + 0.33, sz, C_STONE_L);
    k.addCyl(k.root, 0.48, 0.48, 0.075, 8, sx, sy + 0.57, sz, '#f0d3a6');
    k.addCyl(k.root, 0.46, 0.46, 0.05, 8, sx, sy + 0.62, sz, '#d9b080', { cast: false });
    // door + slits facing the camera side (+x,+z)
    const face = new THREE.Group();
    face.position.set(sx, sy + 0.1, sz);
    face.rotation.y = Math.PI / 4;
    k.root.add(face);
    doorway(face, 0, 0, 0.4, 0.2, 0.22, 'z', 1, '#3c2b1e');
    archRing(face, 0.125, 0.035, '#e2c091', 0, 0.22, 0.415, 'z', 1);
    win(face, 0.4, 0.34, 0, 0.07, 0.12, 'x', 1, false);
    win(face, -0.4, 0.34, 0, 0.07, 0.12, 'x', -1, false);
    // pedestal + armillary sphere
    k.addCyl(k.root, 0.3, 0.36, 0.12, 8, sx, sy + 0.68, sz, '#d2a26c');
    k.addCyl(k.root, 0.22, 0.28, 0.07, 8, sx, sy + 0.76, sz, '#b88a58');
    const arm = new THREE.Group();
    arm.position.set(sx, sy + 1.07, sz);
    arm.rotation.y = 0.6;
    k.root.add(arm);
    const brass = k.mat('#d0a04a', 0.4);
    const brassD = k.mat('#a87a30', 0.48);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.03, 5, 16), brass);
    ring1.castShadow = true;
    arm.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.026, 5, 16), brassD);
    ring2.rotation.y = Math.PI / 2;
    ring2.castShadow = true;
    arm.add(ring2);
    const ring3 = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.028, 5, 16), brass);
    ring3.rotation.x = Math.PI / 2;
    ring3.castShadow = true;
    arm.add(ring3);
    const ring4 = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 5, 14), brassD);
    ring4.rotation.set(0.5, 0.4, 0.9);
    arm.add(ring4);
    // axis rod with arrow head
    k.addRod(arm, -0.16, -0.3, 0.13, 0.24, 0.38, -0.14, 0.024, '#b8903c');
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 5), brass);
    tip.position.set(0.27, 0.42, -0.16);
    tip.rotation.z = -0.65;
    tip.rotation.x = 0.4;
    arm.add(tip);
    const ball = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07, 0), brassD);
    ball.position.set(0, 0, 0);
    arm.add(ball);
    k.ticks.push(({ t }) => { arm.rotation.y = 0.6 + Math.sin(t * 0.3) * 0.25; });

    // ruined walls around the summit plateau
    const ruins: Array<[number, number, number, number, number]> = [
      [-4.35, 0.15, 0.42, 0.3, 0.4], [-4.6, 0.7, 0.36, 0.24, 1.2], [-4.45, 1.25, 0.4, 0.34, 2.0],
      [-3.95, 1.65, 0.44, 0.26, 2.7], [-2.35, 0.2, 0.38, 0.28, 0.2], [-2.5, -0.4, 0.4, 0.34, 1.0],
      [-2.95, -0.75, 0.42, 0.24, 1.8], [-3.6, -0.95, 0.36, 0.3, 2.5], [-4.25, -0.6, 0.4, 0.22, 0.6],
    ];
    for (let i = 0; i < ruins.length; i++) {
      const [rx, rz, len, hh, ry] = ruins[i];
      const by = heightAt(rx, rz);
      const g = new THREE.Group();
      g.position.set(rx, by, rz);
      g.rotation.y = ry;
      k.root.add(g);
      k.addBox(g, len, hh, 0.13, 0, hh / 2, 0, i % 2 ? '#d7b184' : '#cfa97c');
      k.addBox(g, len + 0.03, 0.04, 0.16, 0, hh + 0.01, 0, '#e3c49a', { cast: false });
      if (i % 3 === 0) k.addBox(g, 0.1, 0.12, 0.1, len / 2 - 0.06, hh + 0.08, 0, '#d7b184');
    }
    // stair run from the summit down towards the city (front-right side)
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const px = mix(-2.5, -1.78, t), pz = mix(0.42, 0.02, t);
      const py = mix(2.2, 1.28, t);
      k.addBox(k.root, 0.42, 0.1, 0.19, px, py - 0.04, pz, i % 2 ? '#dcb98a' : '#d2ac7d', { ry: 0.55 });
    }
    // side walls of the stair
    for (const s of [-1, 1]) {
      k.addRod(k.root, -2.5 + s * 0.22, 2.28, 0.42 - s * 0.14, -1.78 + s * 0.22, 1.34, 0.02 - s * 0.14, 0.05, '#c9a376');
    }
  }

  // cave mouth on the hill's front face + rocks around
  {
    const cy = heightAt(-4.2, 1.95);
    const g = new THREE.Group();
    g.position.set(-4.2, cy - 0.08, 1.95);
    g.rotation.y = 0.72;
    k.root.add(g);
    k.addBox(g, 0.34, 0.3, 0.16, 0, 0.15, 0, '#241a14', { cast: false });
    k.addCyl(g, 0.17, 0.17, 0.16, 10, 0, 0.3, 0, '#241a14', { cast: false, rx: Math.PI / 2 });
    k.addRock(g, 0.3, -0.3, 0.3, 0.08, '#c69364', 1.1, 0.9, 1.0, 0.4);
    k.addRock(g, 0.28, 0.32, 0.36, 0.06, '#d0a070', 1.2, 0.85, 1.0, 1.4);
    k.addRock(g, 0.32, 0.05, 0.56, 0.02, '#c08c5e', 1.5, 0.5, 1.0, 2.2);
  }

  // acacias on the hill / city edge
  acacia(-5.95, heightAt(-5.95, 0.42) - 0.04, 0.42, 0.84, 0);
  acacia(-3.42, heightAt(-3.42, -0.9) - 0.04, -0.9, 0.86, 1);
  acacia(-5.75, heightAt(-5.75, 2.0) - 0.04, 2.0, 0.7, 0);
  acacia(-2.62, heightAt(-2.62, -2.02) - 0.04, -2.02, 0.8, 1);

  // ------------------------------------------------------------------
  // aqueduct + waterwheel + terraced farm
  // ------------------------------------------------------------------
  {
    const pts = [
      new THREE.Vector3(-4.66, 1.42, 2.86), new THREE.Vector3(-4.62, 1.34, 3.6), new THREE.Vector3(-4.68, 1.2, 4.32),
      new THREE.Vector3(-4.35, 1.1, 4.72), new THREE.Vector3(-3.6, 1.04, 4.72), new THREE.Vector3(-2.85, 1.0, 4.68),
      new THREE.Vector3(-2.15, 1.02, 4.74), new THREE.Vector3(-1.68, 1.12, 4.86), new THREE.Vector3(-1.42, 1.3, 4.98),
    ];
    const curveA = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
    const NS = 46;
    const samples: Array<{ p: THREE.Vector3; tg: THREE.Vector3 }> = [];
    for (let i = 0; i <= NS; i++) {
      const u = i / NS;
      samples.push({ p: curveA.getPointAt(u), tg: curveA.getTangentAt(u) });
    }
    const pos: number[] = [];
    const cols: number[] = [];
    for (let i = 0; i < NS; i++) {
      const a = samples[i].p, b = samples[i + 1].p;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, my = (a.y + b.y) / 2;
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz) + 0.02;
      const ry = Math.atan2(dx, dz);
      k.addBox(k.root, 0.28, 0.06, len, mx, my - 0.03, mz, i % 2 ? '#c08a52' : '#b98250', { ry });
      // water channel
      k.addBox(k.root, 0.19, 0.025, len, mx, my + 0.012, mz, '#6fc4c8', { ry, cast: false });
      // low side rails
      for (const s of [-1, 1]) {
        k.addBox(k.root, 0.035, 0.075, len, mx + Math.cos(ry) * s * 0.14, my + 0.03, mz - Math.sin(ry) * s * 0.14, C_WOOD, { ry, cast: false });
      }
      // trestle posts + braces
      if (i % 4 === 1) {
        for (const s of [-1, 1]) {
          const px = mx + Math.cos(ry) * s * 0.13, pz = mz - Math.sin(ry) * s * 0.13;
          const gy = heightAt(px, pz) - 0.05;
          if (my - gy > 0.14) {
            k.addRod(k.root, px, gy, pz, px, my - 0.05, pz, 0.032, C_WOOD);
            const gy2 = heightAt(px, pz);
            k.addBox(k.root, 0.1, 0.04, 0.1, px, gy2 + 0.02, pz, '#b08a62', { cast: false });
          }
        }
        if (my - heightAt(mx, mz) > 0.5) {
          k.addRod(k.root, mx + Math.cos(ry) * 0.13, my - 0.08, mz - Math.sin(ry) * 0.13, mx - Math.cos(ry) * 0.13, heightAt(mx, mz) + 0.1, mz + Math.sin(ry) * 0.13, 0.018, C_WOODD, false);
          k.addRod(k.root, mx - Math.cos(ry) * 0.13, my - 0.08, mz + Math.sin(ry) * 0.13, mx + Math.cos(ry) * 0.13, heightAt(mx, mz) + 0.1, mz - Math.sin(ry) * 0.13, 0.018, C_WOODD, false);
        }
      }
    }
    // spout + falling water onto the wheel
    const e = samples[NS].p;
    k.addBox(k.root, 0.2, 0.07, 0.22, e.x + 0.02, e.y - 0.03, e.z + 0.04, C_WOOD, { ry: 0.5 });
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const wy = e.y - t * 0.42;
      const wx = e.x + 0.04 + t * 0.1, wz = e.z + 0.08 + t * 0.08;
      const cc = i % 2 ? col('#d9f1f1') : col('#8fd0d6');
      k.pushQuadUp(pos, cols, [wx - 0.07, wy, wz], [wx + 0.07, wy, wz], [wx + 0.08, wy - 0.1, wz + 0.02], [wx - 0.08, wy - 0.1, wz + 0.02], cc);
    }
    const fm = new THREE.Mesh(k.finishGeo(pos, cols), fallMat);
    k.root.add(fm);
  }
  // waterwheel
  {
    const wx = -1.28, wz = 5.12;
    const gy = heightAt(wx, wz);
    const g = new THREE.Group();
    g.position.set(wx, gy + 0.72, wz);
    g.rotation.y = 0.95;
    k.root.add(g);
    const spin = new THREE.Group();
    g.add(spin);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 5, 18), k.mat(C_WOODD, 0.88));
    ringA.castShadow = true;
    spin.add(ringA);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.036, 5, 16), k.mat(C_WOOD, 0.88));
    spin.add(ringB);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.addRod(spin, 0, 0, 0, Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0, 0.03, C_WOOD);
      k.addRod(spin, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.05, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.05, 0.022, C_WOODL, false);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      k.addBox(spin, 0.15, 0.035, 0.26, Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0, i % 2 ? C_WOOD : C_WOODL, { rz: a });
    }
    k.addCyl(spin, 0.12, 0.12, 0.2, 8, 0, 0, 0, C_WOODD, { rx: Math.PI / 2 });
    // axle + A-frame supports (static)
    k.addRod(g, 0, 0, -0.3, 0, 0, 0.3, 0.05, C_WOODD);
    for (const s of [-1, 1]) {
      const zz = s * 0.24;
      const gy2 = heightAt(wx + s * 0.05, wz) - (gy + 0.72);
      k.addRod(g, 0.34, gy2, zz, 0, 0, zz, 0.045, C_WOOD);
      k.addRod(g, -0.34, gy2, zz, 0, 0, zz, 0.045, C_WOOD);
      k.addBox(g, 0.8, 0.06, 0.07, 0, gy2 + 0.12, zz, C_WOODL);
    }
    k.ticks.push(({ t }) => { spin.rotation.z = -t * 0.5; });
  }
  // terraced farm beds + fence
  {
    const fx = -2.35, fz = 5.78;
    const fy = heightAt(fx, fz);
    const g = new THREE.Group();
    g.position.set(fx, fy, fz);
    g.rotation.y = 0.62;
    k.root.add(g);
    for (let r = 0; r < 4; r++) {
      const lz = -0.5 + r * 0.33;
      k.addBox(g, 1.2, 0.07, 0.25, 0, 0.03, lz, r % 2 ? '#6f5238' : '#7a5a3c');
      for (let i = 0; i < 8; i++) {
        const px = -0.52 + i * 0.148;
        const cc = (i + r) % 3 === 0 ? '#6da048' : (i + r) % 3 === 1 ? '#4f8a3e' : '#7cae52';
        k.addRock(g, 0.055, px, 0.1, lz + (hash2D(i, r) - 0.5) * 0.05, cc, 1.0, 0.85, 1.0, i + r);
      }
    }
    // fence along the front + left of the beds
    const posts: Array<[number, number]> = [];
    for (let i = 0; i <= 6; i++) posts.push([-0.66 + i * 0.22, 0.68]);
    for (let i = 0; i <= 2; i++) posts.push([-0.68, 0.46 - i * 0.22]);
    for (const [px, pz] of posts) {
      const wy = heightAt(fx + px * Math.cos(0.62) + pz * Math.sin(0.62), fz - px * Math.sin(0.62) + pz * Math.cos(0.62)) - fy;
      k.addBox(g, 0.04, 0.24, 0.04, px, wy + 0.12, pz, C_WOOD);
    }
    k.addBox(g, 1.36, 0.035, 0.035, 0, 0.17, 0.68, C_WOODL, { cast: false });
    k.addBox(g, 1.36, 0.035, 0.035, 0, 0.09, 0.68, C_WOODL, { cast: false });
    k.addBox(g, 0.035, 0.035, 0.48, -0.68, 0.17, 0.45, C_WOODL, { cast: false });
  }

  // ------------------------------------------------------------------
  // the city (adobe houses, domed halls, windcatchers, minaret, gate)
  // ------------------------------------------------------------------
  const by = (x: number, z: number, sink = 0.08) => heightAt(x, z) - sink;
  {
    // --- A: left house with the small windcatcher tower
    const A = building(k.root, 1.3, 0.86, 1.2, -1.32, by(-1.32, 0.42), 0.42, C_STONE, { parapet: true });
    for (const lx of [-0.38, 0.02, 0.42]) win(A, lx, 0.48, 0.6, 0.11, 0.19, 'z', 1);
    for (const lz of [-0.3, 0.15]) win(A, 0.65, 0.5, lz, 0.11, 0.19, 'x', 1);
    doorway(A, -0.1, 0.0, 0.6, 0.2, 0.3, 'z', 1);
    {
      const t = new THREE.Group();
      t.position.set(-0.36, 0.86, -0.32);
      A.add(t);
      k.addBox(t, 0.42, 0.66, 0.42, 0, 0.33, 0, C_STONE_L);
      k.addBox(t, 0.5, 0.07, 0.5, 0, 0.7, 0, '#e6cba3');
      k.addBox(t, 0.26, 0.3, 0.26, 0, 0.88, 0, '#4a382c', { cast: false });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addBox(t, 0.075, 0.32, 0.075, sx * 0.17, 0.88, sz * 0.17, C_STONE_L);
      k.addBox(t, 0.44, 0.065, 0.44, 0, 1.06, 0, '#e6cba3');
      k.addBox(t, 0.36, 0.05, 0.36, 0, 1.11, 0, C_STONE, { cast: false });
    }

    // --- B: house with the small dome (front-left of the city)
    const B = building(k.root, 1.15, 1.02, 1.12, -0.36, by(-0.36, 0.3), 0.3, C_STONE_L, { parapet: true });
    k.addBox(B, 0.5, 0.62, 0.1, 0.14, 0.62, 0.57, C_STONE, { cast: false });
    for (const lx of [-0.3, 0.16]) win(B, lx, 0.36, 0.56, 0.11, 0.2, 'z', 1);
    win(B, 0.14, 0.8, 0.63, 0.16, 0.22, 'z', 1);
    for (const lz of [-0.28, 0.18]) win(B, 0.58, 0.46, lz, 0.12, 0.22, 'x', 1);
    doorway(B, -0.36, 0.0, 0.56, 0.19, 0.3, 'z', 1);
    dome(B, 0.34, 0.1, 1.02, -0.06, C_DOME, 0.1);
    k.addBox(B, 0.32, 0.1, 0.1, -0.28, 1.12, 0.3, C_STONE_L, { cast: false });

    // --- C: back-left house with the rooftop stall
    const C = building(k.root, 1.2, 0.82, 0.92, -0.86, by(-0.86, -0.8, 0.02), -0.8, C_STONE, { parapet: true });
    for (const lx of [-0.34, 0.06]) win(C, lx, 0.44, 0.46, 0.11, 0.18, 'z', 1);
    win(C, 0.6, 0.46, -0.1, 0.11, 0.18, 'x', 1);
    awning(C, 0.78, 0.5, 0.12, 1.16, 0.16, 0.1, '#b84a35', '#eadcc0', 0.3, 0.34);

    // --- D: tall windcatcher tower house
    const D = building(k.root, 0.86, 0.9, 0.86, -0.28, by(-0.28, -1.86, 0.02), -1.86, C_STONE, { parapet: true });
    win(D, -0.15, 0.52, 0.43, 0.12, 0.2, 'z', 1);
    win(D, 0.43, 0.52, 0.1, 0.12, 0.2, 'x', 1);
    doorway(D, 0.15, 0.0, 0.43, 0.2, 0.32, 'z', 1);
    {
      const t = new THREE.Group();
      t.position.set(-0.06, 0.9, -0.02);
      D.add(t);
      k.addBox(t, 0.44, 0.68, 0.44, 0, 0.34, 0, C_STONE_L);
      k.addBox(t, 0.52, 0.07, 0.52, 0, 0.71, 0, '#e6cba3');
      k.addBox(t, 0.26, 0.32, 0.26, 0, 0.9, 0, '#463222', { cast: false });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addBox(t, 0.08, 0.34, 0.08, sx * 0.17, 0.9, sz * 0.17, C_STONE_L);
      k.addBox(t, 0.46, 0.065, 0.46, 0, 1.09, 0, '#e6cba3');
      k.addBox(t, 0.38, 0.05, 0.38, 0, 1.14, 0, C_STONE, { cast: false });
    }

    // --- E: great domed hall (back centre)
    const E = building(k.root, 1.52, 1.06, 1.24, 0.7, by(0.7, -2.42, 0.02), -2.42, C_STONE, { parapet: true });
    doorway(E, 0, 0.04, 0.62, 0.3, 0.44, 'z', 1, '#4a382c');
    archRing(E, 0.17, 0.04, '#eccb9c', 0, 0.48, 0.64, 'z', 1);
    for (const lx of [-0.58, 0.58]) win(E, lx, 0.58, 0.62, 0.11, 0.2, 'z', 1);
    for (const lz of [-0.34, 0.08, 0.42]) win(E, 0.76, 0.56, lz, 0.12, 0.22, 'x', 1);
    win(E, 0.3, 0.84, 0.62, 0.1, 0.14, 'z', 1);
    win(E, -0.34, 0.84, 0.62, 0.1, 0.14, 'z', 1);
    dome(E, 0.42, 0.0, 1.06, 0.0, C_DOME, 0.16);

    // --- F: low wing between tower house and great hall
    const F = building(k.root, 0.56, 0.7, 1.15, -0.34, by(-0.34, -2.4, 0.02), -2.4, C_STONE_D, { parapet: true });
    win(F, 0.28, 0.38, 0.2, 0.12, 0.2, 'x', 1);
    win(F, 0.28, 0.38, -0.22, 0.12, 0.2, 'x', 1);

    // --- G: arcade hall to the right of the great hall
    const G = building(k.root, 0.95, 0.86, 0.95, 1.48, by(1.48, -2.52, 0.02), -2.52, C_STONE_L, { parapet: true });
    for (const lx of [-0.28, 0.0, 0.28]) {
      doorway(G, lx, 0.36, 0.48, 0.17, 0.2, 'z', 1, '#4a382c');
      archRing(G, 0.085, 0.028, '#e3c79e', lx, 0.56, 0.5, 'z', 1);
    }
    k.addBox(G, 0.95, 0.05, 0.12, 0, 0.36, 0.5, '#e3c79e', { cast: false });
    win(G, 0.48, 0.5, -0.15, 0.12, 0.2, 'x', 1);

    // --- H: domed mosque (front right) + lower annex with the hanging carpet
    const H = building(k.root, 1.26, 0.98, 1.2, 2.02, by(2.02, -1.56), -1.56, C_STONE_L, { parapet: true });
    for (const lx of [-0.36, 0.0, 0.36]) {
      doorway(H, lx, 0.44, 0.6, 0.15, 0.17, 'z', 1, '#4a382c');
      archRing(H, 0.075, 0.026, '#eccb9c', lx, 0.61, 0.62, 'z', 1);
      win(H, lx, 0.84, 0.6, 0.09, 0.12, 'z', 1, false);
    }
    for (const lz of [-0.3, 0.12]) {
      doorway(H, 0.63, 0.44, lz, 0.15, 0.17, 'x', 1, '#4a382c');
      archRing(H, 0.075, 0.026, '#eccb9c', 0.65, 0.61, lz, 'x', 1);
    }
    win(H, 0.63, 0.84, -0.12, 0.12, 0.14, 'x', 1, false);
    dome(H, 0.38, 0.0, 0.98, 0.0, C_DOME, 0.14);
    // annex
    const HA = building(k.root, 1.3, 0.56, 0.46, 1.96, by(1.96, -0.74), -0.74, C_STONE, { parapet: true });
    doorway(HA, -0.3, 0.0, 0.23, 0.2, 0.3, 'z', 1, '#463222');
    archRing(HA, 0.11, 0.03, '#e3c79e', -0.3, 0.3, 0.25, 'z', 1);
    doorway(HA, 0.2, 0.0, 0.23, 0.2, 0.3, 'z', 1, '#463222');
    archRing(HA, 0.11, 0.03, '#e3c79e', 0.2, 0.3, 0.25, 'z', 1);
    // patterned carpet on the annex wall
    k.addBox(HA, 0.26, 0.36, 0.03, 0.5, 0.36, 0.24, '#b8452f', { cast: false });
    k.addBox(HA, 0.18, 0.28, 0.035, 0.5, 0.36, 0.245, '#e8c46a', { cast: false });
    k.addBox(HA, 0.09, 0.18, 0.04, 0.5, 0.36, 0.25, '#3f6f8a', { cast: false });

    // --- I: minaret behind the mosque
    {
      const mx = 2.42, mz = -3.12;
      const my = by(mx, mz, 0.04);
      const g = new THREE.Group();
      g.position.set(mx, my, mz);
      k.root.add(g);
      const mg = new THREE.Group();
      mg.scale.y = 0.78;
      g.add(mg);
      k.addCyl(mg, 0.3, 0.34, 0.2, 8, 0, 0.1, 0, C_STONE_D);
      k.addCyl(mg, 0.155, 0.225, 2.62, 8, 0, 1.5, 0, C_STONE_L);
      k.addCyl(mg, 0.2, 0.22, 0.06, 8, 0, 1.55, 0, C_STONE_D, { cast: false });
      k.addCyl(mg, 0.19, 0.21, 0.06, 8, 0, 2.25, 0, C_STONE_D, { cast: false });
      // balcony
      k.addCyl(mg, 0.31, 0.24, 0.1, 10, 0, 2.84, 0, '#e2b988');
      const rail = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 4, 14), k.mat(C_STONE_L, 0.88));
      rail.rotation.x = Math.PI / 2;
      rail.position.y = 3.0;
      mg.add(rail);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        k.addBox(mg, 0.03, 0.14, 0.03, Math.cos(a) * 0.28, 2.94, Math.sin(a) * 0.28, C_STONE_L, { cast: false });
      }
      // upper shaft + lantern
      k.addCyl(mg, 0.115, 0.15, 0.36, 8, 0, 3.12, 0, C_STONE_L);
      k.addCyl(mg, 0.2, 0.17, 0.06, 8, 0, 3.3, 0, '#f0d3a6');
      k.addCyl(mg, 0.1, 0.1, 0.3, 8, 0, 3.46, 0, '#463222', { cast: false });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        k.addBox(mg, 0.05, 0.32, 0.05, Math.cos(a) * 0.15, 3.46, Math.sin(a) * 0.15, C_STONE_L);
      }
      k.addCyl(mg, 0.22, 0.2, 0.06, 8, 0, 3.64, 0, '#f0d3a6');
      const md = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#d9945c', 0.7));
      md.position.y = 3.66;
      md.castShadow = true;
      mg.add(md);
      k.addCyl(mg, 0.015, 0.02, 0.3, 5, 0, 3.95, 0, '#8a6a3a');
      k.addBox(mg, 0.26, 0.12, 0.02, 0.15, 4.02, 0, '#e0762f', { cast: false, rz: -0.12 });
      // bunting from the balcony
      const strings: Array<[number, number, number]> = [[1.05, 2.2, -1.0], [-0.1, 2.05, -0.9], [3.75, 1.55, 0.55], [4.15, 0.9, 0.9]];
      for (let si = 0; si < 2; si++) {
        const a = strings[si * 2], b = strings[si * 2 + 1];
        const ax = mx, ay = 3.0 * 0.78, az = mz;
        const n = 8;
        for (let i = 1; i < n; i++) {
          const t = i / n;
          const sag = Math.sin(t * Math.PI) * 0.28;
          const px = mix(ax, b[0], t), py = mix(ay, b[1], t) - sag, pz = mix(az, b[2], t);
          const cc = ['#d9583f', '#e8b84a', '#3f8a8a', '#f0e6cf'][i % 4];
          k.addCyl(g, 0.055, 0.0, 0.13, 3, px - mx, py - my - 0.07, pz - mz, cc, { cast: false, ry: 0.4 });
        }
      }
    }

    // --- J: gate house with the great pointed arch + link bridges
    {
      const gx = 1.28, gz = 0.08;
      const gy = by(gx, gz);
      const g = new THREE.Group();
      g.position.set(gx, gy, gz);
      k.root.add(g);
      for (const s of [-1, 1]) k.addBox(g, 0.28, 1.1, 0.74, s * 0.37, 0.55, 0, C_STONE);
      k.addBox(g, 1.02, 0.36, 0.74, 0, 0.93, 0, C_STONE);
      k.addBox(g, 1.08, 0.07, 0.8, 0, 1.14, 0, '#f0d3a6');
      crenel(g, 1.06, 0.78, 1.17, '#f0d3a6', 6, 4);
      // dark passage + arch rings on both faces
      k.addBox(g, 0.48, 0.72, 0.1, 0, 0.36, 0, '#3d2c1f', { cast: false });
      for (const s of [-1, 1]) {
        archRing(g, 0.26, 0.055, '#eccb9c', 0, 0.72, s * 0.375, 'z', s);
        k.addBox(g, 0.13, 0.7, 0.06, -0.31, 0.35, s * 0.375, '#c9925c', { cast: false });
        k.addBox(g, 0.13, 0.7, 0.06, 0.31, 0.35, s * 0.375, '#c9925c', { cast: false });
      }
      // upper windows
      for (const lx of [-0.22, 0.22]) win(g, lx, 0.98, 0.37, 0.12, 0.15, 'z', 1);
      // bridge to the mosque side
      const br = building(k.root, 0.44, 0.6, 0.72, 1.66, by(1.66, -0.52), -0.52, C_STONE, { parapet: true });
      doorway(br, 0, 0.0, 0.36, 0.24, 0.3, 'z', 1, '#463222');
      // link to the domed house
      const lb = building(k.root, 0.34, 0.46, 0.5, 0.6, by(0.6, 0.2), 0.2, C_STONE_L, { parapet: true });
      doorway(lb, 0.17, 0.0, 0, 0.2, 0.26, 'x', 1, '#463222');
    }
  }

  // ------------------------------------------------------------------
  // market stalls, carpets, people
  // ------------------------------------------------------------------
  const stall = (x: number, z: number, ry: number, colA: string, colB: string, w = 0.82, d = 0.56, goods = '#e8b84a', yOff = 0) => {
    const y = heightAt(x, z) + yOff;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    k.root.add(g);
    awning(g, w, d, 0, 0.5, 0, 0, colA, colB, 0.26, 0.48);
    k.addBox(g, w * 0.84, 0.26, d * 0.5, 0, 0.13, d * 0.14, C_WOODL);
    k.addBox(g, w * 0.88, 0.045, d * 0.56, 0, 0.28, d * 0.14, C_WOOD);
    // goods: jars / fruit piles / folded cloth
    for (let i = 0; i < 4; i++) {
      const px = -w * 0.32 + i * w * 0.21;
      const cc = i % 2 ? goods : (goods === '#e8b84a' ? '#b84a35' : '#e8b84a');
      k.addRock(g, 0.06, px, 0.34, d * 0.14 + (hash2D(i, x) - 0.5) * 0.08, cc, 1, 0.9, 1, i + x);
    }
    pot(w * 0.36, 0.0, -d * 0.18, 0.8, '#b6784a', g);
    pot(w * 0.36 - 0.14, 0.0, -d * 0.1, 0.65, '#a5673c', g);
    return g;
  };
  stall(-0.42, 1.62, 0.25, '#4a7f62', '#e6d8bc', 0.68, 0.48, '#e8b84a');
  stall(0.28, 1.72, -0.15, '#e6c88e', '#c8a468', 0.72, 0.5, '#b84a35');
  stall(0.92, 1.22, 0.5, '#b84a35', '#eadcc0', 0.68, 0.48, '#e8b84a');
  stall(1.95, 0.6, 0.15, '#b84a35', '#eadcc0', 0.64, 0.46, '#d9a03c');
  stall(2.44, -0.32, 0.35, '#4a7f62', '#e6d8bc', 0.6, 0.44, '#e8b84a');
  stall(-1.02, 1.38, 0.1, '#4a7f62', '#e6d8bc', 0.54, 0.4, '#b84a35');
  // small canopy tent on the plaza
  {
    const g = new THREE.Group();
    g.position.set(1.28, heightAt(1.28, 1.18), 1.18);
    k.root.add(g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addBox(g, 0.035, 0.5, 0.035, sx * 0.24, 0.25, sz * 0.2, C_WOODD, { cast: false });
    k.addBox(g, 0.62, 0.035, 0.26, 0, 0.56, -0.1, '#d9c39a', { rx: 0.35, cast: false });
    k.addBox(g, 0.62, 0.035, 0.26, 0, 0.56, 0.1, '#e6d3ab', { rx: -0.35, cast: false });
    k.addBox(g, 0.6, 0.24, 0.34, 0, 0.13, 0, C_WOODL);
  }
  // carpets laid on the plaza
  const carpet = (x: number, z: number, w: number, d: number, ry: number, a: string, b: string, c: string) => {
    const y = heightAt(x, z) + 0.025;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    k.root.add(g);
    k.addBox(g, w, 0.02, d, 0, 0, 0, a, { cast: false });
    k.addBox(g, w * 0.72, 0.022, d * 0.7, 0, 0.002, 0, b, { cast: false });
    k.addBox(g, w * 0.36, 0.024, d * 0.36, 0, 0.004, 0, c, { cast: false });
  };
  carpet(0.5, 1.95, 0.34, 0.3, 0.5, '#b8452f', '#e8c46a', '#3f6f8a');
  carpet(1.5, 1.15, 0.3, 0.28, -0.2, '#3f6f8a', '#e8dcc0', '#b8452f');
  carpet(2.86, 0.3, 0.3, 0.34, 0.25, '#b8452f', '#e8c46a', '#4f6f3a');
  // people in the plaza / market
  const folks: Array<[number, number, string, number]> = [
    [0.14, 2.02, '#c24a3a', 0.3], [-0.36, 2.34, '#3f6f9a', -0.4], [0.72, 1.86, '#e8dcc0', 0.8], [1.52, 0.92, '#4f8a5a', 0.2],
    [-0.62, 1.08, '#b8863a', -0.6], [2.5, 0.18, '#e8dcc0', 0.5], [3.3, -0.35, '#a44a3a', 0.1], [3.9, -0.9, '#e8dcc0', 0.7],
    [1.15, 2.3, '#8a4a8a', 0.4], [2.05, 1.5, '#c9a24a', -0.2], [4.3, -1.15, '#3f6f9a', 0.3],
  ];
  for (const [fx, fz, fr, fry] of folks) person(fx, heightAt(fx, fz) + 0.01, fz, fr, fry, 0.9);

  // ------------------------------------------------------------------
  // pool: quay, steps, bridges, lilies, reeds, palms, shrubs
  // ------------------------------------------------------------------
  {
    // paved quay along the top edge of the pool
    k.addBox(k.root, 2.2, 0.1, 0.44, 0.72, 0.28, 1.72, '#d9a870', { ry: 0.16 });
    k.addBox(k.root, 0.72, 0.1, 0.38, -0.62, 0.29, 2.2, '#cf9e68', { ry: -0.5 });
    // steps down into the pool (top-left corner)
    for (let i = 0; i < 4; i++) {
      k.addBox(k.root, 0.15, 0.085, 0.8, 0.02 + i * 0.15, 0.3 - i * 0.075, 2.62 + i * 0.04, i % 2 ? '#d6a56d' : '#c8945c', { ry: 0.1 });
    }
    // wide stepped terrace on the pool's upper-right edge
    {
      const g = new THREE.Group();
      g.position.set(1.52, 0, 1.62);
      g.rotation.y = 0.46;
      k.root.add(g);
      for (let i = 0; i < 5; i++) {
        k.addBox(g, 0.15, 0.085, 1.1, -0.3 + i * 0.155, 0.31 - i * 0.07, 0, i % 2 ? '#d9a970' : '#c9975f');
      }
      // side cheek walls
      k.addBox(g, 0.62, 0.1, 0.08, -0.02, 0.3, 0.56, '#bf8f5c', { cast: false });
      k.addBox(g, 0.62, 0.1, 0.08, -0.02, 0.3, -0.56, '#bf8f5c', { cast: false });
    }
    // small stair on the right bank
    for (let i = 0; i < 3; i++) {
      k.addBox(k.root, 0.13, 0.08, 0.5, 2.42 - i * 0.12, 0.22 - i * 0.07, 2.02 + i * 0.07, i % 2 ? '#d6a56d' : '#c8945c', { ry: -0.6 });
    }

    // humpback stone bridges
    const archBridge = (x1: number, z1: number, x2: number, z2: number, width: number, deckY: number, rise: number, color = '#dcae74') => {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const g = new THREE.Group();
      g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
      g.rotation.y = Math.atan2(dx, dz);
      k.root.add(g);
      const n = 7;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const y = deckY + Math.sin(t * Math.PI) * rise;
        k.addBox(g, width, 0.1, len / n + 0.02, 0, y, (t - 0.5) * len, i % 2 ? color : '#c9985f');
        for (const s of [-1, 1]) {
          k.addBox(g, 0.075, 0.15, len / n + 0.02, s * (width / 2 - 0.02), y + 0.115, (t - 0.5) * len, color, { cast: false });
        }
      }
      // end posts
      for (const e of [-1, 1]) for (const s of [-1, 1]) {
        k.addBox(g, 0.11, 0.3, 0.11, s * (width / 2 - 0.03), deckY + 0.15, e * (len / 2 - 0.06), '#d3a56c');
      }
      const r = len * 0.2;
      for (const s of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 4, 10, Math.PI), k.mat('#d3a56c', 0.9));
        ring.position.set(s * (width / 2 - 0.012), deckY - 0.06, 0);
        ring.rotation.y = Math.PI / 2;
        ring.castShadow = true;
        g.add(ring);
        k.addBox(g, 0.1, deckY + 0.04, len * 0.22, s * (width / 2 - 0.05), (deckY - 0.06) / 2, len * 0.37, '#c69560', { cast: false });
        k.addBox(g, 0.1, deckY + 0.04, len * 0.22, s * (width / 2 - 0.05), (deckY - 0.06) / 2, -len * 0.37, '#c69560', { cast: false });
      }
      k.addBox(g, width * 0.5, deckY * 0.6, len * 0.4, 0, deckY * 0.3 - 0.06, 0, '#2c3a3c', { cast: false });
      return g;
    };
    archBridge(-0.96, 3.66, -0.34, 2.5, 0.46, 0.36, 0.24);
    archBridge(1.62, 4.28, 2.78, 3.82, 0.46, 0.3, 0.22);

    // lilies + reeds
    const pads: Array<[number, number, number, string]> = [
      [0.42, 5.02, 1.0, '#f0a6c0'], [0.62, 5.18, 0.8, '#f7eef2'], [0.2, 4.86, 0.75, ''], [0.82, 4.9, 0.7, '#f0a6c0'],
      [0.36, 4.62, 0.85, ''], [0.66, 4.56, 0.75, '#f7eef2'], [1.0, 5.3, 0.7, ''], [0.02, 5.1, 0.65, ''],
      [2.05, 2.36, 1.0, '#f0a6c0'], [2.28, 2.2, 0.8, '#f7eef2'], [2.42, 2.5, 0.75, ''], [1.86, 2.62, 0.7, '#f0a6c0'],
      [2.2, 2.66, 0.7, ''], [1.62, 2.5, 0.62, '#f7eef2'], [1.34, 4.44, 0.8, ''], [1.06, 4.6, 0.72, '#f0a6c0'],
      [1.82, 4.5, 0.66, ''], [2.9, 2.9, 0.7, ''], [2.86, 3.2, 0.62, '#f7eef2'],
    ];
    for (const [lx, lz, ls, lf] of pads) lily(lx, 0.052, lz, ls, lf);
    const reedSpots: Array<[number, number, number]> = [[-0.38, 4.16, 1.0], [0.96, 2.94, 0.9], [2.96, 2.62, 0.95], [1.06, 5.56, 0.9], [2.56, 4.62, 0.8], [0.06, 5.72, 0.8], [2.24, 1.42, 0.7]];
    for (const [rx, rz, rs] of reedSpots) reeds(rx, 0.03, rz, rs, 6);

    // shrubs & flowers hugging the pool
    const shrubs: Array<[number, number, number, string]> = [
      [-0.72, 3.86, 0.95, '#e8a0b8'], [-0.05, 5.62, 0.8, '#f0d070'], [1.92, 4.62, 0.85, '#e8a0b8'], [3.14, 3.3, 0.8, '#f0d070'],
      [3.36, 2.6, 0.7, '#e8a0b8'], [-1.12, 3.22, 0.8, '#f0d070'], [2.24, 5.0, 0.85, '#e8a0b8'], [3.3, 0.92, 0.75, '#f0d070'],
      [2.78, 4.3, 0.8, '#e8a0b8'], [0.72, 5.86, 0.7, '#f0d070'], [-0.42, 4.6, 0.7, '#e8a0b8'], [1.52, 5.1, 0.65, '#f0d070'],
    ];
    for (const [bx, bz, bs, bf] of shrubs) bush(bx, heightAt(bx, bz) + 0.02, bz, bs, bf);

    // palms around the pool
    oasisPalm(0.06, heightAt(0.06, 5.28) - 0.03, 5.28, 0.62, 0.1);
    oasisPalm(-0.6, heightAt(-0.6, 4.52) - 0.03, 4.52, 0.56, -0.12);
    oasisPalm(1.24, heightAt(1.24, 3.9) - 0.03, 3.9, 0.68, 0.06);
    oasisPalm(2.44, heightAt(2.44, 1.24) - 0.03, 1.24, 0.62, -0.14);
    oasisPalm(-2.56, heightAt(-2.56, 4.14) - 0.03, 4.14, 0.54, 0.1);
    oasisPalm(-0.9, heightAt(-0.9, 5.62) - 0.03, 5.62, 0.5, 0.15);
  }

  // ------------------------------------------------------------------
  // right side: camp enclosure, tents, stalls, camels, carts
  // ------------------------------------------------------------------
  {
    const wallC = '#d2915c';
    const wallT = '#e0a870';
    const wallRun = (x1: number, z1: number, x2: number, z2: number, h = 0.42) => {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      const y = heightAt(mx, mz) - 0.06;
      const ry = Math.atan2(dx, dz) + Math.PI / 2;
      k.addBox(k.root, len, h, 0.11, mx, y + h / 2, mz, wallC, { ry });
      k.addBox(k.root, len + 0.02, 0.05, 0.14, mx, y + h + 0.02, mz, wallT, { ry, cast: false });
      const n = Math.max(2, Math.round(len / 0.3));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        k.addBox(k.root, 0.14, 0.07, 0.12, x1 + dx * t, y + h + 0.07, z1 + dz * t, wallT, { ry, cast: false });
      }
    };
    // enclosure walls with openings toward the plaza and the tents
    wallRun(3.62, -3.12, 3.62, -2.62);
    wallRun(3.62, -2.06, 3.62, -1.66);
    wallRun(3.62, -1.66, 4.12, -1.66);
    wallRun(4.9, -1.66, 5.6, -1.66);
    wallRun(5.6, -1.66, 5.6, -3.12);
    wallRun(4.78, -3.12, 5.6, -3.12);
    // gateway house on the back-left corner of the enclosure
    const gw = building(k.root, 1.02, 0.92, 0.5, 4.2, heightAt(4.2, -3.16) - 0.08, -3.16, wallC, { parapet: true });
    for (const lx of [-0.24, 0.2]) {
      doorway(gw, lx, 0.0, 0.25, 0.22, 0.32, 'z', 1, '#4a3423');
      archRing(gw, 0.12, 0.035, wallT, lx, 0.33, 0.27, 'z', 1);
    }
    for (const lx of [-0.28, 0.0, 0.28]) win(gw, lx, 0.62, 0.25, 0.12, 0.16, 'z', 1);
    win(gw, 0.51, 0.5, 0, 0.14, 0.2, 'x', 1);
    k.addBox(gw, 0.36, 0.26, 0.06, 0.2, 1.12, -0.1, '#c9a576', { cast: false });

    // campfire + benches inside the courtyard
    const cx = 4.64, cz = -2.44, cy = heightAt(cx, cz);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.addRock(k.root, 0.075, cx + Math.cos(a) * 0.22, cy + 0.05, cz + Math.sin(a) * 0.22, i % 2 ? '#a89a86' : '#8f8577', 1.1, 0.8, 1, i);
    }
    for (let i = 0; i < 3; i++) {
      const a = i * 1.05 + 0.4;
      k.addRod(k.root, cx - Math.cos(a) * 0.14, cy + 0.05, cz - Math.sin(a) * 0.14, cx + Math.cos(a) * 0.14, cy + 0.17, cz + Math.sin(a) * 0.14, 0.035, C_WOODD);
    }
    const flames: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.075 - i * 0.012, 0.26 - i * 0.04, 6), k.mat(i === 0 ? '#f28a22' : i === 1 ? '#ffb63a' : '#ffe27a', 0.6, 0.7));
      f.position.set(cx + (i - 1) * 0.035, cy + 0.2 + i * 0.02, cz + (i % 2) * 0.03);
      f.castShadow = false;
      k.root.add(f);
      flames.push(f);
    }
    k.addGlow(cx, cy + 0.3, cz, 0.95, 0.45);
    k.ticks.push(({ t }) => {
      for (let i = 0; i < flames.length; i++) {
        const s = 0.82 + 0.28 * Math.sin(t * 9 + i * 2.1);
        flames[i].scale.set(1, s, 1);
        flames[i].rotation.y = t * 2.2 + i;
      }
    });
    // low benches + pots in the courtyard
    const benches: Array<[number, number, number, number]> = [[4.1, -2.3, 0.5, 0.1], [5.15, -2.55, 0.5, 0.1], [4.7, -2.95, 0.5, 0.1], [4.6, -1.95, 0.45, 0.08]];
    for (const [bx, bz, bl, br] of benches) k.addBox(k.root, bl, 0.09, 0.16, bx, heightAt(bx, bz) + 0.12, bz, C_WOODL, { ry: br });
    pot(4.0, cy, -2.72, 0.8, '#b6784a');
    pot(5.25, cy, -2.0, 0.7, '#a5673c');

    // white conical tent
    {
      const tx = 6.14, tz = -1.78, ty = heightAt(tx, tz);
      const g = new THREE.Group();
      g.position.set(tx, ty, tz);
      g.rotation.y = 0.4;
      k.root.add(g);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.72, 10, 1, true), k.mat('#f0ebdf', 0.88));
      cone.position.y = 0.42;
      cone.castShadow = true;
      g.add(cone);
      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.2, 10, 1, true), k.mat('#e2dccd', 0.9));
      cone2.position.y = 0.14;
      g.add(cone2);
      k.addCyl(g, 0.02, 0.025, 0.26, 5, 0, 0.88, 0, C_WOODD, { cast: false });
      // door flap
      k.addBox(g, 0.2, 0.32, 0.05, 0, 0.17, 0.34, '#6b5a45', { cast: false, rx: -0.32 });
      k.addRod(g, 0.4, 0.02, 0.5, 0.62, 0.06, 0.78, 0.012, '#8a7a62', false);
      k.addRod(g, -0.42, 0.02, 0.44, -0.66, 0.06, 0.7, 0.012, '#8a7a62', false);
    }
    // white open pavilion
    {
      const tx = 5.5, tz = -3.14, ty = heightAt(tx, tz);
      const g = new THREE.Group();
      g.position.set(tx, ty, tz);
      g.rotation.y = 0.15;
      k.root.add(g);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addCyl(g, 0.026, 0.03, 0.62, 5, sx * 0.42, 0.31, sz * 0.26, C_WOODD);
      k.addBox(g, 1.02, 0.035, 0.34, 0, 0.66, -0.13, '#efe9dc', { rx: 0.42, cast: false });
      k.addBox(g, 1.02, 0.035, 0.34, 0, 0.66, 0.13, '#e4ddcd', { rx: -0.42, cast: false });
      k.addBox(g, 1.0, 0.07, 0.03, 0, 0.58, 0.27, '#e4ddcd', { cast: false });
      k.addBox(g, 0.5, 0.05, 0.36, 0, 0.16, 0, C_WOODL);
      pot(0.36, 0, 0.12, 0.7, '#b6784a', g);
    }
    // stalls near the enclosure
    stall(4.02, -1.22, 0.35, '#b84a35', '#eadcc0', 0.64, 0.46, '#e8b84a');
    stall(4.84, -1.28, -0.1, '#e6d8bc', '#d9cfb8', 0.68, 0.48, '#b84a35');
    stall(5.3, 0.28, 0.6, '#b84a35', '#eadcc0', 0.62, 0.44, '#d9a03c');

    // sacks, crates, pots around the tents
    const sacks: Array<[number, number, number, string]> = [
      [5.86, -1.36, 0.75, '#d9c08a'], [6.02, -1.22, 0.62, '#c9b078'], [5.72, -1.16, 0.55, '#e0c894'],
      [6.6, -2.56, 0.72, '#c9b078'], [6.72, -2.4, 0.6, '#d9c08a'], [5.26, -3.42, 0.6, '#d9c08a'],
      [5.72, -0.72, 0.62, '#d0b680'], [4.2, -0.86, 0.6, '#d9c08a'],
    ];
    for (const [sx, sz, ss, sc] of sacks) {
      k.addRock(k.root, 0.14 * ss + 0.05, sx, heightAt(sx, sz) + 0.1 * ss, sz, sc, 1.15, 0.85, 1.0, sx * 2.3 + sz);
    }
    k.addBox(k.root, 0.34, 0.28, 0.32, 6.62, heightAt(6.62, -2.98) + 0.14, -2.98, C_WOODL, { ry: 0.3 });
    k.addBox(k.root, 0.36, 0.05, 0.34, 6.62, heightAt(6.62, -2.98) + 0.29, -2.98, C_WOOD, { ry: 0.3, cast: false });
    pot(5.48, heightAt(5.48, -2.64), -2.64, 1.0, '#b6784a');
    pot(5.66, heightAt(5.66, -2.5), -2.5, 0.8, '#a5673c');
    pot(3.98, heightAt(3.98, -1.74), -1.74, 0.85, '#b6784a');

    // camels
    const camel = (x: number, z: number, ry: number, s: number, saddle: string, load: string) => {
      const y = heightAt(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      g.scale.setScalar(s);
      k.root.add(g);
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), k.mat('#c99a5e', 0.86));
      body.position.set(0, 0.44, 0);
      body.scale.set(1.0, 0.86, 1.55);
      body.castShadow = true;
      g.add(body);
      const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.125, 0), k.mat('#bd8c4e', 0.86));
      hump.position.set(0, 0.6, -0.02);
      hump.castShadow = true;
      g.add(hump);
      k.addBox(g, 0.38, 0.1, 0.36, 0, 0.52, -0.02, saddle);
      k.addBox(g, 0.3, 0.12, 0.26, 0, 0.62, -0.02, load);
      k.addBox(g, 0.42, 0.035, 0.1, 0, 0.5, -0.02, '#f0e6cf', { cast: false });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addRod(g, sx * 0.1, 0.38, sz * 0.2, sx * 0.11, 0.0, sz * 0.21, 0.033, '#b8894f');
      k.addRod(g, 0, 0.48, 0.28, 0, 0.74, 0.42, 0.052, '#c99a5e');
      k.addBox(g, 0.12, 0.13, 0.21, 0, 0.78, 0.5, '#c99a5e');
      k.addBox(g, 0.09, 0.05, 0.06, 0, 0.85, 0.45, '#b8894f', { cast: false });
      k.addRod(g, 0, 0.46, -0.3, 0, 0.28, -0.36, 0.02, '#a87c46', false);
    };
    camel(5.24, 1.16, 0.75, 1.0, '#b84a35', '#d9c08a');
    camel(5.06, 2.36, 1.0, 0.96, '#3f7f8a', '#e0c894');
    camel(6.62, -0.16, 0.45, 1.0, '#b84a35', '#d9c08a');
    // hand carts
    const cart = (x: number, z: number, ry: number, s: number, boxC: string) => {
      const y = heightAt(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      g.scale.setScalar(s);
      k.root.add(g);
      k.addBox(g, 0.44, 0.06, 0.64, 0, 0.25, 0, C_WOODL);
      k.addBox(g, 0.38, 0.2, 0.52, 0, 0.38, 0, C_WOOD);
      k.addBox(g, 0.32, 0.12, 0.4, 0, 0.5, 0, boxC);
      for (const sx of [-1, 1]) {
        const wm = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10), k.mat(C_WOODD, 0.86));
        wm.rotation.z = Math.PI / 2;
        wm.position.set(sx * 0.27, 0.17, 0.06);
        wm.castShadow = true;
        g.add(wm);
      }
      k.addRod(g, 0.15, 0.26, 0.3, 0.15, 0.1, 0.8, 0.022, C_WOOD);
      k.addRod(g, -0.15, 0.26, 0.3, -0.15, 0.1, 0.8, 0.022, C_WOOD);
    };
    cart(6.14, 0.26, 0.85, 1.0, '#b84a35');
    cart(4.7, 3.44, 0.55, 0.92, '#e8b84a');

    // agave plants on the sand
    const agave = (x: number, z: number, s = 1) => {
      const y = heightAt(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(s);
      k.root.add(g);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        const rr = 0.2 + (i % 2) * 0.06;
        k.addRod(g, 0, 0, 0, Math.cos(a) * rr, 0.26 + (i % 3) * 0.04, Math.sin(a) * rr, 0.03, i % 2 ? '#5c8a4a' : '#4c7a3e', false);
      }
    };
    agave(6.38, -2.94, 1.0);
    agave(6.84, -1.05, 0.9);
    agave(5.22, -3.52, 0.8);
    agave(6.6, 0.92, 0.7);
  }

  // palms on the right dunes
  oasisPalm(3.14, heightAt(3.14, -4.18) - 0.03, -4.18, 0.68, -0.1);
  oasisPalm(4.94, heightAt(4.94, -4.42) - 0.03, -4.42, 0.76, 0.06);
  oasisPalm(5.48, heightAt(5.48, -4.42) - 0.03, -4.42, 0.68, 0.12);

  // shrubs on the hill terraces + a couple by the farm
  bush(-4.9, heightAt(-4.9, 1.7) + 0.02, 1.7, 0.7, '');
  bush(-3.0, heightAt(-3.0, 1.9) + 0.02, 1.9, 0.65, '#f0d070');
  bush(-5.1, heightAt(-5.1, 3.4) + 0.02, 3.4, 0.75, '');
  bush(-3.3, heightAt(-3.3, 5.5) + 0.02, 5.5, 0.8, '#e8a0b8');
  bush(-1.4, heightAt(-1.4, 6.2) + 0.02, 6.2, 0.7, '#f0d070');
  bush(-2.0, heightAt(-2.0, 4.3) + 0.02, 4.3, 0.7, '');

  // ------------------------------------------------------------------
  // roots under the cliff, floating rocks, clouds, waterfall foam
  // ------------------------------------------------------------------
  {
    const rootAngles = [160, 142, 124, 104, 46, 24, 8, -14, -34, -58];
    for (let i = 0; i < rootAngles.length; i++) {
      const th = (rootAngles[i] * Math.PI) / 180;
      const r = rOf(th) * 0.965;
      const x = Math.cos(th) * r, z = Math.sin(th) * r;
      const y0 = -0.5 - hash2D(i, 3.3) * 0.3;
      const len = 0.55 + hash2D(i, 5.1) * 0.55;
      const ox = Math.cos(th) * 0.12, oz = Math.sin(th) * 0.12;
      k.addRod(k.root, x, y0, z, x + ox, y0 - len, z + oz, 0.032, '#5c3e29');
      k.addRod(k.root, x + ox * 0.5, y0 - len * 0.5, z + oz * 0.5, x + ox * 0.5 - oz * 2.0, y0 - len * 0.85, z + oz * 0.5 + ox * 2.0, 0.02, '#5c3e29', false);
      k.addRod(k.root, x + ox * 0.8, y0 - len * 0.8, z + oz * 0.8, x + ox * 0.8 + oz * 1.7, y0 - len * 1.15, z + oz * 0.8 - ox * 1.7, 0.018, '#5c3e29', false);
      k.addRod(k.root, x + ox * 0.35, y0 - len * 0.35, z + oz * 0.35, x + ox * 0.35 + oz * 1.5, y0 - len * 0.5, z + oz * 0.35 - ox * 1.5, 0.016, '#5c3e29', false);
    }
  }
  // floating rock chips
  k.addRock(k.root, 0.24, -6.0, -2.05, 6.2, '#d9b48a', 1.2, 0.8, 1.0, 0.4);
  k.addRock(k.root, 0.18, 4.55, -2.55, 2.5, '#dcb88e', 1.1, 0.8, 1.0, 1.4);
  k.addRock(k.root, 0.16, 6.95, -2.3, -1.05, '#d4ae84', 1.2, 0.8, 1.0, 2.2);
  k.addRock(k.root, 0.14, -1.6, -3.1, 8.4, '#e6cfa8', 1.2, 0.8, 1.0, 0.9);
  // clouds
  cloudPuff(-5.3, -3.0, 7.15, 1.05, 1.1);
  cloudPuff(6.5, -2.35, -3.0, 0.9, 2.3);
  cloudPuff(7.05, -1.95, -0.95, 0.42, 3.7);
  cloudPuff(-6.15, -1.55, 6.55, 0.5, 4.4);
  // waterfall foam + mist at the front
  cloudPuff(1.18, -2.2, 6.48, 0.5, 5.1, '#f4f6f4');
  cloudPuff(1.72, -2.25, 6.12, 0.46, 5.9, '#f4f6f4');
  cloudPuff(1.42, -3.05, 6.75, 0.82, 6.6, '#f6f4ef');
  cloudPuff(0.85, -3.35, 6.15, 0.6, 7.2, '#f3f1ec');

  // small props: jars along the plaza edge, a few people in the market
  pot(-0.1, heightAt(-0.1, 2.42), 2.42, 1.0, '#b6784a');
  pot(0.12, heightAt(0.12, 2.5), 2.5, 0.8, '#a5673c');
  pot(2.72, heightAt(2.72, -0.62), -0.62, 0.9, '#b6784a');
  pot(-1.32, heightAt(-1.32, 1.5), 1.5, 0.85, '#a5673c');
  person(5.64, heightAt(5.64, 0.9) + 0.01, 0.9, '#e8dcc0', 0.6, 0.9);
  person(4.62, heightAt(4.62, -1.18) + 0.01, -1.18, '#c9a24a', -0.4, 0.9);
  person(6.34, heightAt(6.34, -0.62) + 0.01, -0.62, '#4f6f8a', 0.9, 0.88);
  person(-2.62, heightAt(-2.62, 5.72) + 0.01, 5.72, '#c24a3a', 0.4, 0.85);
  person(-2.42, heightAt(-2.42, 5.92) + 0.01, 5.92, '#3f6f9a', 1.2, 0.82);
}

export function DesertOasisCity({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: DesertOasisCityProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [19.54, 15.2, 21.72], target: [0, -0.5, 0], fov: 20, bg: '#f0e2c6' },
    buildOasisCity,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Desert Oasis City diorama" />;
}

export default DesertOasisCity;
