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

export interface FloatingLighthouseHarborProps extends DioramaProps {}

// ---------------------------------------------------------------------------
// Custom low-poly builders tailored to the Floating Lighthouse Harbor image
// ---------------------------------------------------------------------------

/** Soft puffy low-poly cloud cluster. */
function addLowPolyCloud(k: Kit, x: number, y: number, z: number, scale: number, seed: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  k.root.add(g);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#f2f3f5',
    roughness: 0.92,
    flatShading: true,
  });
  const puffs: Array<[number, number, number, number]> = [
    [0, 0.18, 0, 0.56],
    [-0.48, 0.0, 0.08, 0.42],
    [0.48, 0.02, -0.05, 0.44],
    [0.05, 0.04, 0.36, 0.38],
    [-0.22, -0.08, -0.25, 0.34],
  ];
  for (const [px, py, pz, r] of puffs) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
    m.position.set(px, py, pz);
    m.scale.set(1.12, 0.85, 1.0);
    m.castShadow = false;
    m.receiveShadow = true;
    g.add(m);
  }
  k.ticks.push(({ t }) => {
    g.position.y = y + Math.sin(t * 0.6 + seed * 1.7) * 0.09;
  });
  return g;
}

/** Bronze / brass clockwork gear embedded into the rocky underside. */
function addGear(
  k: Kit,
  x: number,
  y: number,
  z: number,
  radius: number,
  teeth: number,
  ry: number,
  speed: number,
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);

  const brass = '#9c7840';
  const brassDark = '#6e5229';
  // Outer ring
  const outer = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.16, 6, teeth * 2), k.mat(brass, 0.48));
  g.add(outer);
  // Inner hub
  k.addCyl(g, radius * 0.32, radius * 0.32, radius * 0.32, 8, 0, 0, 0, brassDark, { rx: Math.PI / 2, rough: 0.45 });
  // Spokes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.addBox(g, radius * 0.14, radius * 1.75, radius * 0.18, 0, 0, 0, brassDark, { rz: a, rough: 0.5 });
  }
  // Teeth
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    k.addBox(
      g,
      radius * 0.22,
      radius * 0.28,
      radius * 0.24,
      Math.cos(a) * (radius * 1.18),
      Math.sin(a) * (radius * 1.18),
      0,
      brass,
      { rz: a + Math.PI / 2, rough: 0.48 },
    );
  }
  k.ticks.push(({ t }) => {
    g.rotation.z = t * speed;
  });
  return g;
}

/** Stylized low-poly layered pine tree. */
function addLayeredPine(k: Kit, x: number, y: number, z: number, scale: number, tint = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  k.root.add(g);
  k.addCyl(g, 0.06, 0.09, 0.5, 6, 0, 0.25, 0, '#624228');
  const greens = tint === 0 ? ['#366542', '#42784d', '#508a58'] : ['#416f45', '#4e824e', '#5d9358'];
  for (let i = 0; i < 4; i++) {
    const r = 0.56 - i * 0.1;
    const h = 0.62 - i * 0.04;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), k.mat(greens[i % greens.length], 0.9));
    cone.position.y = 0.54 + i * 0.36;
    cone.rotation.y = i * 0.55;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  }
  return g;
}

/** Low-poly autumn orange/gold deciduous tree. */
function addAutumnTree(k: Kit, x: number, y: number, z: number, scale = 1, seed = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  k.root.add(g);
  k.addCyl(g, 0.065, 0.1, 0.85, 6, 0, 0.42, 0, '#5f402a');
  k.addRod(g, 0, 0.58, 0, -0.26, 0.98, 0.15, 0.04, '#5f402a');
  k.addRod(g, 0, 0.65, 0, 0.28, 1.02, -0.1, 0.04, '#5f402a');
  const colors = ['#d9823a', '#e69f42', '#c86730'];
  const puffs: Array<[number, number, number, number]> = [
    [0, 1.28, 0, 0.52],
    [-0.36, 1.12, 0.18, 0.38],
    [0.36, 1.16, -0.12, 0.36],
  ];
  puffs.forEach(([px, py, pz, r], i) => {
    const geo = new THREE.IcosahedronGeometry(r, 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const base = new THREE.Color(colors[(i + Math.floor(seed)) % colors.length]);
    for (let j = 0; j < pos.count; j += 3) {
      const c = varyColor(base, 0.14, hash2D(seed * 5 + j * 0.3, i * 2.1));
      for (let m = 0; m < 3; m++) {
        cols[(j + m) * 3] = c.r;
        cols[(j + m) * 3 + 1] = c.g;
        cols[(j + m) * 3 + 2] = c.b;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const mesh = new THREE.Mesh(geo, k.vcMat);
    mesh.position.set(px, py, pz);
    mesh.scale.y = 0.88;
    mesh.castShadow = true;
    g.add(mesh);
  });
}

/** Rising soft animated chimney smoke puffs. */
function addSmoke(k: Kit, x: number, y: number, z: number, seed: number, scale = 1) {
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.12 * scale, 0),
      new THREE.MeshStandardMaterial({
        color: '#f1f0ec',
        transparent: true,
        opacity: 0.55,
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
      const p = (t * 0.42 + i / puffs.length + seed * 0.19) % 1;
      const mesh = puffs[i];
      mesh.position.set(
        x + Math.sin(p * 4.2 + i + seed) * 0.12 + p * 0.22 * scale,
        y + p * 1.45 * scale,
        z + Math.cos(p * 3.5 + i) * 0.08 - p * 0.15 * scale,
      );
      mesh.scale.setScalar(0.55 + p * 1.75);
      (mesh.material as THREE.MeshStandardMaterial).opacity = (1 - p) * 0.5;
    }
  });
}

/** Small timber & stone cottage with pitched slate or thatched roof. */
function addVillageCottage(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  wall: string,
  roof: string,
  ry: number,
  opts: { thatch?: boolean; chimney?: boolean; seed?: number; dormer?: boolean } = {},
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);

  // Stone foundation
  k.addBox(g, w + 0.08, 0.18, d + 0.08, 0, 0.09, 0, '#7c7870');
  // Main wall body
  k.addBox(g, w, h, d, 0, 0.18 + h * 0.5, 0, wall);
  // Corner timber posts
  for (const sx of [-w * 0.5, w * 0.5]) {
    for (const sz of [-d * 0.5, d * 0.5]) {
      k.addBox(g, 0.075, h + 0.04, 0.075, sx, 0.18 + h * 0.5, sz, '#5a3d27');
    }
  }
  // Gable wall triangles
  const ridge = Math.min(0.88, d * 0.62);
  const gp: number[] = [];
  const gc: number[] = [];
  const wc = new THREE.Color(wall);
  for (const sx of [-w * 0.5, w * 0.5]) {
    k.pushTri(gp, gc, [sx, 0.18 + h, -d * 0.5], [sx, 0.18 + h, d * 0.5], [sx, 0.18 + h + ridge, 0], wc);
  }
  g.add(new THREE.Mesh(k.finishGeo(gp, gc), k.vcMatDS));

  // Sloped roof panels (thicker & golden-tan if thatched)
  const roofThick = opts.thatch ? 0.18 : 0.1;
  const slopeLen = Math.hypot(d * 0.5 + 0.24, ridge);
  const ang = Math.atan2(ridge, d * 0.5 + 0.24);
  for (const sz of [-1, 1]) {
    k.addBox(
      g,
      w + 0.34,
      roofThick,
      slopeLen,
      0,
      0.18 + h + ridge * 0.5 + (opts.thatch ? 0.07 : 0.03),
      sz * (d * 0.25 + 0.1),
      roof,
      { rx: sz * ang, rough: 0.88 },
    );
  }
  k.addBox(g, w + 0.36, opts.thatch ? 0.14 : 0.09, 0.16, 0, 0.18 + h + ridge + 0.07, 0, opts.thatch ? '#9e7a46' : '#4a4542');

  // Arched wooden door + glowing mullioned windows on front (+Z)
  k.addBox(g, 0.34, h * 0.62, 0.06, -w * 0.22, 0.18 + h * 0.31, d * 0.5 + 0.025, '#6b472a');
  k.addBox(g, 0.32, 0.34, 0.06, w * 0.22, 0.18 + h * 0.55, d * 0.5 + 0.025, k.glassMat, { cast: false });
  k.addBox(g, 0.36, 0.035, 0.07, w * 0.22, 0.18 + h * 0.55, d * 0.5 + 0.035, '#5a3d27', { cast: false });
  k.addBox(g, 0.035, 0.36, 0.07, w * 0.22, 0.18 + h * 0.55, d * 0.5 + 0.035, '#5a3d27', { cast: false });
  // Side glowing window (+X)
  k.addBox(g, 0.06, 0.32, 0.32, w * 0.5 + 0.025, 0.18 + h * 0.55, 0, k.glassMat, { cast: false });

  // Optional dormer porch gable
  if (opts.dormer) {
    k.addBox(g, 0.62, 0.52, 0.55, 0.18, 0.18 + h * 0.92, d * 0.35, wall);
    for (const sx of [-1, 1]) {
      k.addBox(g, 0.45, 0.12, 0.66, 0.18 + sx * 0.2, 0.18 + h + 0.34, d * 0.35, roof, { rz: -sx * 0.65 });
    }
  }

  // Optional brick/stone chimney with smoke
  if (opts.chimney) {
    const cx = -w * 0.28;
    const cz = -d * 0.18;
    const chTop = 0.18 + h + ridge + 0.36;
    k.addBox(g, 0.26, 0.72, 0.26, cx, chTop - 0.18, cz, opts.thatch ? '#8c8378' : '#a85a40');
    k.addBox(g, 0.32, 0.08, 0.32, cx, chTop + 0.18, cz, '#6a655e');
    const worldPos = new THREE.Vector3(cx, chTop + 0.26, cz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    addSmoke(k, x + worldPos.x, y + worldPos.y, z + worldPos.z, opts.seed ?? 1, 0.95);
  }
  return g;
}

/** Sleek white 3-blade modern wind turbine matching the right bluff. */
function addWindTurbine(k: Kit, x: number, y: number, z: number, height: number, ry: number, phase: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.root.add(g);

  k.addCyl(g, 0.085, 0.12, 0.14, 7, 0, 0.07, 0, '#8a8d8f');
  k.addCyl(g, 0.036, 0.068, height, 8, 0, height * 0.5, 0, '#eceef0');
  // Nacelle housing
  k.addBox(g, 0.12, 0.12, 0.26, 0, height, 0.02, '#dfe3e6');
  // Rotating 3-blade rotor
  const rotor = new THREE.Group();
  rotor.position.set(0, height, 0.16);
  g.add(rotor);
  k.addCyl(rotor, 0.055, 0.04, 0.09, 7, 0, 0, 0.02, '#ced4da', { rx: Math.PI / 2 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.rotation.z = a;
    rotor.add(holder);
    k.addBox(holder, 0.055, 0.78, 0.018, 0, 0.4, 0.02, '#f8fafc', { cast: true });
  }
  k.ticks.push(({ t }) => {
    rotor.rotation.z = -t * 1.45 + phase;
  });
  return g;
}

/** Hanging glowing lantern (for lighthouse flanks & lamppost). */
function addWallLantern(k: Kit, parent: THREE.Object3D, x: number, y: number, z: number, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  parent.add(g);
  k.addBox(g, 0.04, 0.04, 0.18, 0, 0.16, 0, '#3a3430');
  k.addCyl(g, 0.08, 0.08, 0.2, 6, 0, 0, 0, k.glassMat, { cast: false });
  k.addCyl(g, 0.02, 0.12, 0.1, 6, 0, 0.14, 0, '#443c36', { cast: false });
  k.addCyl(g, 0.09, 0.03, 0.06, 6, 0, -0.12, 0, '#443c36', { cast: false });
}

// ---------------------------------------------------------------------------
// Main diorama builder
// ---------------------------------------------------------------------------

function buildFloatingLighthouseHarbor(k: Kit) {
  const H = 5.6;
  // Soft drop shadow beneath the floating island
  k.addShadow(0.32, 20);

  // Subtle warm-horizon-to-blue-sky backdrop dome (hidden automatically at night/dark theme)
  const skyGeo = new THREE.SphereGeometry(95, 24, 16);
  const skyPos = skyGeo.attributes.position as THREE.BufferAttribute;
  const skyColors = new Float32Array(skyPos.count * 3);
  const skyTop = new THREE.Color('#7c9bb4');
  const skyMid = new THREE.Color('#b6c5cf');
  const skyBot = new THREE.Color('#d8cab2');
  for (let i = 0; i < skyPos.count; i++) {
    const ny = skyPos.getY(i) / 95;
    const c = ny > 0 ? mixC(skyMid, skyTop, Math.pow(ny, 0.72)) : mixC(skyMid, skyBot, Math.min(1, -ny * 2.2));
    skyColors[i * 3] = c.r;
    skyColors[i * 3 + 1] = c.g;
    skyColors[i * 3 + 2] = c.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
  const skyDome = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }),
  );
  k.root.add(skyDome);
  k.ticks.push(({ isNight, isDark }) => {
    skyDome.visible = !isNight && !isDark;
  });

  // =========================================================================
  // 1. FLOATING LAYERED ISLAND BASE + CENTRAL CANYON & HARBOR CUTAWAY
  // =========================================================================
  const grassCol = new THREE.Color('#8cb15e');
  const grassDark = new THREE.Color('#709349');
  const soilTop = new THREE.Color('#8f6948');
  const soilMid = new THREE.Color('#b08358');
  const rockDeep = new THREE.Color('#6a584a');
  const rockLight = new THREE.Color('#856d5a');

  // Helper: diagonal coordinates
  // u = x + z  (back = -11.2, front = +11.2)
  // v = x - z  (left = -11.2, right = +11.2)
  const isHarbor = (x: number, z: number) => {
    const u = x + z;
    const v = Math.abs(x - z);
    return (u > 3.2 && v < 4.2) || (u > 5.8 && v < 5.0);
  };
  const isCanyon = (x: number, z: number) => {
    const u = x + z;
    const v = Math.abs(x - z);
    return u > -8.2 && u <= 3.2 && v < 1.85;
  };
  const getGroundY = (x: number, z: number) => {
    const u = x + z;
    const v = x - z;
    if (isHarbor(x, z)) return -0.82;
    if (isCanyon(x, z)) {
      if (u > 0.8) return -0.42;
      if (u > -1.8) return 0.25;
      return 0.95;
    }
    // Left lighthouse headland
    if (v < -1.4 && u < 3.6 && u > -4.8 && x < -0.1 && z > -0.2 && z < 3.2) return 1.48;
    // Right wind turbine high bluff
    if (v > 1.5 && u < -0.4 && x > -1.4 && z < -1.2) return 2.02;
    // Gentle mid-slope for upper right cottage
    if (v > 1.5 && u >= -0.4 && u < 1.8 && x > 0.6 && z < -0.4) return 0.95;
    return 0;
  };

  const N = 26;
  const cellW = (2 * H) / N;
  const topPos: number[] = [];
  const topCol: number[] = [];
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const x0 = -H + ix * cellW;
      const z0 = -H + iz * cellW;
      const x1 = x0 + cellW;
      const z1 = z0 + cellW;
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;
      const y = getGroundY(cx, cz);
      const j = hash2D(ix * 2.1 + 0.3, iz * 1.7 + 1.1);
      let c: THREE.Color;
      if (y < -0.4) c = varyColor(new THREE.Color('#6a9ca0'), 0.08, j);
      else if (isCanyon(cx, cz)) c = varyColor(new THREE.Color('#7a908d'), 0.08, j);
      else {
        const isPath =
          (cx > -1.5 && cx < 0.2 && cz > 2.2 && cz < 4.5) ||
          (cx > 1.8 && cx < 3.5 && cz > -2.4 && cz < 1.5 && Math.abs(cz + cx - 2.2) < 1.4);
        c = isPath ? varyColor(new THREE.Color('#cab693'), 0.07, j) : varyColor(grassCol, 0.08, j);
      }
      k.pushQuadUp(topPos, topCol, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], c);
      if (ix < N - 1) {
        const ny = getGroundY(cx + cellW, cz);
        if (Math.abs(ny - y) > 0.08) {
          k.pushQuadUp(topPos, topCol, [x1, y, z0], [x1, ny, z0], [x1, ny, z1], [x1, y, z1], varyColor(rockLight, 0.08, j));
        }
      }
      if (iz < N - 1) {
        const ny = getGroundY(cx, cz + cellW);
        if (Math.abs(ny - y) > 0.08) {
          k.pushQuadUp(topPos, topCol, [x0, y, z1], [x1, y, z1], [x1, ny, z1], [x0, ny, z1], varyColor(rockLight, 0.08, j));
        }
      }
    }
  }
  const topMesh = new THREE.Mesh(k.finishGeo(topPos, topCol), k.vcMatDS);
  topMesh.receiveShadow = true;
  topMesh.castShadow = true;
  k.root.add(topMesh);

  // Layered cutaway earth walls around all 4 edges with deep faceted rocky underside
  const wallSegs = 12;
  const sidePos: number[] = [];
  const sideCol: number[] = [];
  const addWallEdge = (ax: number, az: number, bx: number, bz: number, edgeIdx: number) => {
    for (let i = 0; i < wallSegs; i++) {
      const t0 = i / wallSegs;
      const t1 = (i + 1) / wallSegs;
      const x0 = ax + (bx - ax) * t0;
      const z0 = az + (bz - az) * t0;
      const x1 = ax + (bx - ax) * t1;
      const z1 = az + (bz - az) * t1;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const isWaterLip = isHarbor(mx * 0.96, mz * 0.96);
      const topY = isWaterLip ? -0.82 : 0;
      const j = hash2D(edgeIdx * 17.3 + i * 2.9, i * 4.1);
      const j0 = (hash2D(edgeIdx * 5 + i, 2) - 0.5) * 0.16;
      const j1 = (hash2D(edgeIdx * 5 + i + 1, 2) - 0.5) * 0.16;

      if (!isWaterLip) {
        k.pushQuadUp(
          sidePos, sideCol,
          [x0, topY, z0], [x1, topY, z1],
          [x1 * 1.01, -0.3 + j1 * 0.3, z1 * 1.01], [x0 * 1.01, -0.3 + j0 * 0.3, z0 * 1.01],
          varyColor(grassDark, 0.08, j),
        );
        k.pushQuadUp(
          sidePos, sideCol,
          [x0 * 1.01, -0.3 + j0 * 0.3, z0 * 1.01], [x1 * 1.01, -0.3 + j1 * 0.3, z1 * 1.01],
          [x1 * 0.99, -0.92 + j1, z1 * 0.99], [x0 * 0.99, -0.92 + j0, z0 * 0.99],
          varyColor(soilTop, 0.09, j + 0.15),
        );
      }
      // Sandstone/ochre band
      k.pushQuadUp(
        sidePos, sideCol,
        [x0 * 0.99, -0.92 + j0, z0 * 0.99], [x1 * 0.99, -0.92 + j1, z1 * 0.99],
        [x1 * 0.91, -1.78 + j1 * 1.3, z1 * 0.91], [x0 * 0.91, -1.78 + j0 * 1.3, z0 * 0.91],
        varyColor(soilMid, 0.11, j + 0.3),
      );
      // Tapered rocky underside
      const bs0 = 0.62 + hash2D(edgeIdx * 9 + i, 5) * 0.11;
      const bs1 = 0.62 + hash2D(edgeIdx * 9 + i + 1, 5) * 0.11;
      const by0 = -2.65 - hash2D(edgeIdx * 3 + i, 7) * 0.6;
      const by1 = -2.65 - hash2D(edgeIdx * 3 + i + 1, 7) * 0.6;
      k.pushQuadUp(
        sidePos, sideCol,
        [x0 * 0.91, -1.78 + j0 * 1.3, z0 * 0.91], [x1 * 0.91, -1.78 + j1 * 1.3, z1 * 0.91],
        [x1 * bs1, by1, z1 * bs1], [x0 * bs0, by0, z0 * bs0],
        varyColor(rockDeep, 0.13, j + 0.5),
      );
      k.pushTri(
        sidePos, sideCol,
        [x0 * bs0, by0, z0 * bs0], [x1 * bs1, by1, z1 * bs1], [0, -3.95, 0],
        varyColor(rockLight, 0.14, j + 0.7),
      );
    }
  };
  addWallEdge(-H, H, H, H, 0);   // +Z left-front face
  addWallEdge(H, H, H, -H, 1);   // +X right-front face
  addWallEdge(H, -H, -H, -H, 2); // -Z back-right face
  addWallEdge(-H, -H, -H, H, 3); // -X back-left face
  const sideMesh = new THREE.Mesh(k.finishGeo(sidePos, sideCol), k.vcMatDS);
  sideMesh.castShadow = true;
  sideMesh.receiveShadow = true;
  k.root.add(sideMesh);

  // Dangling dark brown roots sprouting along the exposed soil/rock underside
  for (const [rx, ry, rz, len] of [
    [-2.8, -1.45, 5.45, 0.95],
    [1.1, -1.6, 5.45, 1.05],
    [3.8, -1.85, 5.25, 1.15],
    [5.35, -1.9, 3.85, 0.85],
    [5.45, -1.6, 1.0, 0.9],
    [5.4, -1.45, -2.9, 1.05],
    [4.45, -2.15, 4.9, 0.95],
  ]) {
    k.addRod(k.root, rx, ry, rz, rx + 0.08, ry - len * 0.62, rz + 0.1, 0.048, '#5a3d24');
    k.addRod(k.root, rx + 0.08, ry - len * 0.62, rz + 0.1, rx - 0.18, ry - len, rz + 0.24, 0.028, '#4a311d');
    k.addRod(k.root, rx + 0.08, ry - len * 0.62, rz + 0.1, rx + 0.26, ry - len * 0.92, rz - 0.08, 0.025, '#4a311d');
  }

  // Steampunk brass/bronze clockwork gears embedded in the rocky front cliffs!
  addGear(k, 3.9, -1.85, 5.25, 0.48, 10, 0.0, 0.35);
  addGear(k, 5.28, -1.98, 3.45, 0.72, 12, Math.PI / 2, -0.25);
  addGear(k, 5.38, -1.48, 1.55, 0.46, 10, Math.PI / 2, 0.42);

  // Floating low-poly white clouds hugging the underside
  addLowPolyCloud(k, -0.6, -2.35, 5.75, 1.05, 1);
  addLowPolyCloud(k, 4.65, -2.85, 5.05, 0.58, 2);
  addLowPolyCloud(k, 5.95, -2.25, -0.55, 1.12, 3);

  // Wildflower patches scattered across the green lawns
  for (let i = 0; i < 28; i++) {
    const fx = (hash2D(i, 91) - 0.5) * 9.5;
    const fz = (hash2D(i, 93) - 0.5) * 9.5;
    if (isHarbor(fx, fz) || isCanyon(fx, fz) || Math.abs(getGroundY(fx, fz)) > 0.1) continue;
    const c = i % 3 === 0 ? '#f6d45d' : i % 3 === 1 ? '#f4a8be' : '#f2f0eb';
    k.addBox(k.root, 0.08, 0.08, 0.08, fx, 0.04, fz, c, { cast: false });
  }

  // =========================================================================
  // 2. TRANSLUCENT TURQUOISE HARBOR WATER, CANYON WATERFALLS & TWIN SPILLWAYS
  // =========================================================================
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#4eb3c2',
    roughness: 0.12,
    metalness: 0.06,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: '#eef9fa',
    roughness: 0.55,
    transparent: true,
    opacity: 0.88,
    flatShading: true,
  });

  // Main harbor bay water block (cut cleanly open on BOTH front faces!)
  const bayWater = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.62, 5.8), waterMat);
  bayWater.position.set(2.72, -0.5, 2.72);
  k.root.add(bayWater);

  // Glossy translucent cutaway front walls on +Z and +X edges
  const cutEdgeMat = new THREE.MeshStandardMaterial({
    color: '#63cad8',
    transparent: true,
    opacity: 0.52,
    roughness: 0.08,
    side: THREE.DoubleSide,
  });
  const cutZ = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 0.62), cutEdgeMat);
  cutZ.position.set(2.72, -0.5, 5.63);
  k.root.add(cutZ);
  const cutX = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 0.62), cutEdgeMat);
  cutX.position.set(5.63, -0.5, 2.72);
  cutX.rotation.y = Math.PI / 2;
  k.root.add(cutX);

  // Small seagrass tufts on submerged harbor floor
  for (const [sx, sz] of [[3.8, 4.4], [4.5, 3.6], [2.4, 4.8], [4.8, 2.2]]) {
    k.addCyl(k.root, 0.015, 0.05, 0.24, 4, sx, -0.68, sz, '#487654', { cast: false });
  }

  // Canyon stream & tiered cascading waterfalls flowing from back (-X,-Z) to front harbor
  const upperStream = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 4.2), waterMat);
  upperStream.position.set(-0.95, 1.02, -0.95);
  upperStream.rotation.y = Math.PI / 4;
  k.root.add(upperStream);

  const midFall = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.9, 0.22), waterMat);
  midFall.position.set(0.25, 0.56, 0.25);
  midFall.rotation.y = Math.PI / 4;
  midFall.rotation.x = -0.35;
  k.root.add(midFall);

  const lowerFall = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.72, 0.24), waterMat);
  lowerFall.position.set(1.1, -0.02, 1.1);
  lowerFall.rotation.y = Math.PI / 4;
  lowerFall.rotation.x = -0.32;
  k.root.add(lowerFall);

  // Twin dramatic waterfalls spilling over the LEFT (+Z) and RIGHT (+X) cutaway edges!
  const addSpillway = (x: number, z: number, ry: number, w: number, h: number) => {
    const g = new THREE.Group();
    g.position.set(x, -0.22, z);
    g.rotation.y = ry;
    k.root.add(g);
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), waterMat);
    sheet.position.set(0, -h * 0.5, 0.08);
    g.add(sheet);
    // White crest foam strip
    k.addBox(g, w * 1.05, 0.12, 0.2, 0, 0.0, 0.06, '#eef9fa', { cast: false });
    // Animated bottom splash mist clouds
    const mist: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 + (i % 2) * 0.1, 1), foamMat);
      m.position.set((i - 1.5) * 0.24, -h + (i % 2) * 0.12, 0.15 + (i % 2) * 0.1);
      g.add(m);
      mist.push(m);
    }
    k.ticks.push(({ t }) => {
      for (let i = 0; i < mist.length; i++) {
        const s = 0.85 + Math.sin(t * 3.8 + i * 1.4 + x) * 0.2;
        mist[i].scale.setScalar(s);
      }
    });
  };
  addSpillway(1.85, 5.65, 0, 1.12, 3.05);       // Left-front edge waterfall
  addSpillway(5.65, 1.85, Math.PI / 2, 1.12, 3.05); // Right-front edge waterfall

  // Animated white foam rings along the central canyon waterfalls
  const canyonFoam: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14 + (i % 3) * 0.04, 0), foamMat);
    const t = i < 5 ? i / 4 : (i - 5) / 4;
    const base = i < 5 ? 0.45 : 1.38;
    f.position.set(base + (t - 0.5) * 0.85, i < 5 ? 0.28 : -0.18, base - (t - 0.5) * 0.85);
    k.root.add(f);
    canyonFoam.push(f);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < canyonFoam.length; i++) {
      const s = 0.78 + Math.sin(t * 4.6 + i * 1.1) * 0.26;
      canyonFoam[i].scale.set(s * 1.2, s * 0.6, s);
    }
  });

  // =========================================================================
  // 3. LEFT HEADLAND, GRAND LIGHTHOUSE, KEEPER'S COTTAGE & HARBOR SHED
  // =========================================================================
  // Faceted rocky cliff supporting the left lighthouse terrace
  for (const [rx, ry, rz, sx, sy, sz] of [
    [-0.25, 0.75, 1.45, 0.95, 1.0, 1.15],
    [-0.5, 0.72, 2.55, 0.85, 0.95, 0.95],
    [-1.4, 0.7, 3.05, 0.95, 0.92, 0.88],
    [-2.5, 0.78, 2.9, 1.1, 1.0, 0.92],
    [-1.1, 0.65, 0.0, 0.95, 0.88, 0.95],
    [0.1, 0.55, 0.35, 0.75, 0.72, 0.78],
  ]) {
    k.addRock(k.root, 0.9, rx, ry, rz, '#7f786d', sx, sy, sz, rx + rz);
  }

  // Grand Stone Lighthouse centered at (-1.55, 1.52, 1.55)
  const lh = new THREE.Group();
  lh.position.set(-1.55, 1.5, 1.55);
  lh.rotation.y = Math.PI / 4; // Face front-center straight at camera
  k.root.add(lh);

  const stoneBase = '#b8b0a1';
  const stoneLight = '#dcd4c6';
  const trimWood = '#7d5033';
  const brass = '#9c7840';
  // Stepped circular foundation plinth
  k.addCyl(lh, 1.24, 1.38, 0.28, 12, 0, 0.14, 0, '#8e8679');
  // Tapered main stone tower shaft (lower section + upper section)
  k.addCyl(lh, 0.92, 1.16, 1.55, 12, 0, 1.02, 0, stoneLight);
  k.addCyl(lh, 0.68, 0.88, 1.85, 12, 0, 2.68, 0, stoneLight);
  // Subtle protruding faceted masonry accent stones on the shaft
  for (let i = 0; i < 18; i++) {
    const a = hash2D(i, 3) * Math.PI * 2;
    const h = 0.55 + hash2D(i, 7) * 2.85;
    const r = h < 1.7 ? 1.02 : 0.78;
    k.addBox(lh, 0.26, 0.16, 0.14, Math.cos(a) * r, h, Math.sin(a) * r, i % 2 ? stoneBase : '#cfc6b6', { ry: -a + Math.PI / 2, cast: false });
  }
  // Arched wooden front door at base + warm arched windows
  k.addBox(lh, 0.42, 0.68, 0.16, 0, 0.52, 1.08, trimWood);
  k.addCyl(lh, 0.21, 0.21, 0.16, 8, 0, 0.86, 1.08, trimWood, { rx: Math.PI / 2 });
  for (const [ang, wy] of [[1.0, 1.05], [-0.95, 2.35], [0.55, 2.78]]) {
    const r = wy < 1.7 ? 1.04 : 0.8;
    k.addBox(lh, 0.22, 0.34, 0.12, Math.sin(ang) * r, wy, Math.cos(ang) * r, k.glassMat, { ry: ang, cast: false });
  }

  // First (lower) wide wooden gallery balcony with curved railing
  k.addCyl(lh, 1.32, 1.12, 0.2, 12, 0, 1.78, 0, trimWood);
  k.addCyl(lh, 1.34, 1.34, 0.08, 12, 0, 1.9, 0, '#5a3a25');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.addBox(lh, 0.06, 0.48, 0.06, Math.cos(a) * 1.24, 2.15, Math.sin(a) * 1.24, trimWood);
    const a2 = ((i + 1) / 12) * Math.PI * 2;
    k.addRod(lh, Math.cos(a) * 1.24, 2.38, Math.sin(a) * 1.24, Math.cos(a2) * 1.24, 2.38, Math.sin(a2) * 1.24, 0.032, '#5a3a25');
  }
  // Two glowing brass wall lanterns flanking the upper shaft
  addWallLantern(k, lh, -0.82, 2.95, 0.35, 0.95);
  addWallLantern(k, lh, 0.82, 2.95, 0.35, 0.95);

  // Second (upper) brass gallery balcony
  k.addCyl(lh, 1.04, 0.84, 0.18, 12, 0, 3.6, 0, brass);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.addBox(lh, 0.045, 0.42, 0.045, Math.cos(a) * 0.96, 3.88, Math.sin(a) * 0.96, brass);
    const a2 = ((i + 1) / 12) * Math.PI * 2;
    k.addRod(lh, Math.cos(a) * 0.96, 4.08, Math.sin(a) * 0.96, Math.cos(a2) * 0.96, 4.08, Math.sin(a2) * 0.96, 0.025, '#6e5229');
  }

  // Lantern room glazed drum with glowing golden Fresnel lens core
  k.addCyl(lh, 0.68, 0.68, 0.88, 10, 0, 4.14, 0, k.glassMat, { emissive: 1.5 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.addBox(lh, 0.045, 0.92, 0.045, Math.cos(a) * 0.7, 4.14, Math.sin(a) * 0.7, '#4a3c2f');
  }
  k.addCyl(lh, 0.76, 0.76, 0.1, 10, 0, 4.62, 0, brass);
  // Rounded brass dome roof + finial spire
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.7, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
    k.mat(brass, 0.42),
  );
  dome.position.y = 4.62;
  dome.castShadow = true;
  lh.add(dome);
  k.addCyl(lh, 0.025, 0.08, 0.48, 6, 0, 5.45, 0, '#6e5229');
  k.addGlow(-1.55, 5.64, 1.55, 2.35, 0.48, '#ffdd88');

  // Dual sweeping warm volumetric light beams matching the reference image!
  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, 4.16, 0);
  lh.add(beamGroup);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#fff4d2',
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const dir of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 5.6, 12, 1, true), beamMat);
    cone.position.set(dir * 3.0, 0.18, 0);
    cone.rotation.z = dir * Math.PI * 0.485;
    beamGroup.add(cone);
  }
  k.ticks.push(({ t }) => {
    beamGroup.rotation.y = Math.sin(t * 0.28) * 0.35;
  });

  // Stone keeper's cottage attached behind-left of lighthouse
  addVillageCottage(k, -2.95, 1.48, 0.35, 1.8, 1.05, 1.35, '#d9cdb5', '#5a5f66', Math.PI / 4, { chimney: true, seed: 2 });
  // Small harbor shed on the lower left grassy lawn + barrels + autumn tree
  addVillageCottage(k, -1.35, 0.02, 4.05, 1.35, 0.85, 1.1, '#d1c2a5', '#525a63', 0.45, { seed: 4 });
  k.addCyl(k.root, 0.14, 0.12, 0.36, 7, -0.4, 0.18, 4.15, '#7c5534');
  k.addBox(k.root, 0.36, 0.28, 0.32, -1.05, 0.14, 4.82, '#a37547', { ry: 0.3 });
  addAutumnTree(k, -2.1, 0.02, 5.0, 1.08, 1);
  addLayeredPine(k, -3.55, 0.02, 2.3, 0.92, 0);
  addLayeredPine(k, -2.95, 0.02, 3.6, 0.78, 1);
  addLayeredPine(k, -2.55, 1.48, -0.85, 0.76, 0);
  addAutumnTree(k, -0.35, 1.48, 0.45, 0.65, 3);

  // Stone stairs descending from lighthouse plaza to left harbor pier
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    k.addBox(k.root, 0.68, 0.16, 0.28, -0.78 + t * 0.48, 1.42 - t * 1.28, 2.85 + t * 0.72, i % 2 ? '#b0a99d' : '#9c958a', { ry: 0.45 });
  }

  // Large wooden harbor pier on the left bay edge with stacked crates & rope barrel
  const pier = new THREE.Group();
  pier.position.set(0.95, 0.18, 3.6);
  pier.rotation.y = Math.PI / 4;
  k.root.add(pier);
  // Deck planks
  for (let i = 0; i < 12; i++) {
    k.addBox(pier, 0.24, 0.08, 1.55, -1.45 + i * 0.26, 0, 0, i % 2 ? '#9d6f43' : '#ae7e4e');
  }
  // Support pilings reaching down into the bay floor
  for (const sx of [-1.2, -0.35, 0.5, 1.3]) {
    for (const sz of [-0.68, 0.68]) {
      k.addCyl(pier, 0.075, 0.08, 1.35, 6, sx, -0.45, sz, '#5d3e24');
    }
  }
  // Stacked wooden crates & barrel on the pier
  k.addBox(pier, 0.48, 0.44, 0.44, 0.15, 0.26, -0.15, '#b68550');
  k.addBox(pier, 0.44, 0.4, 0.44, 0.68, 0.24, -0.05, '#a17142', { ry: 0.15 });
  k.addBox(pier, 0.38, 0.36, 0.38, 0.38, 0.66, -0.1, '#c09058', { ry: -0.2 });
  k.addCyl(pier, 0.18, 0.16, 0.42, 7, -0.35, 0.25, 0.35, '#865b33');

  // Warm glowing string lights draped along the lighthouse cliff retaining wall
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const lx = -0.35 + t * 1.45;
    const lz = 2.65 - t * 1.15;
    const ly = 0.85 - Math.sin(t * Math.PI) * 0.22;
    k.addBox(k.root, 0.08, 0.08, 0.08, lx, ly, lz, k.glassMat, { cast: false });
  }
  k.addRod(k.root, -0.35, 0.88, 2.65, 1.1, 0.88, 1.5, 0.018, '#4a3d33', false);

  // =========================================================================
  // 4. RIGHT BLUFF, WIND TURBINES, ROPE BRIDGE, WATERMILL & THATCHED COTTAGES
  // =========================================================================
  // Faceted rocky cliff supporting the right wind turbine bluff
  for (const [rx, ry, rz, sx, sy, sz] of [
    [0.2, 1.05, -2.0, 0.95, 1.15, 0.95],
    [1.3, 1.0, -2.8, 1.05, 1.1, 0.95],
    [2.3, 1.05, -2.3, 0.95, 1.15, 1.0],
    [0.85, 0.85, -1.05, 0.9, 0.9, 0.9],
  ]) {
    k.addRock(k.root, 0.9, rx, ry, rz, '#7f786d', sx, sy, sz, rx - rz);
  }

  // Two white 3-blade wind turbines + weather anemometer mast + small shed
  addWindTurbine(k, 0.0, 2.02, -3.25, 1.75, Math.PI / 4, 0.0);
  addWindTurbine(k, 1.25, 2.02, -3.85, 1.82, Math.PI / 4, 1.6);
  // Metal anemometer weather mast
  k.addCyl(k.root, 0.032, 0.042, 2.0, 6, 0.65, 3.02, -3.55, '#6d757d');
  const anemo = new THREE.Group();
  anemo.position.set(0.65, 4.02, -3.55);
  k.root.add(anemo);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    k.addRod(anemo, 0, 0, 0, Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34, 0.016, '#50575e', false);
    k.addBox(anemo, 0.1, 0.1, 0.1, Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34, '#444b52', { cast: false });
  }
  k.ticks.push(({ t }) => {
    anemo.rotation.y = t * 2.8;
  });
  // Tiny instrument shed & fence
  addVillageCottage(k, 1.15, 2.02, -2.95, 0.68, 0.48, 0.62, '#c8b698', '#685544', Math.PI / 4);
  for (let i = 0; i < 5; i++) {
    k.addBox(k.root, 0.06, 0.38, 0.06, -0.35 + i * 0.45, 2.21, -2.15 - i * 0.35, '#7c5634');
  }
  k.addRod(k.root, -0.35, 2.34, -2.15, 1.45, 2.34, -3.55, 0.025, '#8f643c');

  // Sagging wooden suspension rope bridge spanning across the canyon!
  const bStart = new THREE.Vector3(-1.35, 1.98, -0.35);
  const bEnd = new THREE.Vector3(0.05, 2.08, -1.75);
  const bSteps = 12;
  const bPerp = new THREE.Vector3(1, 0, 1).normalize().multiplyScalar(0.38);
  for (let i = 0; i < bSteps; i++) {
    const t = i / (bSteps - 1);
    const sag = Math.sin(t * Math.PI) * 0.42;
    const p = bStart.clone().lerp(bEnd, t);
    p.y -= sag;
    k.addBox(k.root, 0.24, 0.05, 0.72, p.x, p.y, p.z, i % 2 ? '#986c41' : '#a87a4a', { ry: Math.PI / 4 });
    if (i < bSteps - 1) {
      const t2 = (i + 1) / (bSteps - 1);
      const sag2 = Math.sin(t2 * Math.PI) * 0.42;
      const p2 = bStart.clone().lerp(bEnd, t2);
      p2.y -= sag2;
      for (const s of [-1, 1]) {
        const off = bPerp.clone().multiplyScalar(s);
        k.addRod(k.root, p.x + off.x, p.y + 0.48, p.z + off.z, p2.x + off.x, p2.y + 0.48, p2.z + off.z, 0.024, '#6b4d32', false);
        if (i % 2 === 0) {
          k.addRod(k.root, p.x + off.x, p.y, p.z + off.z, p.x + off.x, p.y + 0.48, p.z + off.z, 0.014, '#7d5c3d', false);
        }
      }
    }
  }
  for (const s of [-1, 1]) {
    const off = bPerp.clone().multiplyScalar(s);
    k.addBox(k.root, 0.08, 0.62, 0.08, bStart.x + off.x, bStart.y + 0.26, bStart.z + off.z, '#66452a');
    k.addBox(k.root, 0.08, 0.62, 0.08, bEnd.x + off.x, bEnd.y + 0.26, bEnd.z + off.z, '#66452a');
  }

  // Watermill nestled on the right rocky edge of the central waterfall canyon
  addVillageCottage(k, 1.85, 0.08, 0.15, 1.38, 0.96, 1.15, '#cbb694', '#6d4e38', -Math.PI / 4, { seed: 6 });
  const wheel = new THREE.Group();
  wheel.position.set(1.22, 0.46, 0.68);
  wheel.rotation.y = Math.PI / 4;
  k.root.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 6, 12), k.mat('#7a512e')));
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 5, 12), k.mat('#8f6239')));
  k.addCyl(wheel, 0.09, 0.09, 0.55, 6, 0, 0, 0, '#543820', { rx: Math.PI / 2 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.addBox(wheel, 0.05, 1.34, 0.05, 0, 0, 0, '#7a512e', { rz: a });
    k.addBox(wheel, 0.12, 0.06, 0.34, Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0, '#9d6f43', { rz: a });
  }
  k.ticks.push(({ t }) => {
    wheel.rotation.z = -t * 0.9;
  });

  // Upper & lower thatched gable cottages on the right grassy slope
  addVillageCottage(k, 2.05, 0.96, -1.75, 1.3, 0.92, 1.08, '#e3d3b4', '#c59c5b', Math.PI / 4, { thatch: true, seed: 5 });
  addVillageCottage(k, 3.65, 0.02, -0.75, 1.75, 1.02, 1.3, '#e8d8ba', '#c89f5e', Math.PI / 4, { thatch: true, chimney: true, dormer: true, seed: 7 });
  // Green pine trees flanking the right cottages & bluff
  addLayeredPine(k, 2.35, 0.02, -3.55, 0.9, 1);
  addLayeredPine(k, 3.85, 0.02, -2.55, 0.98, 0);
  addLayeredPine(k, 4.75, 0.02, -1.45, 0.85, 1);
  addLayeredPine(k, 4.45, 0.02, 0.2, 0.72, 0);

  // Curved stone steps descending the right slope
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    k.addBox(k.root, 0.58, 0.14, 0.26, 2.05 + t * 0.65, 0.95 - t * 0.88, -0.95 + t * 1.15, i % 2 ? '#b0a99d' : '#9c958a', { ry: -0.45 });
  }
  // Glowing iron lamppost near the right dock
  k.addCyl(k.root, 0.032, 0.045, 1.15, 5, 2.75, 0.58, 0.85, '#3b3936');
  k.addBox(k.root, 0.16, 0.18, 0.16, 2.75, 1.18, 0.85, k.glassMat, { cast: false });

  // Small right wooden dock/pier jutting into the harbor bay
  const rPier = new THREE.Group();
  rPier.position.set(3.4, 0.18, 1.65);
  rPier.rotation.y = Math.PI / 4;
  k.root.add(rPier);
  for (let i = 0; i < 6; i++) {
    k.addBox(rPier, 0.22, 0.07, 1.05, -0.58 + i * 0.23, 0, 0, i % 2 ? '#9d6f43' : '#ae7e4e');
  }
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.46, 0.46]) {
      k.addCyl(rPier, 0.06, 0.065, 1.15, 6, sx, -0.42, sz, '#5d3e24');
    }
  }

  // =========================================================================
  // 5. HARBOR TUGBOAT (bobbing with tire fenders & smoking yellow funnel)
  // =========================================================================
  const boat = new THREE.Group();
  boat.position.set(2.85, -0.14, 2.85);
  boat.rotation.y = -0.78;
  k.root.add(boat);

  // Wooden hull + cream gunwale trim
  k.addBox(boat, 0.78, 0.34, 1.38, 0, 0.14, 0, '#784e2e');
  k.addCyl(boat, 0.39, 0.28, 0.34, 7, 0, 0.14, 0.68, '#784e2e');
  k.addBox(boat, 0.84, 0.07, 1.44, 0, 0.32, 0, '#e8dcc3');
  // Black rubber tire fenders along both sides
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.36, 0.0, 0.36]) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.028, 5, 8), k.mat('#2f2f2f', 0.9));
      tire.position.set(sx, 0.14, sz);
      tire.rotation.y = Math.PI / 2;
      boat.add(tire);
    }
  }
  // Cream wheelhouse cabin with glowing windows
  k.addBox(boat, 0.54, 0.46, 0.58, 0, 0.52, -0.12, '#efe5cf');
  k.addBox(boat, 0.62, 0.08, 0.66, 0, 0.78, -0.12, '#7d5232');
  k.addBox(boat, 0.44, 0.2, 0.6, 0, 0.58, -0.12, k.glassMat, { cast: false });
  // Tall golden-yellow funnel/smokestack
  k.addCyl(boat, 0.085, 0.1, 0.58, 7, 0, 0.95, 0.18, '#d9a441');
  k.addCyl(boat, 0.092, 0.092, 0.1, 7, 0, 1.18, 0.18, '#4a3d33');
  addSmoke(k, 2.75, 1.15, 2.75, 9, 0.72);
  // Subtle wake ring on water
  const wake = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.78, 16),
    new THREE.MeshBasicMaterial({ color: '#eef9fa', transparent: true, opacity: 0.48, side: THREE.DoubleSide }),
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(2.85, -0.17, 2.85);
  k.root.add(wake);

  k.ticks.push(({ t }) => {
    boat.position.y = -0.14 + Math.sin(t * 1.9) * 0.045;
    boat.rotation.z = Math.sin(t * 1.4) * 0.04;
    boat.rotation.x = Math.cos(t * 1.15) * 0.025;
    const ws = 0.96 + Math.sin(t * 2.2) * 0.08;
    wake.scale.setScalar(ws);
  });

  // =========================================================================
  // 6. TWO FLOCKS OF FLYING WHITE SEAGULLS
  // =========================================================================
  const gulls: Array<{ g: THREE.Group; lw: THREE.Mesh; rw: THREE.Mesh; base: [number, number, number]; phase: number }> = [];
  const gullSpecs: Array<[number, number, number, number]> = [
    [-4.3, 4.4, 2.2, 0.0], [-4.8, 4.9, 1.5, 1.1], [-3.8, 4.2, 2.8, 2.2], [-4.5, 3.8, 2.9, 3.1],
    [1.6, 5.1, -4.4, 0.5], [2.4, 4.8, -4.9, 1.8], [3.1, 4.5, -4.2, 2.7], [2.0, 4.4, -3.7, 3.8],
  ];
  for (const [gx, gy, gz, phase] of gullSpecs) {
    const cg = new THREE.Group();
    cg.position.set(gx, gy, gz);
    cg.rotation.y = Math.PI / 4;
    k.root.add(cg);
    const lw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.075), k.mat('#f7f8fa', 0.85));
    lw.position.set(-0.13, 0, 0);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.075), k.mat('#f7f8fa', 0.85));
    rw.position.set(0.13, 0, 0);
    cg.add(lw, rw);
    gulls.push({ g: cg, lw, rw, base: [gx, gy, gz], phase });
  }
  k.ticks.push(({ t }) => {
    for (const g of gulls) {
      const f = Math.sin(t * 4.5 + g.phase) * 0.48;
      g.lw.rotation.z = f;
      g.rw.rotation.z = -f;
      g.g.position.set(
        g.base[0] + Math.sin(t * 0.55 + g.phase) * 0.25,
        g.base[1] + Math.cos(t * 0.85 + g.phase) * 0.14,
        g.base[2] + Math.cos(t * 0.48 + g.phase) * 0.2,
      );
    }
  });
}

export function FloatingLighthouseHarbor({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: FloatingLighthouseHarborProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [24, 15, 24], target: [0, 1.5, 0], fov: 22, bg: '#b6c5cf' },
    buildFloatingLighthouseHarbor,
  );
  return (
    <DioramaShell
      containerRef={containerRef}
      error={error}
      className={className}
      label="Interactive low-poly Floating Lighthouse Harbor diorama"
    />
  );
}

export default FloatingLighthouseHarbor;
