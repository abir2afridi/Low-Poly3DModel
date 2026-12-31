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

export interface SnowyRailwayStationProps extends DioramaProps {}

// ---------------------------------------------------------------------------
// Custom low-poly builders for the Snowy Railway Station diorama
// ---------------------------------------------------------------------------

/** Soft puffy low-poly winter cloud. */
function addLowPolyCloud(k: Kit, x: number, y: number, z: number, scale: number, seed: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  k.root.add(g);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#eef2f6',
    roughness: 0.94,
    flatShading: true,
  });
  for (const [px, py, pz, r] of [
    [0, 0.16, 0, 0.56],
    [-0.48, 0.0, 0.08, 0.42],
    [0.48, 0.02, -0.04, 0.44],
    [0.04, 0.04, 0.34, 0.36],
  ]) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
    m.position.set(px, py, pz);
    m.scale.set(1.15, 0.8, 1.0);
    g.add(m);
  }
  k.ticks.push(({ t }) => {
    g.position.y = y + Math.sin(t * 0.55 + seed * 1.9) * 0.08;
  });
}

/** Snow-laden layered alpine pine tree matching the soft sage/blue-green tones. */
function addSnowPine(k: Kit, x: number, y: number, z: number, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  k.root.add(g);
  k.addCyl(g, 0.06, 0.085, 0.46, 6, 0, 0.23, 0, '#5a3f2a');
  const greens = ['#3c6858', '#487964', '#558970'];
  for (let i = 0; i < 4; i++) {
    const r = 0.54 - i * 0.1;
    const h = 0.58 - i * 0.04;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), k.mat(greens[i % greens.length], 0.9));
    cone.position.y = 0.48 + i * 0.34;
    cone.rotation.y = i * 0.52;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
    // Thick soft snow cap on each tier
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, h * 0.48, 7), k.mat('#f1f5f9', 0.88));
    cap.position.y = 0.48 + i * 0.34 + h * 0.28;
    cap.rotation.y = i * 0.52;
    g.add(cap);
  }
}

/** Animated rising wisp of chimney smoke or train steam. */
function addSteam(k: Kit, x: number, y: number, z: number, seed: number, scale = 1, driftX = 0.28) {
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.14 * scale, 0),
      new THREE.MeshStandardMaterial({
        color: '#f2f4f7',
        transparent: true,
        opacity: 0.62,
        roughness: 1,
        flatShading: true,
        depthWrite: false,
      }),
    );
    k.root.add(m);
    puffs.push(m);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < puffs.length; i++) {
      const p = (t * 0.45 + i / puffs.length + seed * 0.21) % 1;
      const mesh = puffs[i];
      mesh.position.set(
        x + p * driftX * scale + Math.sin(p * 4.5 + i + seed) * 0.08,
        y + p * 1.4 * scale,
        z - p * 0.16 * scale + Math.cos(p * 3.8 + i) * 0.07,
      );
      mesh.scale.setScalar(0.55 + p * 1.65);
      (mesh.material as THREE.MeshStandardMaterial).opacity = (1 - p) * 0.58;
    }
  });
}

/** Cozy alpine timber chalet with thick snow roof, glowing windows, optional balcony & firewood. */
function addAlpineChalet(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  ry: number,
  opts: { balcony?: boolean; firewood?: boolean; seed?: number } = {},
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);

  k.addBox(g, w + 0.08, 0.16, d + 0.08, 0, 0.08, 0, '#787470');
  k.addBox(g, w, h, d, 0, 0.16 + h * 0.5, 0, '#966842');
  // Timber corner trim
  for (const sx of [-w * 0.5, w * 0.5]) {
    for (const sz of [-d * 0.5, d * 0.5]) {
      k.addBox(g, 0.08, h + 0.02, 0.08, sx, 0.16 + h * 0.5, sz, '#5a3c24');
    }
  }
  // Gable triangles
  const ridge = Math.min(0.82, d * 0.6);
  const gp: number[] = [];
  const gc: number[] = [];
  const wc = new THREE.Color('#8c5f3b');
  for (const sx of [-w * 0.5, w * 0.5]) {
    k.pushTri(gp, gc, [sx, 0.16 + h, -d * 0.5], [sx, 0.16 + h, d * 0.5], [sx, 0.16 + h + ridge, 0], wc);
  }
  g.add(new THREE.Mesh(k.finishGeo(gp, gc), k.vcMatDS));
  // Steep snow-covered gable roof
  const slopeLen = Math.hypot(d * 0.5 + 0.28, ridge);
  const ang = Math.atan2(ridge, d * 0.5 + 0.28);
  for (const sz of [-1, 1]) {
    k.addBox(g, w + 0.36, 0.09, slopeLen, 0, 0.16 + h + ridge * 0.5 + 0.02, sz * (d * 0.25 + 0.1), '#545a62', { rx: sz * ang });
    k.addBox(g, w + 0.38, 0.13, slopeLen * 0.98, 0, 0.16 + h + ridge * 0.5 + 0.1, sz * (d * 0.25 + 0.1), '#f2f6fa', { rx: sz * ang });
  }
  k.addBox(g, w + 0.4, 0.1, 0.2, 0, 0.16 + h + ridge + 0.12, 0, '#f2f6fa');
  // Front door & glowing mullioned windows
  k.addBox(g, 0.34, h * 0.58, 0.06, -w * 0.2, 0.16 + h * 0.29, d * 0.5 + 0.025, '#5b3b24');
  k.addBox(g, 0.34, 0.32, 0.06, w * 0.22, 0.16 + h * 0.5, d * 0.5 + 0.025, k.glassMat, { cast: false });
  k.addBox(g, 0.06, 0.32, 0.32, w * 0.5 + 0.025, 0.16 + h * 0.5, 0, k.glassMat, { cast: false });
  // Optional balcony railing
  if (opts.balcony) {
    k.addBox(g, w * 0.65, 0.06, 0.32, 0, 0.16 + h * 0.68, d * 0.5 + 0.16, '#6f4b2c');
    k.addBox(g, w * 0.65, 0.05, 0.05, 0, 0.16 + h * 0.9, d * 0.5 + 0.3, '#5a3c24');
    for (const bx of [-w * 0.28, 0, w * 0.28]) {
      k.addBox(g, 0.045, 0.24, 0.045, bx, 0.16 + h * 0.78, d * 0.5 + 0.3, '#5a3c24');
    }
  }
  // Optional firewood log stacks
  if (opts.firewood) {
    for (const sx of [-w * 0.5 - 0.22, w * 0.5 + 0.22]) {
      k.addBox(g, 0.28, 0.24, 0.45, sx, 0.14, 0.12, '#6d4c30');
    }
  }
  // Stone chimney with animated smoke
  const cx = -w * 0.26;
  const chTop = 0.16 + h + ridge + 0.38;
  k.addBox(g, 0.28, 0.68, 0.28, cx, chTop - 0.2, -0.1, '#7f7872');
  k.addBox(g, 0.34, 0.08, 0.34, cx, chTop + 0.14, -0.1, '#f2f6fa');
  const wp = new THREE.Vector3(cx, chTop + 0.24, -0.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
  addSteam(k, x + wp.x, y + wp.y, z + wp.z, opts.seed ?? 1, 0.85);
}

/** Cute low-poly snowman with optional black top hat. */
function addSnowman(k: Kit, x: number, y: number, z: number, topHat = false, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  k.addCyl(g, 0.16, 0.2, 0.28, 7, 0, 0.14, 0, '#f3f7fb');
  k.addCyl(g, 0.12, 0.15, 0.22, 7, 0, 0.38, 0, '#f3f7fb');
  k.addCyl(g, 0.09, 0.09, 0.18, 7, 0, 0.56, 0, '#f3f7fb');
  // Scarf
  k.addCyl(g, 0.115, 0.115, 0.05, 7, 0, 0.48, 0, topHat ? '#c94336' : '#5884a8');
  // Carrot nose
  k.addCyl(g, 0.01, 0.028, 0.1, 4, 0, 0.56, 0.11, '#e87f35', { rx: Math.PI / 2, cast: false });
  // Stick arms
  k.addRod(g, -0.12, 0.4, 0, -0.26, 0.52, 0, 0.016, '#5c3f26', false);
  k.addRod(g, 0.12, 0.4, 0, 0.26, 0.52, 0, 0.016, '#5c3f26', false);
  if (topHat) {
    k.addCyl(g, 0.14, 0.14, 0.03, 7, 0, 0.66, 0, '#36383b');
    k.addCyl(g, 0.085, 0.09, 0.15, 7, 0, 0.74, 0, '#36383b');
  }
}

/** Colorful parked snowmobile (red or green). */
function addSnowmobile(k: Kit, x: number, y: number, z: number, color: string, ry: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);
  // Rear tread track
  k.addBox(g, 0.26, 0.1, 0.56, 0, 0.05, -0.06, '#36393d');
  // Front skis
  for (const sx of [-0.14, 0.14]) {
    k.addBox(g, 0.07, 0.03, 0.36, sx, 0.03, 0.32, '#2c2f33');
  }
  // Body hood + seat
  k.addBox(g, 0.28, 0.18, 0.52, 0, 0.18, 0.04, color);
  k.addBox(g, 0.22, 0.1, 0.3, 0, 0.28, -0.12, '#3a3b3e');
  // Sloped windshield
  k.addBox(g, 0.24, 0.18, 0.04, 0, 0.32, 0.2, '#b9d8e6', { rx: -0.55, cast: false });
}

/** Glowing icy-blue crystal cluster protruding from rock underside. */
function addIceCrystal(k: Kit, x: number, y: number, z: number, scale: number, rz: number) {
  const mat = new THREE.MeshStandardMaterial({
    color: '#9fd8eb',
    emissive: '#6ab4cf',
    emissiveIntensity: 0.28,
    roughness: 0.18,
    transparent: true,
    opacity: 0.88,
    flatShading: true,
  });
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.18 * scale, 0.72 * scale, 5), mat);
  c.position.set(x, y, z);
  c.rotation.z = rz;
  c.rotation.x = 0.25;
  k.root.add(c);
}

/** Build a circular clock face (white dial + dark rim + hands). */
function addClockFace(k: Kit, parent: THREE.Object3D, x: number, y: number, z: number, ry: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  k.addCyl(g, 0.28, 0.28, 0.06, 12, 0, 0, 0, '#443a32', { rx: Math.PI / 2, cast: false });
  k.addCyl(g, 0.23, 0.23, 0.075, 12, 0, 0, 0, '#f8f5ec', { rx: Math.PI / 2, cast: false });
  // Hands (roughly 10:10)
  k.addBox(g, 0.025, 0.15, 0.09, -0.04, 0.05, 0.02, '#2d2a28', { rz: 0.65, cast: false });
  k.addBox(g, 0.02, 0.19, 0.09, 0.06, 0.06, 0.025, '#2d2a28', { rz: -0.78, cast: false });
}

// ---------------------------------------------------------------------------
// Main diorama builder
// ---------------------------------------------------------------------------

function buildSnowyRailwayStation(k: Kit) {
  const H = 5.8;
  k.addShadow(0.28, 22);

  // Soft pastel winter sky dome (pale blue-lavender top fading to blush peach horizon)
  const skyGeo = new THREE.SphereGeometry(95, 24, 16);
  const skyPos = skyGeo.attributes.position as THREE.BufferAttribute;
  const skyCol = new Float32Array(skyPos.count * 3);
  const cTop = new THREE.Color('#c8d9ea');
  const cMid = new THREE.Color('#e2dfe8');
  const cBot = new THREE.Color('#e8d2d2');
  for (let i = 0; i < skyPos.count; i++) {
    const ny = skyPos.getY(i) / 95;
    const c = ny > 0 ? mixC(cMid, cTop, Math.pow(ny, 0.72)) : mixC(cMid, cBot, Math.min(1, -ny * 2.2));
    skyCol[i * 3] = c.r;
    skyCol[i * 3 + 1] = c.g;
    skyCol[i * 3 + 2] = c.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyCol, 3));
  const skyDome = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
  k.root.add(skyDome);
  k.ticks.push(({ isNight, isDark }) => {
    skyDome.visible = !isNight && !isDark;
  });

  // =========================================================================
  // 1. FLOATING SNOWY ISLAND BASE, CRYSTALS, ICICLES, ROOTS & WATERFALL
  // =========================================================================
  const snowCol = new THREE.Color('#f1f5f9');
  const snowLip = new THREE.Color('#dbe6ef');
  const rockDark = new THREE.Color('#5f5854');
  const rockMid = new THREE.Color('#776e68');
  const rockLight = new THREE.Color('#8c8279');

  const isWaterfallChannel = (x: number, z: number) => x > -2.2 && x < -0.5 && z > 1.8;

  // Flat snowy terrain deck with carved stream notch under the stone bridge
  const N = 22;
  const cw = (2 * H) / N;
  const topPos: number[] = [];
  const topCol: number[] = [];
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const x0 = -H + ix * cw;
      const z0 = -H + iz * cw;
      const x1 = x0 + cw;
      const z1 = z0 + cw;
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;
      const y = isWaterfallChannel(cx, cz) ? -0.55 : 0;
      const j = hash2D(ix * 2.3 + 0.4, iz * 1.9 + 1.5);
      const c = y < -0.1 ? varyColor(new THREE.Color('#8abed0'), 0.08, j) : varyColor(snowCol, 0.04, j);
      k.pushQuadUp(topPos, topCol, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], c);
      if (ix < N - 1) {
        const ny = isWaterfallChannel(cx + cw, cz) ? -0.55 : 0;
        if (Math.abs(ny - y) > 0.1) {
          k.pushQuadUp(topPos, topCol, [x1, y, z0], [x1, ny, z0], [x1, ny, z1], [x1, y, z1], varyColor(rockMid, 0.08, j));
        }
      }
      if (iz < N - 1) {
        const ny = isWaterfallChannel(cx, cz + cw) ? -0.55 : 0;
        if (Math.abs(ny - y) > 0.1) {
          k.pushQuadUp(topPos, topCol, [x0, y, z1], [x1, y, z1], [x1, ny, z1], [x0, ny, z1], varyColor(rockMid, 0.08, j));
        }
      }
    }
  }
  const topMesh = new THREE.Mesh(k.finishGeo(topPos, topCol), k.vcMatDS);
  topMesh.receiveShadow = true;
  topMesh.castShadow = true;
  k.root.add(topMesh);

  // Faceted rocky underside walls with crisp white snow overhang lip
  const segs = 12;
  const sPos: number[] = [];
  const sCol: number[] = [];
  const addEdge = (ax: number, az: number, bx: number, bz: number, e: number) => {
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const x0 = ax + (bx - ax) * t0;
      const z0 = az + (bz - az) * t0;
      const x1 = ax + (bx - ax) * t1;
      const z1 = az + (bz - az) * t1;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const isNotch = isWaterfallChannel(mx * 0.96, mz * 0.96);
      const j = hash2D(e * 13 + i * 2.1, i * 3.7);
      const j0 = (hash2D(e * 5 + i, 1) - 0.5) * 0.22;
      const j1 = (hash2D(e * 5 + i + 1, 1) - 0.5) * 0.22;
      if (!isNotch) {
        k.pushQuadUp(
          sPos, sCol,
          [x0, 0, z0], [x1, 0, z1],
          [x1 * 1.015, -0.34 + j1 * 0.25, z1 * 1.015], [x0 * 1.015, -0.34 + j0 * 0.25, z0 * 1.015],
          varyColor(snowLip, 0.05, j),
        );
      }
      const midY0 = -1.35 + j0 * 1.2;
      const midY1 = -1.35 + j1 * 1.2;
      const midS = 0.9;
      k.pushQuadUp(
        sPos, sCol,
        [x0 * 1.015, isNotch ? -0.55 : -0.34 + j0 * 0.25, z0 * 1.015],
        [x1 * 1.015, isNotch ? -0.55 : -0.34 + j1 * 0.25, z1 * 1.015],
        [x1 * midS, midY1, z1 * midS], [x0 * midS, midY0, z0 * midS],
        varyColor(rockLight, 0.11, j + 0.2),
      );
      const bs0 = 0.58 + hash2D(e * 7 + i, 6) * 0.12;
      const bs1 = 0.58 + hash2D(e * 7 + i + 1, 6) * 0.12;
      const by0 = -2.55 - hash2D(e * 3 + i, 8) * 0.65;
      const by1 = -2.55 - hash2D(e * 3 + i + 1, 8) * 0.65;
      k.pushQuadUp(
        sPos, sCol,
        [x0 * midS, midY0, z0 * midS], [x1 * midS, midY1, z1 * midS],
        [x1 * bs1, by1, z1 * bs1], [x0 * bs0, by0, z0 * bs0],
        varyColor(rockMid, 0.12, j + 0.4),
      );
      k.pushTri(
        sPos, sCol,
        [x0 * bs0, by0, z0 * bs0], [x1 * bs1, by1, z1 * bs1], [0, -3.75, 0],
        varyColor(rockDark, 0.12, j + 0.6),
      );
    }
  };
  addEdge(-H, H, H, H, 0);
  addEdge(H, H, H, -H, 1);
  addEdge(H, -H, -H, -H, 2);
  addEdge(-H, -H, -H, H, 3);
  const sideMesh = new THREE.Mesh(k.finishGeo(sPos, sCol), k.vcMatDS);
  sideMesh.castShadow = true;
  sideMesh.receiveShadow = true;
  k.root.add(sideMesh);

  // Translucent icicles hanging from the snow lips
  const iceMat = new THREE.MeshStandardMaterial({
    color: '#cdeaf5',
    transparent: true,
    opacity: 0.85,
    roughness: 0.18,
    flatShading: true,
  });
  for (const [ix, iy, iz, len] of [
    [-4.8, -0.58, 5.82, 0.85], [-4.4, -0.52, 5.82, 0.62], [-3.9, -0.45, 5.82, 0.45],
    [5.82, -0.58, 4.1, 0.92], [5.82, -0.48, 3.65, 0.65], [5.82, -0.55, 0.5, 0.78], [5.82, -0.45, -1.8, 0.62],
  ]) {
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.085, len, 5), iceMat);
    ic.position.set(ix, iy, iz);
    ic.rotation.x = Math.PI;
    k.root.add(ic);
  }

  // Glowing icy-blue crystal clusters inside the lower rock faces
  addIceCrystal(k, 1.4, -2.5, 5.05, 1.0, 0.25);
  addIceCrystal(k, 1.85, -2.65, 4.95, 0.72, -0.35);
  addIceCrystal(k, 5.1, -2.15, 2.3, 1.05, -0.2);
  addIceCrystal(k, 5.2, -2.35, 1.8, 0.75, 0.35);
  addIceCrystal(k, 4.8, -2.25, -1.4, 0.88, -0.3);

  // Dangling brown tree roots
  for (const [rx, ry, rz, len] of [
    [-5.1, -1.1, 5.55, 1.05], [-3.2, -1.25, 5.65, 0.9], [4.2, -2.1, 5.05, 1.1],
    [5.55, -1.45, 4.5, 0.95], [5.55, -1.25, -2.2, 1.0],
  ]) {
    k.addRod(k.root, rx, ry, rz, rx + 0.1, ry - len * 0.62, rz + 0.1, 0.045, '#5b4029');
    k.addRod(k.root, rx + 0.1, ry - len * 0.62, rz + 0.1, rx - 0.16, ry - len, rz + 0.22, 0.025, '#4a321e');
    k.addRod(k.root, rx + 0.1, ry - len * 0.62, rz + 0.1, rx + 0.26, ry - len * 0.9, rz - 0.08, 0.022, '#4a321e');
  }

  // Frozen cascading waterfall pouring out from under the stone bridge!
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#73b9cf',
    transparent: true,
    opacity: 0.78,
    roughness: 0.16,
    side: THREE.DoubleSide,
  });
  const wf = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.75, 0.22), waterMat);
  wf.position.set(-1.35, -1.65, 5.82);
  k.root.add(wf);
  // Icy foam surface pool under bridge
  k.addBox(k.root, 1.75, 0.1, 4.0, -1.35, -0.25, 3.85, '#9ed4e3');
  k.addBox(k.root, 1.75, 0.14, 0.22, -1.35, -0.22, 5.82, '#eef7fa', { cast: false });

  // Floating white clouds hugging the underside
  addLowPolyCloud(k, -4.6, -2.25, 5.5, 1.05, 1);
  addLowPolyCloud(k, 0.4, -2.95, 5.65, 0.92, 2);
  addLowPolyCloud(k, 5.85, -2.4, -1.5, 1.12, 3);

  // =========================================================================
  // 2. SNOWY ALPINE MOUNTAIN PEAK, OBSERVATORY, WINDMILL & CABLE CAR
  // =========================================================================
  // Main dramatic low-poly snow peak
  const peakBase = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.8, 7), k.mat('#7e848d', 0.92));
  peakBase.position.set(-3.3, 1.9, -3.5);
  peakBase.castShadow = true;
  peakBase.receiveShadow = true;
  k.root.add(peakBase);
  const peakCap = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.0, 7), k.mat('#f1f5f9', 0.88));
  peakCap.position.set(-3.3, 3.55, -3.5);
  peakCap.castShadow = true;
  k.root.add(peakCap);

  // Rocky secondary ridge holding the Observatory, Windmill & Upper Cable Tower
  k.addRock(k.root, 1.95, -0.8, 1.35, -3.45, '#80858e', 1.35, 1.15, 1.15, 0.3);
  k.addRock(k.root, 1.55, -2.5, 1.1, -1.4, '#8a8e96', 1.25, 0.95, 1.1, -0.2);
  k.addBox(k.root, 3.3, 0.32, 2.25, -0.85, 2.95, -3.45, '#eef3f8');

  // Round dome Observatory on the ridge
  k.addCyl(k.root, 0.48, 0.54, 0.62, 10, -0.75, 3.42, -3.55, '#9ea4ad');
  const obsDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
    k.mat('#7e858f', 0.65),
  );
  obsDome.position.set(-0.75, 3.7, -3.55);
  k.root.add(obsDome);
  k.addBox(k.root, 0.14, 0.38, 0.32, -0.58, 3.88, -3.26, '#3d424a', { ry: 0.4, cast: false });

  // Tall lattice Windmill on the peak crest
  k.addCyl(k.root, 0.08, 0.24, 1.25, 4, -1.75, 3.7, -3.9, '#6d625a');
  const wmBlades = new THREE.Group();
  wmBlades.position.set(-1.68, 4.35, -3.72);
  wmBlades.rotation.y = 0.55;
  k.root.add(wmBlades);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    k.addBox(wmBlades, 0.09, 0.95, 0.025, 0, 0, 0, '#d8d2c6', { rz: a });
  }
  k.ticks.push(({ t }) => {
    wmBlades.rotation.z = t * 1.15;
  });

  // Upper & lower Cable Car Towers + twin cables + 4 gliding gondola cabins
  const addCableTower = (x: number, y: number, z: number, h: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    k.root.add(g);
    k.addRod(g, -0.18, 0, 0, 0, h, 0, 0.045, '#686e75');
    k.addRod(g, 0.18, 0, 0, 0, h, 0, 0.045, '#686e75');
    k.addBox(g, 0.92, 0.08, 0.12, 0, h, 0, '#5a6066');
    for (const sx of [-0.42, 0.42]) {
      k.addCyl(g, 0.1, 0.1, 0.08, 8, sx, h + 0.08, 0, '#444a50', { rx: Math.PI / 2 });
    }
  };
  const topCable = new THREE.Vector3(0.45, 4.18, -2.95);
  const botCable = new THREE.Vector3(3.85, 1.38, -2.15);
  addCableTower(topCable.x, 3.05, topCable.z, 1.15);
  addCableTower(botCable.x, 0.02, botCable.z, 1.36);

  // Dual steel haul cables
  for (const off of [-0.28, 0.28]) {
    k.addRod(k.root, topCable.x, topCable.y, topCable.z + off, botCable.x, botCable.y, botCable.z + off, 0.018, '#4a5058', false);
  }
  const gondolas: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.035, 0.34, 0.035, 0, -0.17, 0, '#4a5058', { cast: false });
    k.addBox(g, 0.34, 0.32, 0.3, 0, -0.45, 0, '#5d646d');
    k.addBox(g, 0.36, 0.13, 0.32, 0, -0.39, 0, '#bcd5e3', { cast: false });
    k.root.add(g);
    gondolas.push(g);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < gondolas.length; i++) {
      const side = i % 2 === 0 ? -0.28 : 0.28;
      const u = (t * 0.055 + i * 0.25) % 1;
      const pos = topCable.clone().lerp(botCable, i % 2 === 0 ? u : 1 - u);
      gondolas[i].position.set(pos.x, pos.y, pos.z + side);
    }
  });

  // Winding snowy ridge path with wooden fences & glowing string lights
  const fencePts: Array<[number, number, number]> = [
    [-0.95, 3.05, -2.2], [-1.35, 2.35, -1.2], [-1.85, 1.55, -0.2],
    [-2.1, 0.95, 0.8], [-1.35, 0.35, 1.4],
  ];
  for (let i = 0; i < fencePts.length; i++) {
    const [fx, fy, fz] = fencePts[i];
    k.addBox(k.root, 0.06, 0.42, 0.06, fx, fy + 0.21, fz, '#7c5838');
    if (i < fencePts.length - 1) {
      const [nx, ny, nz] = fencePts[i + 1];
      k.addRod(k.root, fx, fy + 0.34, fz, nx, ny + 0.34, nz, 0.025, '#8f6741', false);
      k.addRod(k.root, fx, fy + 0.18, fz, nx, ny + 0.18, nz, 0.02, '#8f6741', false);
      k.addBox(k.root, 0.07, 0.07, 0.07, (fx + nx) * 0.5, (fy + ny) * 0.5 + 0.32, (fz + nz) * 0.5, k.glassMat, { cast: false });
    }
  }

  // Upper alpine chalet perched on the left snowy ridge overlooking the train
  addAlpineChalet(k, -3.25, 1.38, -0.65, 1.55, 1.05, 1.25, 0.55, { balcony: true, firewood: true, seed: 2 });
  // Elevated rocky terrace beneath upper chalet
  k.addRock(k.root, 1.45, -3.35, 0.72, -0.65, '#80858e', 1.35, 0.95, 1.2, 0.4);

  // =========================================================================
  // 3. GRAND ALPINE RAILWAY STATION WITH CLOCK TOWER (hero center)
  // =========================================================================
  // Raised grey stone station platform
  k.addBox(k.root, 4.4, 0.24, 2.25, 0.35, 0.12, 0.05, '#a8a299');
  k.addBox(k.root, 4.48, 0.08, 2.32, 0.35, 0.24, 0.05, '#c5beb4');

  const st = new THREE.Group();
  st.position.set(0.35, 0.24, -0.15);
  k.root.add(st);

  // Main half-timbered cream plaster hall
  k.addBox(st, 3.15, 1.35, 1.48, 0, 0.68, 0, '#e5d8c0');
  for (const sx of [-1.56, -0.78, 0, 0.78, 1.56]) {
    k.addBox(st, 0.08, 1.38, 1.54, sx, 0.69, 0, '#5a3d28');
  }
  k.addBox(st, 3.22, 0.24, 1.54, 0, 0.12, 0, '#78736d');
  // Gable ends
  for (const sx of [-1.58, 1.58]) {
    const gp: number[] = [];
    const gc: number[] = [];
    k.pushTri(gp, gc, [sx, 1.35, -0.74], [sx, 1.35, 0.74], [sx, 2.2, 0], new THREE.Color('#e5d8c0'));
    st.add(new THREE.Mesh(k.finishGeo(gp, gc), k.vcMatDS));
  }
  // Steeply pitched snow-laden gabled roof
  for (const sz of [-1, 1]) {
    k.addBox(st, 3.48, 0.1, 1.18, 0, 1.78, sz * 0.48, '#545a62', { rx: sz * 0.8 });
    k.addBox(st, 3.52, 0.14, 1.18, 0, 1.86, sz * 0.48, '#f2f6fa', { rx: sz * 0.8 });
  }
  k.addBox(st, 3.56, 0.1, 0.22, 0, 2.28, 0, '#f2f6fa');
  // Front covered wooden canopy awning over the platform
  k.addBox(st, 2.85, 0.08, 0.75, 0, 1.08, 0.98, '#545a62', { rx: 0.28 });
  k.addBox(st, 2.88, 0.09, 0.74, 0, 1.14, 0.98, '#f2f6fa', { rx: 0.28 });
  for (const px of [-1.25, -0.45, 0.45, 1.25]) {
    k.addBox(st, 0.065, 1.0, 0.065, px, 0.5, 1.26, '#5c3f28');
  }
  // Warm glowing station windows & central double doors
  k.addBox(st, 0.48, 0.76, 0.06, 0, 0.44, 0.75, '#684429');
  for (const wx of [-1.15, -0.58, 0.58, 1.15]) {
    k.addBox(st, 0.34, 0.48, 0.06, wx, 0.65, 0.75, k.glassMat, { cast: false });
  }
  for (const wz of [-0.36, 0.36]) {
    k.addBox(st, 0.06, 0.48, 0.34, -1.58, 0.65, wz, k.glassMat, { cast: false });
  }
  // Square Clock Tower rising gracefully from the center ridge
  k.addBox(st, 0.96, 1.45, 0.96, 0.32, 2.15, -0.02, '#e5d8c0');
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.46, 0.46]) {
      k.addBox(st, 0.08, 1.48, 0.08, 0.32 + sx, 2.15, -0.02 + sz, '#5a3d28');
    }
  }
  // White circular clock faces on front (+Z) and right (+X)
  addClockFace(k, st, 0.32, 2.42, 0.48, 0);
  addClockFace(k, st, 0.82, 2.42, -0.02, Math.PI / 2);
  // Steep pyramidal slate & snow spire + weathervane finial
  const spireBase = new THREE.Mesh(new THREE.ConeGeometry(0.76, 1.05, 4), k.mat('#4e5864', 0.82));
  spireBase.position.set(0.32, 3.35, -0.02);
  spireBase.rotation.y = Math.PI / 4;
  st.add(spireBase);
  const spireSnow = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.72, 4), k.mat('#f1f5f9', 0.88));
  spireSnow.position.set(0.32, 3.55, -0.02);
  spireSnow.rotation.y = Math.PI / 4;
  st.add(spireSnow);
  k.addCyl(st, 0.02, 0.028, 0.48, 5, 0.32, 4.02, -0.02, '#3d3936');

  // Platform props: benches, vintage luggage trunks, luggage cart & lamppost
  k.addBox(k.root, 0.65, 0.14, 0.24, -0.55, 0.38, 0.88, '#8a5d36');
  k.addBox(k.root, 0.65, 0.14, 0.24, 1.25, 0.38, 0.88, '#8a5d36');
  k.addBox(k.root, 0.26, 0.22, 0.18, -1.35, 0.36, 0.72, '#9c4e3e');
  k.addBox(k.root, 0.28, 0.24, 0.2, -1.05, 0.36, 0.78, '#7d5a38');
  // Small glowing iron lamppost on the left end of the platform
  k.addCyl(k.root, 0.032, 0.045, 1.25, 6, -1.55, 0.86, 0.82, '#3a3c40');
  k.addBox(k.root, 0.18, 0.2, 0.18, -1.55, 1.52, 0.82, k.glassMat, { cast: false });

  // Small wooden signal / watchtower at the right end of the station platform
  const wt = new THREE.Group();
  wt.position.set(2.75, 0.02, -0.55);
  k.root.add(wt);
  for (const sx of [-0.28, 0.28]) {
    for (const sz of [-0.28, 0.28]) {
      k.addRod(wt, sx * 1.1, 0, sz * 1.1, sx * 0.9, 1.45, sz * 0.9, 0.04, '#6b492c');
    }
  }
  k.addBox(wt, 0.72, 0.1, 0.72, 0, 1.02, 0, '#8a5d36');
  k.addBox(wt, 0.68, 0.42, 0.68, 0, 1.26, 0, '#6b492c');
  k.addBox(wt, 0.95, 0.12, 0.95, 0, 1.52, 0, '#f2f6fa');

  // =========================================================================
  // 4. DOUBLE-ARCH STONE BRIDGE, CURVED RAILWAY & CLASSIC STEAM TRAIN
  // =========================================================================
  // Double-arch grey stone bridge spanning the waterfall channel
  const br = new THREE.Group();
  br.position.set(-1.35, 0.04, 2.25);
  k.root.add(br);
  // Deck & low parapet walls
  k.addBox(br, 2.85, 0.22, 1.12, 0, 0.16, 0, '#8f8b85');
  k.addBox(br, 2.85, 0.18, 0.12, 0, 0.34, 0.52, '#7d7872');
  k.addBox(br, 2.85, 0.18, 0.12, 0, 0.34, -0.52, '#7d7872');
  // 3 masonry piers (left, center, right)
  for (const px of [-1.18, 0, 1.18]) {
    k.addBox(br, 0.42, 0.72, 1.1, px, -0.25, 0, '#78736d');
  }
  // Curved arch lintel accents
  for (const ax of [-0.59, 0.59]) {
    k.addBox(br, 0.85, 0.16, 1.08, ax, 0.02, 0, '#6a6560');
  }

  // Build railway track polyline (straight front passing bridge + station, curving behind right side)
  const mainTrack: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    mainTrack.push(new THREE.Vector3(-4.2 + i * 0.52, 0.18, 2.25));
  }
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * (Math.PI * 0.52);
    mainTrack.push(new THREE.Vector3(3.08 + Math.sin(a) * 1.15, 0.18, 2.25 - (1 - Math.cos(a)) * 2.6));
  }
  const addTrackPath = (pts: THREE.Vector3[]) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i];
      const q = pts[i + 1];
      const dir = q.clone().sub(p).normalize();
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(0.28);
      // Rails
      k.addRod(k.root, p.x + perp.x, p.y + 0.04, p.z + perp.z, q.x + perp.x, q.y + 0.04, q.z + perp.z, 0.026, '#585c62', false);
      k.addRod(k.root, p.x - perp.x, p.y + 0.04, p.z - perp.z, q.x - perp.x, q.y + 0.04, q.z - perp.z, 0.026, '#585c62', false);
      // Wooden sleepers
      const ang = Math.atan2(dir.x, dir.z);
      k.addBox(k.root, 0.72, 0.045, 0.11, (p.x + q.x) * 0.5, p.y, (p.z + q.z) * 0.5, '#6b4d32', { ry: ang, cast: false });
    }
  };
  addTrackPath(mainTrack);

  // Branching foreground railway spur curving toward front-right past the frozen pond
  const spurPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    spurPts.push(new THREE.Vector3(0.45 + t * 1.95, 0.12, 2.25 + Math.pow(t, 1.3) * 2.85));
  }
  addTrackPath(spurPts);

  // Classic green & red Steam Locomotive + Coal Tender + 2 Maroon Passenger Coaches
  const trainGroup = new THREE.Group();
  k.root.add(trainGroup);

  const addWheelPair = (parent: THREE.Object3D, z: number, r: number, color: string) => {
    for (const sx of [-0.28, 0.28]) {
      k.addCyl(parent, r, r, 0.07, 10, sx, r, z, color, { rz: Math.PI / 2 });
    }
  };

  // Locomotive (centered at z = 1.45)
  const loco = new THREE.Group();
  loco.position.set(0, 0, 1.45);
  trainGroup.add(loco);
  k.addBox(loco, 0.56, 0.16, 1.15, 0, 0.22, 0, '#2c2f33');
  // Green boiler + black smokebox + brass bands
  k.addCyl(loco, 0.23, 0.23, 0.74, 10, 0, 0.48, 0.18, '#2d5c46', { rx: Math.PI / 2 });
  k.addCyl(loco, 0.235, 0.235, 0.22, 10, 0, 0.48, 0.48, '#2d3135', { rx: Math.PI / 2 });
  k.addCyl(loco, 0.08, 0.09, 0.16, 7, 0, 0.74, 0.1, '#c89b46');
  // Tall smokestack
  k.addCyl(loco, 0.075, 0.055, 0.32, 7, 0, 0.78, 0.48, '#2d3135');
  // Crimson cowcatcher
  k.addBox(loco, 0.48, 0.18, 0.22, 0, 0.14, 0.65, '#ad362a', { rx: 0.45 });
  // Engineer cab
  k.addBox(loco, 0.6, 0.56, 0.48, 0, 0.54, -0.34, '#2d5c46');
  k.addBox(loco, 0.66, 0.08, 0.56, 0, 0.85, -0.34, '#8f3229');
  k.addBox(loco, 0.46, 0.2, 0.5, 0, 0.6, -0.34, k.glassMat, { cast: false });
  addWheelPair(loco, -0.25, 0.16, '#b2382c');
  addWheelPair(loco, 0.12, 0.16, '#b2382c');
  addWheelPair(loco, 0.45, 0.11, '#b2382c');

  // Coal Tender
  const tender = new THREE.Group();
  tender.position.set(0, 0, 0.32);
  trainGroup.add(tender);
  k.addBox(tender, 0.52, 0.38, 0.78, 0, 0.32, 0, '#8a3028');
  k.addBox(tender, 0.44, 0.14, 0.64, 0, 0.52, 0, '#36383b');
  addWheelPair(tender, -0.2, 0.12, '#3d3f42');
  addWheelPair(tender, 0.2, 0.12, '#3d3f42');

  // Two Maroon Passenger Coaches with glowing yellow windows
  for (const cz of [-0.78, -2.05]) {
    const coach = new THREE.Group();
    coach.position.set(0, 0, cz);
    trainGroup.add(coach);
    k.addBox(coach, 0.56, 0.52, 1.12, 0, 0.42, 0, '#8c2f2a');
    k.addBox(coach, 0.6, 0.1, 1.18, 0, 0.72, 0, '#5a5f66');
    k.addBox(coach, 0.54, 0.06, 1.12, 0, 0.78, 0, '#e8eef4');
    // Glowing passenger window strip
    for (const wz of [-0.34, -0.11, 0.12, 0.35]) {
      k.addBox(coach, 0.58, 0.18, 0.15, 0, 0.46, wz, k.glassMat, { cast: false });
    }
    addWheelPair(coach, -0.35, 0.12, '#3d3f42');
    addWheelPair(coach, 0.35, 0.12, '#3d3f42');
  }

  // Hero position: parked right across the double-arch bridge approaching the station with animated steam!
  trainGroup.position.set(-1.35, 0.22, 2.25);
  trainGroup.rotation.y = Math.PI / 2;
  addSteam(k, 0.55, 1.25, 2.25, 5, 1.15, -1.2);

  // =========================================================================
  // 5. RIGHT ALPINE COTTAGE, FROZEN ICE POND, MARKET STALL, CAMPFIRE & PROPS
  // =========================================================================
  addAlpineChalet(k, 4.15, 0.02, -1.55, 1.48, 1.0, 1.2, -0.35, { seed: 6 });

  // Frozen oval ice skating pond in the front-right foreground
  const pondGeo = new THREE.CylinderGeometry(1.42, 1.42, 0.08, 16);
  const pond = new THREE.Mesh(
    pondGeo,
    new THREE.MeshStandardMaterial({
      color: '#a8d5e6',
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.9,
    }),
  );
  pond.scale.set(1.22, 1, 0.85);
  pond.position.set(2.55, 0.03, 1.35);
  pond.receiveShadow = true;
  k.root.add(pond);
  // Subtle frost rim & wooden benches around the pond
  k.addBox(k.root, 0.65, 0.14, 0.22, 3.85, 0.1, 2.15, '#8a5d36', { ry: -0.5 });
  k.addBox(k.root, 0.65, 0.14, 0.22, 2.55, 0.1, 2.7, '#8a5d36');

  // Cozy wooden Christmas market stall with glowing warm lights
  const stall = new THREE.Group();
  stall.position.set(3.25, 0.02, 0.1);
  stall.rotation.y = -0.35;
  k.root.add(stall);
  k.addBox(stall, 1.05, 0.45, 0.68, 0, 0.22, 0, '#7c5330');
  k.addBox(stall, 0.95, 0.35, 0.56, 0, 0.62, -0.02, k.glassMat, { cast: false });
  for (const sx of [-0.48, 0.48]) {
    k.addBox(stall, 0.06, 0.92, 0.06, sx, 0.46, 0.3, '#5a3c24');
    k.addBox(stall, 0.06, 0.92, 0.06, sx, 0.46, -0.3, '#5a3c24');
  }
  k.addBox(stall, 1.2, 0.12, 0.92, 0, 0.98, 0, '#f2f6fa', { rx: 0.22 });

  // Crackling campfire beside the market stall
  const cf = new THREE.Group();
  cf.position.set(4.15, 0.02, 0.35);
  k.root.add(cf);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.addRock(cf, 0.09, Math.cos(a) * 0.22, 0.06, Math.sin(a) * 0.22, '#7c7872', 1, 0.7, 1, a);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.38, 6),
    new THREE.MeshBasicMaterial({ color: '#ff9a3c' }),
  );
  flame.position.y = 0.22;
  cf.add(flame);
  k.addGlow(4.15, 0.32, 0.35, 1.15, 0.45, '#ff9a40');
  k.ticks.push(({ t }) => {
    flame.scale.set(1 + Math.sin(t * 9) * 0.15, 1 + Math.cos(t * 11) * 0.22, 1);
  });

  // Two cute snowmen near the stall & campfire
  addSnowman(k, 2.55, 0.02, 0.25, true, 0.5);
  addSnowman(k, 4.65, 0.02, 0.65, false, -0.4);

  // Two colorful parked snowmobiles (red & green) on the front snowy bank
  addSnowmobile(k, -0.1, 0.02, 3.65, '#c94336', 0.45);
  addSnowmobile(k, 0.45, 0.02, 4.15, '#4c8f4c', 0.65);

  // Wooden directional signposts
  for (const [sx, sz, ry] of [[1.45, 3.35, 0.3], [1.95, 4.65, -0.25]]) {
    k.addBox(k.root, 0.06, 0.68, 0.06, sx, 0.34, sz, '#6d4b2c');
    k.addBox(k.root, 0.42, 0.1, 0.04, sx + 0.06, 0.58, sz, '#8a5f38', { ry });
    k.addBox(k.root, 0.36, 0.1, 0.04, sx - 0.05, 0.44, sz, '#8a5f38', { ry: ry + 0.5 });
  }

  // Far-left wooden sled bench
  k.addBox(k.root, 0.58, 0.08, 0.28, -4.15, 0.14, 3.65, '#7c5534', { ry: 0.45 });

  // Snow-laden alpine pine trees framing the entire island
  const pines: Array<[number, number, number, number]> = [
    [-4.95, 0.02, 3.2, 0.95], [-4.55, 0.02, 1.85, 1.05], [-4.85, 0.02, 0.4, 0.88],
    [-3.75, 0.02, 3.15, 0.72], [-4.35, 1.38, -1.6, 0.88], [-3.85, 1.38, -2.25, 0.78],
    [-1.4, 0.02, 0.35, 0.86], [-0.45, 0.02, 0.95, 0.68], [1.45, 0.02, 3.85, 0.88],
    [1.15, 0.02, 4.95, 0.95], [4.95, 0.02, -0.5, 0.92], [5.15, 0.02, -2.2, 0.82],
    [4.45, 0.02, -3.15, 0.78], [3.15, 0.02, -2.85, 0.68],
  ];
  for (const [px, py, pz, s] of pines) {
    addSnowPine(k, px, py, pz, s);
  }

  // Two tiny dark alpine birds gliding in the upper-left sky
  for (const [bx, by, bz] of [[-3.8, 5.1, -0.5], [-4.3, 4.9, 0.1]]) {
    const bg = new THREE.Group();
    bg.position.set(bx, by, bz);
    bg.rotation.y = 0.65;
    k.root.add(bg);
    const lw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.06), k.mat('#4a4e54', 0.9));
    lw.position.set(-0.12, 0, 0);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.06), k.mat('#4a4e54', 0.9));
    rw.position.set(0.12, 0, 0);
    bg.add(lw, rw);
    k.ticks.push(({ t }) => {
      const f = Math.sin(t * 4.2 + bx) * 0.45;
      lw.rotation.z = f;
      rw.rotation.z = -f;
      bg.position.y = by + Math.sin(t * 0.8 + bx) * 0.12;
    });
  }
}

export function SnowyRailwayStation({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: SnowyRailwayStationProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [24, 15.5, 24], target: [0, 1.5, 0], fov: 22, bg: '#d6e0ea' },
    buildSnowyRailwayStation,
  );
  return (
    <DioramaShell
      containerRef={containerRef}
      error={error}
      className={className}
      label="Interactive low-poly Snowy Railway Station diorama"
    />
  );
}

export default SnowyRailwayStation;
