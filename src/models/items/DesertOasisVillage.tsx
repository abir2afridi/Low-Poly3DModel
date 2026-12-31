import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, useDiorama, hash2D,
  type DioramaProps, type Kit,
} from './dioramaKit';

export interface DesertOasisVillageProps extends DioramaProps {}

// ----------------------------------------------------------------------
// palette
// ----------------------------------------------------------------------
const C_SAND = '#e8b274';
const C_SANDL = '#f0c48c';
const C_SANDD = '#d09a5e';
const C_STONE = '#d59a62';
const C_STONE_L = '#e2b078';
const C_STONE_D = '#b97f4c';
const C_STONE_DD = '#9e6c40';
const C_DOME = '#e0c69e';
const C_DOMED = '#cfb388';
const C_WOOD = '#8a5a33';
const C_WOODD = '#5e3a1d';
const C_WOODL = '#b47a45';
const C_WATER_D = '#2f8d90';
const C_WATER_L = '#86cfc6';
const C_GREEN = '#5a8f42';
const C_DARK = '#3d2a1c';

type P3 = [number, number, number];

function buildDesertVillage(kRaw: Kit) {
  // colour grading: darken + saturate every base colour so the render matches the warm terracotta cover
  const GRADE_L = 0.85, GRADE_S = 1.1;
  const grade = (c: THREE.Color) => {
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, Math.min(1, hsl.s * GRADE_S), hsl.l * GRADE_L);
    return c;
  };
  const toneHex = (hex: string) => '#' + grade(new THREE.Color(hex)).getHexString();
  const tc = (color: string | number | THREE.Color | THREE.Material): string | number | THREE.Color | THREE.Material => {
    if (typeof color === 'string') return toneHex(color);
    if (typeof color === 'number') return grade(new THREE.Color(color)).getHex();
    return color;
  };
  const k: Kit = {
    ...kRaw,
    mat: (hex, rough, emissive) => kRaw.mat(typeof hex === 'string' ? toneHex(hex) : hex, rough, emissive),
    addBox: (parent, w, h, d, x, y, z, color, o) => kRaw.addBox(parent, w, h, d, x, y, z, tc(color), o),
    addCyl: (parent, rTop, rBot, h, seg, x, y, z, color, o) => kRaw.addCyl(parent, rTop, rBot, h, seg, x, y, z, tc(color), o),
    addRock: (parent, r, x, y, z, color, sx, sy, sz, ry) => kRaw.addRock(parent, r, x, y, z, tc(color), sx, sy, sz, ry),
    addRod: (parent, ax, ay, az, bx, by, bz, r, color, cast) => kRaw.addRod(parent, ax, ay, az, bx, by, bz, r, tc(color) as string, cast),
  };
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
  const col = (hex: string) => grade(new THREE.Color(hex));
  const vary = (base: THREE.Color, amt: number, seed: number) => {
    const c = base.clone();
    c.offsetHSL((seed - 0.5) * 0.01, (seed - 0.5) * amt * 0.35, (seed - 0.5) * amt);
    return c;
  };

  // ------------------------------------------------------------------
  // island outline: rounded rectangle (deep back terrace) with a bulge on the right side
  // ------------------------------------------------------------------
  const ISL_HX = 6.45, ISL_HZ = 6.8, ISL_CZ = -0.3, ISL_RC = 1.15;
  const rOf = (th: number) => {
    const c = Math.cos(th), s = Math.sin(th);
    const sdf = (r: number) => {
      const qx = Math.abs(r * c) - ISL_HX + ISL_RC;
      const qz = Math.abs(r * s - ISL_CZ) - ISL_HZ + ISL_RC;
      return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - ISL_RC;
    };
    let lo = 0, hi = 13;
    for (let i = 0; i < 26; i++) {
      const m = (lo + hi) / 2;
      if (sdf(m) < 0) lo = m; else hi = m;
    }
    let deg = (th * 180) / Math.PI;
    if (deg > 180) deg -= 360; else if (deg < -180) deg += 360;
    const b = Math.max(0, 1 - Math.abs(deg + 22) / 48);
    return lo + 0.6 * (b * b * (3 - 2 * b)) + 0.035 * Math.sin(th * 5 + 0.8) + 0.02 * Math.sin(th * 9 + 2.1);
  };
  const inIsland = (x: number, z: number, inset = 0) => Math.hypot(x, z) < rOf(Math.atan2(z, x)) - inset;

  const ell = (x: number, z: number, cx: number, cz: number, rx: number, rz: number, rot: number) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    const dx = x - cx, dz = z - cz;
    const u = (dx * c + dz * s) / rx, v = (-dx * s + dz * c) / rz;
    return Math.hypot(u, v) - 1;
  };
  const boxSDF = (x: number, z: number, cx: number, cz: number, hx: number, hz: number, r: number) => {
    const dx = Math.abs(x - cx) - hx + r, dz = Math.abs(z - cz) - hz + r;
    return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r;
  };

  // oasis pool: union of ellipses (center-right of the island)
  const poolSDF = (x: number, z: number) => Math.min(
    ell(x, z, 0.65, 2.45, 1.6, 2.4, 0.15),
    ell(x, z, 3.05, 2.15, 2.1, 2.0, 0.1),
    ell(x, z, 1.8, -0.85, 1.15, 1.6, 0.1),
    ell(x, z, 3.75, 0.45, 1.35, 1.4, 0.0),
    ell(x, z, 3.35, 4.05, 1.75, 1.2, 0.3),
  );
  // small upper pool on the ruins terrace + mid cascade pool
  const upSDF = (x: number, z: number) => ell(x, z, 0.9, -6.35, 0.52, 0.4, 0.15);
  const midSDF = (x: number, z: number) => ell(x, z, 1.15, -4.35, 0.46, 0.4, 0.2);

  // ------------------------------------------------------------------
  // terrain heights
  // ------------------------------------------------------------------
  const heightAt = (x: number, z: number): number => {
    let h = 0.02 + 0.025 * Math.sin(x * 1.1 + 0.5) * Math.cos(z * 1.3 + 0.4);
    // village shelf (left side, raised one step above the pool level)
    const vd = boxSDF(x, z, -4.05, 0.95, 2.35, 5.45, 0.5);
    h = Math.max(h, 0.45 * sm((0.3 - vd) / 0.3));
    // fortress plateau (back-left)
    const pd = boxSDF(x, z, -4.15, -5.55, 2.1, 1.0, 0.5);
    h = Math.max(h, 2.0 * sm((0.16 - pd) / 0.16));
    // rock steps descending from the plateau's right end toward the cascade
    const ps1 = boxSDF(x, z, -1.85, -5.35, 0.5, 0.6, 0.3);
    h = Math.max(h, 1.42 * sm((0.14 - ps1) / 0.14));
    const ps2 = boxSDF(x, z, -1.3, -5.0, 0.5, 0.55, 0.3);
    h = Math.max(h, 0.86 * sm((0.13 - ps2) / 0.13));
    // upper-right ruins terrace (arch 1 + upper pool)
    const ud = boxSDF(x, z, 1.4, -5.9, 2.2, 1.15, 0.5);
    h = Math.max(h, 1.85 * sm((0.15 - ud) / 0.15));
    // cascade ledge (mid pool)
    const cd = boxSDF(x, z, 1.25, -4.25, 0.85, 0.85, 0.35);
    h = Math.max(h, 1.02 * sm((0.13 - cd) / 0.13));
    // second cascade step
    const cd2 = boxSDF(x, z, 1.4, -3.0, 0.65, 0.5, 0.3);
    h = Math.max(h, 0.52 * sm((0.12 - cd2) / 0.12));
    // mid-right terrace (second ruin arch)
    const md = boxSDF(x, z, 5.05, -4.15, 1.5, 1.35, 0.6);
    h = Math.max(h, 1.15 * sm((0.15 - md) / 0.15));
    // lower-right terrace (cacti, stairs, bridge end)
    const ld = boxSDF(x, z, 5.95, -1.5, 1.55, 2.05, 0.7);
    h = Math.max(h, 0.6 * sm((0.15 - ld) / 0.15));
    // pools
    const su = upSDF(x, z);
    h = mix(h, 1.78, sm(-su / 0.14));
    const mm = midSDF(x, z);
    h = mix(h, 0.95, sm(-mm / 0.14));
    const p = poolSDF(x, z);
    h = mix(h, -0.5, sm(-p / 0.18));
    return h;
  };

  // ------------------------------------------------------------------
  // layered sandstone cliff skirt
  // ------------------------------------------------------------------
  {
    const N = 144;
    const depthTbl: Array<[number, number]> = [
      [-180, 2.3], [-135, 2.42], [-90, 2.48], [-45, 2.52], [-15, 2.56], [10, 2.56], [45, 2.6],
      [75, 2.56], [110, 2.52], [150, 2.46], [180, 2.34],
    ];
    // strata rows: t (0 = top, 1 = bottom), outward scale, colour; crevice rows are recessed and darker
    const rows: Array<{ t: number; s: number; c: THREE.Color; dark?: boolean }> = [
      { t: 0.0, s: 1.0, c: col('#e2ac70') },
      { t: 0.15, s: 1.03, c: col('#d79f64') },
      { t: 0.165, s: 0.98, c: col('#99623d'), dark: true },
      { t: 0.18, s: 1.0, c: col('#cb9057') },
      { t: 0.37, s: 1.028, c: col('#c0844c') },
      { t: 0.385, s: 0.98, c: col('#8f5834'), dark: true },
      { t: 0.4, s: 1.0, c: col('#b37742') },
      { t: 0.61, s: 1.02, c: col('#9c6539') },
      { t: 0.625, s: 0.985, c: col('#7e4d2f'), dark: true },
      { t: 0.64, s: 1.0, c: col('#915c37') },
      { t: 0.84, s: 1.0, c: col('#9a623a') },
      { t: 1.0, s: 0.985, c: col('#a06a44') },
    ];
    const pos: number[] = [];
    const cols: number[] = [];
    const ring: Array<Array<P3>> = [];
    for (let i = 0; i < N; i++) {
      const th = -Math.PI + (2 * Math.PI * i) / N;
      const deg = (th * 180) / Math.PI;
      const r = rOf(th);
      const bx = Math.cos(th) * r, bz = Math.sin(th) * r;
      const hTop = heightAt(bx * 0.992, bz * 0.992);
      const yBot = -curve(deg, depthTbl) + 0.05 * Math.sin(th * 3 + 1.0);
      const rr: Array<P3> = [];
      for (let j = 0; j < rows.length; j++) {
        const row = rows[j];
        const j1 = hash2D(i * 1.9 + 0.3, j * 2.7 + 1.1);
        const j2 = hash2D(i * 3.1 + 2.3, j * 1.3 + 0.5);
        const sc = row.s + (row.dark ? 0 : (j1 - 0.5) * 0.03);
        const y = mix(hTop, yBot, row.t) + (row.dark ? 0 : (j2 - 0.5) * 0.07);
        rr.push([bx * sc, y, bz * sc]);
      }
      ring.push(rr);
    }
    for (let i = 0; i < N; i++) {
      const i2 = (i + 1) % N;
      const seg = Math.floor((i / N) * 12);
      for (let j = 0; j < rows.length - 1; j++) {
        const a = ring[i][j], b = ring[i2][j], c = ring[i2][j + 1], d = ring[i][j + 1];
        const h1 = hash2D(i * 2.3 + seg, j * 1.7 + 0.8);
        const h2 = hash2D(i * 1.1 + 4.2, j * 3.1 + 2.6);
        const ca = vary(rows[j].c, 0.06, h1);
        const cb = vary(rows[j + 1].c, 0.06, h2);
        const cc = vary(rows[j].c, 0.06, h2);
        k.pushTri(pos, cols, a, b, c, ca);
        k.pushTri(pos, cols, a, c, d, cc.lerp(cb, 0.5));
      }
      const bc = vary(col('#9a6644'), 0.06, hash2D(i * 1.3, 9.1));
      k.pushTri(pos, cols, ring[i][rows.length - 1], [0, -2.55, 0], ring[i2][rows.length - 1], bc);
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
    const cRock = [col('#c08349'), col('#aa6c3a'), col('#cc8f55'), col('#9a5f2c')];
    const cWet = col('#bf8e5c');
    const pos: number[] = [];
    const cols: number[] = [];
    const STEP = 0.11;
    const R = 9.9;
    const N = Math.ceil((2 * R) / STEP);
    const gx = (i: number) => -R + i * STEP;
    const triColor = (x: number, z: number, h: number, slope: number, j: number): THREE.Color => {
      const p = poolSDF(x, z);
      if (p < 0.03) return cWet.clone();
      if (p < 0.26) return cWet.clone().lerp(cSandA, 0.45);
      const rockAmt = Math.max(sm((slope - 0.5) / 0.32), sm((h - 1.3) / 0.2) * sm((slope - 0.28) / 0.25));
      if (rockAmt > 0.03) {
        const band = Math.floor((h * 2.6 + Math.sin(x * 1.4 + z * 0.8) * 0.25) % 4);
        const rc = cRock[(band + 4) % 4].clone();
        rc.multiplyScalar(1 - sm((slope - 0.9) / 1.6) * 0.32);
        return vary(rc, 0.08, j).lerp(vary(cSandB.clone(), 0.08, j), 1 - rockAmt);
      }
      // patchy packed sand: warm light patches + darker drift bands
      const pat = 0.5 + 0.5 * Math.sin(x * 1.55 + 0.4) * Math.cos(z * 1.35 + 1.1) + (j - 0.5) * 0.5;
      let base = cSandC.clone().lerp(cSandA, clamp(pat * 1.25, 0, 1));
      base.lerp(cSandB, clamp((pat - 0.55) * 1.6, 0, 1) * 0.8);
      if (h > 0.35) base.lerp(cSandC, 0.3);
      return vary(base, 0.05, j);
    };
    for (let iz = 0; iz < N; iz++) {
      for (let ix = 0; ix < N; ix++) {
        const x0 = gx(ix), x1 = x0 + STEP;
        const z0 = gx(iz), z1 = z0 + STEP;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (!inIsland(cx, cz, 0.06)) continue;
        if (poolSDF(cx, cz) < -0.04 || upSDF(cx, cz) < -0.04 || midSDF(cx, cz) < -0.04) continue;
        const h00 = heightAt(x0, z0), h10 = heightAt(x1, z0), h11 = heightAt(x1, z1), h01 = heightAt(x0, z1);
        const hc = (h00 + h10 + h11 + h01) / 4;
        const slope = Math.max(Math.abs(h10 - h00), Math.abs(h11 - h10), Math.abs(h01 - h00), Math.abs(h11 - h01)) / STEP;
        const j = hash2D(ix * 1.7 + 0.3, iz * 2.1 + 1.4);
        const cc = triColor(cx, cz, hc, slope, j);
        k.pushQuadUp(pos, cols, [x0, h00, z0], [x1, h10, z0], [x1, h11, z1], [x0, h01, z1], cc);
      }
    }
    const top = new THREE.Mesh(k.finishGeo(pos, cols), k.vcMat);
    top.receiveShadow = true;
    top.castShadow = true;
    k.root.add(top);
  }

  // ------------------------------------------------------------------
  // water
  // ------------------------------------------------------------------
  const waterMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.5, flatShading: true,
    emissive: new THREE.Color('#1b4a44'), emissiveIntensity: 0.06,
  });
  const fallMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.3, flatShading: true, side: THREE.DoubleSide,
    transparent: true, opacity: 0.96, emissive: new THREE.Color('#7aa8a4'), emissiveIntensity: 0.22,
  });
  {
    // main pool surface
    const pos: number[] = [];
    const cols: number[] = [];
    const cDeep = col('#406a61');
    const cMid = col('#60897a');
    const cShal = col('#94b5a0');
    const STEP = 0.09;
    const x0 = -1.2, x1 = 5.6, z0 = -2.4, z1 = 5.6;
    const nx = Math.ceil((x1 - x0) / STEP), nz = Math.ceil((z1 - z0) / STEP);
    const WY = 0.05;
    const wcol = (x: number, z: number, j: number) => {
      const d = -poolSDF(x, z);
      const c = cDeep.clone().lerp(cMid, sm(d / 0.45)).lerp(cShal, sm((d - 0.6) / 0.85) * 0.7);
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
    // light ripple streaks on the pool
    for (let i = 0; i < 14; i++) {
      const rx = 0.4 + hash2D(i, 1.3) * 3.6, rz = 0.4 + hash2D(i, 4.7) * 3.8;
      if (poolSDF(rx, rz) > -0.22) continue;
      const len = 0.3 + hash2D(i, 7.1) * 0.45;
      k.pushQuadUp(pos, cols, [rx - len, WY + 0.006, rz - 0.03], [rx + len, WY + 0.006, rz - 0.03], [rx + len, WY + 0.006, rz + 0.03], [rx - len, WY + 0.006, rz + 0.03], col('#b3d0c4').lerp(cMid, 0.5));
    }
    const pool = new THREE.Mesh(k.finishGeo(pos, cols), waterMat);
    pool.receiveShadow = true;
    k.root.add(pool);

    // upper pool + mid cascade pool
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 14), k.mat('#7fb0a2', 0.3, 0.16));
    up.scale.set(1.04, 1, 0.8);
    up.position.set(0.9, 1.84, -6.35);
    k.root.add(up);
    const mp = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 12), k.mat('#82b4a4', 0.3, 0.16));
    mp.scale.set(1.05, 1, 0.85);
    mp.position.set(1.15, 1.0, -4.35);
    k.root.add(mp);
  }
  // waterfall ribbon helper: falls from (x,yTop,z) down h, drifting (dx,dz) toward the landing
  const waterfall = (x: number, yTop: number, z: number, w: number, h: number, dx: number, dz: number) => {
    const pos: number[] = [];
    const cols: number[] = [];
    const N = 8;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N;
      const ya = yTop - t0 * h, yb = yTop - t1 * h;
      const oa = Math.pow(t0, 1.35), ob = Math.pow(t1, 1.35);
      const xa = x + dx * oa, za = z + dz * oa, xb = x + dx * ob, zb = z + dz * ob;
      const wa = w * (0.9 + t0 * 0.35), wb = w * (0.9 + t1 * 0.35);
      const cc = i % 2 ? col('#eef7f5') : col('#b6dcd6');
      k.pushQuadUp(pos, cols, [xa - wa, ya, za], [xa + wa, ya, za], [xb + wb, yb, zb], [xb - wb, yb, zb], cc);
    }
    const m = new THREE.Mesh(k.finishGeo(pos, cols), fallMat);
    k.root.add(m);
  };
  // stream channels on the terrace tops + falls at each terrace edge
  const stream = (x1: number, z1: number, x2: number, z2: number, y: number, w: number) => {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    k.addBox(k.root, w, 0.03, len + 0.04, (x1 + x2) / 2, y, (z1 + z2) / 2, '#7fb3a8', { ry: Math.atan2(dx, dz), cast: false });
  };
  stream(0.92, -5.95, 0.99, -4.78, 1.86, 0.4);
  waterfall(1.0, 1.86, -4.76, 0.34, 0.86, 0.04, 0.22);
  stream(1.16, -3.95, 1.26, -3.44, 1.0, 0.36);
  waterfall(1.27, 1.0, -3.42, 0.32, 0.5, 0.03, 0.16);
  stream(1.3, -3.32, 1.38, -2.56, 0.53, 0.34);
  waterfall(1.42, 0.53, -2.5, 0.34, 0.5, 0.05, 0.28);
  // foam blobs where the falls land
  const foam = (x: number, y: number, z: number, r: number) => {
    for (let i = 0; i < 3; i++) {
      k.addRock(k.root, r * (0.8 + i * 0.14), x + (i - 1) * r * 1.2, y, z + (i % 2) * r * 0.5, i % 2 ? '#f4fbfa' : '#d6eeea', 1.35, 0.5, 1.1, i * 1.7 + x);
    }
  };
  foam(1.04, 1.0, -4.58, 0.22);
  foam(1.3, 0.53, -3.28, 0.2);
  foam(1.48, 0.09, -2.24, 0.26);

  // ------------------------------------------------------------------
  // prop helpers
  // ------------------------------------------------------------------
  const win = (parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, face: 'x' | 'z', sign = 1, sill = true, color = '#4a3324') => {
    if (face === 'z') {
      k.addBox(parent, w, h, 0.03, x, y, z + sign * 0.012, color, { cast: false });
      if (sill) k.addBox(parent, w + 0.05, 0.03, 0.05, x, y - h / 2 - 0.01, z + sign * 0.02, '#f6e0b8', { cast: false });
    } else {
      k.addBox(parent, 0.03, h, w, x + sign * 0.012, y, z, color, { cast: false });
      if (sill) k.addBox(parent, 0.05, 0.03, w + 0.05, x + sign * 0.02, y - h / 2 - 0.01, z, '#f6e0b8', { cast: false });
    }
  };
  const doorway = (parent: THREE.Object3D, x: number, yBase: number, z: number, w: number, h: number, face: 'x' | 'z', sign = 1, color = '#46301f') => {
    if (face === 'z') {
      k.addBox(parent, w, h, 0.04, x, yBase + h / 2, z + sign * 0.012, color, { cast: false });
      k.addCyl(parent, w / 2, w / 2, 0.04, 10, x, yBase + h, z + sign * 0.012, color, { cast: false, rx: Math.PI / 2 });
    } else {
      k.addBox(parent, 0.04, h, w, x + sign * 0.012, yBase + h / 2, z, color, { cast: false });
      k.addCyl(parent, w / 2, w / 2, 0.04, 10, x + sign * 0.012, yBase + h, z, color, { cast: false, rz: Math.PI / 2 });
    }
  };
  const archRing = (parent: THREE.Object3D, r: number, tube: number, color: string, x: number, y: number, z: number, face: 'x' | 'z', sign = 1, mat: THREE.Material | null = null) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 4, 10, Math.PI), mat ?? k.mat(color, 0.9));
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
      k.addBox(parent, (w / nx) * 0.52, 0.08, 0.065, x, y + 0.04, d / 2 - 0.032, color);
      k.addBox(parent, (w / nx) * 0.52, 0.08, 0.065, x, y + 0.04, -d / 2 + 0.032, color);
    }
    for (let i = 0; i < nz; i++) {
      const z = -d / 2 + (i + 0.5) * (d / nz);
      k.addBox(parent, 0.065, 0.08, (d / nz) * 0.52, w / 2 - 0.032, y + 0.04, z, color);
      k.addBox(parent, 0.065, 0.08, (d / nz) * 0.52, -w / 2 + 0.032, y + 0.04, z, color);
    }
  };
  const pegs = (parent: THREE.Object3D, w: number, h: number, d: number, y: number, color = C_WOODD) => {
    // protruding wooden roof beams (classic adobe detail)
    for (const sz of [-1, 1]) for (let i = 0; i < Math.max(2, Math.round(w / 0.42)); i++) {
      const x = -w / 2 + (i + 0.5) * (w / Math.max(2, Math.round(w / 0.42)));
      k.addBox(parent, 0.05, 0.05, 0.16, x, y, sz * (d / 2 + 0.05), color, { cast: false });
    }
    for (const sx of [-1, 1]) for (let i = 0; i < Math.max(2, Math.round(d / 0.42)); i++) {
      const z = -d / 2 + (i + 0.5) * (d / Math.max(2, Math.round(d / 0.42)));
      k.addBox(parent, 0.16, 0.05, 0.05, sx * (w / 2 + 0.05), y, z, color, { cast: false });
    }
  };
  const building = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, yBase: number, z: number, color: string, opts: { parapet?: boolean; top?: string; plain?: boolean; ry?: number } = {}) => {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    g.rotation.y = opts.ry ?? 0;
    parent.add(g);
    k.addBox(g, w, h, d, 0, h / 2, 0, color);
    if (!opts.plain) k.addBox(g, w + 0.06, 0.06, d + 0.06, 0, h + 0.01, 0, opts.top ?? C_STONE_L, { cast: false });
    if (opts.parapet) crenel(g, w + 0.04, d + 0.04, h + 0.04, opts.top ?? C_STONE_L, Math.max(2, Math.round(w / 0.2)), Math.max(2, Math.round(d / 0.2)));
    return g;
  };
  const dome = (parent: THREE.Object3D, r: number, x: number, y: number, z: number, color = C_DOME, drumH = 0.12) => {
    k.addCyl(parent, r * 1.04, r * 1.08, drumH, 12, x, y + drumH / 2, z, C_DOMED);
    const nWin = Math.max(4, Math.round(r * 13));
    for (let i = 0; i < nWin; i++) {
      const a = (i / nWin) * Math.PI * 2 + 0.2;
      const wx = x + Math.sin(a) * r * 1.04, wz = z + Math.cos(a) * r * 1.04;
      k.addBox(parent, r * 0.22, drumH * 0.5, 0.03, wx, y + drumH * 0.5, wz, '#4a3324', { ry: a, cast: false });
    }
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), k.mat(color, 0.82));
    m.position.set(x, y + drumH + 0.02, z);
    m.scale.y = 0.94;
    m.castShadow = true;
    parent.add(m);
    k.addCyl(parent, 0.014, 0.026, 0.09, 5, x, y + drumH + 0.02 + r * 0.94 + 0.03, z, '#c9a25e');
  };
  const awning = (parent: THREE.Object3D, w: number, d: number, x: number, y: number, z: number, ry: number, colA: string, colB: string, slope = 0.26, postH = 0.42, stripes = 5) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    parent.add(g);
    const n = Math.max(4, stripes);
    const sw = w / n;
    for (let i = 0; i < n; i++) {
      k.addBox(g, sw * 1.02, 0.035, d, -w / 2 + (i + 0.5) * sw, 0, 0, i % 2 ? colA : colB, { rx: slope, cast: false });
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const topY = sz * d / 2 * Math.tan(slope) * -1;
        k.addBox(g, 0.035, postH, 0.035, sx * (w / 2 - 0.04), topY - postH / 2 + 0.02, sz * (d / 2 - 0.04), C_WOODD, { cast: false });
      }
    }
    return g;
  };
  const person = (x: number, y: number, z: number, robe: string, ry = 0, s = 0.9, hat = '#eadfc6') => {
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
  const oasisPalm = (x: number, y: number, z: number, scale = 1, lean = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    g.rotation.z = lean;
    k.root.add(g);
    for (let i = 0; i < 5; i++) {
      k.addCyl(g, 0.08 - i * 0.008, 0.1 - i * 0.008, 0.5, 6, Math.sin(i * 0.4) * 0.05, 0.25 + i * 0.46, 0, i % 2 ? '#94673c' : '#835a34');
    }
    const topY = 2.42;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const frond = new THREE.Group();
      frond.position.set(0, topY, 0);
      frond.rotation.y = a;
      frond.rotation.x = i % 2 ? 0.16 : -0.1;
      g.add(frond);
      const pos: number[] = [];
      const cols: number[] = [];
      const c = col(i % 2 ? '#587a44' : '#74905a');
      const c2 = col(i % 2 ? '#48663a' : '#638050');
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
  const bush = (x: number, y: number, z: number, s = 1, flower = '') => {
    k.addRock(k.root, 0.19 * s, x, y + 0.11 * s, z, '#5f7d48', 1.2, 0.8, 1.1, x * 2.1);
    k.addRock(k.root, 0.13 * s, x + 0.15 * s, y + 0.09 * s, z + 0.1 * s, '#78925a', 1.1, 0.8, 1.0, z * 1.3);
    if (flower) for (let i = 0; i < 3; i++) k.addRock(k.root, 0.04 * s, x + (hash2D(i, x) - 0.5) * 0.3 * s, y + 0.22 * s, z + (hash2D(i + 3, z) - 0.5) * 0.3 * s, flower, 1, 1, 1, i);
  };
  const lily = (x: number, y: number, z: number, s = 1, flower = '') => {
    k.addCyl(k.root, 0.12 * s, 0.12 * s, 0.012, 8, x, y, z, '#5f8850', { cast: false });
    if (flower) k.addCyl(k.root, 0.05 * s, 0.02 * s, 0.055, 6, x, y + 0.035, z, flower, { cast: false });
  };
  const reeds = (x: number, y: number, z: number, s = 1, n = 6) => {
    for (let i = 0; i < n; i++) {
      const a = hash2D(i * 1.7, x) * 6.28, r = hash2D(i * 2.3, z) * 0.17 * s;
      const h = (0.28 + hash2D(i, x + z) * 0.32) * s;
      k.addRod(k.root, x + Math.cos(a) * r, y, z + Math.sin(a) * r,
        x + Math.cos(a) * r + (hash2D(i, 7) - 0.5) * 0.12, y + h, z + Math.sin(a) * r + (hash2D(i, 9) - 0.5) * 0.12, 0.013, i % 3 ? '#70864e' : '#8a9a5e', false);
    }
  };
  const pot = (x: number, y: number, z: number, s = 1, c = '#b6784a', parent: THREE.Object3D = k.root) => {
    k.addCyl(parent, 0.07 * s, 0.1 * s, 0.16 * s, 7, x, y + 0.08 * s, z, c, { cast: false });
    k.addCyl(parent, 0.085 * s, 0.05 * s, 0.06 * s, 7, x, y + 0.18 * s, z, c, { cast: false });
  };
  const jar = (x: number, y: number, z: number, s = 1, c = '#c98a52') => {
    k.addCyl(k.root, 0.09 * s, 0.12 * s, 0.2 * s, 7, x, y + 0.1 * s, z, c, { cast: false });
    k.addCyl(k.root, 0.11 * s, 0.07 * s, 0.07 * s, 7, x, y + 0.235 * s, z, c, { cast: false });
  };
  const crate = (x: number, y: number, z: number, s = 1, ry = 0, c = C_WOODL) => {
    k.addBox(k.root, 0.26 * s, 0.24 * s, 0.24 * s, x, y + 0.12 * s, z, c, { ry });
    k.addBox(k.root, 0.28 * s, 0.04 * s, 0.26 * s, x, y + 0.25 * s, z, C_WOOD, { ry, cast: false });
  };
  const fenceRun = (x1: number, z1: number, x2: number, z2: number, y1: number, y2: number, h = 0.34, posts = 0) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = posts || Math.max(2, Math.round(len / 0.38));
    const ry = Math.atan2(x2 - x1, z2 - z1);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const px = mix(x1, x2, t), pz = mix(z1, z2, t), py = mix(y1, y2, t);
      k.addBox(k.root, 0.05, h + 0.06, 0.05, px, py + (h + 0.06) / 2, pz, C_WOOD);
    }
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, my = (y1 + y2) / 2;
    for (const yy of [0.14, 0.27]) {
      k.addRod(k.root, x1, y1 + yy, z1, x2, y2 + yy, z2, 0.02, C_WOODL, false);
    }
    return { mx, mz, my, ry, len };
  };
  // ------------------------------------------------------------------
  // fortress keep on the back plateau (y = 2.0)
  // ------------------------------------------------------------------
  {
    const fy = 2.0;
    const g = new THREE.Group();
    g.position.set(-4.4, fy, -5.5);
    g.rotation.y = 0.12;
    k.root.add(g);
    // lower main block (broad base with door, rug and beam ends)
    const A = building(g, 3.0, 1.3, 1.7, 0, 0, 0, C_STONE, { top: '#e9be8c' });
    for (const lx of [0.02, 0.42, 0.82]) win(A, lx, 0.66, 0.85, 0.12, 0.22, 'z', 1);
    doorway(A, 0.42, 0.0, 0.85, 0.26, 0.48, 'z', 1);
    archRing(A, 0.14, 0.038, '#f0d2a2', 0.42, 0.48, 0.87, 'z', 1);
    for (const lz of [-0.5, 0.0, 0.45]) win(A, 1.5, 0.66, lz, 0.12, 0.22, 'x', 1);
    pegs(A, 3.0, 1.3, 1.7, 1.2, '#7a5232');
    // hanging striped rug on the lower front wall (left side)
    k.addBox(A, 0.4, 0.5, 0.03, -1.12, 0.92, 0.865, '#c8583e', { cast: false });
    k.addBox(A, 0.27, 0.36, 0.035, -1.12, 0.92, 0.865, '#f0dcb4', { cast: false });
    // left wing with wooden balcony, flags and rug
    const L = building(g, 0.95, 1.15, 1.35, -1.05, 1.3, 0.0, C_STONE_L, { top: '#f0d2a2' });
    win(L, -0.18, 0.55, 0.68, 0.11, 0.2, 'z', 1);
    win(L, 0.2, 0.55, 0.68, 0.11, 0.2, 'z', 1);
    k.addBox(L, 1.0, 0.05, 0.26, 0, 0.03, 0.78, C_WOODL, { cast: false });
    for (const lx of [-0.45, 0, 0.45]) k.addBox(L, 0.04, 0.3, 0.04, lx, 0.19, 0.89, C_WOODD, { cast: false });
    k.addBox(L, 0.98, 0.04, 0.04, 0, 0.33, 0.89, C_WOODD, { cast: false });
    const flagCols = ['#c9583f', '#e8b84a', '#4f8a8f', '#f0e2c4'];
    for (let i = 0; i < 4; i++) {
      k.addBox(L, 0.14, 0.22, 0.02, -0.34 + i * 0.16, 0.86, 0.7, flagCols[i], { cast: false });
    }
    k.addBox(L, 0.68, 0.025, 0.025, -0.1, 0.99, 0.7, C_WOODD, { cast: false });
    k.addBox(L, 0.34, 0.36, 0.03, -0.16, 0.3, 0.69, '#b04a38', { cast: false });
    k.addBox(L, 0.22, 0.26, 0.035, -0.16, 0.3, 0.69, '#f0dcb4', { cast: false });
    // central upper block
    const B = building(g, 1.5, 1.15, 1.35, -0.1, 1.3, -0.1, C_STONE_L, { parapet: true, top: '#f0d2a2' });
    doorway(B, -0.2, 0.0, 0.675, 0.24, 0.46, 'z', 1);
    archRing(B, 0.13, 0.035, '#f6dcb0', -0.2, 0.46, 0.695, 'z', 1);
    win(B, 0.36, 0.6, 0.675, 0.12, 0.2, 'z', 1);
    for (const lz of [-0.34, 0.24]) win(B, 0.75, 0.62, lz, 0.12, 0.2, 'x', 1);
    pegs(B, 1.5, 1.15, 1.35, 1.06);
    // top block with crenellated parapet
    const C = building(g, 1.15, 1.1, 1.1, -0.15, 2.45, -0.1, C_STONE, { parapet: true, top: '#f0d2a2' });
    doorway(C, -0.18, 0.0, 0.55, 0.22, 0.4, 'z', 1);
    archRing(C, 0.12, 0.032, '#f6dcb0', -0.18, 0.4, 0.57, 'z', 1);
    win(C, 0.3, 0.62, 0.55, 0.11, 0.2, 'z', 1);
    win(C, 0.58, 0.62, 0.0, 0.11, 0.2, 'x', 1);
    pegs(C, 1.15, 1.1, 1.1, 1.0);
    // rooftop pergola on the top block
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addBox(C, 0.04, 0.3, 0.04, sx * 0.3, 1.1 + 0.15, sz * 0.3, C_WOODD, { cast: false });
    for (const sz of [-0.3, 0.0, 0.3]) k.addBox(C, 0.68, 0.04, 0.045, 0, 1.1 + 0.3, sz, C_WOOD, { cast: false });
    k.addBox(C, 0.64, 0.025, 0.6, 0, 1.1 + 0.32, 0, '#d9905a', { rx: 0.05, cast: false });
    // right wing with the cloth pergola
    const R = building(g, 0.8, 1.1, 1.3, 0.98, 1.3, 0.05, C_STONE_L, { top: '#f0d2a2' });
    win(R, 0.1, 0.58, 0.65, 0.11, 0.2, 'z', 1);
    win(R, 0.4, 0.6, 0.22, 0.11, 0.2, 'x', 1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addBox(R, 0.045, 0.52, 0.045, sx * 0.3, 1.1 + 0.26, sz * 0.5, C_WOODD, { cast: false });
    for (const sx of [-0.3, 0.0, 0.3]) k.addBox(R, 0.045, 0.045, 1.16, sx, 1.1 + 0.52, 0, C_WOOD, { cast: false });
    k.addBox(R, 0.72, 0.03, 1.14, 0, 1.1 + 0.55, 0, '#d9905a', { rx: 0.07, cast: false });
    // right-front annex with the blue door and small balcony
    const AN = building(g, 0.55, 1.05, 0.6, 1.7, 0, 0.45, C_STONE_L, { top: '#f0d2a2' });
    doorway(AN, 0, 0.36, 0.3, 0.19, 0.36, 'z', 1, '#3f7f96');
    win(AN, 0.09, 0.78, 0.3, 0.1, 0.16, 'z', 1);
    k.addBox(AN, 0.6, 0.04, 0.24, 0, 0.72, 0.4, C_WOODL, { cast: false });
    for (const lx of [-0.26, 0.26]) k.addBox(AN, 0.035, 0.28, 0.035, lx, 0.86, 0.49, C_WOODD, { cast: false });
    k.addBox(AN, 0.56, 0.035, 0.035, 0, 1.0, 0.49, C_WOODD, { cast: false });
    // ladders on the front
    const ladder = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, w = 0.3) => {
      const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
      const len = Math.hypot(dx, dy, dz);
      for (const s of [-1, 1]) k.addRod(g, x1 - dz / len * s * w / 2, y1, z1 + dx / len * s * w / 2, x2 - dz / len * s * w / 2, y2, z2 + dx / len * s * w / 2, 0.028, C_WOOD);
      for (let i = 1; i < 8; i++) {
        const t = i / 8;
        k.addBox(g, w, 0.035, 0.05, mix(x1, x2, t), mix(y1, y2, t), mix(z1, z2, t), C_WOODL, { cast: false });
      }
    };
    ladder(0.42, 0.05, 1.12, 0.22, 1.5, 0.84);
    ladder(-0.42, 0.05, 1.12, -0.62, 1.5, 0.9);
    ladder(-0.9, 0.05, 1.12, -1.05, 1.36, 0.94);
    // small pot on the lower roof
    pot(1.15, 1.36, 0.55, 0.7, '#b6784a', g);
    pot(-0.62, 1.36, 0.6, 0.65, '#a5673c', g);
  }

  // white tent on the plateau (right of the keep)
  {
    const tx = -2.62, tz = -5.32, ty = 2.0;
    const g = new THREE.Group();
    g.position.set(tx, ty, tz);
    g.rotation.y = -0.35;
    k.root.add(g);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.74, 9, 1, true), k.mat('#e3d3b2', 0.88));
    cone.position.y = 0.4;
    cone.castShadow = true;
    g.add(cone);
    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.2, 9, 1, true), k.mat('#d4c29e', 0.9));
    cone2.position.y = 0.12;
    g.add(cone2);
    k.addCyl(g, 0.02, 0.024, 0.3, 5, 0, 0.9, 0, C_WOODD, { cast: false });
    k.addBox(g, 0.2, 0.34, 0.05, 0, 0.17, 0.34, '#6b5a45', { cast: false, rx: -0.3 });
  }

  // fences + ladder on the plateau
  fenceRun(-5.9, -4.64, -4.6, -4.62, 2.0, 2.0, 0.32);
  fenceRun(-3.15, -4.66, -2.15, -4.68, 2.0, 2.0, 0.32);
  fenceRun(-2.15, -4.68, -2.08, -5.8, 2.0, 2.0, 0.32);
  {
    // plank bridge over the upper stream, right of the keep
    const g = new THREE.Group();
    k.root.add(g);
    const by = 1.95, bz = -5.42;
    for (let i = 0; i < 6; i++) k.addBox(g, 0.2, 0.035, 0.56, 0.42 + i * 0.205, by + (i % 2 ? 0.008 : 0), bz, i % 2 ? C_WOODL : C_WOOD, { cast: false });
    for (const s of [-1, 1]) {
      k.addRod(g, 0.36, by - 0.1, bz + s * 0.3, 1.66, by - 0.1, bz + s * 0.3, 0.03, C_WOOD);
      for (const px of [0.38, 1.62]) k.addBox(g, 0.045, 0.34, 0.045, px, by + 0.12, bz + s * 0.3, C_WOODD, { cast: false });
      k.addRod(g, 0.38, by + 0.28, bz + s * 0.3, 1.62, by + 0.28, bz + s * 0.3, 0.02, C_WOODD);
    }
  }
  {
    // ladder from the village shelf up to the plateau's left-front corner
    const g = new THREE.Group();
    k.root.add(g);
    const x1 = -5.72, z1 = -3.98, y1 = 0.45, x2 = -5.66, z2 = -4.62, y2 = 2.08, w = 0.28;
    for (const s of [-1, 1]) k.addRod(g, x1 + s * w / 2, y1, z1, x2 + s * w / 2, y2, z2, 0.028, C_WOOD);
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      k.addBox(g, w, 0.035, 0.05, mix(x1, x2, t), mix(y1, y2, t), mix(z1, z2, t), C_WOODL, { cast: false });
    }
  }

  // ------------------------------------------------------------------
  // village houses on the left shelf (y = 0.45)
  // ------------------------------------------------------------------
  const vy = 0.45;
  {
    // H1: front-left two-storey house with a dome
    {
      const g = new THREE.Group();
      g.position.set(-3.85, vy, 4.55);
      g.rotation.y = 0.1;
      k.root.add(g);
      const h1 = building(g, 1.6, 1.1, 1.45, 0, 0, 0, C_STONE, { top: '#ecc08e' });
      doorway(h1, -0.42, 0.0, 0.73, 0.26, 0.44, 'z', 1);
      archRing(h1, 0.14, 0.035, '#f4d8ac', -0.42, 0.44, 0.75, 'z', 1);
      for (const lx of [0.05, 0.5]) win(h1, lx, 0.55, 0.73, 0.12, 0.2, 'z', 1);
      for (const lz of [-0.35, 0.15]) win(h1, 0.8, 0.58, lz, 0.12, 0.2, 'x', 1);
      pegs(h1, 1.6, 1.1, 1.45, 1.0);
      const up1 = building(h1, 1.1, 0.66, 1.0, -0.2, 1.1, -0.12, C_STONE_L, { top: '#f2d6a8' });
      doorway(up1, 0.1, 0.0, 0.5, 0.2, 0.34, 'z', 1);
      archRing(up1, 0.1, 0.03, '#f8e0b4', 0.1, 0.34, 0.52, 'z', 1);
      win(up1, -0.34, 0.4, 0.5, 0.1, 0.16, 'z', 1);
      dome(up1, 0.36, 0.08, 0.66, -0.08, C_DOME, 0.12);
      // railing on the lower roof
      for (const lx of [0.5, 0.78]) k.addBox(h1, 0.04, 0.26, 0.04, lx, 1.24, 0.68, C_WOODD, { cast: false });
      k.addBox(h1, 0.34, 0.035, 0.035, 0.64, 1.34, 0.68, C_WOODD, { cast: false });
      // striped awning on the right side
      awning(h1, 0.72, 0.5, 0.45, 0.92, 0.95, -0.1, '#d2703f', '#f2e2c4', 0.3, 0.5, 5);
    }
    // H2: middle house with orange/cream awning and arch
    {
      const g = new THREE.Group();
      g.position.set(-3.3, vy, 2.75);
      g.rotation.y = -0.06;
      k.root.add(g);
      const h2 = building(g, 1.5, 1.05, 1.3, 0, 0, 0, C_STONE_L, { top: '#f0d2a2' });
      doorway(h2, 0.3, 0.0, 0.65, 0.24, 0.42, 'z', 1);
      archRing(h2, 0.13, 0.035, '#f6dcb0', 0.3, 0.42, 0.67, 'z', 1);
      for (const lx of [-0.4, -0.05]) win(h2, lx, 0.55, 0.65, 0.11, 0.18, 'z', 1);
      for (const lz of [-0.3, 0.2]) win(h2, 0.75, 0.56, lz, 0.11, 0.18, 'x', 1);
      pegs(h2, 1.5, 1.05, 1.3, 0.96);
      awning(h2, 0.9, 0.56, -0.32, 0.9, 0.88, 0.08, '#d06a3c', '#f2e2c4', 0.3, 0.5, 6);
      k.addBox(h2, 0.62, 0.24, 0.26, -0.32, 0.12, 0.86, C_WOODL);
      pot(-0.62, 0, 0.95, 0.8, '#b6784a', g);
      pot(-0.48, 0, 1.02, 0.65, '#a5673c', g);
    }
    // H3: taller back house with the big dome
    {
      const g = new THREE.Group();
      g.position.set(-4.55, vy, 1.05);
      g.rotation.y = 0.18;
      k.root.add(g);
      const h3 = building(g, 1.65, 1.2, 1.4, 0, 0, 0, C_STONE, { top: '#ecc08e' });
      doorway(h3, 0.25, 0.0, 0.7, 0.26, 0.44, 'z', 1);
      archRing(h3, 0.14, 0.035, '#f4d8ac', 0.25, 0.44, 0.72, 'z', 1);
      for (const lx of [-0.45, -0.1]) win(h3, lx, 0.6, 0.7, 0.11, 0.18, 'z', 1);
      win(h3, 0.82, 0.6, 0.1, 0.11, 0.18, 'x', 1);
      pegs(h3, 1.65, 1.2, 1.4, 1.1);
      const up3 = building(h3, 1.15, 0.72, 1.05, -0.15, 1.2, -0.1, C_STONE_L, { top: '#f2d6a8' });
      doorway(up3, 0.05, 0.0, 0.52, 0.22, 0.36, 'z', 1);
      archRing(up3, 0.11, 0.03, '#f8e0b4', 0.05, 0.36, 0.54, 'z', 1);
      win(up3, -0.4, 0.42, 0.52, 0.1, 0.16, 'z', 1);
      dome(up3, 0.42, 0.1, 0.72, -0.06, C_DOME, 0.14);
      // rooftop awning + railing
      awning(h3, 0.66, 0.42, 0.62, 1.5, 0.5, 0.2, '#4f8a94', '#e8e0cc', 0.28, 0.36, 4);
      k.addBox(h3, 0.5, 0.035, 0.035, 0.45, 1.44, 0.7, C_WOODD, { cast: false });
    }
    // H4: right-back house with blue/cream striped awning
    {
      const g = new THREE.Group();
      g.position.set(-3.1, vy, -0.95);
      g.rotation.y = 0.05;
      k.root.add(g);
      const h4 = building(g, 1.3, 1.0, 1.2, 0, 0, 0, C_STONE_L, { top: '#f0d2a2' });
      doorway(h4, -0.2, 0.0, 0.6, 0.24, 0.42, 'z', 1);
      archRing(h4, 0.13, 0.035, '#f6dcb0', -0.2, 0.42, 0.62, 'z', 1);
      win(h4, 0.3, 0.56, 0.6, 0.11, 0.18, 'z', 1);
      win(h4, 0.65, 0.56, 0.1, 0.11, 0.18, 'x', 1);
      pegs(h4, 1.3, 1.0, 1.2, 0.92);
      awning(h4, 0.82, 0.52, 0.28, 0.86, 0.84, -0.1, '#4f8a94', '#efe4cc', 0.3, 0.46, 6);
      crate(0.6, 0, 0.92, 0.9, 0.2, C_WOODL);
      jar(0.36, 0, 0.98, 0.8, '#c98a52');
      pot(0.5, 0, 0.98, 0.7, '#b6784a', g);
    }
    // H5: far back-left house near the plateau
    {
      const g = new THREE.Group();
      g.position.set(-5.5, vy, -1.75);
      g.rotation.y = -0.12;
      k.root.add(g);
      const h5 = building(g, 1.25, 1.12, 1.15, 0, 0, 0, C_STONE, { top: '#ecc08e' });
      doorway(h5, 0.1, 0.0, 0.58, 0.22, 0.4, 'z', 1);
      archRing(h5, 0.12, 0.03, '#f4d8ac', 0.1, 0.4, 0.6, 'z', 1);
      win(h5, -0.36, 0.62, 0.58, 0.11, 0.18, 'z', 1);
      win(h5, 0.34, 0.62, 0.58, 0.11, 0.18, 'z', 1);
      win(h5, 0.63, 0.62, 0.05, 0.11, 0.18, 'x', 1);
      pegs(h5, 1.25, 1.12, 1.15, 1.02);
      k.addBox(h5, 0.5, 0.05, 0.44, -0.1, 1.2, 0.1, '#d9905a', { cast: false, rz: 0.06 });
    }
    // rock buttress on the right end of the plateau face (below the white tent)
    {
      const rb = k.root;
      k.addRock(rb, 0.78, -2.15, 1.28, -4.98, '#c98a52', 1.0, 1.05, 0.75, 1.3);
      k.addRock(rb, 0.62, -1.62, 1.05, -4.92, '#b4743f', 1.0, 1.0, 0.8, 2.4);
      k.addRock(rb, 0.55, -2.72, 0.86, -4.86, '#d69a60', 1.1, 0.9, 0.85, 3.7);
      k.addRock(rb, 0.42, -1.38, 0.7, -4.78, '#c98a52', 1.0, 0.9, 0.9, 4.2);
      k.addRock(rb, 0.36, -2.05, 0.6, -4.72, '#b4743f', 1.0, 0.8, 0.9, 5.1);
    }
    // H6: house at the foot of the plateau (right side of the shelf)
    {
      const g = new THREE.Group();
      g.position.set(-2.95, vy, -4.15);
      g.rotation.y = 0.08;
      k.root.add(g);
      const h6 = building(g, 1.4, 1.05, 1.2, 0, 0, 0, C_STONE, { top: '#ecc08e' });
      doorway(h6, -0.3, 0.0, 0.6, 0.24, 0.42, 'z', 1);
      archRing(h6, 0.13, 0.035, '#f4d8ac', -0.3, 0.42, 0.62, 'z', 1);
      win(h6, 0.18, 0.56, 0.6, 0.11, 0.18, 'z', 1);
      win(h6, 0.5, 0.56, 0.6, 0.11, 0.18, 'z', 1);
      win(h6, 0.7, 0.56, 0.0, 0.11, 0.18, 'x', 1);
      pegs(h6, 1.4, 1.05, 1.2, 0.96);
      const up6 = building(h6, 0.7, 0.5, 0.7, -0.25, 1.05, -0.15, C_STONE_L, { top: '#f2d6a8' });
      win(up6, 0.0, 0.26, 0.35, 0.1, 0.16, 'z', 1);
      awning(h6, 0.8, 0.5, 0.3, 0.86, 0.86, -0.06, '#d06a3c', '#f2e2c4', 0.3, 0.48, 5);
      k.addBox(h6, 0.58, 0.24, 0.26, 0.3, 0.12, 0.84, C_WOODL);
      jar(0.12, 0, 0.95, 0.8, '#c98a52');
      pot(0.5, 0, 0.98, 0.75, '#b6784a', g);
    }
    // H7: small house near the plateau ladder (back-left)
    {
      const g = new THREE.Group();
      g.position.set(-4.65, vy, -4.3);
      g.rotation.y = -0.1;
      k.root.add(g);
      const h7 = building(g, 1.15, 0.95, 1.05, 0, 0, 0, C_STONE_L, { top: '#f0d2a2' });
      doorway(h7, 0.1, 0.0, 0.52, 0.22, 0.38, 'z', 1);
      archRing(h7, 0.11, 0.03, '#f6dcb0', 0.1, 0.38, 0.54, 'z', 1);
      win(h7, -0.34, 0.52, 0.52, 0.1, 0.17, 'z', 1);
      win(h7, 0.3, 0.52, 0.52, 0.1, 0.17, 'z', 1);
      pegs(h7, 1.15, 0.95, 1.05, 0.86);
      k.addBox(h7, 0.46, 0.05, 0.4, -0.05, 1.02, 0.05, '#d9905a', { cast: false, rz: 0.05 });
      pot(0.42, 0, 0.78, 0.75, '#b6784a', g);
    }
    // green canopy tent near the left corner
    {
      const g = new THREE.Group();
      g.position.set(-5.0, vy, 5.9);
      g.rotation.y = 0.22;
      k.root.add(g);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addBox(g, 0.045, 0.86, 0.045, sx * 0.62, 0.43, sz * 0.44, C_WOODD);
      for (let i = 0; i < 5; i++) k.addBox(g, 0.27, 0.04, 1.06, -0.56 + i * 0.28, 0.9, 0, i % 2 ? '#6d9a7c' : '#7fae8c', { rz: 0.12, cast: false });
      k.addBox(g, 1.3, 0.04, 0.5, 0, 0.86, 0.0, '#7fae8c', { rx: 0.1, cast: false });
      k.addBox(g, 0.9, 0.26, 0.34, 0.1, 0.13, -0.12, C_WOODL);
      pot(-0.3, 0.26, -0.1, 0.8, '#b6784a', g);
      crate(0.42, 0.26, -0.1, 0.8, 0.1, C_WOODL);
    }
    // patterned rug + jars + crates on the ground in front of the tent
    k.addBox(k.root, 1.35, 0.02, 0.85, -3.75, vy + 0.02, 5.75, '#b04a38', { ry: 0.28, cast: false });
    k.addBox(k.root, 1.05, 0.022, 0.6, -3.75, vy + 0.024, 5.75, '#e0b45c', { ry: 0.28, cast: false });
    k.addBox(k.root, 0.6, 0.024, 0.34, -3.75, vy + 0.028, 5.75, '#3f6f8a', { ry: 0.28, cast: false });
    jar(-4.45, vy, 6.25, 0.9, '#d9b48a');
    jar(-4.25, vy, 6.4, 0.8, '#c98a52');
    jar(-4.62, vy, 6.1, 0.7, '#b6784a');
    crate(-3.25, vy, 6.15, 0.9, 0.3, C_WOODL);
    jar(-3.05, vy, 6.3, 0.7, '#c98a52');
    // market stall with red/cream awning on the shelf's pool-side edge
    {
      const g = new THREE.Group();
      g.position.set(-2.55, vy, 1.45);
      g.rotation.y = 0.32;
      k.root.add(g);
      awning(g, 0.86, 0.6, 0, 0.6, 0, 0, '#c25a3e', '#f0e0c2', 0.26, 0.56, 6);
      k.addBox(g, 0.72, 0.28, 0.34, 0, 0.14, 0.12, C_WOODL);
      for (let i = 0; i < 4; i++) k.addRock(g, 0.06, -0.26 + i * 0.17, 0.34, 0.14, i % 2 ? '#e8b84a' : '#c9583f', 1, 0.9, 1, i);
      pot(0.34, 0, -0.12, 0.8, '#b6784a', g);
      pot(0.22, 0, -0.05, 0.65, '#a5673c', g);
      jar(-0.44, 0, 0.34, 0.7, '#d9b48a');
    }
    // crates & pots between houses
    crate(-4.55, vy, 3.55, 1.0, 0.2, C_WOODL);
    crate(-4.75, vy, 3.35, 0.8, -0.3, '#c08a52');
    jar(-4.3, vy, 3.42, 0.8, '#c98a52');
    pot(-2.95, vy, 4.05, 0.9, '#b6784a');
    pot(-2.78, vy, 4.22, 0.75, '#a5673c');
    jar(-3.02, vy, 0.1, 0.8, '#d9b48a');
    jar(-4.75, vy, 1.95, 0.75, '#c98a52');
    pot(-5.2, vy, 2.1, 0.8, '#b6784a');
  }

  // ------------------------------------------------------------------
  // ruins: two sandstone arches + stairs on the right terraces
  // ------------------------------------------------------------------
  {
    // Arch 1 (big portal) on the upper terrace
    const a1 = new THREE.Group();
    a1.position.set(3.05, 1.85, -5.0);
    a1.rotation.y = 0.42;
    k.root.add(a1);
    for (const s of [-1, 1]) {
      k.addBox(a1, 0.34, 1.15, 0.36, s * 0.56, 0.575, 0, '#dca76f');
      k.addBox(a1, 0.42, 0.1, 0.44, s * 0.56, 0.05, 0, '#cf9862');
      k.addBox(a1, 0.38, 0.08, 0.4, s * 0.56, 1.06, 0, '#e8b983');
    }
    archRing(a1, 0.4, 0.13, '#d9a26c', 0, 0.98, 0, 'z', 1);
    k.addBox(a1, 1.52, 0.24, 0.44, 0, 1.42, 0, '#e2b078');
    k.addBox(a1, 1.62, 0.1, 0.5, 0, 1.58, 0, '#ecc08c');
    k.addBox(a1, 0.34, 0.16, 0.46, -0.56, 1.7, 0, '#e2b078');
    // Arch 2 on the mid terrace
    const a2 = new THREE.Group();
    a2.position.set(6.05, 1.15, -4.85);
    a2.rotation.y = 0.45;
    k.root.add(a2);
    for (const s of [-1, 1]) {
      k.addBox(a2, 0.26, 0.82, 0.28, s * 0.42, 0.41, 0, '#dca76f');
      k.addBox(a2, 0.32, 0.08, 0.34, s * 0.42, 0.04, 0, '#cf9862');
      k.addBox(a2, 0.3, 0.07, 0.32, s * 0.42, 0.8, 0, '#e8b983');
    }
    archRing(a2, 0.33, 0.11, '#d9a26c', 0, 0.8, 0, 'z', 1);
    k.addBox(a2, 1.14, 0.16, 0.34, 0.06, 1.16, 0, '#e2b078');
    k.addBox(a2, 0.3, 0.14, 0.36, -0.42, 1.28, 0, '#e8b983');
  }
  // stairs helper: steps from (x1,z1,y1) down to (x2,z2,y2)
  const stairs = (x1: number, z1: number, y1: number, x2: number, z2: number, y2: number, w: number, n: number) => {
    const ry = Math.atan2(x2 - x1, z2 - z1);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const px = mix(x1, x2, t), pz = mix(z1, z2, t);
      const py = mix(y1, y2, t);
      k.addBox(k.root, w, 0.13, Math.hypot(x2 - x1, z2 - z1) / n + 0.06, px, py - 0.045, pz, i % 2 ? '#dca76f' : '#cf9862', { ry });
    }
    // cheek blocks
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    const nx = dz / len, nz = -dx / len;
    for (const s of [-1, 1]) {
      k.addBox(k.root, 0.12, 0.2, len + 0.1, (x1 + x2) / 2 + nx * s * (w / 2 + 0.03), (y1 + y2) / 2 - 0.02, (z1 + z2) / 2 + nz * s * (w / 2 + 0.03), '#c9925c', { ry });
    }
  };
  // upper terrace -> mid terrace
  stairs(3.75, -4.9, 1.85, 4.8, -4.5, 1.15, 0.62, 6);
  // mid terrace -> lower-right terrace
  stairs(5.3, -2.85, 1.15, 6.0, -2.05, 0.6, 0.66, 6);
  // lower-right terrace -> front sand (near the little bridge)
  stairs(6.6, -0.5, 0.6, 6.75, 0.5, 0.02, 0.6, 6);

  // ------------------------------------------------------------------
  // waterfall flume + waterwheel + fence
  // ------------------------------------------------------------------
  {
    // wooden flume from the cascade ledge to the wheel
    const pts = [
      new THREE.Vector3(1.95, 0.82, -2.75), new THREE.Vector3(2.45, 0.9, -2.2),
      new THREE.Vector3(2.98, 1.0, -1.7), new THREE.Vector3(3.55, 1.1, -1.15),
    ];
    const cv = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.4);
    const NS = 18;
    for (let i = 0; i < NS; i++) {
      const a = cv.getPointAt(i / NS), b = cv.getPointAt((i + 1) / NS);
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, my = (a.y + b.y) / 2;
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz) + 0.03;
      const ry = Math.atan2(dx, dz);
      k.addBox(k.root, 0.26, 0.055, len, mx, my - 0.028, mz, i % 2 ? '#c08a52' : '#b98250', { ry });
      k.addBox(k.root, 0.17, 0.022, len, mx, my + 0.012, mz, '#6fc4c8', { ry, cast: false });
      for (const s of [-1, 1]) k.addBox(k.root, 0.032, 0.07, len, mx + Math.cos(ry) * s * 0.13, my + 0.03, mz - Math.sin(ry) * s * 0.13, C_WOOD, { ry, cast: false });
      if (i % 5 === 1) {
        for (const s of [-1, 1]) {
          const px = mx + Math.cos(ry) * s * 0.12, pz = mz - Math.sin(ry) * s * 0.12;
          const gy = heightAt(px, pz) - 0.04;
          k.addRod(k.root, px, gy, pz, px, my - 0.04, pz, 0.03, C_WOOD);
        }
      }
    }
    // spout + falling water onto the wheel
    const e = cv.getPointAt(1);
    k.addBox(k.root, 0.2, 0.07, 0.24, e.x + 0.04, e.y - 0.03, e.z + 0.1, C_WOOD, { ry: 0.6 });
    const fPos: number[] = [];
    const fCol: number[] = [];
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const wy = e.y - t * 0.36;
      const wx = e.x + 0.06 + t * 0.08, wz = e.z + 0.14 + t * 0.1;
      const cc = i % 2 ? col('#dff3f3') : col('#9ad6da');
      k.pushQuadUp(fPos, fCol, [wx - 0.07, wy, wz], [wx + 0.07, wy, wz], [wx + 0.08, wy - 0.1, wz + 0.02], [wx - 0.08, wy - 0.1, wz + 0.02], cc);
    }
    k.root.add(new THREE.Mesh(k.finishGeo(fPos, fCol), fallMat));
  }
  // waterwheel
  {
    const wx = 3.9, wz = -0.9;
    const gy = heightAt(wx, wz);
    const g = new THREE.Group();
    g.position.set(wx, Math.max(gy, 0.06) + 0.56, wz);
    g.rotation.y = 0.5;
    k.root.add(g);
    const spin = new THREE.Group();
    g.add(spin);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.048, 5, 18), k.mat(C_WOODD, 0.88));
    ringA.castShadow = true;
    spin.add(ringA);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.032, 5, 16), k.mat(C_WOOD, 0.88));
    spin.add(ringB);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.addRod(spin, 0, 0, 0, Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0, 0.03, C_WOOD);
      k.addRod(spin, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.045, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.045, 0.022, C_WOODL, false);
    }
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2;
      k.addBox(spin, 0.13, 0.032, 0.22, Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0, i % 2 ? C_WOOD : C_WOODL, { rz: a });
    }
    k.addCyl(spin, 0.1, 0.1, 0.19, 8, 0, 0, 0, C_WOODD, { rx: Math.PI / 2 });
    k.addRod(g, 0, 0, -0.27, 0, 0, 0.27, 0.05, C_WOODD);
    for (const s of [-1, 1]) {
      const zz = s * 0.2;
      k.addRod(g, 0.34, -0.58, zz, 0, 0, zz, 0.045, C_WOOD);
      k.addRod(g, -0.34, -0.58, zz, 0, 0, zz, 0.045, C_WOOD);
      k.addBox(g, 0.78, 0.06, 0.065, 0, -0.5, zz, C_WOODL);
    }
    k.ticks.push(({ t }) => { spin.rotation.z = -t * 0.55; });
    // white splash at the wheel's foot
    const sp: P3[] = [[wx - 0.05, 0.1, wz + 0.2], [wx + 0.34, 0.08, wz + 0.28], [wx + 0.3, 0.1, wz - 0.1]];
    for (let i = 0; i < 4; i++) {
      k.addRock(k.root, 0.11 + i * 0.02, sp[i % 3][0] + (i - 1.5) * 0.09, 0.11, sp[i % 3][2] + (i % 2) * 0.1, i % 2 ? '#eef6f4' : '#cfe8e4', 1.3, 0.7, 1.1, i * 1.3);
    }
  }
  // fence on the pool's back bank near the wheel
  fenceRun(4.5, -1.05, 5.2, -0.8, 0.6, 0.6, 0.3);
  fenceRun(4.75, 0.2, 5.35, 0.55, 0.6, 0.6, 0.3);

  // ------------------------------------------------------------------
  // pool side: jetties, little bridge, lilies, reeds, rocks, palms
  // ------------------------------------------------------------------
  {
    const jetty = (x: number, z: number, ry: number, len: number, w: number, y = 0.14) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      k.root.add(g);
      const n = Math.round(len / 0.13);
      for (let i = 0; i < n; i++) {
        const pz = -len / 2 + (i + 0.5) * (len / n);
        k.addBox(g, w, 0.05, len / n * 0.92, 0, 0, pz, i % 2 ? C_WOODL : '#c08a52');
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        k.addCyl(g, 0.035, 0.04, 0.42, 5, sx * (w / 2 - 0.04), -0.15, sz * (len / 2 - 0.08), C_WOODD);
      }
      // low rails on the long sides
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 0, 1]) k.addBox(g, 0.04, 0.2, 0.04, sx * (w / 2 - 0.04), 0.12, sz * (len / 2 - 0.1), C_WOODD, { cast: false });
        k.addBox(g, 0.035, 0.035, len - 0.12, sx * (w / 2 - 0.04), 0.2, 0, C_WOODL, { cast: false });
      }
      return g;
    };
    jetty(-0.25, 1.7, 1.88, 1.35, 0.5);
    jetty(4.95, 2.35, -2.0, 1.15, 0.52);

    // little plank bridge between the front sand and the lower-right terrace
    {
      const g = new THREE.Group();
      g.position.set(6.85, 0.45, 0.5);
      g.rotation.y = 0.25;
      k.root.add(g);
      const n = 8, len = 1.35, w = 0.56;
      for (let i = 0; i < n; i++) {
        const pz = -len / 2 + (i + 0.5) * (len / n);
        const yy = Math.sin((i + 0.5) / n * Math.PI) * 0.06;
        k.addBox(g, w, 0.05, len / n * 0.9, 0, yy, pz, i % 2 ? C_WOODL : '#c08a52');
      }
      for (const sx of [-1, 1]) {
        for (const e of [-1, 0, 1]) k.addBox(g, 0.055, 0.42, 0.055, sx * (w / 2 - 0.02), 0.2, e * (len / 2 - 0.05), C_WOODD);
        k.addRod(g, sx * (w / 2 - 0.02), 0.36, -len / 2 + 0.05, sx * (w / 2 - 0.02), 0.38, 0, 0.016, '#7a5a3a', false);
        k.addRod(g, sx * (w / 2 - 0.02), 0.38, 0, sx * (w / 2 - 0.02), 0.36, len / 2 - 0.05, 0.016, '#7a5a3a', false);
      }
    }

    // lilies
    const pads: Array<[number, number, number, string]> = [
      [0.1, 3.3, 1.0, '#f0a6c0'], [0.4, 3.55, 0.8, '#f7eef2'], [-0.3, 3.0, 0.75, ''], [0.5, 2.95, 0.7, '#f0a6c0'],
      [4.4, 0.35, 0.95, '#f0a6c0'], [4.65, 0.6, 0.8, '#f7eef2'], [4.15, 0.1, 0.72, ''], [4.75, 0.0, 0.7, '#f0a6c0'],
      [0.9, 0.1, 0.85, '#f7eef2'], [1.15, 0.4, 0.75, ''], [0.75, -0.1, 0.7, '#f0a6c0'],
      [1.9, 1.0, 0.8, ''], [2.15, 1.2, 0.7, '#f0a6c0'], [2.9, 3.6, 0.8, ''], [3.1, 3.8, 0.7, '#f7eef2'],
      [0.6, 4.3, 0.75, '#f0a6c0'], [0.85, 4.1, 0.65, ''], [3.95, 2.55, 0.7, ''],
    ];
    for (const [lx, lz, ls, lf] of pads) lily(lx, 0.064, lz, ls, lf);
    // reeds
    const reedSpots: Array<[number, number, number]> = [
      [-1.0, 1.0, 1.0], [2.05, -1.5, 0.95], [4.85, 3.65, 0.95], [1.0, 0.1, 0.9], [4.05, -0.6, 0.85],
      [-1.15, 4.3, 0.9], [1.4, 4.85, 0.85], [3.4, 5.2, 0.8], [-0.95, 2.5, 0.85],
    ];
    for (const [rx, rz, rs] of reedSpots) reeds(rx, 0.04, rz, rs, 6);
    // rocks along the pool edge / near the falls
    const rocks: Array<[number, number, number, number, string]> = [
      [0.55, -1.75, 0.3, 0.24, '#cf9159'], [2.3, -1.9, 0.32, 0.26, '#c88752'], [2.9, -1.7, 0.26, 0.2, '#d4995f'],
      [1.15, -2.35, 0.36, 0.3, '#c88752'], [1.75, -2.95, 0.34, 0.3, '#d4995f'], [0.4, -3.25, 0.4, 0.34, '#c88752'],
      [2.45, -2.75, 0.32, 0.28, '#cf9159'], [2.25, -3.95, 0.36, 0.3, '#c88752'],
      [-1.35, 2.6, 0.3, 0.24, '#d4995f'], [-1.3, 3.4, 0.26, 0.22, '#cf9159'],
      [4.85, 4.55, 0.3, 0.24, '#d4995f'], [4.2, 5.3, 0.26, 0.2, '#cf9159'], [5.25, 1.7, 0.28, 0.22, '#d4995f'],
      [4.95, -0.55, 0.3, 0.24, '#c88752'], [2.55, 5.25, 0.3, 0.24, '#d4995f'], [0.15, 5.15, 0.28, 0.22, '#cf9159'],
      [-0.75, -2.2, 0.34, 0.28, '#c88752'], [-0.9, -3.1, 0.4, 0.34, '#d4995f'],
    ];
    for (const [rx, rz, rr, rh, rc] of rocks) {
      k.addRock(k.root, rr, rx, heightAt(rx, rz) + rh * 0.4, rz, rc, 1.15, 0.85, 1.05, rx * 1.7 + rz);
    }
  }

  // ------------------------------------------------------------------
  // camp on the front shelf: tent, campfires, braziers, camels, agaves
  // ------------------------------------------------------------------
  {
    // conical white tent
    const tx = 5.55, tz = 5.35, ty = heightAt(tx, tz);
    {
      const g = new THREE.Group();
      g.position.set(tx, ty, tz);
      g.rotation.y = 0.5;
      k.root.add(g);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.8, 10, 1, true), k.mat('#f3ecdd', 0.88));
      cone.position.y = 0.42;
      cone.castShadow = true;
      g.add(cone);
      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.22, 10, 1, true), k.mat('#e6decb', 0.9));
      cone2.position.y = 0.12;
      g.add(cone2);
      k.addCyl(g, 0.02, 0.026, 0.3, 5, 0, 0.92, 0, C_WOODD, { cast: false });
      k.addBox(g, 0.22, 0.36, 0.05, 0, 0.17, 0.37, '#6b5a45', { cast: false, rx: -0.3 });
      k.addRod(g, 0.4, 0.02, 0.5, 0.68, 0.05, 0.86, 0.012, '#8a7a62', false);
      k.addRod(g, -0.42, 0.02, 0.44, -0.7, 0.05, 0.78, 0.012, '#8a7a62', false);
    }
    // campfires
    const campfire = (cx: number, cz: number, s = 1) => {
      const cy = heightAt(cx, cz);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        k.addRock(k.root, 0.07 * s, cx + Math.cos(a) * 0.2 * s, cy + 0.05, cz + Math.sin(a) * 0.2 * s, i % 2 ? '#a89a86' : '#8f8577', 1.1, 0.8, 1, i);
      }
      for (let i = 0; i < 3; i++) {
        const a = i * 1.05 + 0.4;
        k.addRod(k.root, cx - Math.cos(a) * 0.13 * s, cy + 0.05, cz - Math.sin(a) * 0.13 * s, cx + Math.cos(a) * 0.13 * s, cy + 0.16, cz + Math.sin(a) * 0.13 * s, 0.032, C_WOODD);
      }
      const flames: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.07 - i * 0.012, 0.24 - i * 0.04, 6), k.mat(i === 0 ? '#f28a22' : i === 1 ? '#ffb63a' : '#ffe27a', 0.6, 0.7));
        f.position.set(cx + (i - 1) * 0.03, cy + 0.19 + i * 0.02, cz + (i % 2) * 0.03);
        f.castShadow = false;
        k.root.add(f);
        flames.push(f);
      }
      k.addGlow(cx, cy + 0.28, cz, 0.8 * s, 0.4);
      k.ticks.push(({ t }) => {
        for (let i = 0; i < flames.length; i++) {
          const sc = 0.82 + 0.28 * Math.sin(t * 9 + i * 2.1 + cx);
          flames[i].scale.set(1, sc, 1);
          flames[i].rotation.y = t * 2.2 + i;
        }
      });
    };
    campfire(4.7, 5.75, 0.95);
    campfire(5.35, 5.05, 0.9);
    // tripod brazier
    const brazier = (bx: number, bz: number) => {
      const by = heightAt(bx, bz);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.3;
        k.addRod(k.root, bx + Math.cos(a) * 0.16, by, bz + Math.sin(a) * 0.16, bx, by + 0.56, bz, 0.02, C_WOODD);
      }
      k.addCyl(k.root, 0.1, 0.06, 0.1, 7, bx, by + 0.56, bz, '#6b4a2e');
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 6), k.mat('#ffb63a', 0.6, 0.7));
      f.position.set(bx, by + 0.68, bz);
      k.root.add(f);
      k.addGlow(bx, by + 0.66, bz, 0.7, 0.36);
      k.ticks.push(({ t }) => { const sc = 0.85 + 0.25 * Math.sin(t * 8 + bx); f.scale.set(1, sc, 1); });
    };
    brazier(3.55, 6.15);
    brazier(4.6, 4.5);
    brazier(5.35, -0.85);
    brazier(-1.35, 6.15);
    // camels
    const camel = (x: number, z: number, ry: number, s: number, saddle: string, load: string, lying = true) => {
      const y = heightAt(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      g.scale.setScalar(s);
      k.root.add(g);
      const bodyY = lying ? 0.26 : 0.44;
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), k.mat('#cf9c5c', 0.86));
      body.position.set(0, bodyY, 0);
      body.scale.set(1.0, 0.86, 1.55);
      body.castShadow = true;
      g.add(body);
      const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.125, 0), k.mat('#c08e4e', 0.86));
      hump.position.set(0, bodyY + 0.15, -0.02);
      hump.castShadow = true;
      g.add(hump);
      k.addBox(g, 0.38, 0.1, 0.36, 0, bodyY + 0.08, -0.02, saddle);
      k.addBox(g, 0.3, 0.12, 0.26, 0, bodyY + 0.18, -0.02, load);
      k.addBox(g, 0.42, 0.035, 0.1, 0, bodyY + 0.06, -0.02, '#f0e6cf', { cast: false });
      if (lying) {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addBox(g, 0.08, 0.06, 0.26, sx * 0.11, 0.03, sz * 0.2, '#c08e4e', { ry: 0.4 * sz });
        k.addRod(g, 0, bodyY + 0.06, 0.26, 0.06, 0.36, 0.42, 0.05, '#cf9c5c');
        k.addBox(g, 0.12, 0.13, 0.2, 0.07, 0.4, 0.5, '#cf9c5c');
      } else {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addRod(g, sx * 0.1, bodyY - 0.06, sz * 0.2, sx * 0.11, 0.0, sz * 0.21, 0.033, '#bd8a4e');
        k.addRod(g, 0, bodyY + 0.04, 0.28, 0, bodyY + 0.3, 0.42, 0.052, '#cf9c5c');
        k.addBox(g, 0.12, 0.13, 0.21, 0, bodyY + 0.34, 0.5, '#cf9c5c');
      }
      k.addRod(g, 0, bodyY, -0.3, 0, bodyY - 0.18, -0.36, 0.02, '#a87c46', false);
    };
    camel(6.1, 2.5, 0.9, 0.95, '#6a5aa0', '#d9c08a', true);
    camel(5.78, 1.72, 0.55, 0.95, '#b8553c', '#e0c894', true);
    // agave + pot on a mat + small rocks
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
    agave(4.1, 5.45, 1.0);
    agave(4.75, 4.35, 0.75);
    agave(1.85, 5.65, 0.85);
    agave(6.3, 3.6, 0.8);
    k.addBox(k.root, 0.5, 0.02, 0.42, 3.75, 0.045, 5.85, '#3f7f86', { ry: 0.2, cast: false });
    pot(3.75, 0.05, 5.85, 1.25, '#c08a52');
    pot(3.95, 0.05, 5.72, 0.8, '#b6784a');
    // little stall with blue/cream striped canopy at the pool's front-left
    {
      const g = new THREE.Group();
      g.position.set(0.75, 0, 5.0);
      g.rotation.y = -0.15;
      k.root.add(g);
      awning(g, 0.86, 0.6, 0, 0.62, 0, 0, '#4f8a94', '#efe4cc', 0.26, 0.58, 6);
      k.addBox(g, 0.72, 0.28, 0.34, 0, 0.14, 0.12, C_WOODL);
      k.addBox(g, 0.76, 0.045, 0.38, 0, 0.3, 0.12, C_WOOD);
      for (let i = 0; i < 3; i++) k.addRock(g, 0.06, -0.24 + i * 0.2, 0.35, 0.14, i % 2 ? '#c9583f' : '#e8b84a', 1, 0.9, 1, i);
      pot(0.42, 0, 0.3, 0.9, '#b6784a', g);
      jar(-0.42, 0, 0.34, 0.75, '#c98a52');
      crate(0.36, 0, -0.16, 0.8, 0.2, C_WOODL);
    }
    // people
    person(1.45, heightAt(1.45, 5.7) + 0.01, 5.7, '#c24a3a', 0.4, 0.85);
    person(-2.3, vy + 0.01, 3.6, '#3f6f9a', -0.5, 0.85);
    person(-2.65, vy + 0.01, 0.55, '#c9a24a', 0.8, 0.85);
    person(3.05, heightAt(3.05, 5.35) + 0.01, 5.35, '#e8dcc0', 0.3, 0.85);
  }

  // ------------------------------------------------------------------
  // palms, cacti, shrubs
  // ------------------------------------------------------------------
  {
    // left corner + village
    oasisPalm(-5.6, vy - 0.02, 6.1, 0.62, 0.1);
    oasisPalm(-6.0, vy - 0.02, 4.3, 0.66, -0.08);
    oasisPalm(-5.15, vy - 0.02, 2.7, 0.56, 0.06);
    oasisPalm(-2.5, vy - 0.02, 5.75, 0.6, 0.1);
    // plateau
    oasisPalm(-5.95, 1.98, -5.0, 0.6, -0.08);
    oasisPalm(-2.85, 1.98, -5.95, 0.62, 0.06);
    oasisPalm(-1.72, 1.38, -5.2, 0.6, -0.1);
    oasisPalm(-1.18, 0.82, -4.92, 0.56, 0.08);
    // pool left/front shore
    oasisPalm(-1.3, heightAt(-1.3, 3.5) - 0.03, 3.5, 0.68, 0.08);
    oasisPalm(-1.2, heightAt(-1.2, 4.25) - 0.03, 4.25, 0.56, -0.1);
    // pool right / falls
    oasisPalm(4.6, heightAt(4.6, -1.75) - 0.03, -1.75, 0.7, 0.05);
    oasisPalm(5.4, heightAt(5.4, -2.1) - 0.03, -2.1, 0.58, -0.08);
    oasisPalm(2.45, heightAt(2.45, -3.75) - 0.03, -3.75, 0.6, -0.1);
    oasisPalm(1.75, 1.83, -5.35, 0.56, 0.08);
    // front center
    oasisPalm(3.3, heightAt(3.3, 5.45) - 0.03, 5.45, 0.64, 0.06);
  }
  // cacti on the right terraces
  {
    const cactus = (x: number, z: number, s = 1, flower = false) => {
      const y = heightAt(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(s);
      k.root.add(g);
      const green = '#5c8f4a', greenD = '#4c7c3e';
      k.addCyl(g, 0.1, 0.12, 0.56, 7, 0, 0.28, 0, green);
      const armL = new THREE.Group();
      armL.position.set(-0.1, 0.26, 0);
      g.add(armL);
      k.addCyl(armL, 0.07, 0.07, 0.16, 6, -0.1, 0.0, 0, green, { rz: Math.PI / 2 });
      k.addCyl(armL, 0.07, 0.075, 0.26, 6, -0.18, 0.13, 0, green);
      const armR = new THREE.Group();
      armR.position.set(0.1, 0.34, 0);
      g.add(armR);
      k.addCyl(armR, 0.065, 0.065, 0.14, 6, 0.09, 0.0, 0, greenD, { rz: Math.PI / 2 });
      k.addCyl(armR, 0.065, 0.07, 0.2, 6, 0.16, 0.1, 0, greenD);
      if (flower) {
        k.addCyl(g, 0.05, 0.035, 0.05, 6, 0, 0.585, 0, '#e8789a', { cast: false });
        k.addCyl(armR, 0.04, 0.03, 0.045, 6, 0.16, 0.22, 0, '#e8789a', { cast: false });
      }
    };
    cactus(6.4, -2.4, 1.0, false);
    cactus(6.9, -1.75, 0.9, true);
    cactus(5.9, -2.3, 0.8, false);
    cactus(5.6, -1.6, 0.7, false);
    agaveAt(3.25, 1.85, -6.2, 0.8);
    agaveAt(2.2, 1.85, -6.4, 0.7);
    agaveAt(5.35, 1.15, -3.3, 0.7);
    agaveAt(6.7, 1.15, -3.1, 0.75);
    agaveAt(6.5, 0.6, -0.6, 0.7);
  }
  function agaveAt(x: number, y: number, z: number, s: number) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    k.root.add(g);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const rr = 0.18 + (i % 2) * 0.06;
      k.addRod(g, 0, 0, 0, Math.cos(a) * rr, 0.24 + (i % 3) * 0.04, Math.sin(a) * rr, 0.028, i % 2 ? '#5c8a4a' : '#4c7a3e', false);
    }
  }
  // shrubs on terraces + around the pool
  bush(0.2, 1.85, -5.0, 0.7, '');
  bush(-0.2, 1.85, -6.5, 0.6, '');
  bush(3.95, 1.15, -4.6, 0.65, '');
  bush(5.35, 1.15, -3.2, 0.6, '#f0d070');
  bush(5.25, 0.6, -2.2, 0.65, '');
  bush(6.9, 0.6, -1.0, 0.6, '');
  bush(2.1, 0.02, -2.2, 0.6, '#f0d070');
  bush(0.45, 0.02, 5.35, 0.6, '');
  bush(5.0, 0.02, 4.2, 0.6, '#e8a0b8');
  bush(-1.2, 0.02, 4.2, 0.6, '');
  bush(5.3, 0.02, 4.2, 0.55, '');
  bush(6.5, 0.02, 2.2, 0.55, '#f0d070');

  // scattered rocks and grass tufts to fill the bare shelves
  {
    const scat: Array<[number, number, number, string]> = [
      [5.7, -4.6, 0.34, '#c88752'], [4.15, -2.95, 0.3, '#d4995f'], [6.55, -4.95, 0.3, '#c88752'],
      [6.75, -0.35, 0.3, '#d4995f'], [5.1, 1.3, 0.3, '#cf9159'], [6.55, 3.4, 0.34, '#c88752'],
      [2.15, 6.05, 0.28, '#d4995f'], [4.4, 6.1, 0.26, '#cf9159'], [0.05, 5.45, 0.28, '#cf9159'],
      [-1.45, 0.7, 0.3, '#c88752'], [-1.4, 1.6, 0.26, '#d4995f'], [5.95, 4.2, 0.28, '#cf9159'],
      [5.4, 1.9, 0.24, '#d4995f'], [4.75, 5.7, 0.26, '#c88752'], [6.9, 1.3, 0.26, '#cf9159'],
    ];
    for (const [rx, rz, rr, rc] of scat) {
      const h = heightAt(rx, rz);
      k.addRock(k.root, rr, rx, h + rr * 0.35, rz, rc, 1.15, 0.8, 1.05, rx * 1.3 + rz);
    }
    const tufts: Array<[number, number]> = [
      [5.2, -3.1], [4.0, -3.4], [6.2, -0.4], [5.5, 1.1], [6.4, 2.9], [1.9, 5.95], [4.2, 6.15], [0.2, 5.35],
      [-1.45, 2.0], [2.6, 6.1], [5.9, 4.5], [5.0, 5.6],
    ];
    for (const [tx, tz] of tufts) {
      const h = heightAt(tx, tz);
      for (let i = 0; i < 5; i++) {
        const a = hash2D(i * 1.9, tx + tz) * 6.28;
        k.addRod(k.root, tx, h, tz, tx + Math.cos(a) * 0.1, h + 0.14 + hash2D(i, tx) * 0.1, tz + Math.sin(a) * 0.1, 0.012, i % 2 ? '#7f9a4e' : '#9aa85a', false);
      }
    }
  }

  // ------------------------------------------------------------------
  // cliff caves (dark openings cut into the cliff faces)
  // ------------------------------------------------------------------
  {
    const cave = (x: number, y: number, z: number, ry: number, w = 1.0, h = 0.34) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      k.root.add(g);
      const m1 = k.mat('#6b4a34', 0.92), m2 = k.mat('#4a342a', 0.94);
      // shadowed sandy alcove with a rounded top
      k.addBox(g, w, h, 0.3, 0, 0, 0, '#6b4a34', { cast: false });
      const top = new THREE.Mesh(new THREE.CircleGeometry(w / 2, 12, 0, Math.PI), m1);
      top.position.set(0, h / 2, 0.155);
      g.add(top);
      // deeper, darker centre
      k.addBox(g, w * 0.6, h * 0.85, 0.3, 0, -h * 0.05, 0.03, '#4a342a', { cast: false });
      const top2 = new THREE.Mesh(new THREE.CircleGeometry(w * 0.3, 10, 0, Math.PI), m2);
      top2.position.set(0, h * 0.35, 0.185);
      g.add(top2);
      // sandy floor lip
      k.addBox(g, w * 0.92, 0.09, 0.12, 0, -h / 2 + 0.02, 0.14, '#c48a55', { cast: false });
    };
    const caveAt = (deg: number, y: number, w = 1.0, h = 0.34) => {
      const th = (deg * Math.PI) / 180;
      const r = rOf(th) * 1.028 - 0.03;
      cave(Math.cos(th) * r, y, Math.sin(th) * r, Math.PI / 2 - th, w, h);
    };
    caveAt(112, -1.3, 0.95, 0.28);
    caveAt(140, -0.82, 0.6, 0.22);
    caveAt(66, -1.35, 0.88, 0.28);
    caveAt(38, -1.4, 0.8, 0.26);
    caveAt(8, -1.25, 0.9, 0.28);
    caveAt(-14, -1.2, 0.72, 0.25);
  }

  // ------------------------------------------------------------------
  // birds
  // ------------------------------------------------------------------
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.22, 0.02, 0.06, -0.06, 0, 0, '#5a4a3e', { cast: false, rz: 0.32 });
    k.addBox(g, 0.22, 0.02, 0.06, 0.06, 0, 0, '#5a4a3e', { cast: false, rz: -0.32 });
    g.position.set(0.75 - i * 0.45, 4.95 - i * 0.22, -5.1 - i * 0.35);
    g.rotation.y = 0.5;
    k.root.add(g);
  }

  k.addShadow(0.72, 22);
}

export function DesertOasisVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: DesertOasisVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [26.01, 12.79, 29.44], target: [0.565, 0.388, -0.248], fov: 20, bg: '#efe4d2' },
    buildDesertVillage,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Desert Oasis Village diorama" />;
}

export default DesertOasisVillage;
