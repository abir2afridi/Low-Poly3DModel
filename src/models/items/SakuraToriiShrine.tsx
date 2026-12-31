import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell,
  hash2D,
  mixC,
  useDiorama,
  varyColor,
  type DioramaProps,
  type Kit,
} from './dioramaKit';

export interface SakuraToriiShrineProps extends DioramaProps {}

// ---------------------------------------------------------------------------
// Geometry helpers tailored for this diorama
// ---------------------------------------------------------------------------

/** Build a sculpted faceted sakura puff cluster matching the reference look. */
function addSakuraPuff(
  k: Kit,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  seed: number,
  sy = 0.82,
) {
  const geo = new THREE.IcosahedronGeometry(r, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  // Slightly perturb vertices for organic low-poly facets
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = hash2D(seed * 7.1 + Math.round(vx * 20), Math.round(vy * 20 + vz * 13));
    const s = 0.92 + n * 0.16;
    pos.setXYZ(i, vx * s, vy * s, vz * s);
  }
  geo.computeVertexNormals();

  const colors = new Float32Array(pos.count * 3);
  const lightPink = new THREE.Color('#ffd3e0');
  const midPink = new THREE.Color('#f4a6be');
  const deepPink = new THREE.Color('#d87e9b');
  for (let i = 0; i < pos.count; i += 3) {
    const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
    const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
    const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const nyN = ny / (Math.hypot(nx, ny, nz) || 1);
    const h = hash2D(seed * 4.3 + i * 0.27, nyN * 3.1 + 0.7);
    let c = nyN > 0.25 ? mixC(midPink, lightPink, (nyN - 0.25) * 1.15) : mixC(deepPink, midPink, (nyN + 1) * 0.72);
    c = varyColor(c, 0.08, h);
    for (let j = 0; j < 3; j++) {
      colors[(i + j) * 3] = c.r;
      colors[(i + j) * 3 + 1] = c.g;
      colors[(i + j) * 3 + 2] = c.b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, k.vcMat);
  mesh.position.set(x, y, z);
  mesh.scale.set(1.06, sy, 1.0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Build a curved low-poly sakura tree with forked dark-brown trunk and canopy. */
function addSakuraTree(k: Kit, x: number, y: number, z: number, scale: number, seed: number, leanX = 0.14, leanZ = -0.06) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  k.root.add(g);

  const bark = '#5a3d2e';
  const barkDark = '#4a3125';
  // Root flare
  k.addCyl(g, 0.14, 0.22, 0.25, 6, 0, 0.12, 0, barkDark);
  // Curved trunk segments
  k.addRod(g, 0, 0.05, 0, leanX * 0.7, 0.75, leanZ * 0.5, 0.13, bark);
  k.addRod(g, leanX * 0.7, 0.7, leanZ * 0.5, leanX * 1.1, 1.45, leanZ * 0.9, 0.1, bark);
  // Forked branches
  k.addRod(g, leanX * 0.9, 1.2, leanZ * 0.7, leanX * 1.1 - 0.65, 1.85, leanZ * 0.9 + 0.3, 0.065, barkDark);
  k.addRod(g, leanX * 1.0, 1.28, leanZ * 0.8, leanX * 1.1 + 0.62, 1.82, leanZ * 0.9 - 0.28, 0.065, barkDark);
  k.addRod(g, leanX * 1.05, 1.35, leanZ * 0.85, leanX * 1.1 + 0.12, 2.05, leanZ * 0.9 + 0.42, 0.055, barkDark);

  const puffs: Array<[number, number, number, number, number]> = [
    [leanX * 1.1, 2.15, leanZ * 0.9, 0.72, 0.78],
    [leanX * 1.1 - 0.68, 1.9, leanZ * 0.9 + 0.28, 0.58, 0.8],
    [leanX * 1.1 + 0.66, 1.86, leanZ * 0.9 - 0.22, 0.56, 0.78],
    [leanX * 1.1 + 0.16, 1.82, leanZ * 0.9 + 0.56, 0.5, 0.76],
    [leanX * 1.1 - 0.24, 2.42, leanZ * 0.9 - 0.26, 0.48, 0.8],
    [leanX * 1.1 + 0.38, 2.28, leanZ * 0.9 + 0.22, 0.42, 0.78],
  ];
  puffs.forEach(([px, py, pz, r, sy], i) => {
    addSakuraPuff(k, g, px, py, pz, r, seed * 11 + i * 3.7, sy);
  });
  return g;
}

/** Traditional Japanese vermilion Torii gate with curved kasagi top beam. */
function addToriiGate(k: Kit, x: number, y: number, z: number, scale = 1, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.scale.setScalar(scale);
  k.root.add(g);

  const red = '#cf3f2d';
  const redDark = '#ad3122';
  const capDark = '#3a3432';
  for (const sx of [-0.78, 0.78]) {
    // Stone base plinth
    k.addCyl(g, 0.12, 0.14, 0.18, 7, sx, 0.09, 0, '#5a5752');
    // Dark lower sleeve
    k.addCyl(g, 0.1, 0.11, 0.26, 7, sx, 0.3, 0, '#2e2b29');
    // Main vermilion pillar with slight inward lean
    k.addCyl(g, 0.088, 0.105, 1.68, 8, sx * 0.96, 1.2, 0, red, { rz: sx > 0 ? 0.04 : -0.04 });
  }
  // Nuki lower crossbeam
  k.addBox(g, 2.1, 0.11, 0.12, 0, 1.56, 0, red);
  // End wedges
  for (const sx of [-0.88, 0.88]) k.addBox(g, 0.08, 0.18, 0.15, sx, 1.56, 0, capDark);
  // Gakuzuka center plaque
  k.addBox(g, 0.22, 0.34, 0.1, 0, 1.78, 0, '#2f2b29');
  k.addBox(g, 0.16, 0.24, 0.115, 0, 1.78, 0, '#d8b45c', { cast: false });
  // Shimaki upper beam
  k.addBox(g, 2.36, 0.12, 0.18, 0, 1.98, 0, redDark);
  // Curved Kasagi top beam (3 segments for upward-turned tips)
  k.addBox(g, 1.65, 0.11, 0.26, 0, 2.09, 0, capDark);
  k.addBox(g, 0.56, 0.1, 0.25, -1.04, 2.15, 0, capDark, { rz: -0.22 });
  k.addBox(g, 0.56, 0.1, 0.25, 1.04, 2.15, 0, capDark, { rz: 0.22 });
  k.addBox(g, 0.52, 0.06, 0.18, -1.02, 2.06, 0, red, { rz: -0.22 });
  k.addBox(g, 0.52, 0.06, 0.18, 1.02, 2.06, 0, red, { rz: 0.22 });
  return g;
}

/** Stone lantern (toro) with warm glowing firebox. */
function addStoneLantern(k: Kit, x: number, y: number, z: number, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  k.root.add(g);
  const stone = '#a3a29a';
  const stoneDark = '#87867e';
  k.addCyl(g, 0.16, 0.2, 0.1, 6, 0, 0.05, 0, stoneDark);
  k.addCyl(g, 0.075, 0.095, 0.34, 6, 0, 0.27, 0, stone);
  k.addCyl(g, 0.16, 0.12, 0.08, 6, 0, 0.48, 0, stoneDark);
  // Glowing firebox
  k.addBox(g, 0.16, 0.16, 0.16, 0, 0.6, 0, k.glassMat, { cast: false });
  for (const sx of [-0.085, 0.085]) {
    for (const sz of [-0.085, 0.085]) {
      k.addBox(g, 0.03, 0.18, 0.03, sx, 0.6, sz, stoneDark);
    }
  }
  // Pagoda roof cap
  k.addCyl(g, 0.05, 0.25, 0.16, 4, 0, 0.77, 0, stoneDark, { ry: Math.PI / 4 });
  k.addCyl(g, 0.025, 0.045, 0.08, 6, 0, 0.88, 0, stone);
  return g;
}

/** Red wooden balustrade fence segment from (ax, y, az) to (bx, y, bz). */
function addRedFence(k: Kit, ax: number, y: number, az: number, bx: number, bz: number, posts = 4) {
  const red = '#cf4331';
  const redDark = '#b03425';
  const cap = '#3d3430';
  k.addRod(k.root, ax, y + 0.44, az, bx, y + 0.44, bz, 0.032, red);
  k.addRod(k.root, ax, y + 0.26, az, bx, y + 0.26, bz, 0.024, redDark);
  k.addRod(k.root, ax, y + 0.1, az, bx, y + 0.1, bz, 0.024, redDark);
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const px = ax + (bx - ax) * t;
    const pz = az + (bz - az) * t;
    k.addBox(k.root, 0.065, 0.52, 0.065, px, y + 0.26, pz, red);
    k.addBox(k.root, 0.08, 0.04, 0.08, px, y + 0.53, pz, cap);
  }
}

/** Small sitting stone kitsune / komainu guardian statue. */
function addStoneStatue(k: Kit, x: number, y: number, z: number, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  const stone = '#b2b0a8';
  const dark = '#8f8d85';
  k.addBox(g, 0.34, 0.12, 0.38, 0, 0.06, 0, dark);
  k.addCyl(g, 0.1, 0.13, 0.26, 6, 0, 0.25, -0.02, stone);
  k.addBox(g, 0.14, 0.16, 0.14, 0, 0.42, 0.04, stone);
  // Ears
  k.addCyl(g, 0.01, 0.035, 0.1, 4, -0.05, 0.53, 0.02, stone);
  k.addCyl(g, 0.01, 0.035, 0.1, 4, 0.05, 0.53, 0.02, stone);
  // Snout & tail
  k.addBox(g, 0.07, 0.06, 0.1, 0, 0.4, 0.13, stone);
  k.addRod(g, 0, 0.18, -0.1, 0, 0.42, -0.16, 0.04, stone);
  return g;
}

/** Hanging glowing paper lantern (chochin). */
function addChochin(k: Kit, parent: THREE.Object3D, x: number, y: number, z: number, scale = 1, warm = true) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  parent.add(g);
  k.addRod(g, 0, 0, 0, 0, -0.16, 0, 0.012, '#3b332d', false);
  k.addCyl(g, 0.065, 0.065, 0.035, 6, 0, -0.17, 0, '#3a302b', { cast: false });
  k.addCyl(
    g,
    0.095,
    0.095,
    0.2,
    8,
    0,
    -0.28,
    0,
    warm ? k.glassMat : '#f6e7c8',
    { cast: false, emissive: warm ? 0.8 : 0.3 },
  );
  k.addCyl(g, 0.065, 0.065, 0.03, 6, 0, -0.39, 0, '#3a302b', { cast: false });
  return g;
}

/** Build a curved hip-and-gable roof slope mesh (irimoya-style feel). */
function addCurvedRoof(
  k: Kit,
  parent: THREE.Object3D,
  w: number,
  d: number,
  yBase: number,
  ridgeH: number,
  color: string,
  ridgeColor: string,
) {
  const pos: number[] = [];
  const col: number[] = [];
  const baseC = new THREE.Color(color);
  const segX = 6;
  const segZ = 5;

  // Front and back slopes with slight concave flare near eaves
  for (const sz of [-1, 1]) {
    for (let iz = 0; iz < segZ; iz++) {
      const t0 = iz / segZ;
      const t1 = (iz + 1) / segZ;
      const y0 = yBase + ridgeH * Math.pow(1 - t0, 1.42);
      const y1 = yBase + ridgeH * Math.pow(1 - t1, 1.42);
      const z0 = sz * (d * 0.5) * t0;
      const z1 = sz * (d * 0.5) * t1;
      // Slightly flare width outward at the eaves
      const w0 = w * (0.88 + 0.14 * t0);
      const w1 = w * (0.88 + 0.14 * t1);
      for (let ix = 0; ix < segX; ix++) {
        const u0 = ix / segX - 0.5;
        const u1 = (ix + 1) / segX - 0.5;
        const eaveLift0 = Math.pow(Math.abs(u0) * 2, 2.2) * 0.16 * t0;
        const eaveLift1 = Math.pow(Math.abs(u1) * 2, 2.2) * 0.16 * t0;
        const eaveLift2 = Math.pow(Math.abs(u1) * 2, 2.2) * 0.16 * t1;
        const eaveLift3 = Math.pow(Math.abs(u0) * 2, 2.2) * 0.16 * t1;
        const c = varyColor(baseC, 0.08, hash2D(ix * 2.1 + sz, iz * 3.7));
        k.pushQuadUp(
          pos,
          col,
          [u0 * w0, y0 + eaveLift0, z0],
          [u1 * w0, y0 + eaveLift1, z0],
          [u1 * w1, y1 + eaveLift2, z1],
          [u0 * w1, y1 + eaveLift3, z1],
          c,
        );
      }
    }
  }
  const mesh = new THREE.Mesh(k.finishGeo(pos, col), k.vcMatDS);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  // Main ridge beam with brass end-caps
  k.addBox(parent, w * 0.94, 0.14, 0.22, 0, yBase + ridgeH + 0.06, 0, ridgeColor);
  for (const sx of [-1, 1]) {
    k.addBox(parent, 0.12, 0.22, 0.28, sx * w * 0.47, yBase + ridgeH + 0.1, 0, '#c89b56');
  }
  // Upper triangular gable accents
  for (const sx of [-1, 1]) {
    k.addBox(parent, 0.08, ridgeH * 0.65, d * 0.34, sx * w * 0.42, yBase + ridgeH * 0.46, 0, '#d8c9ac');
    k.addBox(parent, 0.1, 0.08, d * 0.42, sx * w * 0.44, yBase + ridgeH * 0.72, 0, ridgeColor);
  }
}

/** Add bamboo stalk cluster with segmented nodes and feathery leaves. */
function addBambooGrove(k: Kit, x: number, y: number, z: number, stalks: Array<[number, number, number]>) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  k.root.add(g);
  for (let i = 0; i < stalks.length; i++) {
    const [dx, dz, h] = stalks[i];
    const leanX = (hash2D(i, 11) - 0.5) * 0.18;
    const leanZ = (hash2D(i, 23) - 0.5) * 0.18;
    k.addRod(g, dx, 0, dz, dx + leanX, h, dz + leanZ, 0.042, i % 2 ? '#6fa04e' : '#5e8f41');
    // Node rings
    for (let ny = 0.45; ny < h - 0.2; ny += 0.45) {
      const f = ny / h;
      k.addCyl(g, 0.052, 0.052, 0.04, 5, dx + leanX * f, ny, dz + leanZ * f, '#88b861', { cast: false });
    }
    // Delicate leaf sprays near top
    for (let l = 0; l < 4; l++) {
      const f = 0.58 + (l / 4) * 0.4;
      const ang = i * 1.9 + l * 1.55;
      k.addBox(
        g,
        0.34,
        0.025,
        0.09,
        dx + leanX * f + Math.cos(ang) * 0.18,
        h * f,
        dz + leanZ * f + Math.sin(ang) * 0.18,
        l % 2 ? '#78ab52' : '#5e9140',
        { ry: -ang, rz: -0.25, cast: false },
      );
    }
  }
}

/** Add a rising wisp of gentle chimney smoke. */
function addSmoke(k: Kit, x: number, y: number, z: number, seed: number) {
  const puffs: THREE.Mesh[] = [];
  const mat = new THREE.MeshStandardMaterial({
    color: '#f2f0ec',
    transparent: true,
    opacity: 0.55,
    roughness: 1,
    flatShading: true,
    depthWrite: false,
  });
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), mat.clone());
    m.position.set(x, y, z);
    k.root.add(m);
    puffs.push(m);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < puffs.length; i++) {
      const p = ((t * 0.45 + i / puffs.length + seed * 0.17) % 1);
      const mesh = puffs[i];
      mesh.position.set(
        x + Math.sin(p * 4.5 + i + seed) * 0.14 + p * 0.18,
        y + p * 1.55,
        z + Math.cos(p * 3.8 + i) * 0.09 - p * 0.1,
      );
      mesh.scale.setScalar(0.55 + p * 1.65);
      (mesh.material as THREE.MeshStandardMaterial).opacity = (1 - p) * 0.52;
    }
  });
}

// ---------------------------------------------------------------------------
// Main diorama builder
// ---------------------------------------------------------------------------

function buildSakuraShrine(k: Kit) {
  const H = 6.0;
  // Soft studio drop shadow beneath the floating island
  k.addShadow(0.48, 22);

  // =========================================================================
  // 1. FLOATING LAYERED ISLAND BASE + CUTAWAY KOI POND BASIN
  // =========================================================================
  const grassCol = new THREE.Color('#8cb55d');
  const grassDark = new THREE.Color('#6f9646');
  const soilTop = new THREE.Color('#70533b');
  const soilMid = new THREE.Color('#9c7952');
  const rockDeep = new THREE.Color('#655f57');
  const rockLight = new THREE.Color('#7e776d');

  // Helper: check if (x, z) lies inside the recessed koi pond & stream channel
  const isPondCutaway = (x: number, z: number) => x > 2.25 && z > 1.0 && z < 4.95 && !(x > 4.2 && z > 4.15);
  const isStreamBed = (x: number, z: number) => {
    // Upper/mid stream from (-2.4, 2.8) through bridge (1.2, 3.8) into pond
    const onStream = x > -2.6 && x < 2.6 && z > 2.65 + (x + 2.6) * 0.12 && z < 4.35 + (x + 2.6) * 0.08;
    return onStream || isPondCutaway(x, z);
  };

  // Top grass surface grid with recessed pond/stream bed
  const N = 24;
  const topPos: number[] = [];
  const topCol: number[] = [];
  const cellW = (2 * H) / N;

  const getGroundY = (x: number, z: number) => {
    if (isPondCutaway(x, z)) return -0.78;
    if (x > 1.4 && x < 2.8 && z > 2.9 && z < 4.55) return -0.58;
    if (x > -2.6 && x < 1.6 && z > 2.9 && z < 4.4) return -0.26;
    return 0;
  };

  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const x0 = -H + ix * cellW;
      const z0 = -H + iz * cellW;
      const x1 = x0 + cellW;
      const z1 = z0 + cellW;
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;
      const y = getGroundY(cx, cz);
      const j = hash2D(ix * 2.3 + 0.5, iz * 1.9 + 1.2);
      let c: THREE.Color;
      if (y < -0.5) {
        c = varyColor(new THREE.Color('#6f9aa0'), 0.08, j);
      } else if (y < -0.1) {
        c = varyColor(new THREE.Color('#839b8e'), 0.08, j);
      } else {
        // Sandy path zones
        const isMainPath =
          (cx > 1.2 && cx < 4.8 && cz > -2.0 && cz < 2.8 && Math.abs(cz - 0.6) < 1.3) ||
          (cx > -1.4 && cx < 2.2 && cz > 4.2 && cz < 5.5) ||
          (cx > -1.8 && cx < 0.2 && cz > 3.6 && cz < 5.4);
        c = isMainPath
          ? varyColor(new THREE.Color('#cfc09b'), 0.07, j)
          : varyColor(grassCol, 0.09, j);
      }
      k.pushQuadUp(topPos, topCol, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], c);
      // Add vertical bank walls where height changes with neighbors
      if (ix < N - 1) {
        const ny = getGroundY(cx + cellW, cz);
        if (Math.abs(ny - y) > 0.05) {
          const bc = y < ny ? rockLight : soilTop;
          k.pushQuadUp(topPos, topCol, [x1, y, z0], [x1, ny, z0], [x1, ny, z1], [x1, y, z1], varyColor(bc, 0.07, j));
        }
      }
      if (iz < N - 1) {
        const ny = getGroundY(cx, cz + cellW);
        if (Math.abs(ny - y) > 0.05) {
          const bc = y < ny ? rockLight : soilTop;
          k.pushQuadUp(topPos, topCol, [x0, y, z1], [x1, y, z1], [x1, ny, z1], [x0, ny, z1], varyColor(bc, 0.07, j));
        }
      }
    }
  }
  const topMesh = new THREE.Mesh(k.finishGeo(topPos, topCol), k.vcMatDS);
  topMesh.receiveShadow = true;
  topMesh.castShadow = true;
  k.root.add(topMesh);

  // Layered cutaway earth walls around all 4 sides with rocky tapering underside
  const wallSegs = 12;
  const sidePos: number[] = [];
  const sideCol: number[] = [];

  const getWallTopY = (x: number, z: number) => {
    if (x > 5.4 && z > 1.0 && z < 4.95) return -0.78;
    return 0;
  };

  const addSideEdge = (ax: number, az: number, bx: number, bz: number, edgeIdx: number) => {
    for (let i = 0; i < wallSegs; i++) {
      const t0 = i / wallSegs;
      const t1 = (i + 1) / wallSegs;
      const x0 = ax + (bx - ax) * t0;
      const z0 = az + (bz - az) * t0;
      const x1 = ax + (bx - ax) * t1;
      const z1 = az + (bz - az) * t1;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const topY = getWallTopY(mx, mz);
      const j = hash2D(edgeIdx * 13.7 + i * 2.1, i * 3.9);
      const midJitter0 = (hash2D(edgeIdx * 5 + i, 1) - 0.5) * 0.16;
      const midJitter1 = (hash2D(edgeIdx * 5 + i + 1, 1) - 0.5) * 0.16;

      // Grass lip (skip where pond cuts out)
      if (topY > -0.1) {
        k.pushQuadUp(
          sidePos, sideCol,
          [x0, topY, z0], [x1, topY, z1],
          [x1 * 1.01, -0.34 + midJitter1 * 0.4, z1 * 1.01],
          [x0 * 1.01, -0.34 + midJitter0 * 0.4, z0 * 1.01],
          varyColor(grassDark, 0.09, j),
        );
        // Dark soil band
        k.pushQuadUp(
          sidePos, sideCol,
          [x0 * 1.01, -0.34 + midJitter0 * 0.4, z0 * 1.01],
          [x1 * 1.01, -0.34 + midJitter1 * 0.4, z1 * 1.01],
          [x1 * 0.99, -0.95 + midJitter1, z1 * 0.99],
          [x0 * 0.99, -0.95 + midJitter0, z0 * 0.99],
          varyColor(soilTop, 0.09, j + 0.2),
        );
      }
      // Ochre clay band
      k.pushQuadUp(
        sidePos, sideCol,
        [x0 * 0.99, -0.95 + midJitter0, z0 * 0.99],
        [x1 * 0.99, -0.95 + midJitter1, z1 * 0.99],
        [x1 * 0.92, -1.68 + midJitter1 * 1.3, z1 * 0.92],
        [x0 * 0.92, -1.68 + midJitter0 * 1.3, z0 * 0.92],
        varyColor(soilMid, 0.1, j + 0.4),
      );
      // Lower jagged rock taper
      const botS0 = 0.62 + hash2D(edgeIdx * 7 + i, 9) * 0.12;
      const botS1 = 0.62 + hash2D(edgeIdx * 7 + i + 1, 9) * 0.12;
      const botY0 = -2.55 - hash2D(edgeIdx * 3 + i, 4) * 0.55;
      const botY1 = -2.55 - hash2D(edgeIdx * 3 + i + 1, 4) * 0.55;
      k.pushQuadUp(
        sidePos, sideCol,
        [x0 * 0.92, -1.68 + midJitter0 * 1.3, z0 * 0.92],
        [x1 * 0.92, -1.68 + midJitter1 * 1.3, z1 * 0.92],
        [x1 * botS1, botY1, z1 * botS1],
        [x0 * botS0, botY0, z0 * botS0],
        varyColor(rockDeep, 0.12, j + 0.6),
      );
      // Underside closing to center rocky spire
      k.pushTri(
        sidePos, sideCol,
        [x0 * botS0, botY0, z0 * botS0],
        [x1 * botS1, botY1, z1 * botS1],
        [0, -3.55, 0],
        varyColor(rockLight, 0.12, j + 0.8),
      );
    }
  };

  addSideEdge(-H, H, H, H, 0);   // +Z front-left face
  addSideEdge(H, H, H, -H, 1);   // +X front-right face
  addSideEdge(H, -H, -H, -H, 2); // -Z back-right face
  addSideEdge(-H, -H, -H, H, 3); // -X back-left face

  const sideMesh = new THREE.Mesh(k.finishGeo(sidePos, sideCol), k.vcMatDS);
  sideMesh.castShadow = true;
  sideMesh.receiveShadow = true;
  k.root.add(sideMesh);

  // Dangling brown tree roots & embedded rocks along the exposed cliff faces
  const rootSpecs: Array<[number, number, number, number]> = [
    [-4.2, -1.45, 5.95, 0.95],
    [-1.6, -1.65, 5.85, 0.78],
    [1.8, -1.55, 5.9, 1.05],
    [5.85, -1.6, 4.9, 0.9],
    [5.88, -1.5, -1.2, 0.85],
    [5.82, -1.7, -3.8, 0.75],
    [4.4, -2.05, 5.4, 0.7],
  ];
  for (const [rx, ry, rz, len] of rootSpecs) {
    const outX = rx > 4 ? 0.35 : -0.1;
    const outZ = rz > 4 ? 0.35 : -0.1;
    k.addRod(k.root, rx, ry, rz, rx + outX, ry - len * 0.6, rz + outZ, 0.045, '#5a3d27');
    k.addRod(k.root, rx + outX, ry - len * 0.6, rz + outZ, rx + outX * 1.4 - 0.15, ry - len, rz + outZ * 1.2 + 0.12, 0.028, '#4a3120');
    k.addRod(k.root, rx + outX, ry - len * 0.6, rz + outZ, rx + outX * 1.1 + 0.18, ry - len * 0.92, rz + outZ * 0.9 - 0.1, 0.025, '#4a3120');
  }
  for (const [rx, ry, rz, r] of [
    [-5.0, -1.55, 5.75, 0.32], [0.4, -1.8, 5.65, 0.28], [4.9, -2.15, 5.0, 0.38],
    [5.65, -1.75, -0.4, 0.34], [5.45, -2.1, -3.1, 0.4], [-3.1, -2.25, 5.2, 0.36],
  ]) {
    k.addRock(k.root, r, rx, ry, rz, '#767067', 1.15, 0.85, 1.0, rx * 0.7);
  }

  // Scattered small grass tufts & petals on the meadow
  for (let i = 0; i < 42; i++) {
    const gx = (hash2D(i, 41) - 0.5) * 10.6;
    const gz = (hash2D(i, 43) - 0.5) * 10.6;
    if (isStreamBed(gx, gz) || (gx < -0.4 && gz < -0.4)) continue;
    k.addCyl(k.root, 0.015, 0.055, 0.16, 4, gx, 0.07, gz, i % 2 ? '#79a44f' : '#90ba62', { cast: false });
  }
  for (let i = 0; i < 48; i++) {
    const px = (hash2D(i, 51) - 0.5) * 10.4;
    const pz = (hash2D(i, 53) - 0.5) * 10.4;
    if (isStreamBed(px, pz) || (px < -0.6 && pz < -0.6)) continue;
    k.addBox(k.root, 0.09, 0.018, 0.06, px, 0.012, pz, i % 2 ? '#f7b8ca' : '#ffd5e2', { ry: hash2D(i, 55) * 3.14, cast: false });
  }

  // =========================================================================
  // 2. ELEVATED ROCKY HILL & MAIN SHINTO SHRINE (back-top)
  // =========================================================================
  const hillY = 3.05;
  // Core cliff mass
  k.addCyl(k.root, 2.55, 3.35, hillY, 9, -2.55, hillY * 0.5, -2.55, '#77746b', { rough: 0.94, ry: 0.35 });
  // Faceted boulders forming dramatic rocky cliff faces
  const cliffRocks: Array<[number, number, number, number, number, number, string]> = [
    [-0.45, 1.45, -1.65, 1.15, 1.1, 1.25, '#7d7a70'],
    [-0.8, 0.65, -0.8, 0.95, 0.85, 1.1, '#6f6c64'],
    [-1.9, 1.35, -0.3, 1.1, 1.2, 1.0, '#858278'],
    [-3.1, 1.4, -0.25, 1.25, 1.25, 1.05, '#76736a'],
    [-4.3, 1.5, -1.1, 1.15, 1.3, 1.2, '#6d6b62'],
    [-0.35, 1.6, -3.1, 1.1, 1.35, 1.25, '#7c7970'],
    [-0.85, 0.75, -2.7, 0.95, 0.85, 1.05, '#6a685f'],
    [-1.6, 2.15, -0.45, 0.88, 0.78, 0.85, '#89867b'],
    [-3.4, 2.2, -0.55, 0.92, 0.75, 0.9, '#7a776d'],
    [-2.5, 0.8, 0.25, 0.95, 0.7, 0.9, '#78766c'],
    [-3.9, 0.85, 0.55, 1.05, 0.8, 0.95, '#6e6c62'],
  ];
  for (const [rx, ry, rz, sx, sy, sz, c] of cliffRocks) {
    k.addRock(k.root, 0.95, rx, ry, rz, c, sx, sy, sz, rx * 1.1 + rz * 0.6);
  }
  // Upper shrine terrace platform (stone & grass rim)
  k.addBox(k.root, 4.3, 0.26, 4.4, -2.55, hillY, -2.55, '#8ab25c');
  k.addBox(k.root, 3.85, 0.14, 3.95, -2.45, hillY + 0.1, -2.45, '#b8b4aa');
  // Subtle paving tiles on upper plaza
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      k.addBox(
        k.root,
        0.55,
        0.04,
        0.55,
        -2.2 + i * 0.62,
        hillY + 0.18,
        -2.3 + j * 0.62,
        (i + j) % 2 ? '#c5c1b8' : '#b2aea4',
        { cast: false },
      );
    }
  }

  // Vermilion red balustrade fence wrapping the shrine terrace
  const fy = hillY + 0.14;
  // Front-right edge (+X) facing camera
  addRedFence(k, -0.45, fy, -4.5, -0.45, -1.65, 5);
  // Front-left edge (+Z) around upper torii
  addRedFence(k, -4.5, fy, -0.45, -2.05, -0.45, 4);
  addRedFence(k, -0.75, fy, -0.45, -0.45, -0.45, 1);
  // Left edge (-X)
  addRedFence(k, -4.5, fy, -4.5, -4.5, -0.45, 6);

  // Main Shinto Shrine (Haiden) facing +X (down-right toward the camera)
  const shrine = new THREE.Group();
  shrine.position.set(-2.55, hillY + 0.14, -2.75);
  shrine.rotation.y = Math.PI / 2; // Local +Z faces world +X
  k.root.add(shrine);

  // Raised wooden foundation & veranda
  k.addBox(shrine, 2.5, 0.3, 2.0, 0, 0.15, 0, '#7e5535');
  k.addBox(shrine, 2.75, 0.12, 2.35, 0, 0.33, 0.1, '#9c6c42');
  // Red veranda railing
  for (const sx of [-1.25, 1.25]) {
    k.addBox(shrine, 0.06, 0.38, 2.1, sx, 0.56, 0.06, '#cf4331');
    k.addBox(shrine, 0.08, 0.06, 2.2, sx, 0.76, 0.06, '#b03425');
  }
  for (const sx of [-0.95, 0.95]) {
    k.addBox(shrine, 0.7, 0.06, 0.06, sx, 0.74, 1.15, '#cf4331');
    k.addBox(shrine, 0.06, 0.38, 0.06, sx + (sx < 0 ? 0.32 : -0.32), 0.56, 1.15, '#cf4331');
  }
  // Wooden front entry steps
  for (let i = 0; i < 4; i++) {
    k.addBox(shrine, 0.92, 0.09, 0.24, 0, 0.06 + i * 0.085, 1.48 - i * 0.16, '#8f603a');
  }
  // White plaster walls + vermilion timber framing
  k.addBox(shrine, 2.1, 1.38, 1.72, 0, 1.04, -0.05, '#efe5d1');
  for (const sx of [-1.05, -0.45, 0.45, 1.05]) {
    k.addCyl(shrine, 0.065, 0.072, 1.48, 6, sx, 1.08, 0.82, '#cf4331');
  }
  for (const sx of [-1.05, 1.05]) {
    k.addCyl(shrine, 0.065, 0.072, 1.48, 6, sx, 1.08, -0.9, '#cf4331');
  }
  // Horizontal red tie beams
  k.addBox(shrine, 2.28, 0.09, 1.88, 0, 1.74, -0.05, '#b83728');
  k.addBox(shrine, 2.22, 0.07, 1.84, 0, 1.24, -0.05, '#cf4331');
  // Lattice wooden doorway & side windows
  k.addBox(shrine, 0.82, 0.98, 0.06, 0, 0.88, 0.82, '#5a3d28');
  for (let i = -3; i <= 3; i++) {
    k.addBox(shrine, 0.025, 0.92, 0.08, i * 0.1, 0.88, 0.83, '#8a603b', { cast: false });
  }
  for (const sx of [-0.75, 0.75]) {
    k.addBox(shrine, 0.34, 0.48, 0.05, sx, 0.98, 0.83, k.glassMat, { cast: false });
  }
  // Side lattice windows
  for (const sx of [-1.06, 1.06]) {
    k.addBox(shrine, 0.05, 0.56, 0.68, sx, 0.98, -0.05, '#5b3f2b');
    for (let j = -2; j <= 2; j++) {
      k.addBox(shrine, 0.07, 0.54, 0.03, sx, 0.98, -0.05 + j * 0.12, '#efe5d1', { cast: false });
    }
  }
  // Sacred shimenawa braided straw rope + white shide zigzag paper streamers
  k.addRod(shrine, -0.62, 1.56, 0.96, 0, 1.46, 0.98, 0.058, '#c9a66b');
  k.addRod(shrine, 0, 1.46, 0.98, 0.62, 1.56, 0.96, 0.058, '#c9a66b');
  for (const sx of [-0.36, -0.12, 0.12, 0.36]) {
    k.addBox(shrine, 0.075, 0.18, 0.025, sx, 1.38, 0.98, '#faf8f2', { rz: sx < 0 ? 0.18 : -0.18, cast: false });
  }
  // Grand curved dark shingled hip-and-gable roof
  addCurvedRoof(k, shrine, 3.65, 3.05, 1.72, 1.25, '#5a3d33', '#3b2922');
  // Small front entry canopy roof
  addCurvedRoof(k, shrine, 1.65, 1.15, 1.52, 0.42, '#69473b', '#3b2922');
  // Hanging glowing chochin lanterns at the front corners
  addChochin(k, shrine, -1.28, 1.72, 1.05, 0.92, true);
  addChochin(k, shrine, 1.28, 1.72, 1.05, 0.92, true);
  addChochin(k, shrine, -0.58, 1.58, 1.18, 0.68, true);
  addChochin(k, shrine, 0.58, 1.58, 1.18, 0.68, true);
  k.addGlow(-1.05, hillY + 1.5, -2.75, 1.9, 0.38);

  // Two stone guardian statues flanking the shrine entrance
  addStoneStatue(k, -0.95, hillY + 0.16, -2.15, Math.PI / 2);
  addStoneStatue(k, -0.95, hillY + 0.16, -3.35, Math.PI / 2);

  // Upper Torii Gate at the top of the staircase
  addToriiGate(k, -1.4, hillY + 0.14, -0.62, 0.78, 0);
  addStoneLantern(k, -2.25, hillY + 0.14, -0.7, 0.72);
  addStoneLantern(k, -0.55, hillY + 0.14, -0.7, 0.72);

  // =========================================================================
  // 3. TWO-FLIGHT ZIGZAG RED-RAILED STAIRCASE
  // =========================================================================
  const addStairFlight = (
    steps: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    width: number,
    alongZ: boolean,
  ) => {
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      const z = az + (bz - az) * t;
      if (alongZ) {
        k.addBox(k.root, width, 0.16, 0.28, x, y, z, i % 2 ? '#a5a198' : '#b7b3aa');
        // Solid stone backing underneath
        k.addBox(k.root, width + 0.08, Math.max(0.2, y), 0.28, x, y * 0.5 - 0.05, z, '#7d7a72');
      } else {
        k.addBox(k.root, 0.28, 0.16, width, x, y, z, i % 2 ? '#a5a198' : '#b7b3aa');
        k.addBox(k.root, 0.28, Math.max(0.2, y), width + 0.08, x, y * 0.5 - 0.05, z, '#7d7a72');
      }
    }
    // Continuous red sloped handrails on both sides
    for (const s of [-width * 0.52, width * 0.52]) {
      const ox = alongZ ? s : 0;
      const oz = alongZ ? 0 : s;
      k.addRod(k.root, ax + ox, ay + 0.5, az + oz, bx + ox, by + 0.5, bz + oz, 0.036, '#cf4331');
      k.addRod(k.root, ax + ox, ay + 0.28, az + oz, bx + ox, by + 0.28, bz + oz, 0.025, '#b03425');
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        const px = ax + (bx - ax) * t + ox;
        const py = ay + (by - ay) * t;
        const pz = az + (bz - az) * t + oz;
        k.addBox(k.root, 0.06, 0.56, 0.06, px, py + 0.28, pz, '#cf4331');
      }
    }
  };

  // Upper flight descending down-left (+Z)
  addStairFlight(10, -1.4, hillY + 0.05, -0.45, -1.4, 1.55, 1.65, 1.05, true);
  // Mid-landing stone platform
  k.addBox(k.root, 1.35, 1.55, 1.3, -1.4, 0.77, 2.25, '#86827a');
  k.addBox(k.root, 1.42, 0.14, 1.36, -1.4, 1.55, 2.25, '#bab6ad');
  addRedFence(k, -2.08, 1.58, 1.6, -2.08, 2.9, 3);
  addRedFence(k, -2.08, 1.58, 2.9, -0.75, 2.9, 3);
  addStoneLantern(k, -2.28, 1.55, 2.8, 0.78);
  // Lower flight turning 90° descending down-right (+X)
  addStairFlight(10, -0.62, 1.5, 2.25, 1.6, 0.06, 2.25, 1.0, false);
  addStoneLantern(k, 1.78, 0.02, 2.88, 0.76);

  // =========================================================================
  // 4. WATERFALL, STREAM, ARCH BRIDGE, WATERWHEEL & CUTAWAY KOI POND
  // =========================================================================
  // Translucent teal water material
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#4cb8c4',
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.76,
    side: THREE.DoubleSide,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: '#eef9fa',
    roughness: 0.55,
    transparent: true,
    opacity: 0.88,
    flatShading: true,
  });

  // Upper mossy waterfall bank rocks behind thatched cottage
  for (const [rx, ry, rz, r] of [
    [-2.5, 0.65, 2.85, 0.72], [-1.55, 0.72, 3.25, 0.56], [-2.95, 0.48, 3.7, 0.6],
    [-0.95, 0.35, 3.0, 0.48], [1.95, 0.25, 3.15, 0.42], [2.5, 0.22, 4.7, 0.45],
    [4.4, 0.12, 4.85, 0.36], [3.5, 0.1, 1.15, 0.34],
  ]) {
    k.addRock(k.root, r, rx, ry, rz, '#7c7b72', 1.15, 0.82, 1.0, rx * 1.4);
  }

  // Upper waterfall sheet
  const wf1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 1.05), waterMat);
  wf1.position.set(-2.05, 0.42, 3.55);
  wf1.rotation.z = 0.42;
  wf1.rotation.y = 0.15;
  k.root.add(wf1);
  // Middle stream pool surface
  const streamMesh = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 1.45), waterMat);
  streamMesh.position.set(0.15, -0.06, 3.72);
  k.root.add(streamMesh);
  // Lower waterfall sheet into koi pond
  const wf2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.58, 1.42), waterMat);
  wf2.position.set(2.25, -0.26, 3.68);
  wf2.rotation.z = 0.38;
  k.root.add(wf2);

  // Koi pond water volume cutaway right at the +X face!
  const pondVol = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.58, 3.75), waterMat);
  pondVol.position.set(4.12, -0.49, 2.95);
  k.root.add(pondVol);
  // Glossy cutaway front edge face slightly brighter
  const cutEdge = new THREE.Mesh(
    new THREE.PlaneGeometry(3.75, 0.58),
    new THREE.MeshStandardMaterial({
      color: '#5ecad6',
      transparent: true,
      opacity: 0.58,
      roughness: 0.1,
      side: THREE.DoubleSide,
    }),
  );
  cutEdge.position.set(6.01, -0.49, 2.95);
  cutEdge.rotation.y = Math.PI / 2;
  k.root.add(cutEdge);

  // Animated splash foam rings at both waterfalls and waterwheel
  const foamPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12 + (i % 3) * 0.04, 0), foamMat);
    const fx = i < 4 ? -1.55 + (i % 2) * 0.25 : i < 8 ? 2.55 + (i % 2) * 0.2 : 2.35 + (i % 2) * 0.25;
    const fz = i < 4 ? 3.2 + (i % 4) * 0.24 : i < 8 ? 3.15 + (i % 4) * 0.34 : 4.2 + (i % 4) * 0.14;
    f.position.set(fx, i < 4 ? -0.02 : -0.18, fz);
    k.root.add(f);
    foamPuffs.push(f);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < foamPuffs.length; i++) {
      const s = 0.78 + Math.sin(t * 4.5 + i * 1.3) * 0.28;
      foamPuffs[i].scale.set(s * 1.2, s * 0.6, s);
    }
  });

  // Lily pads & tiny lotus flowers floating on the koi pond
  const lilyCoords: Array<[number, number, number, boolean]> = [
    [3.85, 2.25, 0.22, false],
    [4.45, 2.6, 0.26, true],
    [4.85, 2.15, 0.19, false],
    [3.45, 3.3, 0.2, false],
    [5.1, 3.35, 0.23, true],
    [4.15, 3.85, 0.18, false],
  ];
  for (const [lx, lz, lr, flower] of lilyCoords) {
    k.addCyl(k.root, lr, lr, 0.025, 9, lx, -0.19, lz, '#75a852', { cast: false });
    if (flower) {
      k.addCyl(k.root, 0.03, 0.07, 0.07, 5, lx, -0.14, lz, '#f7b9cc', { cast: false });
    }
  }

  // Animated swimming Koi fish (orange & white)
  const koiData: Array<{ cx: number; cz: number; rx: number; rz: number; phase: number; color: string }> = [
    { cx: 4.1, cz: 3.1, rx: 0.55, rz: 0.38, phase: 0, color: '#ef7d34' },
    { cx: 4.9, cz: 2.8, rx: 0.48, rz: 0.42, phase: 2.1, color: '#f4f1ea' },
    { cx: 3.6, cz: 3.7, rx: 0.42, rz: 0.28, phase: 4.0, color: '#e65b32' },
    { cx: 5.2, cz: 3.6, rx: 0.38, rz: 0.3, phase: 1.2, color: '#ef8e38' },
  ];
  const koiMeshes: THREE.Group[] = [];
  for (const kd of koiData) {
    const fg = new THREE.Group();
    k.addCyl(fg, 0.055, 0.03, 0.26, 6, 0, 0, 0, kd.color, { rx: Math.PI / 2, cast: false });
    k.addBox(fg, 0.02, 0.08, 0.11, 0, 0, -0.16, '#fff8ef', { cast: false });
    k.root.add(fg);
    koiMeshes.push(fg);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < koiData.length; i++) {
      const kd = koiData[i];
      const ang = t * 0.55 + kd.phase;
      const nx = kd.cx + Math.cos(ang) * kd.rx;
      const nz = kd.cz + Math.sin(ang) * kd.rz;
      const dx = -Math.sin(ang) * kd.rx;
      const dz = Math.cos(ang) * kd.rz;
      koiMeshes[i].position.set(nx, -0.26, nz);
      koiMeshes[i].rotation.y = Math.atan2(dx, dz);
    }
  });

  // Arched wooden bridge spanning the stream from cottage yard to plaza
  const bridge = new THREE.Group();
  bridge.position.set(0.65, 0.06, 3.72);
  bridge.rotation.y = Math.PI / 2;
  k.root.add(bridge);
  const deckCount = 12;
  for (let i = 0; i < deckCount; i++) {
    const t = i / (deckCount - 1);
    const x = -1.25 + t * 2.5;
    const y = Math.sin(t * Math.PI) * 0.52;
    k.addBox(bridge, 0.24, 0.07, 1.05, x, y, 0, i % 2 ? '#8f6239' : '#a67445');
  }
  for (const sz of [-0.48, 0.48]) {
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const x = -1.15 + t * 2.3;
      const y = Math.sin(t * Math.PI) * 0.52;
      k.addBox(bridge, 0.065, 0.44, 0.065, x, y + 0.22, sz, '#7a502d');
      if (i < 5) {
        const t2 = (i + 1) / 5;
        const x2 = -1.15 + t2 * 2.3;
        const y2 = Math.sin(t2 * Math.PI) * 0.52;
        k.addRod(bridge, x, y + 0.42, sz, x2, y2 + 0.42, sz, 0.035, '#8f6239');
      }
    }
  }

  // Curved stacked grey cobblestone retaining wall next to the waterwheel
  for (let i = 0; i < 7; i++) {
    const a = i * 0.16;
    const wx = 2.0 + i * 0.38;
    const wz = 5.15 + Math.sin(a) * 0.25;
    for (let row = 0; row < 3; row++) {
      k.addBox(
        k.root,
        0.38,
        0.22,
        0.26,
        wx + (row % 2) * 0.1,
        0.11 + row * 0.21,
        wz,
        (i + row) % 2 ? '#9d9a92' : '#85827a',
        { rough: 0.96 },
      );
    }
  }

  // Rotating wooden waterwheel against the retaining wall
  const wheel = new THREE.Group();
  wheel.position.set(2.45, 0.38, 4.55);
  k.root.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 12), k.mat('#7d5431')));
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 5, 12), k.mat('#8f6239')));
  k.addCyl(wheel, 0.09, 0.09, 0.55, 6, 0, 0, 0, '#5a3d24', { rx: Math.PI / 2 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.addBox(wheel, 0.05, 1.24, 0.05, 0, 0, 0, '#7d5431', { rz: a });
    k.addBox(wheel, 0.12, 0.06, 0.34, Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0, '#9d6e42', { rz: a });
  }
  k.ticks.push(({ t }) => {
    wheel.rotation.z = -t * 0.85;
  });

  // Two small wooden docks/piers jutting into the koi pond
  const addPier = (x: number, z: number, len: number, ry: number) => {
    const pg = new THREE.Group();
    pg.position.set(x, -0.02, z);
    pg.rotation.y = ry;
    k.root.add(pg);
    for (let i = 0; i < 6; i++) {
      k.addBox(pg, 0.72, 0.06, len / 6 - 0.03, 0, 0, -i * (len / 6), i % 2 ? '#9a6e43' : '#ad7f52');
    }
    for (const sx of [-0.32, 0.32]) {
      for (const sz of [0.05, -len + 0.15]) {
        k.addCyl(pg, 0.045, 0.048, 0.78, 5, sx, -0.32, sz, '#6a492c');
      }
    }
  };
  addPier(4.85, 4.3, 1.05, 0.0);    // Front-bottom mossy bank pier
  addPier(3.85, 1.05, 1.05, Math.PI); // Teahouse bank pier

  // =========================================================================
  // 5. THATCHED COTTAGE (left side behind yard)
  // =========================================================================
  const cottage = new THREE.Group();
  cottage.position.set(-2.35, 0.02, 4.8);
  cottage.rotation.y = Math.PI / 2;
  k.root.add(cottage);
  k.addBox(cottage, 1.85, 1.08, 1.48, 0, 0.54, 0, '#d8c7a8');
  // Dark timber framing
  for (const sx of [-0.93, 0, 0.93]) {
    k.addBox(cottage, 0.08, 1.1, 1.54, sx, 0.55, 0, '#5d422c');
  }
  k.addBox(cottage, 1.94, 0.08, 1.56, 0, 0.08, 0, '#6c6860');
  // Shoji lattice door
  k.addBox(cottage, 0.56, 0.76, 0.06, 0.35, 0.42, 0.75, '#7e5a38');
  k.addBox(cottage, 0.44, 0.42, 0.06, -0.45, 0.62, 0.75, k.glassMat, { cast: false });
  // Side wooden awning
  k.addBox(cottage, 1.6, 0.06, 0.48, 0.05, 0.92, 0.92, '#7d5a3a', { rx: 0.25 });
  // Thick golden-brown thatched gable roof
  for (const sz of [-1, 1]) {
    k.addBox(cottage, 2.28, 0.22, 1.32, 0, 1.48, sz * 0.48, '#a6824e', { rx: sz * 0.78 });
  }
  k.addBox(cottage, 2.36, 0.18, 0.24, 0, 1.98, 0, '#6e5032');
  for (let i = -2; i <= 2; i++) {
    k.addBox(cottage, 0.08, 0.22, 0.34, i * 0.48, 2.02, 0, '#5a3f26');
  }
  // Chimney + animated smoke
  k.addCyl(cottage, 0.085, 0.1, 0.52, 6, -0.45, 2.15, -0.1, '#6a655e');
  addSmoke(k, -2.45, 2.45, 5.25, 1);
  // Wooden barrels & worktable with seedlings in front of cottage
  for (const [bx, bz] of [[-1.05, 4.95], [-0.85, 5.25]]) {
    k.addCyl(k.root, 0.14, 0.12, 0.34, 7, bx, 0.17, bz, '#8a5d36');
  }
  // Worktable & low bench
  k.addBox(k.root, 0.85, 0.06, 0.48, -0.05, 0.34, 5.05, '#a87a4c');
  for (const dx of [-0.35, 0.35]) k.addBox(k.root, 0.07, 0.34, 0.42, -0.05 + dx, 0.17, 5.05, '#734d2c');
  for (let i = 0; i < 4; i++) {
    k.addCyl(k.root, 0.08, 0.05, 0.09, 5, -0.3 + i * 0.18, 0.41, 5.05, '#6fa04c', { cast: false });
  }
  k.addBox(k.root, 0.72, 0.05, 0.22, 0.48, 0.22, 4.95, '#9d7042');
  addStoneLantern(k, -0.35, 0.02, 4.15, 0.68);

  // =========================================================================
  // 6. VILLAGE TEAHOUSE + OUTDOOR CREAM AWNING PAVILION (center-right)
  // =========================================================================
  const tea = new THREE.Group();
  tea.position.set(1.55, 0.02, -0.15);
  tea.rotation.y = Math.PI / 2; // Facing +X toward the plaza
  k.root.add(tea);

  k.addBox(tea, 1.85, 1.18, 1.55, 0, 0.59, 0, '#e3d4b7');
  for (const sx of [-0.92, 0, 0.92]) {
    k.addBox(tea, 0.07, 1.2, 1.6, sx, 0.6, 0, '#61452d');
  }
  // Sliding lattice door + warm window
  k.addBox(tea, 0.68, 0.85, 0.06, -0.32, 0.46, 0.78, '#7d5939');
  k.addBox(tea, 0.52, 0.48, 0.06, 0.45, 0.66, 0.78, k.glassMat, { cast: false });
  // Dark brown shingled gable roof
  for (const sz of [-1, 1]) {
    k.addBox(tea, 2.25, 0.14, 1.25, 0, 1.55, sz * 0.48, '#6a4b38', { rx: sz * 0.68 });
  }
  k.addBox(tea, 2.32, 0.12, 0.18, 0, 1.94, 0, '#443023');
  // Chimney + animated smoke
  k.addCyl(tea, 0.08, 0.095, 0.45, 6, 0.55, 2.02, -0.2, '#736e66');
  addSmoke(k, 1.35, 2.32, -0.7, 3);
  // Wooden bench & A-frame chalkboard sign
  k.addBox(k.root, 0.24, 0.05, 0.72, 2.48, 0.22, -0.05, '#9d7042');
  k.addBox(k.root, 0.05, 0.46, 0.28, 2.18, 0.23, 0.98, '#363b3f', { rz: 0.16 });
  // Wooden barrel + small wooden handcart on central plaza
  k.addCyl(k.root, 0.17, 0.15, 0.42, 7, 2.35, 0.21, 1.55, '#8a5e36');
  k.addBox(k.root, 0.58, 0.16, 0.4, 2.85, 0.28, 1.85, '#a17347', { ry: 0.4 });
  k.addCyl(k.root, 0.16, 0.16, 0.05, 8, 2.85, 0.16, 2.08, '#5a3d24', { rx: Math.PI / 2, ry: 0.4 });
  k.addCyl(k.root, 0.16, 0.16, 0.05, 8, 2.85, 0.16, 1.62, '#5a3d24', { rx: Math.PI / 2, ry: 0.4 });

  // Outdoor tea pavilion / cream fabric canopy attached on the -Z side
  const pav = new THREE.Group();
  pav.position.set(1.75, 0.02, -1.85);
  k.root.add(pav);
  // Raised wooden platform deck
  k.addBox(pav, 1.65, 0.14, 1.55, 0, 0.07, 0, '#9a6e42');
  // Bamboo support poles
  for (const sx of [-0.72, 0.72]) {
    for (const sz of [-0.68, 0.68]) {
      k.addCyl(pav, 0.036, 0.04, 1.25, 5, sx, 0.68, sz, '#8a6b41');
    }
  }
  // Sloped cream fabric canopy
  k.addBox(pav, 1.82, 0.05, 1.72, 0, 1.28, 0, '#efe5cb', { rz: -0.14 });
  // Row of glowing hanging paper lanterns along front edge
  for (const sz of [-0.52, -0.18, 0.18, 0.52]) {
    addChochin(k, pav, 0.86, 1.2, sz, 0.55, true);
  }
  // Low tea table & floor cushions (zabuton)
  k.addBox(pav, 0.62, 0.16, 0.48, 0, 0.24, 0, '#7c5330');
  k.addCyl(pav, 0.045, 0.055, 0.09, 6, 0, 0.36, 0, '#efe5cb', { cast: false });
  for (const [cx, cz] of [[-0.45, 0], [0.45, 0], [0, -0.4], [0, 0.4]]) {
    k.addBox(pav, 0.26, 0.055, 0.26, cx, 0.17, cz, '#5b7266', { cast: false });
  }

  // =========================================================================
  // 7. TERRACED VEGETABLE GARDEN, BAMBOO GROVES, WATCHTOWER & LOWER TORII
  // =========================================================================
  // Low curved stone wall bordering the lower path behind the teahouse
  for (let i = 0; i < 7; i++) {
    k.addBox(k.root, 0.28, 0.32, 0.45, 2.35 + i * 0.26, 0.16, -2.55 - i * 0.12, i % 2 ? '#9a968e' : '#85827a');
  }

  // Terraced vegetable garden beds (right-back grassy slope)
  for (let row = 0; row < 4; row++) {
    const rz = -3.35 - row * 0.62;
    const ry = 0.04 + row * 0.18;
    k.addBox(k.root, 2.35, 0.22, 0.48, 0.85, ry, rz, '#7b583a');
    for (let col = 0; col < 6; col++) {
      const gx = -0.05 + col * 0.36;
      if (row < 2) {
        // Round green cabbages
        k.addRock(k.root, 0.11, gx, ry + 0.16, rz, '#73a64c', 1.15, 0.85, 1.0, col);
      } else {
        // Upright green sprouts
        k.addCyl(k.root, 0.02, 0.06, 0.22, 4, gx, ry + 0.2, rz, '#6ca148', { cast: false });
      }
    }
  }

  // Bamboo grove 1 (behind teahouse, next to hill cliff)
  addBambooGrove(k, -0.35, 0.05, -3.7, [
    [0, 0, 2.55], [0.28, -0.22, 2.9], [-0.24, 0.25, 2.2],
    [0.14, 0.32, 2.65], [-0.15, -0.38, 2.4], [0.42, 0.15, 2.1],
  ]);
  // Bamboo grove 2 (far right, beside/behind wooden watchtower)
  addBambooGrove(k, 3.85, 0.02, -4.1, [
    [0, 0, 2.3], [0.26, -0.28, 2.65], [-0.28, 0.22, 2.05],
    [0.38, 0.18, 2.4], [0.05, -0.45, 2.2],
  ]);

  // Tall X-braced wooden lookout / watchtower (far right)
  const tw = new THREE.Group();
  tw.position.set(2.95, 0.02, -4.35);
  k.root.add(tw);
  for (const sx of [-0.4, 0.4]) {
    for (const sz of [-0.4, 0.4]) {
      k.addRod(tw, sx * 1.12, 0, sz * 1.12, sx * 0.82, 2.25, sz * 0.82, 0.05, '#7c5634');
    }
  }
  // X-bracing bars
  k.addRod(tw, -0.45, 0.2, 0.45, 0.38, 1.35, 0.38, 0.028, '#8f643c');
  k.addRod(tw, 0.45, 0.2, 0.45, -0.38, 1.35, 0.38, 0.028, '#8f643c');
  k.addRod(tw, 0.45, 0.2, -0.45, 0.38, 1.35, 0.38, 0.028, '#8f643c');
  k.addRod(tw, 0.45, 0.2, 0.45, 0.38, 1.35, -0.38, 0.028, '#8f643c');
  // Observation deck + railing + pitched roof cap
  k.addBox(tw, 1.05, 0.1, 1.05, 0, 1.72, 0, '#9d7042');
  k.addBox(tw, 1.12, 0.34, 1.12, 0, 1.94, 0, '#7c5634', { cast: true });
  k.addBox(tw, 0.92, 0.3, 0.92, 0, 1.96, 0, '#5a3d24');
  for (const sz of [-1, 1]) {
    k.addBox(tw, 1.38, 0.08, 0.78, 0, 2.48, sz * 0.32, '#694932', { rx: sz * 0.55 });
  }
  addStoneLantern(k, 3.85, 0.02, -3.1, 0.72);

  // Cobblestone steps descending past the lower entrance
  for (let i = 0; i < 4; i++) {
    k.addBox(k.root, 0.42, 0.1, 0.95, 3.6 + i * 0.38, 0.05 + (3 - i) * 0.06, -2.15, i % 2 ? '#b1ada4' : '#9c988f');
  }

  // Second lower red Torii gate at front-right village entrance
  addToriiGate(k, 4.55, 0.02, -0.75, 0.72, Math.PI / 2);
  // Low wooden picket fences flanking the lower Torii gate
  for (const [fx, fz] of [[4.55, -2.05], [4.55, -1.72], [4.55, 0.2], [4.55, 0.52]]) {
    k.addBox(k.root, 0.06, 0.58, 0.06, fx, 0.29, fz, '#7c5534');
  }
  k.addRod(k.root, 4.55, 0.44, -2.15, 4.55, 0.44, -1.55, 0.028, '#8f643c');
  k.addRod(k.root, 4.55, 0.22, -2.15, 4.55, 0.22, -1.55, 0.028, '#8f643c');
  k.addRod(k.root, 4.55, 0.44, 0.05, 4.55, 0.44, 0.65, 0.028, '#8f643c');
  k.addRod(k.root, 4.55, 0.22, 0.05, 4.55, 0.22, 0.65, 0.028, '#8f643c');

  // =========================================================================
  // 8. FIVE SIGNATURE CHERRY BLOSSOM (SAKURA) TREES
  // =========================================================================
  addSakuraTree(k, -4.15, hillY + 0.14, -1.35, 1.12, 1, 0.16, 0.08);   // Back-left of shrine
  addSakuraTree(k, -2.1, hillY + 0.14, -4.25, 0.92, 2, 0.12, -0.06);   // Back-right of shrine
  addSakuraTree(k, -0.1, 0.55, 0.95, 0.95, 3, 0.18, 0.08);             // Middle cliff beside stairs
  addSakuraTree(k, -3.55, 1.05, 1.75, 0.92, 4, -0.12, 0.12);           // Left ridge above waterfall
  addSakuraTree(k, -4.45, 0.02, 4.95, 1.08, 5, -0.14, 0.06);           // Far-left behind cottage

  // =========================================================================
  // 9. DRIFTING PINK SAKURA PETALS
  // =========================================================================
  const petalCount = 85;
  const petalGeo = new THREE.BufferGeometry();
  const petalArr = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i++) {
    petalArr[i * 3] = (hash2D(i, 71) - 0.5) * 12.5;
    petalArr[i * 3 + 1] = 0.8 + hash2D(i, 73) * 6.2;
    petalArr[i * 3 + 2] = (hash2D(i, 75) - 0.5) * 12.5;
  }
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalArr, 3));
  const petals = new THREE.Points(
    petalGeo,
    new THREE.PointsMaterial({ color: '#f9bed0', size: 0.13, transparent: true, opacity: 0.88 }),
  );
  k.root.add(petals);
  k.ticks.push(({ t }) => {
    const a = petals.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      let y = a.getY(i) - 0.005;
      let x = a.getX(i) + Math.sin(t * 0.8 + i) * 0.003;
      if (y < 0.2) {
        y = 6.2 + hash2D(i, 79) * 1.4;
        x = (hash2D(i, 71) - 0.5) * 12.5;
      }
      a.setY(i, y);
      a.setX(i, x);
    }
    a.needsUpdate = true;
  });

  // =========================================================================
  // 10. TWO FLYING WHITE CRANES (upper-left sky)
  // =========================================================================
  const cranes: Array<{ g: THREE.Group; lw: THREE.Mesh; rw: THREE.Mesh; basePos: [number, number, number]; phase: number }> = [];
  for (const [bx, by, bz, phase] of [
    [-3.7, 5.2, 2.2, 0],
    [-4.1, 6.0, 0.4, 1.8],
  ]) {
    const cg = new THREE.Group();
    cg.position.set(bx, by, bz);
    cg.rotation.y = 0.75;
    k.root.add(cg);
    // Slender body & neck
    k.addCyl(cg, 0.04, 0.06, 0.42, 5, 0, 0, 0, '#f8f6f2', { rx: Math.PI / 2, cast: false });
    k.addRod(cg, 0, 0.02, 0.18, 0, 0.08, 0.42, 0.025, '#f8f6f2', false);
    k.addBox(cg, 0.04, 0.04, 0.1, 0, 0.08, 0.46, '#d94d38', { cast: false });
    // Wings with black tips
    const lw = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.18), k.mat('#f8f6f2', 0.8));
    lw.position.set(-0.24, 0.03, 0);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.18), k.mat('#f8f6f2', 0.8));
    rw.position.set(0.24, 0.03, 0);
    cg.add(lw, rw);
    cranes.push({ g: cg, lw, rw, basePos: [bx, by, bz], phase });
  }
  k.ticks.push(({ t }) => {
    for (const c of cranes) {
      const flap = Math.sin(t * 3.8 + c.phase) * 0.45;
      c.lw.rotation.z = flap;
      c.rw.rotation.z = -flap;
      c.g.position.set(
        c.basePos[0] + Math.sin(t * 0.4 + c.phase) * 0.35,
        c.basePos[1] + Math.cos(t * 0.7 + c.phase) * 0.16,
        c.basePos[2] + Math.cos(t * 0.35 + c.phase) * 0.22,
      );
    }
  });
}

export function SakuraToriiShrine({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: SakuraToriiShrineProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 20, 27], target: [0, 1.5, 0], fov: 21, bg: '#e6e4e1' },
    buildSakuraShrine,
  );
  return (
    <DioramaShell
      containerRef={containerRef}
      error={error}
      className={className}
      label="Interactive low-poly Sakura Torii Shrine diorama"
    />
  );
}

export default SakuraToriiShrine;
