import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, addPine, hash2D, useDiorama, type DioramaProps, type Kit,
} from './dioramaKit';

export interface WindmillFarmValleyProps extends DioramaProps {}

const H = 6.65;
const sm = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function buildFarmValley(k: Kit) {
  const col = (hex: string) => new THREE.Color(hex);
  const T3 = (a: number[]): [number, number, number] => [a[0], a[1], a[2]];

  // ------------------------------------------------------------------
  // terrain model: back hill + carved stream channel
  // ------------------------------------------------------------------
  const hillAt = (x: number, z: number) => {
    const d1 = Math.hypot(x + 4.2, z + 3.5);
    const d2 = Math.hypot(x + 5.5, z + 1.6);
    const h1 = 1.52 * Math.pow(sm((3.3 - d1) / 3.3), 1.05);
    const h2 = 0.9 * Math.pow(sm((2.1 - d2) / 2.1), 1.05);
    return Math.max(h1, h2);
  };
  const STREAM: Array<[number, number]> = [
    [-2.4, -4.55], [-1.75, -2.75], [-1.05, -1.35], [-0.55, -0.1], [0.05, 0.95], [0.78, 1.85],
    [1.55, 2.22], [2.35, 2.2], [3.0, 1.9], [3.75, 1.8], [4.5, 1.72], [5.15, 1.78], [5.7, 2.0],
    [6.05, 2.35], [6.3, 2.7], [6.45, 3.0],
  ];
  const SW = STREAM.map(() => 0.035);
  const wAt = (t: number) => (0.28 + 0.44 * sm((t - 10.0) / 1.9)) * (1 - 0.22 * sm((t - 14.0) / 1.0));
  const streamAt = (x: number, z: number) => {
    let best = 1e9, wy = 0.035, t = 0;
    for (let i = 0; i < STREAM.length - 1; i++) {
      const ax = STREAM[i][0], az = STREAM[i][1], bx = STREAM[i + 1][0], bz = STREAM[i + 1][1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      const d = Math.hypot(x - (ax + dx * u), z - (az + dz * u));
      if (d < best) { best = d; wy = mix(SW[i], SW[i + 1], u); t = i + u; }
    }
    return { d: best, wy, t };
  };
  const PATHS: Array<{ pts: Array<[number, number]>; hw: number }> = [
    { hw: 0.25, pts: [[-6.4, 4.02], [-4.91, 3.34], [-3.42, 3.3], [-2.02, 2.94], [-0.48, 3.05], [0.99, 3.9], [2.13, 4.89],
      [3.12, 4.56], [3.76, 3.78], [3.82, 2.83], [3.48, 1.73], [3.21, 0.5], [2.84, -0.73], [2.8, -1.97],
      [3.8, -2.55], [4.78, -3.13], [5.15, -3.93], [5.35, -4.5]] },
    { hw: 0.17, pts: [[-4.75, -2.95], [-4.8, -1.85], [-4.75, -1.3], [-4.65, -0.85], [-4.1, -0.75], [-3.2, -0.4], [-2.45, 0.8],
      [-1.7, 1.9], [-0.73, 2.69], [0.33, 3.25], [1.23, 4.13], [2.13, 4.89]] },
    { hw: 0.16, pts: [[3.82, 2.83], [4.3, 2.95], [4.8, 3.3], [5.05, 3.6]] },
  ];
  const distToPath = (x: number, z: number) => {
    let best = 1e9;
    for (const { pts: P } of PATHS) {
      for (let i = 0; i < P.length - 1; i++) {
        const ax = P[i][0], az = P[i][1], bx = P[i + 1][0], bz = P[i + 1][1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const d = Math.hypot(x - (ax + dx * u), z - (az + dz * u));
        if (d < best) best = d;
      }
    }
    return best;
  };
  const FIELDS: Array<{ x0: number; x1: number; z0: number; z1: number; soil: string }> = [
    { x0: -6.9, x1: -4.75, z0: 0.0, z1: 2.0, soil: '#b8944e' }, // wheat
    { x0: -4.3, x1: -2.2, z0: 0.4, z1: 2.25, soil: '#775a42' }, // plowed
    { x0: -4.55, x1: -2.35, z0: 4.4, z1: 5.8, soil: '#6b5741' }, // corn
    { x0: -1.6, x1: -0.1, z0: 1.7, z1: 3.2, soil: '#7a5c41' }, // sunflowers
    { x0: -1.2, x1: 0.45, z0: 4.4, z1: 5.65, soil: '#75583e' }, // vegetables
  ];
  const RC = 0.36;
  const insideSq = (x: number, z: number) => {
    const dx = Math.max(Math.abs(x) - (H - RC), 0), dz = Math.max(Math.abs(z) - (H - RC), 0);
    return dx * dx + dz * dz <= RC * RC;
  };
  const sqR = (x: number, z: number) => {
    const rho = Math.hypot(x, z) || 1e-6;
    const c = x / rho, s = z / rho;
    let lo = 0, hi = H * 1.5;
    for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (insideSq(m * c, m * s)) lo = m; else hi = m; }
    return lo;
  };
  const heightAt = (x: number, z: number) => {
    const n = 0.02 * Math.sin(x * 1.3 + 0.4) * Math.cos(z * 1.1 + 0.7) + 0.012 * Math.sin(x * 2.7 + z * 1.9);
    let h = 0.05 + n + hillAt(x, z);
    const s = streamAt(x, z);
    const cw = 0.4 + (wAt(s.t) - 0.28) * 1.8;
    if (s.d < cw + 0.44) {
      const kc = sm((cw + 0.42 - s.d) / 0.42);
      h = mix(h, s.wy - 0.17, kc);
    }
    return h;
  };

  // ------------------------------------------------------------------
  // top surface
  // ------------------------------------------------------------------
  {
    const STEP = 0.12, R = H + 0.05;
    const N = Math.ceil((2 * R) / STEP);
    const g = (i: number) => -R + i * STEP;
    const pos: number[] = [];
    const cols: number[] = [];
    const cGrass = [col('#aaa658'), col('#9c9b50'), col('#b8b062'), col('#868a44')];
    const cRock = [col('#a1957f'), col('#8a7e6b'), col('#b0a38c')];
    const cBank = col('#8f8268'), cBed = col('#48635f');
    const cPath = col('#b08c60'), cPathE = col('#8f7150');
    const fieldAt = (x: number, z: number) => {
      for (const f of FIELDS) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) return col(f.soil);
      return null;
    };
    for (let iz = 0; iz < N; iz++) {
      for (let ix = 0; ix < N; ix++) {
        const x0 = g(ix), x1 = x0 + STEP, z0 = g(iz), z1 = z0 + STEP;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (Math.hypot(cx, cz) > sqR(cx, cz) - 0.01) continue;
        const h00 = heightAt(x0, z0), h10 = heightAt(x1, z0), h11 = heightAt(x1, z1), h01 = heightAt(x0, z1);
        const hc = (h00 + h10 + h11 + h01) / 4;
        const slope = Math.max(Math.abs(h10 - h00), Math.abs(h11 - h10), Math.abs(h01 - h00), Math.abs(h11 - h01)) / STEP;
        const j = hash2D(ix * 1.7 + 0.3, iz * 2.1 + 1.4);
        const s = streamAt(cx, cz);
        const pd = distToPath(cx, cz);
        let c: THREE.Color;
        const fc = fieldAt(cx, cz);
        if (s.d < 0.42) c = cBed.clone();
        else if (s.d < 0.74) c = cBank.clone().lerp(cGrass[1], sm((s.d - 0.42) / 0.32));
        else if (pd < 0.25) c = cPath.clone();
        else if (pd < 0.4) c = cPathE.clone().lerp(cGrass[1], 0.35);
        else if (fc) c = fc;
        else {
          const w = 0.5 + 0.5 * Math.sin(cx * 1.1 + cz * 0.6 + 0.8) * Math.cos(cz * 0.9 - cx * 0.4);
          c = cGrass[1].clone().lerp(cGrass[0], sm(w)).lerp(cGrass[2], sm((j - 0.55) * 2) * 0.5);
          const dry = sm((Math.sin(cx * 2.3 + 1.1) * Math.cos(cz * 2.0 - 0.6) - 0.35) / 0.5);
          c.lerp(col('#c9bd6e'), dry * 0.5);
          if (hc > 0.3) c.lerp(cGrass[3], 0.5 * sm((hc - 0.3) / 0.8));
          if (slope > 0.7) c.lerp(cRock[Math.floor(j * 3) % 3], sm((slope - 0.7) / 0.7) * 0.88);
        }
        c = c.clone().multiplyScalar(0.9 + 0.12 * j);
        k.pushQuadUp(pos, cols, [x0, h00, z0], [x1, h10, z0], [x1, h11, z1], [x0, h01, z1], c);
      }
    }
    const top = new THREE.Mesh(k.finishGeo(pos, cols), k.vcMat);
    top.receiveShadow = true;
    top.castShadow = true;
    k.root.add(top);
  }

  // ------------------------------------------------------------------
  // cliff skirt: grass lip, soil strata, tapered rock underside
  // ------------------------------------------------------------------
  {
    const N = 112;
    const depthAt = (th: number) => 1.3 + 0.22 * Math.cos(2 * (th - Math.PI / 4)) + 0.05 * Math.sin(th * 5 + 0.7) + 0.035 * Math.sin(th * 11 + 2.1);
    const rows: Array<{ t: number; s: number; c: THREE.Color; j: boolean }> = [
      { t: 0.0, s: 1.0, c: col('#a29e52'), j: false },
      { t: 0.1, s: 1.016, c: col('#94924a'), j: false },
      { t: 0.135, s: 0.992, c: col('#8a5e36'), j: true },
      { t: 0.4, s: 1.014, c: col('#74502f'), j: false },
      { t: 0.43, s: 0.98, c: col('#5c3d26'), j: true },
      { t: 0.68, s: 1.01, c: col('#7c5430'), j: false },
      { t: 0.86, s: 0.975, c: col('#4d3522'), j: true },
      { t: 1.0, s: 0.93, c: col('#402c1b'), j: true },
    ];
    const pos: number[] = [];
    const cols: number[] = [];
    const ring: Array<Array<[number, number, number]>> = [];
    for (let i = 0; i < N; i++) {
      const th = -Math.PI + (2 * Math.PI * i) / N;
      const cs = Math.cos(th), sn = Math.sin(th);
      const r = sqR(cs, sn);
      const bx = cs * r, bz = sn * r;
      const yTop = 0.055;
      const yBot = 0.055 - depthAt(th);
      const rr: Array<[number, number, number]> = [];
      for (let j = 0; j < rows.length; j++) {
        const row = rows[j];
        const j1 = hash2D(i * 1.9 + 0.3, j * 2.7 + 1.1);
        const j2 = hash2D(i * 3.1 + 2.3, j * 1.3 + 0.5);
        const sc = row.s + (row.j ? 0 : (j1 - 0.5) * 0.03);
        const y = mix(yTop, yBot, row.t) + (row.j ? 0 : (j2 - 0.5) * 0.05);
        rr.push([bx * sc, y, bz * sc]);
      }
      ring.push(rr);
    }
    for (let i = 0; i < N; i++) {
      const i2 = (i + 1) % N;
      for (let j = 0; j < rows.length - 1; j++) {
        const a = ring[i][j], b = ring[i2][j], c = ring[i2][j + 1], d = ring[i][j + 1];
        const h1 = hash2D(i * 2.3 + j * 1.7, 0.8), h2 = hash2D(i * 1.1 + 4.2, j * 3.1 + 2.6);
        const ca = rows[j].c.clone().multiplyScalar(0.9 + 0.2 * h1);
        const cb = rows[j + 1].c.clone().multiplyScalar(0.9 + 0.2 * h2);
        k.pushTri(pos, cols, a, b, c, ca);
        k.pushTri(pos, cols, a, c, d, ca.clone().lerp(cb, 0.5));
      }
      const bc = col('#38261a').multiplyScalar(0.9 + 0.2 * hash2D(i * 1.3, 9.1));
      k.pushTri(pos, cols, ring[i][rows.length - 1], [0, -1.15, 0], ring[i2][rows.length - 1], bc);
    }
    const cliff = new THREE.Mesh(k.finishGeo(pos, cols), k.vcMat);
    cliff.castShadow = true;
    cliff.receiveShadow = true;
    k.root.add(cliff);
  }

  // ------------------------------------------------------------------
  // stream water, mill pool, edge falls
  // ------------------------------------------------------------------
  const waterMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.4, flatShading: true,
    emissive: new THREE.Color('#1a3a44'), emissiveIntensity: 0.12,
  });
  const fallMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.28, flatShading: true, side: THREE.DoubleSide,
    transparent: true, opacity: 0.95, emissive: new THREE.Color('#26505a'), emissiveIntensity: 0.12,
  });
  {
    const curve = new THREE.CatmullRomCurve3(STREAM.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const NS = 90;
    const pts = curve.getPoints(NS);
    const pos: number[] = [];
    const cols: number[] = [];
    const cL = col('#4f818c'), cM = col('#38707d'), cD = col('#2d5c6a'), cF = col('#b4ccd0');
    let prev: { l: number[]; c: number[]; r: number[] } | null = null;
    for (let i = 0; i <= NS; i++) {
      const p = pts[i];
      const s = streamAt(p.x, p.z);
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(NS, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      const nx = tz, nz = -tx;
      const w = wAt(s.t);
      const y = s.wy + 0.006;
      const cur = {
        l: [p.x - nx * w, y, p.z - nz * w],
        c: [p.x, y + 0.005, p.z],
        r: [p.x + nx * w, y, p.z + nz * w],
      };
      if (prev) {
        const j = hash2D(i * 1.3, 2.1);
        const rapids = i % 9 === 0 || i % 9 === 1;
        const c0 = rapids ? cF.clone().lerp(cM, 0.45) : (j > 0.5 ? cM : cD).clone();
        const c1 = rapids ? cF.clone().lerp(cL, 0.25) : cL.clone().lerp(cM, 0.4);
        k.pushQuadUp(pos, cols, prev.l, prev.c, cur.c, cur.l, c0);
        k.pushQuadUp(pos, cols, prev.c, prev.r, cur.r, cur.c, c1);
      }
      prev = cur;
    }
    const stream = new THREE.Mesh(k.finishGeo(pos, cols), waterMat);
    stream.receiveShadow = true;
    k.root.add(stream);
    // mill pool
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.74, 16), k.mat('#2d5a64', 0.4, 0.06));
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(0.88, 1.0, 1);
    pool.position.set(5.95, 0.041, 2.95);
    k.root.add(pool);
    // edge waterfall
    const fPos: number[] = [];
    const fCol: number[] = [];
    const ROWS = 7;
    for (let i = 0; i < ROWS; i++) {
      const t0 = i / ROWS, t1 = (i + 1) / ROWS;
      const ya = 0.05 - t0 * 1.02, yb = 0.05 - t1 * 1.02;
      const xa = 6.6 - Math.pow(t0, 2.4) * 0.2, xb = 6.6 - Math.pow(t1, 2.4) * 0.2;
      const wa = 0.22 + t0 * 0.06, wb = 0.22 + t1 * 0.06;
      const cc = i % 2 ? col('#6fa6b2') : col('#437c8a');
      k.pushTri(fPos, fCol, [xa, ya, 3.2 - wa], [xa, ya, 3.2 + wa], [xb, yb, 3.2 + wb], cc);
      k.pushTri(fPos, fCol, [xa, ya, 3.2 - wa], [xb, yb, 3.2 + wb], [xb, yb, 3.2 - wb], cc);
    }
    const falls = new THREE.Mesh(k.finishGeo(fPos, fCol), fallMat);
    k.root.add(falls);
  }

  // ------------------------------------------------------------------
  // dirt paths (ribbons following the terrain)
  // ------------------------------------------------------------------
  {
    const pos: number[] = [];
    const cols: number[] = [];
    const cA = col('#b08c60'), cB = col('#a07f56'), cE = col('#87694a');
    for (const { pts: P, hw } of PATHS) {
      const curve = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)));
      const n = Math.max(14, Math.round(curve.getLength() * 8));
      const pts = curve.getPoints(n);
      const yOf = (x: number, z: number) => Math.max(heightAt(x, z), 0.05) + 0.032;
      const edge = (p: THREE.Vector3, q: THREE.Vector3, side: number) => {
        let tx = q.x - p.x, tz = q.z - p.z;
        const tl = Math.hypot(tx, tz) || 1;
        tx /= tl; tz /= tl;
        const nx = tz * side, nz = -tx * side;
        const x = p.x + nx * hw, z = p.z + nz * hw;
        return [x, yOf(x, z), z];
      };
      const mid = (p: THREE.Vector3) => [p.x, yOf(p.x, p.z), p.z];
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[i + 1];
        const j = hash2D(i * 1.9 + P[0][0], 3.3);
        const c = (j > 0.5 ? cA : cB).clone();
        k.pushQuadUp(pos, cols, edge(p, q, -1), mid(p), mid(q), edge(q, p, -1), c.clone().lerp(cE, 0.35));
        k.pushQuadUp(pos, cols, mid(p), edge(p, q, 1), edge(q, p, 1), mid(q), c);
      }
    }
    const paths = new THREE.Mesh(k.finishGeo(pos, cols), k.vcMatDS);
    paths.receiveShadow = true;
    k.root.add(paths);
  }

  // ------------------------------------------------------------------
  // crop fields
  // ------------------------------------------------------------------
  {
    const y0 = (x: number, z: number) => heightAt(x, z);
    // wheat
    for (let r = 0; r < 11; r++) {
      const x = -6.78 + r * 0.19;
      for (let c = 0; c < 9; c++) {
        const z = 0.1 + c * 0.215 + (r % 2) * 0.05;
        const j = hash2D(r * 1.7 + 0.2, c * 2.3 + 0.9);
        const h = 0.3 + 0.08 * j;
        k.addBox(k.root, 0.13, h, 0.14, x, y0(x, z) + h / 2, z, j > 0.62 ? '#dcb055' : j > 0.3 ? '#cfa049' : '#bf923f', { cast: false, ry: j * 0.6 });
      }
    }
    // plowed field with green rows
    for (let r = 0; r < 7; r++) {
      const z = 0.5 + r * 0.26;
      k.addBox(k.root, 2.05, 0.07, 0.14, -3.25, y0(-3.25, z) + 0.04, z, '#6b513a', { cast: false });
      for (let c = 0; c < 13; c++) {
        const x = -4.16 + c * 0.16;
        const j = hash2D(r * 1.3 + 0.4, c * 1.9 + 0.7);
        const h = 0.1 + 0.08 * j;
        k.addBox(k.root, 0.1, h, 0.1, x, y0(x, z) + 0.07 + h / 2, z, j > 0.55 ? '#5c8c3e' : '#4d7d34', { cast: false, ry: j });
      }
    }
    // corn (rows along x)
    for (let r = 0; r < 6; r++) {
      const z = 4.48 + r * 0.24;
      k.addBox(k.root, 2.16, 0.06, 0.12, -3.45, y0(-3.45, z) + 0.03, z, '#6b523c', { cast: false });
      for (let c = 0; c < 9; c++) {
        const x = -4.44 + c * 0.245;
        const j = hash2D(r * 2.1 + 0.3, c * 1.4 + 0.2);
        const h = 0.42 + 0.14 * j;
        k.addBox(k.root, 0.1, h, 0.1, x, y0(x, z) + h / 2, z, j > 0.5 ? '#4f8a3c' : '#457a34', { cast: false, ry: j * 0.5 });
        k.addBox(k.root, 0.15, 0.05, 0.15, x, y0(x, z) + h + 0.02, z, '#6ea24c', { cast: false, ry: j * 1.2 });
      }
    }
    // sunflowers (rows along x)
    for (let r = 0; r < 7; r++) {
      const z = 1.8 + r * 0.22;
      for (let c = 0; c < 7; c++) {
        const x = -1.52 + c * 0.22 + (r % 2) * 0.04;
        const j = hash2D(r * 1.4 + 0.8, c * 2.6 + 0.1);
        const h = 0.46 + 0.14 * j;
        const yy = y0(x, z);
        k.addCyl(k.root, 0.02, 0.026, h, 4, x, yy + h / 2, z, '#4f7d36', { cast: false });
        k.addCyl(k.root, 0.115, 0.115, 0.045, 7, x, yy + h + 0.02, z + 0.02, '#e8b826', { cast: false, rx: Math.PI / 2 });
        k.addCyl(k.root, 0.055, 0.055, 0.05, 6, x, yy + h + 0.02, z + 0.04, '#5c3d22', { cast: false, rx: Math.PI / 2 });
      }
    }
    // vegetables (rows along x)
    for (let r = 0; r < 6; r++) {
      const z = 4.54 + r * 0.2;
      for (let c = 0; c < 7; c++) {
        const x = -1.08 + c * 0.24;
        const j = hash2D(r * 1.6 + 0.9, c * 1.2 + 0.4);
        const yy = y0(x, z);
        const colr = j > 0.72 ? '#c8553c' : j > 0.42 ? '#5fa04a' : '#e0d08c';
        k.addRock(k.root, 0.085, x, yy + 0.07, z, colr, 1.1, 0.85, 1.1, j * 6);
      }
    }
  }

  // ------------------------------------------------------------------
  // fences
  // ------------------------------------------------------------------
  const fence = (x1: number, z1: number, x2: number, z2: number, h = 0.38, gap = 0.42) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(2, Math.round(len / gap) + 1);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = mix(x1, x2, t), z = mix(z1, z2, t);
      k.addBox(k.root, 0.036, h, 0.036, x, heightAt(x, z) + h / 2, z, '#7a5330', { cast: false });
    }
    const y1 = heightAt(x1, z1), y2 = heightAt(x2, z2);
    for (const ry of [h * 0.45, h * 0.82]) k.addRod(k.root, x1, y1 + ry, z1, x2, y2 + ry, z2, 0.02, '#946a40', false);
  };
  fence(-6.82, -0.05, -4.1, -0.05); // behind wheat + plowed field
  fence(-2.15, 0.4, -2.15, -0.05, 0.4);
  fence(-1.32, 4.28, 0.58, 4.28); // behind vegetable field
  fence(0.58, 4.28, 0.58, 5.78);
  fence(0.58, 5.78, -0.32, 5.78);
  fence(-4.65, 5.98, -2.3, 5.98); // behind corn
  fence(-4.65, 5.98, -4.65, 4.3);
  fence(-4.65, 4.3, -4.35, 4.3, 0.4);

  // ------------------------------------------------------------------
  // wooden bridge + stone arch bridge
  // ------------------------------------------------------------------
  const bridge = new THREE.Group();
  bridge.position.set(-0.68, 0.0, -0.97);
  bridge.rotation.y = 0.38;
  k.root.add(bridge);
  {
    const half = 0.74, wd = 0.6;
    for (let i = 0; i < 9; i++) {
      const x = -half + (i / 8) * half * 2;
      const y = 0.3 + 0.07 * Math.cos((x / half) * Math.PI * 0.5);
      k.addBox(bridge, 0.15, 0.05, wd, x, y, 0, i % 2 ? '#b3854f' : '#a67846', { cast: false, rz: -Math.sin((x / half) * Math.PI * 0.5) * 0.22 });
    }
    for (const s of [-1, 1]) {
      k.addRod(bridge, -half, 0.22, s * 0.24, half, 0.22, s * 0.24, 0.035, '#8a6038');
      for (const px of [-half, 0, half]) {
        const py = 0.3 + 0.07 * Math.cos((px / half) * Math.PI * 0.5);
        k.addBox(bridge, 0.055, 0.42, 0.055, px, py + 0.18, s * 0.28, '#7f5a36', { cast: false });
      }
      k.addRod(bridge, -half, 0.66, s * 0.28, 0, 0.74, s * 0.28, 0.025, '#a97a4c', false);
      k.addRod(bridge, 0, 0.74, s * 0.28, half, 0.66, s * 0.28, 0.025, '#a97a4c', false);
    }
  }
  const sbridge = new THREE.Group();
  sbridge.position.set(3.95, 0.0, 1.68);
  sbridge.rotation.y = -1.46;
  k.root.add(sbridge);
  {
    const R = 0.44, cy = 0.03, deck = 0.58;
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      const x = Math.cos(a) * R, y = cy + Math.sin(a) * R;
      k.addBox(sbridge, 0.19, 0.12, 0.8, x, y, 0, i % 2 ? '#9c968c' : '#8a847b', { rz: a - Math.PI / 2 });
    }
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * Math.PI, a1 = ((i + 1) / 10) * Math.PI;
      const am = (a0 + a1) / 2;
      const xm = Math.cos(am) * (R + 0.07), ym = cy + Math.sin(am) * (R + 0.07);
      const h = Math.max(0.03, deck + 0.02 - ym);
      const segLen = 2 * (R + 0.07) * Math.sin((a1 - a0) / 2) + 0.03;
      k.addBox(sbridge, segLen, h, 0.76, xm, ym + h / 2, 0, '#8f8980', { rz: am - Math.PI / 2 });
    }
    for (const s of [-1, 1]) k.addBox(sbridge, 0.34, deck + 0.02, 0.8, s * (R + 0.21), (deck + 0.02) / 2, 0, '#938d83');
    k.addBox(sbridge, 0.88, 0.46, 0.05, 0, 0.25, 0.24, '#2c3335', { cast: false });
    k.addBox(sbridge, 1.78, 0.08, 0.82, 0, deck + 0.02, 0, '#a8a299');
    for (const s of [-1, 1]) {
      k.addBox(sbridge, 1.78, 0.12, 0.09, 0, deck + 0.12, s * 0.37, '#8f8980');
      k.addBox(sbridge, 1.82, 0.035, 0.12, 0, deck + 0.19, s * 0.37, '#a39d94', { cast: false });
      for (const px of [-0.86, -0.29, 0.29, 0.86]) k.addBox(sbridge, 0.11, 0.22, 0.11, px, deck + 0.14, s * 0.37, '#7e7870', { cast: false });
    }
  }

  // ------------------------------------------------------------------
  // mill house + waterwheel + foam
  // ------------------------------------------------------------------
  const wheel = new THREE.Group();
  {
    const g = new THREE.Group();
    g.position.set(5.45, 0.05, 3.75);
    g.rotation.y = -0.35;
    k.root.add(g);
    // stone base + timber walls
    k.addBox(g, 0.98, 0.3, 0.84, 0, 0.15, 0, '#a89b88');
    k.addBox(g, 0.9, 0.34, 0.76, 0, 0.47, 0, '#b98c5c');
    for (const sx of [-0.45, 0.45]) for (const sz of [-0.38, 0.38]) k.addBox(g, 0.07, 0.36, 0.07, sx, 0.47, sz, '#8a6238', { cast: false });
    // gable roof
    const rh = 0.42;
    for (const s of [-1, 1]) {
      k.addBox(g, 0.66, 0.055, 0.94, s * 0.26, 0.95, 0, s < 0 ? '#96683f' : '#a5754a', { rz: -s * 0.62, cast: false });
    }
    k.addBox(g, 0.08, 0.07, 0.96, 0, 1.17, 0, '#7c5434', { cast: false });
    // gable triangles
    const tp: number[] = [], tc: number[] = [];
    for (const sz of [-0.38, 0.38]) {
      k.pushTri(tp, tc, [-0.45, 0.64, sz], [0.45, 0.64, sz], [0, 1.13, sz], col('#ad7f50'));
    }
    g.add(new THREE.Mesh(k.finishGeo(tp, tc), k.vcMatDS));
    k.addBox(g, 0.26, 0.38, 0.04, -0.14, 0.22, 0.43, '#4a382a', { cast: false });
    k.addBox(g, 0.18, 0.16, 0.04, 0.22, 0.52, 0.39, '#3f4a54', { cast: false });
    // chute from the wheel
    k.addBox(g, 0.16, 0.06, 0.5, 0.52, 0.32, 0.1, '#8a6238', { cast: false });
    // waterwheel
    wheel.position.set(6.05, 0.44, 3.85);
    wheel.rotation.y = 0.62;
    k.root.add(wheel);
    for (const sz of [-0.09, 0.09]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.035, 5, 14), k.mat('#8a5c36', 0.85));
      ring.position.z = sz;
      ring.castShadow = true;
      wheel.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 4, 10), k.mat('#7a5030', 0.85));
      ring2.position.z = sz;
      wheel.add(ring2);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.addBox(wheel, 0.05, 0.66, 0.05, 0, 0, 0, '#8a5c36', { rz: a, cast: false });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.addBox(wheel, 0.14, 0.035, 0.24, Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0, '#a97848', { rz: a, cast: false });
    }
    k.addCyl(wheel, 0.05, 0.05, 0.32, 6, 0, 0, 0, '#5f4028', { rx: Math.PI / 2 });
    k.ticks.push(({ t }) => { wheel.rotation.z = -t * 0.9; });
    // foam
    const foam = (x: number, y: number, z: number, r: number) => {
      for (let i = 0; i < 3; i++) k.addRock(k.root, r * (0.8 + i * 0.12), x + (i - 1) * r * 1.1, y, z + (i % 2) * r * 0.5, i % 2 ? '#f4fbfb' : '#d9eef0', 1.3, 0.5, 1.1, i * 1.7 + x);
    };
    foam(5.98, 0.1, 3.62, 0.17);
    foam(6.28, 0.09, 3.56, 0.15);
    foam(6.62, 0.05, 3.3, 0.16);
    foam(6.4, -0.8, 3.3, 0.12);
  }

  // ------------------------------------------------------------------
  // wind turbines on the hill
  // ------------------------------------------------------------------
  {
    const rotors: THREE.Group[] = [];
    const spec: Array<[number, number, number, number]> = [
      [-5.6, -0.8, 2.0, 0.8], [-6.1, -3.7, 2.6, 0.86], [-4.7, -4.8, 2.4, 0.82],
    ];
    spec.forEach(([x, z, th, bs], idx) => {
      const by = heightAt(x, z) - 0.03;
      const g = new THREE.Group();
      g.position.set(x, by, z);
      k.root.add(g);
      const segs = 3;
      for (let s = 0; s < segs; s++) {
        const r0 = mix(0.145, 0.08, s / segs), r1 = mix(0.145, 0.08, (s + 1) / segs);
        k.addCyl(g, r1, r0, th / segs + 0.01, 8, 0, (th * (s + 0.5)) / segs, 0, s === 0 ? '#f2f3ef' : s === 1 ? '#eef0ec' : '#e9ebe7');
      }
      k.addBox(g, 0.19, 0.15, 0.3, 0, th + 0.01, -0.02, '#e9ebe7');
      const rotor = new THREE.Group();
      rotor.position.set(0, th + 0.01, 0.18);
      rotor.rotation.y = 0.5;
      g.add(rotor);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 8), k.mat('#e4e6e2', 0.7));
      hub.rotation.x = Math.PI / 2;
      rotor.add(hub);
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Group();
        blade.rotation.z = (i / 3) * Math.PI * 2 + idx * 0.5;
        rotor.add(blade);
        k.addBox(blade, 0.13, bs, 0.04, 0, bs * 0.5 + 0.07, 0, '#f6f7f4', { cast: false });
        k.addBox(blade, 0.11, 0.12, 0.045, 0, bs + 0.11, 0, '#d84a3a', { cast: false });
      }
      rotors.push(rotor);
    });
    k.ticks.push(({ t }) => { for (let i = 0; i < rotors.length; i++) rotors[i].rotation.z = t * (0.95 + i * 0.1) + i; });
  }

  // ------------------------------------------------------------------
  // red barn + silo
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.position.set(1.5, 0.05, -3.91);
    g.rotation.y = -0.42;
    g.scale.setScalar(0.88);
    k.root.add(g);
    const W = 1.85, D = 1.45, WH = 1.15, GH = 0.72;
    const red = '#a83f36', redD = '#923630', roof = '#54473f', trim = '#efe8dc';
    k.addBox(g, W, WH, D, 0, WH / 2, 0, red);
    // gables
    const tp: number[] = [], tc: number[] = [];
    for (const sz of [-D / 2, D / 2]) k.pushTri(tp, tc, [-W / 2, WH, sz], [W / 2, WH, sz], [0, WH + GH, sz], col(red));
    g.add(new THREE.Mesh(k.finishGeo(tp, tc), k.vcMatDS));
    // roof slabs
    const ang = Math.atan2(GH, W / 2);
    const slope = Math.hypot(W / 2, GH) + 0.12;
    for (const s of [-1, 1]) k.addBox(g, slope, 0.08, D + 0.22, s * W / 4, WH + GH / 2 + 0.03, 0, roof, { rz: -s * ang });
    // corner trim
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addBox(g, 0.08, WH, 0.08, sx * (W / 2 - 0.02), WH / 2, sz * (D / 2 - 0.02), trim, { cast: false });
    // front (+z) big door with X braces + hayloft
    k.addBox(g, 0.84, 1.0, 0.05, 0, 0.5, D / 2 + 0.02, trim, { cast: false });
    k.addBox(g, 0.36, 0.94, 0.05, -0.2, 0.48, D / 2 + 0.04, redD, { cast: false });
    k.addBox(g, 0.36, 0.94, 0.05, 0.2, 0.48, D / 2 + 0.04, redD, { cast: false });
    for (const s of [-1, 1]) k.addRod(g, -0.36, 0.06, D / 2 + 0.08, -0.04, 0.9, D / 2 + 0.08, 0.025, trim, false);
    for (const s of [-1, 1]) k.addRod(g, 0.04, 0.06, D / 2 + 0.08, 0.36, 0.9, D / 2 + 0.08, 0.025, trim, false);
    k.addBox(g, 0.36, 0.3, 0.05, 0, 1.3, D / 2 + 0.02, trim, { cast: false });
    k.addBox(g, 0.26, 0.22, 0.05, 0, 1.3, D / 2 + 0.04, '#46362c', { cast: false });
    // side (+x) windows
    for (const lz of [-0.42, 0, 0.42]) {
      k.addBox(g, 0.05, 0.34, 0.26, W / 2 + 0.02, 0.72, lz, trim, { cast: false });
      k.addBox(g, 0.05, 0.26, 0.18, W / 2 + 0.035, 0.72, lz, '#3d444e', { cast: false });
    }
    // cupola + weathervane
    k.addBox(g, 0.32, 0.28, 0.32, 0, WH + GH + 0.1, 0, trim);
    k.addBox(g, 0.12, 0.16, 0.04, 0, WH + GH + 0.1, 0.17, '#46362c', { cast: false });
    const cr = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.24, 4), k.mat(roof, 0.85));
    cr.position.set(0, WH + GH + 0.36, 0);
    cr.rotation.y = Math.PI / 4;
    cr.castShadow = true;
    g.add(cr);
    k.addRod(g, 0, WH + GH + 0.46, 0, 0, WH + GH + 0.78, 0, 0.018, '#4a4640', false);
    k.addBox(g, 0.2, 0.05, 0.02, 0.06, WH + GH + 0.72, 0, '#4a4640', { cast: false });

    // silo behind the barn
    const sx = 2.06, sz = -4.78;
    const sg = new THREE.Group();
    sg.position.set(sx, 0.05, sz);
    k.root.add(sg);
    k.addCyl(sg, 0.3, 0.32, 1.42, 12, 0, 0.71, 0, '#9a958a');
    for (let i = 0; i < 5; i++) k.addCyl(sg, 0.325, 0.325, 0.035, 12, 0, 0.2 + i * 0.28, 0, '#7f7a6f', { cast: false });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#77736b', 0.8));
    dome.position.y = 1.42;
    dome.castShadow = true;
    sg.add(dome);
    k.addCyl(sg, 0.03, 0.03, 0.16, 6, 0, 1.78, 0, '#7c7a74', { cast: false });
  }

  // ------------------------------------------------------------------
  // farmhouse (white, dark roof, porch, chimney + smoke)
  // ------------------------------------------------------------------
  const smoke: THREE.Mesh[] = [];
  {
    const g = new THREE.Group();
    g.position.set(3.82, 0.05, -3.55);
    g.rotation.y = -0.22;
    g.scale.set(1.06, 1.26, 1.06);
    k.root.add(g);
    const wall = '#e2dbcc', roof = '#4f535b', dark = '#39414d';
    // main block (ridge along x)
    k.addBox(g, 1.3, 0.82, 0.9, 0, 0.41, 0, wall);
    const tp: number[] = [], tc: number[] = [];
    for (const sxx of [-0.65, 0.65]) k.pushTri(tp, tc, [sxx, 0.82, -0.45], [sxx, 0.82, 0.45], [sxx, 1.24, 0], col(wall));
    g.add(new THREE.Mesh(k.finishGeo(tp, tc), k.vcMatDS));
    const a1 = Math.atan2(0.42, 0.45), sl1 = Math.hypot(0.45, 0.42) + 0.1;
    for (const s of [-1, 1]) k.addBox(g, 1.46, 0.07, sl1, 0, 0.82 + 0.21, s * 0.225, roof, { rx: s * a1 });
    // front gable wing (+z)
    k.addBox(g, 0.56, 0.76, 0.5, 0.28, 0.38, 0.62, wall);
    const tp2: number[] = [], tc2: number[] = [];
    for (const sxx of [0.0, 0.56]) k.pushTri(tp2, tc2, [sxx, 0.76, 1.12], [sxx, 0.76, 0.36], [sxx, 1.16, 0.74], col(wall));
    g.add(new THREE.Mesh(k.finishGeo(tp2, tc2), k.vcMatDS));
    const a2 = Math.atan2(0.4, 0.38), sl2 = Math.hypot(0.38, 0.4) + 0.1;
    for (const s of [-1, 1]) k.addBox(g, 0.72, 0.065, sl2, 0.28, 0.76 + 0.2, 0.74 + s * 0.19, roof, { rx: -s * a2 });
    // windows
    k.addBox(g, 0.22, 0.28, 0.05, 0.28, 0.46, 1.13, '#efe9dd', { cast: false });
    k.addBox(g, 0.16, 0.21, 0.05, 0.28, 0.46, 1.145, dark, { cast: false });
    k.addBox(g, 0.2, 0.26, 0.05, 0.28, 0.88, 1.09, '#efe9dd', { cast: false });
    k.addBox(g, 0.14, 0.19, 0.05, 0.28, 0.88, 1.105, dark, { cast: false });
    k.addBox(g, 0.22, 0.28, 0.05, -0.36, 0.48, 0.47, '#efe9dd', { cast: false });
    k.addBox(g, 0.16, 0.21, 0.05, -0.36, 0.48, 0.485, dark, { cast: false });
    k.addBox(g, 0.05, 0.28, 0.22, 0.67, 0.48, -0.22, '#efe9dd', { cast: false });
    k.addBox(g, 0.05, 0.21, 0.16, 0.685, 0.48, -0.22, dark, { cast: false });
    // porch on the left-front
    k.addBox(g, 0.46, 0.05, 0.4, -0.36, 0.74, 0.66, roof, { rx: 0.2, cast: false });
    for (const px of [-0.56, -0.16]) k.addBox(g, 0.05, 0.72, 0.05, px, 0.36, 0.82, '#dcd5c6', { cast: false });
    k.addBox(g, 0.2, 0.36, 0.05, -0.36, 0.2, 0.47, '#7a4a3a', { cast: false });
    k.addBox(g, 0.28, 0.07, 0.15, -0.36, 0.035, 0.52, '#b8b2a4', { cast: false });
    // chimney + smoke
    k.addBox(g, 0.18, 0.58, 0.18, -0.3, 1.32, -0.1, '#9c9080');
    k.addBox(g, 0.22, 0.06, 0.22, -0.3, 1.62, -0.1, '#857a6c', { cast: false });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 1), k.mat('#eef0f0', 0.95));
      m.position.set(-0.3, 1.72 + i * 0.2, -0.1);
      g.add(m);
      smoke.push(m);
    }
  }

  // ------------------------------------------------------------------
  // Dutch windmill at the right corner
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.position.set(5.15, 0.05, -5.18);
    g.rotation.y = 0.32;
    g.scale.setScalar(1.12);
    k.root.add(g);
    k.addCyl(g, 0.5, 0.56, 0.4, 8, 0, 0.2, 0, '#a59c90');
    k.addCyl(g, 0.43, 0.47, 0.06, 8, 0, 0.43, 0, '#8e867c', { cast: false });
    k.addCyl(g, 0.24, 0.42, 1.24, 8, 0, 0.43 + 0.62, 0, '#8f6240');
    k.addCyl(g, 0.45, 0.47, 0.06, 8, 0, 0.58, 0, '#7a5236', { cast: false });
    k.addCyl(g, 0.28, 0.3, 0.05, 8, 0, 0.98, 0, '#6b4a32', { cast: false });
    // door + windows
    k.addBox(g, 0.2, 0.36, 0.06, 0, 0.56, 0.4, '#5a3e2a', { cast: false });
    k.addBox(g, 0.12, 0.16, 0.05, 0, 1.2, 0.27, '#3f3428', { cast: false });
    k.addBox(g, 0.12, 0.16, 0.05, 0.18, 1.1, 0.2, '#3f3428', { cast: false, ry: 0.7 });
    // cap
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.4, 8), k.mat('#5b4a3e', 0.85));
    cap.position.y = 1.68 + 0.19;
    cap.castShadow = true;
    g.add(cap);
    k.addCyl(g, 0.36, 0.37, 0.07, 8, 0, 1.69, 0, '#4c3d33', { cast: false });
    // sails
    const sails = new THREE.Group();
    sails.position.set(0, 1.6, 0.38);
    g.add(sails);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.2, 8), k.mat('#5a4030', 0.8));
    hub.rotation.x = Math.PI / 2;
    sails.add(hub);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i / 4) * Math.PI * 2 + 0.35;
      sails.add(arm);
      k.addBox(arm, 0.055, 0.98, 0.05, 0, 0.49, 0, '#7c5634', { cast: false });
      k.addBox(arm, 0.03, 0.86, 0.03, 0.21, 0.52, 0.01, '#8a6238', { cast: false });
      for (let s = 0; s < 6; s++) {
        k.addBox(arm, 0.22, 0.028, 0.028, 0.1, 0.18 + s * 0.14, 0.01, '#b08a5c', { cast: false });
      }
      k.addBox(arm, 0.17, 0.74, 0.015, 0.11, 0.52, 0.005, i % 2 ? '#d9cfba' : '#cfc4ac', { cast: false });
    }
    k.ticks.push(({ t }) => { sails.rotation.z = -t * 0.55; });
  }

  // ------------------------------------------------------------------
  // fenced pasture with cows and sheep
  // ------------------------------------------------------------------
  {
    const x0 = 4.62, x1 = 6.42, z0 = -3.3, z1 = -0.3;
    fence(x0, z1, x0, z0);
    fence(x0, z0, x1, z0);
    fence(x1, z0, x1, z1);
    fence(x0, z1, 5.35, z1);
    fence(5.8, z1, x1, z1);
    const cow = (x: number, z: number, ry: number) => {
      const g = new THREE.Group();
      g.position.set(x, heightAt(x, z), z);
      g.rotation.y = ry;
      k.root.add(g);
      k.addBox(g, 0.32, 0.26, 0.62, 0, 0.38, 0, '#f4f0e6');
      k.addBox(g, 0.335, 0.15, 0.26, 0, 0.42, 0.1, '#3a3a3a', { cast: false });
      k.addBox(g, 0.335, 0.1, 0.16, 0, 0.33, -0.18, '#3a3a3a', { cast: false });
      k.addBox(g, 0.2, 0.2, 0.22, 0, 0.5, 0.4, '#f4f0e6');
      k.addBox(g, 0.22, 0.1, 0.1, 0, 0.58, 0.46, '#3a3a3a', { cast: false });
      for (const sx of [-0.11, 0.11]) for (const sz of [-0.22, 0.22]) k.addBox(g, 0.07, 0.26, 0.07, sx, 0.13, sz, '#333333', { cast: false });
    };
    cow(5.55, -2.95, 2.5);
    cow(6.0, -3.08, 2.1);
    const sheep = (x: number, z: number, ry: number, s = 1) => {
      const y = heightAt(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      g.scale.setScalar(s);
      k.root.add(g);
      k.addRock(g, 0.17, 0, 0.24, 0, '#f5f1e6', 1.0, 0.9, 1.25, x * 3.1 + z);
      k.addBox(g, 0.1, 0.11, 0.15, 0, 0.27, 0.19, '#4a423c', { cast: false });
      for (const sx of [-0.08, 0.08]) for (const sz of [-0.1, 0.1]) k.addBox(g, 0.04, 0.14, 0.04, sx, 0.07, sz, '#4a423c', { cast: false });
    };
    sheep(5.2, -1.65, 2.4);
    sheep(5.55, -1.15, 2.0);
    sheep(5.9, -0.95, 2.8);
    sheep(5.65, -1.95, 1.8, 0.95);
    sheep(6.1, -1.55, 2.2, 0.9);
    for (const [x, z] of [[5.05, -1.9], [6.08, -2.05]]) {
      k.addCyl(k.root, 0.19, 0.19, 0.32, 9, x, heightAt(x, z) + 0.19, z, '#e4c469', { ry: 0.5 });
    }
  }

  // ------------------------------------------------------------------
  // trees
  // ------------------------------------------------------------------
  const roundTree = (x: number, z: number, s: number, seed: number) => {
    const y = heightAt(x, z);
    k.addCyl(k.root, 0.06 * s, 0.09 * s, 0.55 * s, 6, x, y + 0.27 * s, z, '#8a5f3a');
    const cols = ['#5f8a3e', '#6f9a4a', '#7ea552', '#527a36'];
    k.addRock(k.root, 0.4 * s, x, y + 0.92 * s, z, cols[seed % 2], 1.0, 0.95, 1.0, seed * 1.3);
    k.addRock(k.root, 0.3 * s, x - 0.26 * s, y + 0.78 * s, z + 0.1 * s, cols[(seed + 1) % 3], 1.0, 0.9, 1.0, seed * 1.7 + 1);
    k.addRock(k.root, 0.28 * s, x + 0.27 * s, y + 0.8 * s, z - 0.08 * s, cols[(seed + 2) % 3], 1.0, 0.9, 1.0, seed * 2.1 + 2);
    k.addRock(k.root, 0.25 * s, x + 0.05 * s, y + 1.16 * s, z + 0.04 * s, cols[2], 1.0, 0.9, 1.0, seed * 2.5 + 3);
  };
  roundTree(-5.55, 6.3, 0.95, 1);
  roundTree(-5.82, 5.55, 0.9, 2);
  roundTree(5.62, -6.18, 1.0, 3);
  roundTree(6.18, -6.32, 0.8, 4);
  const pine = (x: number, z: number, s: number) => addPine(k, x, heightAt(x, z) - 0.02, z, s, false, 1);
  pine(-5.3, -3.5, 0.78);
  pine(-4.5, -3.9, 0.72);
  pine(-3.7, -4.3, 0.8);
  pine(6.23, -5.72, 0.62);
  pine(-4.82, 5.25, 0.62);
  pine(-5.05, 6.0, 0.66);
  pine(-5.35, 4.92, 0.56);

  // ------------------------------------------------------------------
  // props: truck, tractor, farm stand, cart, signposts, poles, hay, crates
  // ------------------------------------------------------------------
  {
    // pickup truck
    const g = new THREE.Group();
    g.position.set(-3.42, heightAt(-3.42, 3.3), 3.3);
    g.rotation.y = 1.5;
    g.scale.setScalar(0.82);
    k.root.add(g);
    k.addBox(g, 0.48, 0.16, 0.92, 0, 0.3, 0, '#dccdb0');
    k.addBox(g, 0.44, 0.08, 0.42, 0, 0.4, -0.24, '#b9b2a2', { cast: false });
    k.addBox(g, 0.44, 0.24, 0.4, 0, 0.48, 0.2, '#e0d2b6');
    k.addBox(g, 0.38, 0.14, 0.04, 0, 0.5, 0.41, '#46525c', { cast: false });
    k.addBox(g, 0.5, 0.04, 0.06, 0, 0.24, 0.47, '#c8c2b4', { cast: false });
    for (const sx of [-0.26, 0.26]) for (const sz of [-0.3, 0.3]) k.addCyl(g, 0.115, 0.115, 0.08, 8, sx, 0.13, sz, '#3a3a3a', { rz: Math.PI / 2 });
    // tractor
    const tr = new THREE.Group();
    tr.position.set(2.66, heightAt(2.66, -1.63), -1.63);
    tr.rotation.y = -0.5;
    k.root.add(tr);
    k.addBox(tr, 0.32, 0.26, 0.56, 0, 0.42, 0.05, '#c8552f');
    k.addBox(tr, 0.26, 0.2, 0.3, 0, 0.42, 0.44, '#b54a29');
    k.addBox(tr, 0.3, 0.26, 0.3, 0, 0.68, -0.18, '#3c4247', { cast: false });
    for (const sx of [-0.2, 0.2]) k.addCyl(tr, 0.21, 0.21, 0.09, 10, sx, 0.21, -0.2, '#33373a', { rz: Math.PI / 2 });
    for (const sx of [-0.17, 0.17]) k.addCyl(tr, 0.13, 0.13, 0.08, 8, sx, 0.13, 0.42, '#33373a', { rz: Math.PI / 2 });
    k.addCyl(tr, 0.02, 0.025, 0.34, 5, 0.1, 0.72, 0.36, '#3a3a3a', { cast: false });

    // farm stand
    const st = new THREE.Group();
    st.position.set(3.33, heightAt(3.33, 5.84), 5.84);
    st.rotation.y = 0.35;
    st.scale.setScalar(0.78);
    k.root.add(st);
    for (const sx of [-0.46, 0.46]) for (const sz of [-0.3, 0.3]) k.addBox(st, 0.07, 0.82, 0.07, sx, 0.41, sz, '#8a6238');
    k.addBox(st, 0.98, 0.12, 0.5, 0, 0.42, 0.06, '#b98a5a');
    k.addBox(st, 0.94, 0.5, 0.07, 0, 0.3, -0.3, '#a97a4c');
    for (const s of [-1, 1]) k.addBox(st, 1.08, 0.055, 0.42, 0, 0.9, s * 0.17, s < 0 ? '#8a6a4c' : '#9a7652', { rx: -s * 0.5, cast: false });
    k.addBox(st, 1.1, 0.06, 0.08, 0, 1.0, 0, '#7a5a3e', { cast: false });
    k.addBox(st, 0.24, 0.2, 0.2, -0.28, 0.56, 0.06, '#c9964a', { cast: false });
    k.addBox(st, 0.2, 0.16, 0.2, 0.02, 0.54, 0.08, '#d9a84e', { cast: false });
    k.addBox(st, 0.18, 0.18, 0.18, 0.3, 0.55, 0.06, '#7a9a4a', { cast: false });
    k.addBox(st, 0.34, 0.42, 0.05, 0.56, 0.36, 0.3, '#d9c08e', { ry: 0.5, cast: false });
    k.addCyl(st, 0.06, 0.075, 0.14, 7, -0.54, 0.07, 0.34, '#b6784a', { cast: false });

    // hay cart
    const cg = new THREE.Group();
    cg.position.set(5.22, heightAt(5.22, 5.54), 5.54);
    cg.rotation.y = 0.5;
    cg.scale.setScalar(0.85);
    k.root.add(cg);
    k.addBox(cg, 0.56, 0.09, 0.74, 0, 0.32, 0, '#a97a4c');
    for (const s of [-1, 1]) k.addBox(cg, 0.05, 0.2, 0.74, s * 0.27, 0.44, 0, '#b98a5a', { cast: false });
    k.addBox(cg, 0.62, 0.3, 0.72, 0, 0.52, 0, '#e3c266');
    k.addBox(cg, 0.56, 0.12, 0.66, 0, 0.72, 0, '#eacb72', { cast: false });
    for (const s of [-1, 1]) k.addCyl(cg, 0.2, 0.2, 0.07, 10, s * 0.32, 0.2, 0, '#7a5534', { rz: Math.PI / 2 });
    for (const s of [-1, 1]) k.addRod(cg, s * 0.2, 0.34, -0.38, s * 0.2, 0.2, -0.72, 0.025, '#8a6238', false);

    // signposts
    const sign = (x: number, z: number, ry: number) => {
      const y = heightAt(x, z);
      const sg = new THREE.Group();
      sg.position.set(x, y, z);
      sg.rotation.y = ry;
      k.root.add(sg);
      k.addBox(sg, 0.06, 0.72, 0.06, 0, 0.36, 0, '#8f653e');
      k.addBox(sg, 0.42, 0.17, 0.04, 0.06, 0.6, 0.03, '#d2b382', { cast: false });
      k.addBox(sg, 0.34, 0.14, 0.04, -0.05, 0.4, -0.03, '#c4a474', { cast: false });
    };
    sign(4.3, 5.55, 0.5);
    sign(2.1, 5.25, -0.4);

    // utility poles + wire
    const pole = (x: number, z: number) => {
      const y = heightAt(x, z);
      k.addCyl(k.root, 0.035, 0.05, 1.55, 6, x, y + 0.78, z, '#8a6a4a');
      k.addBox(k.root, 0.52, 0.05, 0.05, x, y + 1.4, z, '#7a5c3e', { cast: false, ry: 0.4 });
      for (const s of [-1, 1]) k.addCyl(k.root, 0.025, 0.025, 0.06, 5, x + s * 0.2 * Math.cos(0.4), y + 1.45, z - s * 0.2 * Math.sin(0.4), '#e8e4d8', { cast: false });
    };
    pole(0.78, 4.72);
    pole(1.52, 3.02);
    k.addRod(k.root, 0.78, 1.45, 4.72, 1.15, 1.36, 3.87, 0.012, '#4a4238', false);
    k.addRod(k.root, 1.15, 1.36, 3.87, 1.52, 1.45, 3.02, 0.012, '#4a4238', false);

    // hay bales near the barn
    const bale = (x: number, z: number, ry: number) => {
      k.addBox(k.root, 0.34, 0.24, 0.24, x, heightAt(x, z) + 0.12, z, '#e5c66a', { ry });
      k.addBox(k.root, 0.36, 0.05, 0.26, x, heightAt(x, z) + 0.21, z, '#d3b055', { ry, cast: false });
    };
    bale(0.38, -1.74, 0.3);
    bale(0.82, -1.78, 0.5);
    bale(0.6, -2.2, 0.2);
    bale(1.15, -2.5, 0.6);
    bale(2.0, -2.92, 0.4);
    bale(0.95, -1.2, 0.15);
    // fence line by the hay pen
    fence(0.2, -1.55, 1.2, -1.6, 0.36, 0.34);
    fence(0.2, -1.55, 0.22, -2.35, 0.36, 0.34);

    // crates / beehives at the right corner
    const crate = (x: number, z: number, ry: number, c: string) => {
      const y = heightAt(x, z);
      k.addBox(k.root, 0.3, 0.28, 0.3, x, y + 0.14, z, c, { ry });
      k.addBox(k.root, 0.33, 0.045, 0.33, x, y + 0.3, z, '#b98a4a', { ry, cast: false });
    };
    crate(5.28, -5.95, 0.3, '#d9a94e');
    crate(5.52, -5.8, 0.1, '#e0b85c');
    crate(5.4, -6.1, 0.5, '#cf9a44');
    bale(5.02, -5.72, 0.4);
    bale(5.78, -5.55, 0.9);
  }

  // ------------------------------------------------------------------
  // rocks: cliff lip boulders, skirt outcrops, stream rocks, tufts
  // ------------------------------------------------------------------
  {
    const rock = (x: number, y: number, z: number, r: number, c: string, sy = 0.8, seed = 1) => k.addRock(k.root, r, x, y, z, c, 1.0, sy, 0.9, seed);
    // boulders on the lip
    rock(-3.25, 0.18, 6.42, 0.3, '#7d7463', 0.95, 1.1);
    rock(-1.85, 0.14, 6.5, 0.24, '#6f6656', 0.8, 2.2);
    rock(-0.45, 0.12, 6.55, 0.2, '#857b69', 0.75, 3.3);
    rock(1.75, 0.12, 6.5, 0.22, '#766d5c', 0.7, 4.4);
    rock(6.32, 0.12, 5.6, 0.26, '#7d7463', 0.8, 5.5);
    rock(6.38, 0.12, 1.25, 0.22, '#6f6656', 0.75, 6.6);
    rock(6.36, 0.1, -0.9, 0.24, '#857b69', 0.8, 7.7);
    rock(-6.42, 0.12, 3.3, 0.26, '#7d7463', 0.8, 8.8);
    rock(-6.38, 0.14, 1.75, 0.22, '#6f6656', 0.75, 9.9);
    rock(-5.55, 0.1, 6.1, 0.22, '#7d7463', 0.7, 10.3);
    // rocky outcrops on the hill slopes
    for (const [x, z, r, c, seed] of [
      [-2.95, -3.35, 0.42, '#7a7160', 51], [-2.62, -3.95, 0.36, '#6a6152', 52], [-3.15, -4.35, 0.32, '#857b69', 53],
      [-2.45, -2.95, 0.28, '#736a59', 54], [-3.5, -4.55, 0.26, '#7a7160', 55],
      [-5.35, -2.35, 0.3, '#7a7160', 56], [-5.95, -2.85, 0.26, '#6a6152', 57], [-4.95, -4.55, 0.28, '#857b69', 58],
    ] as Array<[number, number, number, string, number]>) {
      rock(x, heightAt(x, z) - 0.02, z, r, c, 0.85, seed);
    }
    // outcrops on the skirt
    const skirtRock = (deg: number, t: number, r: number, c: string, seed: number) => {
      const th = (deg * Math.PI) / 180;
      const cs = Math.cos(th), sn = Math.sin(th);
      const rr = sqR(cs, sn) * 1.012;
      const depth = 1.3 + 0.22 * Math.cos(2 * (th - Math.PI / 4));
      rock(cs * rr, 0.055 - depth * t, sn * rr, r, c, 0.9, seed);
    };
    skirtRock(128, 0.42, 0.34, '#584f42', 61);
    skirtRock(140, 0.66, 0.31, '#73695a', 62);
    skirtRock(151, 0.34, 0.36, '#665d4e', 63);
    skirtRock(163, 0.6, 0.32, '#584f42', 64);
    skirtRock(174, 0.34, 0.31, '#73695a', 65);
    skirtRock(186, 0.56, 0.34, '#665d4e', 66);
    skirtRock(197, 0.38, 0.31, '#584f42', 67);
    skirtRock(22, 0.44, 0.32, '#73695a', 68);
    skirtRock(31, 0.64, 0.29, '#665d4e', 69);
    skirtRock(44, 0.36, 0.34, '#584f42', 70);
    skirtRock(330, 0.54, 0.29, '#73695a', 71);
    skirtRock(342, 0.36, 0.32, '#665d4e', 72);
    skirtRock(353, 0.6, 0.29, '#584f42', 73);
    skirtRock(50, 0.32, 0.22, '#665d4e', 21);
    skirtRock(66, 0.52, 0.19, '#584f42', 22);
    skirtRock(86, 0.3, 0.22, '#73695a', 23);
    skirtRock(108, 0.48, 0.20, '#665d4e', 24);
    skirtRock(132, 0.3, 0.20, '#584f42', 25);
    skirtRock(158, 0.46, 0.19, '#73695a', 26);
    skirtRock(180, 0.3, 0.22, '#665d4e', 27);
    skirtRock(208, 0.42, 0.19, '#584f42', 28);
    skirtRock(-12, 0.4, 0.24, '#665d4e', 29);
    skirtRock(10, 0.52, 0.19, '#665d4e', 30);
    // stream rocks
    for (const [x, z, r, c, seed] of [
      [0.35, 1.35, 0.13, '#7a7160', 41], [0.55, 1.62, 0.1, '#6a6152', 42], [1.95, 2.24, 0.12, '#7a7160', 43],
      [3.38, 1.78, 0.13, '#6a6152', 44], [4.62, 1.8, 0.12, '#7a7160', 45], [5.05, 1.98, 0.14, '#736a59', 46],
      [-1.5, -2.2, 0.12, '#736a59', 47], [-2.0, -3.1, 0.13, '#7a7160', 48], [5.9, 3.35, 0.12, '#736a59', 49],
      [-2.05, -3.65, 0.14, '#7a7160', 50], [-1.05, -1.2, 0.12, '#736a59', 74], [-0.45, 0.15, 0.12, '#7a7160', 75],
    ] as Array<[number, number, number, string, number]>) {
      rock(x, heightAt(x, z) + 0.03, z, r, c, 0.8, seed);
    }
    // white water at the rapids
    for (const [x, z, r] of [[0.15, 1.05, 0.11], [0.45, 1.5, 0.1], [1.72, 2.2, 0.12], [2.05, 2.22, 0.1], [3.3, 1.76, 0.11], [3.9, 1.8, 0.1], [4.4, 1.78, 0.1], [-1.65, -2.5, 0.13], [-1.95, -3.0, 0.12], [-2.2, -3.5, 0.12]] as Array<[number, number, number]>) {
      const s = streamAt(x, z);
      k.addRock(k.root, r, x, s.wy + 0.03, z, '#f1f9f9', 1.4, 0.35, 1.1, x * 3 + z);
    }
    // grass tufts and flowers
    for (let i = 0; i < 46; i++) {
      const x = (hash2D(i * 1.7, 2.3) - 0.5) * 12.6, z = (hash2D(i * 2.9, 5.1) - 0.5) * 12.6;
      if (Math.hypot(x, z) > sqR(x, z) - 0.35) continue;
      if (hillAt(x, z) > 0.25) continue;
      if (streamAt(x, z).d < 0.8) continue;
      if (distToPath(x, z) < 0.55) continue;
      let inField = false;
      for (const f of FIELDS) if (x > f.x0 - 0.15 && x < f.x1 + 0.15 && z > f.z0 - 0.15 && z < f.z1 + 0.15) inField = true;
      if (inField) continue;
      const y = heightAt(x, z);
      const c = i % 5 === 0 ? '#e9e4d2' : i % 5 === 1 ? '#d9c258' : '#5f8a3e';
      k.addRock(k.root, i % 5 < 2 ? 0.05 : 0.075, x, y + 0.05, z, c, 1.0, 0.75, 1.0, i * 1.3);
    }
  }

  // ------------------------------------------------------------------
  // clouds + birds
  // ------------------------------------------------------------------
  const cloudGroups: Array<{ g: THREE.Group; x: number; ph: number }> = [];
  {
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#fbfbf8', roughness: 1, flatShading: true, emissive: new THREE.Color('#8a8a86'), emissiveIntensity: 0.45 });
    const puff = (parent: THREE.Object3D, x: number, y: number, z: number, r: number) => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
      m.position.set(x, y, z);
      m.scale.y = 0.78;
      parent.add(m);
    };
    const cloud = (x: number, y: number, z: number, s: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      k.root.add(g);
      puff(g, 0, 0, 0, 0.5 * s);
      puff(g, -0.45 * s, -0.07 * s, 0.04, 0.36 * s);
      puff(g, 0.46 * s, -0.05 * s, -0.04, 0.4 * s);
      puff(g, 0.12 * s, 0.2 * s, 0, 0.34 * s);
      puff(g, -0.2 * s, 0.1 * s, 0.12 * s, 0.3 * s);
      cloudGroups.push({ g, x, ph: cloudGroups.length * 1.7 });
    };
    cloud(-0.4, 5.5, 7.7, 1.0);
    cloud(5.0, 5.7, 0.1, 1.1);
    cloud(8.1, 5.3, 1.2, 0.7);
  }
  {
    const flocks: THREE.Group[] = [];
    const flock = (cx: number, cy: number, cz: number, n: number, seed: number) => {
      const g = new THREE.Group();
      g.position.set(cx, cy, cz);
      k.root.add(g);
      for (let i = 0; i < n; i++) {
        const b = new THREE.Group();
        const sc = 0.75 + hash2D(i + seed, 2.2) * 0.4;
        k.addBox(b, 0.2 * sc, 0.02, 0.055, -0.06 * sc, 0, 0, '#4c4c4c', { cast: false, rz: 0.3 });
        k.addBox(b, 0.2 * sc, 0.02, 0.055, 0.06 * sc, 0, 0, '#4c4c4c', { cast: false, rz: -0.3 });
        b.position.set((hash2D(i * 1.3, seed) - 0.5) * 0.8, (hash2D(i * 2.1, seed + 1) - 0.5) * 0.4, (hash2D(i * 3.3, seed + 2) - 0.5) * 0.6);
        b.rotation.y = 0.6;
        g.add(b);
      }
      flocks.push(g);
    };
    flock(0.9, 5.35, 8.2, 3, 1.3);
    flock(3.1, 4.95, 1.15, 3, 4.7);
    k.ticks.push(({ t }) => {
      for (let i = 0; i < flocks.length; i++) {
        flocks[i].position.x = (i === 0 ? 0.9 : 3.1) + Math.sin(t * 0.45 + i * 2) * 0.45;
        flocks[i].position.y = (i === 0 ? 5.35 : 4.95) + Math.sin(t * 0.9 + i) * 0.08;
      }
    });
  }

  // ------------------------------------------------------------------
  // animation: clouds, smoke
  // ------------------------------------------------------------------
  k.ticks.push(({ t }) => {
    for (const c of cloudGroups) c.g.position.x = c.x + Math.sin(t * 0.06 + c.ph) * 0.5;
    for (let i = 0; i < smoke.length; i++) {
      const ph = ((t * 0.22 + i * 0.25) % 1 + 1) % 1;
      const sc = 0.5 + ph * 1.5;
      smoke[i].scale.setScalar(sc);
      smoke[i].position.y = 1.72 + ph * 0.9;
      smoke[i].position.x = -0.3 + Math.sin(ph * 4 + i) * 0.08 + ph * 0.22;
    }
  });

  k.addShadow(0.72, 22);
}

export function WindmillFarmValley({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: WindmillFarmValleyProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [25.13, 14.235, 24.695], target: [0, 0, 0], fov: 20, bg: '#ece6d9' },
    buildFarmValley,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Windmill Farm Valley diorama" />;
}

export default WindmillFarmValley;
