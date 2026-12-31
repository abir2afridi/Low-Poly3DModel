import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, addGableHouse, addPine, addPuff, addSquarePlinth,
  hash2D, useDiorama, type DioramaProps, type Kit,
} from './dioramaKit';

export interface LighthouseHarborVillageProps extends DioramaProps {}

function buildHarborVillage(k: Kit) {
  const H = 6.0;
  const WATER_Y = 0.56;
  const SEABED = 0.04;
  const POOL_Y = 1.0;
  const LAND_Y = 0.95;

  addSquarePlinth(k, H, { top: '#7d9a4e', soil: '#b1835b', deep: '#7d6248' });
  k.addShadow(0.72, 22);

  // ------------------------------------------------------------
  // helpers
  // ------------------------------------------------------------
  const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (t: number) => {
    const x = clamp01(t);
    return x * x * (3 - 2 * x);
  };
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;

  const plateau = (
    cx: number, cz: number, r: number, h: number, edge: number, x: number, z: number,
  ): number => {
    const d = Math.hypot(x - cx, z - cz);
    if (d >= r) return 0;
    return h * smooth((r - d) / (edge * r));
  };

  const rbox = (
    x: number, z: number, cx: number, cz: number, hx: number, hz: number, r: number,
  ): number => {
    const dx = Math.abs(x - cx) - (hx - r);
    const dz = Math.abs(z - cz) - (hz - r);
    return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) - r;
  };

  // bay = front-left water body reaching the front face + channel under the bridge
  const baySDF = (x: number, z: number): number => Math.min(
    rbox(x, z, -1.0, 3.9, 4.15, 2.3, 0.8),
    rbox(x, z, 2.5, 1.7, 1.85, 2.0, 0.8),
    rbox(x, z, 1.15, 0.0, 0.5, 1.1, 0.3),
    rbox(x, z, 2.7, -0.4, 0.42, 1.5, 0.32),
  );
  const poolSDF = (x: number, z: number): number => Math.hypot(x - 2.75, z + 2.0) - 0.85;

  const heightAt = (x: number, z: number): number => {
    let h = LAND_Y;
    h = Math.max(h, plateau(-3.3, -2.0, 2.45, 2.62, 0.46, x, z)); // lighthouse cliff
    h = Math.max(h, plateau(-5.0, -0.4, 1.35, 1.45, 0.55, x, z)); // left ledge
    h = Math.max(h, plateau(3.5, -1.5, 2.3, 1.38, 0.4, x, z));    // right terrace
    h = Math.max(h, plateau(4.7, 0.9, 1.6, 1.05, 0.5, x, z));     // right front shelf
    h = Math.max(h, plateau(2.9, -4.4, 1.8, 2.7, 0.5, x, z));     // waterfall hill
    h = mix(h, POOL_Y - 0.06, 1 - smooth(poolSDF(x, z) / 0.26));
    h = mix(h, SEABED, 1 - smooth(baySDF(x, z) / 0.3));
    return h;
  };

  // ------------------------------------------------------------
  // TERRAIN (heightfield + side walls at the plinth edge)
  // ------------------------------------------------------------
  const G = 44;
  const step = (2 * H) / G;
  const hGrid: number[][] = [];
  for (let iz = 0; iz <= G; iz++) {
    const row: number[] = [];
    for (let ix = 0; ix <= G; ix++) {
      row.push(heightAt(-H + ix * step, -H + iz * step));
    }
    hGrid.push(row);
  }

  const cMudA = new THREE.Color('#2b5f6b');
  const cMudB = new THREE.Color('#23525d');
  const cSandA = new THREE.Color('#cfb485');
  const cSandB = new THREE.Color('#bd9f72');
  const cGrassA = new THREE.Color('#7fa34c');
  const cGrassB = new THREE.Color('#6c9143');
  const cGrassC = new THREE.Color('#93a94f');
  const cRockA = new THREE.Color('#9d8d75');
  const cRockB = new THREE.Color('#8a7961');
  const cRockC = new THREE.Color('#ab9c86');
  const cRockD = new THREE.Color('#6c6357');

  const triColor = (h: number, slope: number, j: number): THREE.Color => {
    if (h < 0.35) return j > 0.5 ? cMudA : cMudB;
    if (slope > 0.42) return j > 0.5 ? cRockA : cRockB;
    if (h < 0.8) return j > 0.5 ? cSandA : cSandB;
    if (slope > 0.24) return j > 0.55 ? cRockC : cRockA;
    return j > 0.58 ? cGrassA : j > 0.3 ? cGrassB : cGrassC;
  };

  const tPos: number[] = [];
  const tCol: number[] = [];
  for (let iz = 0; iz < G; iz++) {
    for (let ix = 0; ix < G; ix++) {
      const x0 = -H + ix * step;
      const x1 = x0 + step;
      const z0 = -H + iz * step;
      const z1 = z0 + step;
      const h00 = hGrid[iz][ix];
      const h10 = hGrid[iz][ix + 1];
      const h01 = hGrid[iz + 1][ix];
      const h11 = hGrid[iz + 1][ix + 1];

      const j1 = hash2D(ix * 1.7 + 3.1, iz * 2.1 + 1.7);
      const j2 = hash2D(ix * 2.3 + 0.7, iz * 1.9 + 4.3);
      const s1 = Math.max(Math.abs(h00 - h10), Math.abs(h10 - h11), Math.abs(h11 - h00)) / step;
      const s2 = Math.max(Math.abs(h00 - h11), Math.abs(h11 - h01), Math.abs(h01 - h00)) / step;

      k.pushTri(
        tPos, tCol, [x0, h00, z0], [x1, h10, z0], [x1, h11, z1],
        triColor((h00 + h10 + h11) / 3, s1, j1),
      );
      k.pushTri(
        tPos, tCol, [x0, h00, z0], [x1, h11, z1], [x0, h01, z1],
        triColor((h00 + h11 + h01) / 3, s2, j2),
      );
    }
  }
  k.root.add(new THREE.Mesh(k.finishGeo(tPos, tCol), k.vcMatDS));

  // side walls so land at the plinth edge does not float
  const wallMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.92, side: THREE.DoubleSide,
  });
  const wPos2: number[] = [];
  const wCol2: number[] = [];
  const wallCol = (j: number, h: number) =>
    (h < WATER_Y + 0.1 ? cRockD : (j > 0.5 ? cRockA : cRockB)).clone();

  for (let i = 0; i < G; i++) {
    const a = -H + i * step;
    const b = a + step;
    const j = hash2D(i * 1.3, 9.1);
    // +z face
    const hA = hGrid[G][i];
    const hB = hGrid[G][i + 1];
    if (hA > 0.2 || hB > 0.2) {
      const c = wallCol(j, (hA + hB) / 2);
      k.pushTri(wPos2, wCol2, [a, 0, H], [b, 0, H], [b, hB, H], c);
      k.pushTri(wPos2, wCol2, [a, 0, H], [b, hB, H], [a, hA, H], c);
    }
    // +x face
    const hC = hGrid[i][G];
    const hD = hGrid[i + 1][G];
    if (hC > 0.2 || hD > 0.2) {
      const c = wallCol(j, (hC + hD) / 2);
      k.pushTri(wPos2, wCol2, [H, 0, a], [H, 0, b], [H, hD, b], c);
      k.pushTri(wPos2, wCol2, [H, 0, a], [H, hD, b], [H, hC, a], c);
    }
    // -z face
    const hE = hGrid[0][i];
    const hF = hGrid[0][i + 1];
    if (hE > 0.2 || hF > 0.2) {
      const c = wallCol(j, (hE + hF) / 2);
      k.pushTri(wPos2, wCol2, [a, 0, -H], [b, 0, -H], [b, hF, -H], c);
      k.pushTri(wPos2, wCol2, [a, 0, -H], [b, hF, -H], [a, hE, -H], c);
    }
    // -x face
    const hG = hGrid[i][0];
    const hH2 = hGrid[i + 1][0];
    if (hG > 0.2 || hH2 > 0.2) {
      const c = wallCol(j, (hG + hH2) / 2);
      k.pushTri(wPos2, wCol2, [-H, 0, a], [-H, 0, b], [-H, hH2, b], c);
      k.pushTri(wPos2, wCol2, [-H, 0, a], [-H, hH2, b], [-H, hG, a], c);
    }
  }
  k.root.add(new THREE.Mesh(k.finishGeo(wPos2, wCol2), wallMat));

  // ------------------------------------------------------------
  // WATER
  // ------------------------------------------------------------
  const wDeep = new THREE.Color('#2f8c9c');
  const wMid = new THREE.Color('#41aab8');
  const wShallow = new THREE.Color('#79cfd0');
  const wFoam = new THREE.Color('#e3f8f6');

  const waterMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.14, transparent: true,
    opacity: 0.82, flatShading: true, side: THREE.DoubleSide,
  });

  const buildWaterPlane = (
    y: number, sdf: (x: number, z: number) => number, cut: number,
    deep: THREE.Color, mid: THREE.Color, shallow: THREE.Color,
  ) => {
    const p: number[] = [];
    const c: number[] = [];
    const WN = 44;
    const ws = (2 * H) / WN;
    for (let iz = 0; iz < WN; iz++) {
      for (let ix = 0; ix < WN; ix++) {
        const x0 = -H + ix * ws;
        const x1 = x0 + ws;
        const z0 = -H + iz * ws;
        const z1 = z0 + ws;
        const cx = (x0 + x1) / 2;
        const cz = (z0 + z1) / 2;
        const sd = sdf(cx, cz);
        if (sd > cut) continue;
        const j = hash2D(ix * 1.7, iz * 2.3);
        let col = sd < -cut * 2.4 ? deep : sd < -cut ? mid : shallow;
        if (j > 0.965) col = wFoam;
        k.pushQuadUp(
          p, c,
          [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], col,
        );
      }
    }
    const m = new THREE.Mesh(k.finishGeo(p, c), waterMat);
    m.receiveShadow = true;
    k.root.add(m);
  };

  buildWaterPlane(WATER_Y, baySDF, 0.3, wDeep, wMid, wShallow);
  buildWaterPlane(POOL_Y, poolSDF, 0.09, wMid, wMid, wShallow);

  // water band on the front plinth face (visible cut-away)
  {
    const p: number[] = [];
    const c: number[] = [];
    const zf = H + 0.012;
    const topC = new THREE.Color('#49b0bf');
    const botC = new THREE.Color('#2b7d8d');
    for (let x = -H; x < H; x += 0.25) {
      if (baySDF(x + 0.125, H - 0.12) > 0.05) continue;
      const xa = x;
      const xb = x + 0.25;
      k.pushTri(p, c, [xa, SEABED, zf], [xb, SEABED, zf], [xb, WATER_Y, zf], botC);
      k.pushTri(p, c, [xa, SEABED, zf], [xb, WATER_Y, zf], [xa, WATER_Y, zf], topC);
    }
    const m = new THREE.Mesh(k.finishGeo(p, c), new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, opacity: 0.86,
      side: THREE.DoubleSide, roughness: 0.2,
    }));
    k.root.add(m);
  }

  // ------------------------------------------------------------
  // WATERFALLS
  // ------------------------------------------------------------
  const fallC1 = new THREE.Color('#eafafb');
  const fallC2 = new THREE.Color('#63c4d6');
  const fallMat = new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0.9,
    side: THREE.DoubleSide, roughness: 0.15,
  });

  const addFall = (
    cx: number, zTop: number, zBot: number, w: number,
    yTop: number, yBot: number, bulge: number, seed: number,
  ) => {
    const p: number[] = [];
    const c: number[] = [];
    const rows = 16;
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows;
      const t1 = (i + 1) / rows;
      const y0 = yTop - (yTop - yBot) * t0;
      const y1 = yTop - (yTop - yBot) * t1;
      const z0 = zTop + (zBot - zTop) * t0 + bulge * Math.sin(Math.PI * t0);
      const z1 = zTop + (zBot - zTop) * t1 + bulge * Math.sin(Math.PI * t1);
      const col = hash2D(i * 1.7 + 1.3, seed) > 0.55 ? fallC1 : fallC2;
      k.pushTri(p, c, [cx - w / 2, y0, z0], [cx + w / 2, y0, z0], [cx + w / 2, y1, z1], col);
      k.pushTri(p, c, [cx - w / 2, y0, z0], [cx + w / 2, y1, z1], [cx - w / 2, y1, z1], col);
    }
    k.root.add(new THREE.Mesh(k.finishGeo(p, c), fallMat));
  };

  addFall(2.75, -3.15, -2.55, 0.6, 2.62, POOL_Y, 0.1, 2.1);   // hill fall into pool
  addFall(2.6, -1.5, -1.2, 0.72, POOL_Y, WATER_Y, 0.03, 4.7);  // cascade toward bay
  // corner spill over the front-left face
  {
    const p: number[] = [];
    const c: number[] = [];
    const z = H + 0.02;
    const xc = -3.3;
    const w = 0.8;
    const rows = 16;
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows;
      const t1 = (i + 1) / rows;
      const y0 = WATER_Y - (WATER_Y + 1.15) * t0;
      const y1 = WATER_Y - (WATER_Y + 1.15) * t1;
      const col = hash2D(i * 1.9 + 0.4, 6.2) > 0.5 ? fallC1 : fallC2;
      k.pushTri(p, c, [xc - w / 2, y0, z], [xc + w / 2, y0, z], [xc + w / 2, y1, z], col);
      k.pushTri(p, c, [xc - w / 2, y0, z], [xc + w / 2, y1, z], [xc - w / 2, y1, z], col);
    }
    k.root.add(new THREE.Mesh(k.finishGeo(p, c), fallMat));
    k.addRock(k.root, 0.24, xc, -0.62, z + 0.06, '#e8f6f7', 1, 0.7, 1, 2.2);
  }

  // stream on the hill top toward the falls
  for (let i = 0; i < 9; i++) {
    const z = -4.0 + i * 0.15;
    k.addBox(k.root, 0.42, 0.05, 0.18, 2.75, 2.68, z, i % 2 ? '#67c3d4' : '#8fd8e2', {
      cast: false, rough: 0.25,
    });
  }

  // ------------------------------------------------------------
  // LIGHTHOUSE
  // ------------------------------------------------------------
  const LHX = -3.3;
  const LHZ = -2.0;
  const LHY = 2.62;
  const lh = new THREE.Group();
  lh.position.set(LHX, LHY, LHZ);
  k.root.add(lh);

  const bands = 6;
  const bandH = 0.48;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands;
    const t1 = (i + 1) / bands;
    k.addCyl(
      lh, 0.68 - t1 * 0.24, 0.68 - t0 * 0.24, bandH, 14,
      0, bandH * (i + 0.5), 0,
      i % 2 === 0 ? '#f5efe4' : '#d24a3c', { rough: 0.78 },
    );
  }
  const topY = bands * bandH;
  k.addBox(lh, 0.16, 0.3, 0.06, 0, 0.2, 0.64, '#5a4632', { cast: false });
  k.addBox(lh, 0.14, 0.28, 0.06, 0, 0.2, -0.64, '#5a4632', { cast: false });

  // gallery
  k.addCyl(lh, 0.64, 0.6, 0.14, 14, 0, topY + 0.07, 0, '#59616a', { rough: 0.7 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.addBox(lh, 0.045, 0.3, 0.045, Math.cos(a) * 0.6, topY + 0.29, Math.sin(a) * 0.6, '#4a5158', { cast: false });
  }
  k.addCyl(lh, 0.63, 0.63, 0.04, 14, 0, topY + 0.46, 0, '#4a5158', { cast: false });

  // lantern room
  k.addCyl(lh, 0.36, 0.36, 0.56, 12, 0, topY + 0.42, 0, k.glassMat, { rough: 0.3 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.addBox(lh, 0.045, 0.58, 0.045, Math.cos(a) * 0.37, topY + 0.42, Math.sin(a) * 0.37, '#3c4249', { cast: false });
  }
  k.addCyl(lh, 0.14, 0.14, 0.34, 8, 0, topY + 0.42, 0, '#ffe8a8', { rough: 0.4 });
  k.addCyl(lh, 0.07, 0.47, 0.44, 12, 0, topY + 0.92, 0, '#d24a3c', { rough: 0.76 });
  k.addCyl(lh, 0.022, 0.022, 0.24, 6, 0, topY + 1.26, 0, '#3c4249');
  k.addGlow(LHX, LHY + topY + 0.42, LHZ, 1.9, 0.42);
  // beacon beam
  {
    const beam = new THREE.Group();
    beam.position.set(LHX, LHY + topY + 0.42, LHZ);
    k.root.add(beam);
    const p: number[] = [];
    const c: number[] = [];
    k.pushTri(p, c, [0.3, 0.12, 0.12], [0.3, -0.12, 0.12], [7.5, -0.85, 0.5], new THREE.Color('#fff3cf'));
    k.pushTri(p, c, [0.3, 0.12, -0.12], [0.3, -0.12, -0.12], [7.5, -0.85, -0.5], new THREE.Color('#fff3cf'));
    const m = new THREE.Mesh(k.finishGeo(p, c), new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false,
    }));
    beam.add(m);
    k.ticks.push(({ t }) => { beam.rotation.y = t * 0.5; });
  }

  // keeper cottage (white walls, red roof) beside the lighthouse
  addGableHouse(k, -1.85, LHY, -1.45, 1.02, 0.85, 0.92, '#f4ecdb', '#c95d3c', 0.32);

  // ------------------------------------------------------------
  // STAIRS  cliff -> dock
  // ------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.position.set(-2.9, 0, 0.7);
    g.rotation.y = -0.3;
    k.root.add(g);
    const n = 13;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const lz = -0.9 + 1.8 * t;
      const ly = 2.28 - 1.5 * t;
      k.addBox(g, 0.86, 0.1, 0.28, 0, ly, lz, i % 2 ? '#a79b88' : '#978b78', { rough: 0.95 });
      if (i % 2 === 0) {
        for (const sx of [-0.44, 0.44]) {
          k.addBox(g, 0.05, 0.34, 0.05, sx, ly + 0.19, lz, '#8a6238', { cast: false });
          k.addBox(g, 0.05, 0.05, 0.3, sx, ly + 0.35, lz, '#a57442', { cast: false });
        }
      }
    }
  }

  // ------------------------------------------------------------
  // DOCK
  // ------------------------------------------------------------
  const pier = (x: number, z: number, len: number, ry: number, w: number, axis: 'x' | 'z') => {
    const g = new THREE.Group();
    g.position.set(x, 0.72, z);
    g.rotation.y = ry;
    k.root.add(g);
    const n = Math.max(1, Math.round(len / 0.24));
    for (let i = 0; i < n; i++) {
      const p = -len / 2 + (i + 0.5) * (len / n);
      if (axis === 'x') k.addBox(g, len / n - 0.03, 0.07, w, p, 0, 0, i % 2 ? '#b5834e' : '#a57442');
      else k.addBox(g, w, 0.07, len / n - 0.03, 0, 0, p, i % 2 ? '#b5834e' : '#a57442');
    }
    const pn = Math.max(2, Math.round(len / 0.7));
    for (let i = 0; i <= pn; i++) {
      const p = -len / 2 + (i / pn) * len;
      const posts: Array<[number, number]> = axis === 'x'
        ? [[p, -w / 2 + 0.08], [p, w / 2 - 0.08]]
        : [[-w / 2 + 0.08, p], [w / 2 - 0.08, p]];
      for (const [px, pz] of posts) {
        k.addCyl(g, 0.055, 0.07, 0.9, 6, px, -0.32, pz, '#6b4729');
      }
    }
    return g;
  };

  pier(0.9, 2.35, 2.3, 0, 0.9, 'x');   // main pier from right land into bay
  pier(1.7, 3.0, 0.9, 0, 0.66, 'z');   // finger
  pier(-0.6, 2.2, 0.85, 0, 0.58, 'z'); // small side pier

  // crates / barrels / lanterns on the dock
  for (const [x, z, s] of [
    [0.1, 2.25, 0.34], [0.45, 2.5, 0.3], [1.5, 2.5, 0.28], [0.95, 2.1, 0.26],
  ]) {
    k.addBox(k.root, s, s, s, x, 0.72 + s / 2 + 0.03, z, '#b5834e', { rough: 0.85 });
  }
  for (const [x, z] of [[-0.2, 2.6], [1.85, 2.7]]) {
    k.addCyl(k.root, 0.12, 0.13, 0.3, 8, x, 0.72 + 0.18, z, '#8a6238', { rough: 0.85 });
  }
  for (const [x, z] of [[-0.5, 2.15], [1.9, 2.1]]) {
    k.addCyl(k.root, 0.035, 0.04, 0.8, 5, x, 0.72 + 0.4, z, '#6b4729', { cast: false });
    k.addBox(k.root, 0.13, 0.15, 0.13, x, 0.72 + 0.88, z, '#ffe2a0', { cast: false });
    k.addGlow(x, 0.72 + 0.88, z, 0.55, 0.3);
  }

  // ------------------------------------------------------------
  // BOATS
  // ------------------------------------------------------------
  const boats: Array<{ g: THREE.Group; ph: number }> = [];

  // sailboat with white sails
  {
    const g = new THREE.Group();
    g.position.set(1.5, WATER_Y, 3.9);
    g.rotation.y = 0.35;
    k.root.add(g);
    k.addBox(g, 0.62, 0.22, 1.45, 0, 0.02, 0, '#a57442', { rough: 0.8 });
    k.addBox(g, 0.56, 0.07, 1.34, 0, 0.15, 0, '#8a5f38');
    k.addCyl(g, 0.022, 0.028, 1.9, 6, 0, 1.05, 0.05, '#7a5a3a');
    const sailC = '#f7f5ec';
    const sp: number[] = [];
    const sc: number[] = [];
    const sc1 = new THREE.Color(sailC);
    k.pushTri(sp, sc, [0.02, 0.35, 0.05], [0.02, 1.85, 0.05], [0.02, 0.5, -0.95], sc1);
    k.pushTri(sp, sc, [0.05, 0.35, 0.08], [0.05, 1.6, 0.08], [0.05, 0.42, 0.62], sc1);
    const sails = new THREE.Mesh(k.finishGeo(sp, sc), new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, roughness: 0.9, flatShading: true,
    }));
    g.add(sails);
    k.addCyl(g, 0.014, 0.014, 0.5, 5, 0.3, 0.45, -0.5, '#6b4729', { cast: false });
    boats.push({ g, ph: k.rng() * Math.PI * 2 });
  }

  const addRowboat = (x: number, z: number, ry: number, hull: string) => {
    const g = new THREE.Group();
    g.position.set(x, WATER_Y, z);
    g.rotation.y = ry;
    k.root.add(g);
    k.addBox(g, 0.5, 0.16, 1.0, 0, 0.02, 0, hull, { rough: 0.8 });
    k.addBox(g, 0.44, 0.05, 0.9, 0, 0.11, 0, '#c7b28f', { cast: false });
    k.addBox(g, 0.1, 0.04, 0.14, 0, 0.15, -0.3, '#8a6238', { cast: false });
    k.addBox(g, 0.1, 0.04, 0.14, 0, 0.15, 0.3, '#8a6238', { cast: false });
    boats.push({ g, ph: k.rng() * Math.PI * 2 });
  };
  addRowboat(-2.4, 3.3, -0.5, '#f0e8d8');
  addRowboat(-0.3, 4.3, 0.4, '#c9764a');

  // ------------------------------------------------------------
  // CRANE (on the main pier, like the cover)
  // ------------------------------------------------------------
  {
    const crane = new THREE.Group();
    crane.position.set(0.35, 0.78, 2.35);
    crane.rotation.y = -0.5;
    k.root.add(crane);
    k.addBox(crane, 0.9, 0.1, 0.9, 0, 0, 0, '#a57442', { rough: 0.9 });
    for (const px of [-0.36, 0.36]) {
      for (const pz of [-0.36, 0.36]) {
        k.addCyl(crane, 0.05, 0.065, 0.85, 6, px, -0.36, pz, '#6b4729');
      }
    }
    k.addBox(crane, 0.11, 1.15, 0.11, 0, 0.62, 0, '#7a5a3a');
    const boom = new THREE.Group();
    boom.position.set(0, 1.18, 0);
    boom.rotation.y = -0.4;
    crane.add(boom);
    k.addBox(boom, 1.2, 0.08, 0.08, 0.44, 0.24, 0, '#8a6238', { rz: 0.4 });
    k.addCyl(boom, 0.014, 0.014, 0.55, 5, 0.95, -0.1, 0, '#3b3b3b', { cast: false });
    k.addBox(boom, 0.16, 0.14, 0.16, 0.95, -0.42, 0, '#b5834e', { cast: false });
  }

  // ------------------------------------------------------------
  // STONE ARCH BRIDGE over the channel (right side, like the cover)
  // ------------------------------------------------------------
  {
    const bx = 2.55;
    const bz = 1.5;
    const g = new THREE.Group();
    g.position.set(bx, 0, bz);
    g.rotation.y = Math.PI / 2;
    k.root.add(g);
    const N = 9;
    const half = 1.35;
    const arch = 0.42;
    for (let i = 0; i < N; i++) {
      const t0 = (i / N) * 2 - 1;
      const t1 = ((i + 1) / N) * 2 - 1;
      const y0 = 0.78 - Math.cos(t0 * Math.PI * 0.5) * arch;
      const y1 = 0.78 - Math.cos(t1 * Math.PI * 0.5) * arch;
      const z0 = t0 * half;
      const z1 = t1 * half;
      k.addBox(g, 0.62, 0.1, (z1 - z0) * 1.02, 0, (y0 + y1) / 2, (z0 + z1) / 2, i % 2 ? '#a89c8a' : '#998d7b', { rx: Math.atan2(y1 - y0, z1 - z0) });
      for (const sx of [-0.26, 0.26]) {
        k.addBox(g, 0.06, 0.3, (z1 - z0) * 1.02, sx, (y0 + y1) / 2 + 0.16, (z0 + z1) / 2, '#a89c8a', { rx: Math.atan2(y1 - y0, z1 - z0), cast: false });
      }
    }
    for (const sz of [-half - 0.1, half + 0.1]) {
      k.addBox(g, 0.7, 0.24, 0.16, 0, 0.82, sz, '#948a77');
    }
    // small lamppost on the bridge
    k.addCyl(g, 0.025, 0.03, 0.6, 5, 0.26, 1.0, 0.3, '#5a5148', { cast: false });
    k.addBox(g, 0.12, 0.12, 0.12, 0.26, 1.34, 0.3, '#ffe2a0', { cast: false });
    k.addGlow(bx + 0.26, 1.34, bz + 0.3, 0.5, 0.3);
  }

  // ------------------------------------------------------------
  // VILLAGE HOUSES
  // ------------------------------------------------------------
  // blue-roof cottage on the left ledge
  addGableHouse(k, -4.5, heightAt(-4.5, -0.5), -0.5, 1.15, 0.9, 1.0, '#e8dcc4', '#4a6b8c', 0.18);
  {
    // weathervane
    const y = heightAt(-4.5, -0.5);
    k.addCyl(k.root, 0.02, 0.025, 0.6, 5, -4.5, y + 1.85, -0.5, '#5a4632');
    k.addBox(k.root, 0.34, 0.05, 0.05, -4.44, y + 2.12, -0.5, '#c9562f');
    k.addBox(k.root, 0.16, 0.18, 0.03, -4.56, y + 2.12, -0.5, '#c9562f', { cast: false });
  }
  // cottages on the right terrace
  addGableHouse(k, 3.2, heightAt(3.2, -1.9), -1.9, 1.25, 0.95, 1.1, '#dfc69f', '#c9764a', -0.18);
  addGableHouse(k, 4.7, heightAt(4.7, -0.35), -0.35, 1.1, 0.85, 0.95, '#e8dcc4', '#b34032', 0.22);
  // red waterside house
  addGableHouse(k, 4.55, heightAt(4.55, 1.15), 1.15, 1.15, 0.9, 1.0, '#c9764a', '#8c4a32', -0.35);
  // dock-side shack
  addGableHouse(k, 2.0, heightAt(2.0, 1.2), 1.2, 0.95, 0.72, 0.85, '#b98a5e', '#5a4332', 0.15, false);

  // chimneys with smoke on the terrace cottages
  for (const [x, z, yb] of [[3.6, -2.15, heightAt(3.6, -2.15)], [4.95, -0.55, heightAt(4.95, -0.55)]] as Array<[number, number, number]>) {
    k.addBox(k.root, 0.2, 0.55, 0.2, x, yb + 1.55, z, '#8a5532');
    const smoke: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      smoke.push(k.addRock(k.root, 0.07 + i * 0.026, x, yb + 1.95 + i * 0.24, z, '#e9edee', 1, 0.8, 1, i + 9));
    }
    k.ticks.push(({ t }) => {
      for (let i = 0; i < smoke.length; i++) {
        smoke[i].position.y = yb + 1.95 + i * 0.24 + ((t * 0.2 + i * 0.3) % 0.7);
      }
    });
  }

  // ------------------------------------------------------------
  // CLOTHESLINE between posts (near the right cottage)
  // ------------------------------------------------------------
  {
    const ax = 3.55;
    const az = -0.75;
    const bx2 = 4.25;
    const bz2 = -0.35;
    const ya = heightAt(ax, az);
    const yb2 = heightAt(bx2, bz2);
    k.addCyl(k.root, 0.03, 0.035, 0.95, 5, ax, ya + 0.48, az, '#7a5a3a');
    k.addCyl(k.root, 0.03, 0.035, 0.95, 5, bx2, yb2 + 0.48, bz2, '#7a5a3a');
    const line = k.addRod(k.root, ax, ya + 0.92, az, bx2, yb2 + 0.92, bz2, 0.012, '#e8e2d4', false);
    line.renderOrder = 1;
    const clothC = ['#d8604a', '#f2e9d8', '#5a8fb8', '#f2dfae'];
    const nCloth = 4;
    for (let i = 0; i < nCloth; i++) {
      const t = (i + 0.5) / nCloth;
      const x = ax + (bx2 - ax) * t;
      const z = az + (bz2 - az) * t;
      const y = ya + (yb2 - ya) * t;
      k.addBox(k.root, 0.22, 0.3, 0.02, x, y - 0.16, z, clothC[i % clothC.length], { cast: false });
    }
  }

  // ------------------------------------------------------------
  // FENCES / GARDEN
  // ------------------------------------------------------------
  const fenceRun = (ax: number, az: number, bx: number, bz: number, spacing = 0.42) => {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const n = Math.max(1, Math.round(len / spacing));
    const ang = Math.atan2(dx, dz);
    let prev: [number, number, number] | null = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = ax + dx * t;
      const z = az + dz * t;
      const y = heightAt(x, z);
      k.addBox(k.root, 0.06, 0.44, 0.06, x, y + 0.22, z, '#8a6238', { cast: false });
      if (prev) {
        const mx = (prev[0] + x) / 2;
        const my = (prev[1] + y) / 2;
        const mz = (prev[2] + z) / 2;
        const g = new THREE.Group();
        g.position.set(mx, my + 0.34, mz);
        g.rotation.y = ang;
        k.root.add(g);
        k.addBox(g, 0.05, 0.05, len / n + 0.04, 0, 0, 0, '#a57442', { cast: false });
      }
      prev = [x, y, z];
    }
  };
  fenceRun(-4.9, 0.5, -3.6, 0.9);
  fenceRun(-2.3, -0.5, -1.8, -1.05);
  fenceRun(2.6, -0.7, 3.4, -0.35);

  // garden plots with crop rows
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 2; j++) {
      const gx = 3.9 + i * 0.3;
      const gz = -1.0 + j * 0.3;
      const gy = heightAt(gx, gz);
      k.addBox(k.root, 0.24, 0.07, 0.2, gx, gy + 0.05, gz, '#8a5f3a', { rough: 0.95, cast: false });
      k.addBox(k.root, 0.16, 0.07, 0.1, gx, gy + 0.1, gz, '#5c9c45', { cast: false });
    }
  }

  // ------------------------------------------------------------
  // TREES / BUSHES
  // ------------------------------------------------------------
  const pineSpots: Array<[number, number, number]> = [
    // lighthouse cliff
    [-4.4, -3.2, 0.85], [-3.0, -3.6, 0.8], [-2.1, -2.9, 0.72],
    // left ledge
    [-5.3, 0.4, 0.75], [-5.4, -1.4, 0.8],
    // hill
    [2.3, -4.9, 0.82], [3.4, -4.8, 0.85], [3.9, -4.0, 0.75],
    // right terrace
    [3.0, -2.9, 0.72], [4.5, -2.2, 0.8], [5.2, -1.5, 0.82],
    // right front
    [5.3, 0.2, 0.7], [5.2, 1.6, 0.66], [4.2, 1.9, 0.6],
  ];
  for (const [x, z, s] of pineSpots) {
    addPine(k, x, heightAt(x, z), z, s, false, 1);
  }
  // leafy trees near the cliff
  for (const [x, z, s] of [[-1.7, -3.2, 0.85], [-2.4, -3.4, 0.7], [1.4, -4.3, 0.75]] as Array<[number, number, number]>) {
    addPuff(k, x, heightAt(x, z) + s * 1.15, z, s * 0.62, '#5da04e', x + z, 0.9);
    k.addCyl(k.root, 0.05, 0.08, s * 0.9, 6, x, heightAt(x, z) + s * 0.45, z, '#6b4a32');
  }

  const bushSpots: Array<[number, number, string]> = [
    [-2.5, -1.2, '#5b9c4a'], [-2.9, 0.2, '#5b9c4a'], [2.9, -0.4, '#d1793c'],
    [4.2, 0.3, '#5b9c4a'], [5.5, -1.7, '#c9562f'], [3.4, -0.5, '#d1793c'],
    [-0.4, -1.5, '#5b9c4a'], [4.8, 1.9, '#c9562f'], [0.5, -2.6, '#5b9c4a'],
  ];
  for (const [x, z, c] of bushSpots) {
    const s = 0.38;
    addPuff(k, x, heightAt(x, z) + s * 0.72, z, s, c, x + z, 0.85);
  }

  // ------------------------------------------------------------
  // WATER ROCKS + FOAM
  // ------------------------------------------------------------
  const foamMat = new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0.78,
    roughness: 0.3, side: THREE.DoubleSide,
  });
  const foamQuad = (x: number, z: number, r: number, y = WATER_Y) => {
    const p: number[] = [];
    const c: number[] = [];
    k.pushQuadUp(
      p, c,
      [x - r, y + 0.015, z - r], [x + r, y + 0.015, z - r],
      [x + r, y + 0.015, z + r], [x - r, y + 0.015, z + r],
      wFoam,
    );
    k.root.add(new THREE.Mesh(k.finishGeo(p, c), foamMat));
  };

  const waterRocks: Array<[number, number, number]> = [
    [-4.4, 4.6, 0.42], [-3.6, 4.9, 0.34], [-0.6, 1.9, 0.26], [3.6, 3.0, 0.3], [-4.9, 3.6, 0.3],
  ];
  for (const [x, z, r] of waterRocks) {
    k.addRock(k.root, r, x, WATER_Y - r * 0.3, z, '#8a7f6f', 1.1, 1.0, 1.0, x * 1.3 + z);
    foamQuad(x, z, r + 0.2);
  }
  foamQuad(2.75, -1.35, 0.4, POOL_Y);
  foamQuad(-3.3, 5.7, 0.5);
  foamQuad(2.6, -1.1, 0.4);

  // ------------------------------------------------------------
  // GULLS
  // ------------------------------------------------------------
  const gulls: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.34, 0.03, 0.09, -0.09, 0, 0, '#f4f5f1', { cast: false, rz: 0.28 });
    k.addBox(g, 0.34, 0.03, 0.09, 0.09, 0, 0, '#f4f5f1', { cast: false, rz: -0.28 });
    k.addBox(g, 0.07, 0.05, 0.16, 0, 0.01, 0.02, '#e8e9e4', { cast: false });
    k.root.add(g);
    gulls.push(g);
  }

  // ------------------------------------------------------------
  // ANIMATION
  // ------------------------------------------------------------
  k.ticks.push(({ t }) => {
    for (const b of boats) {
      b.g.position.y = WATER_Y + Math.sin(t * 1.6 + b.ph) * 0.035;
      b.g.rotation.z = Math.sin(t * 1.3 + b.ph) * 0.045;
    }
    for (let i = 0; i < gulls.length; i++) {
      const a = t * 0.42 + (i / gulls.length) * Math.PI * 2;
      gulls[i].position.set(
        -0.4 + Math.cos(a) * (3.8 + (i % 2) * 0.5),
        5.9 + Math.sin(a * 2) * 0.3,
        -0.8 + Math.sin(a) * 2.2,
      );
      gulls[i].rotation.y = -a;
    }
  });
}

export function LighthouseHarborVillage({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: LighthouseHarborVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [26, 22, 30], target: [0, 2.0, 0], fov: 20, bg: '#eceeee' },
    buildHarborVillage,
  );
  return (
    <DioramaShell
      containerRef={containerRef}
      error={error}
      className={className}
      label="Interactive low-poly Lighthouse Harbor Village diorama"
    />
  );
}

export default LighthouseHarborVillage;
