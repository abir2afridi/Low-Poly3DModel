import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface DesertOasisCampProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

// ---------------------------------------------------------------------------
// Deterministic RNG & helpers
// ---------------------------------------------------------------------------
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(x: number, z: number): number {
  const qx = Math.round(x * 100);
  const qz = Math.round(z * 100);
  let n = Math.imul(qx, 374761393) + Math.imul(qz, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function makeFaceted(
  source: THREE.BufferGeometry,
  colorFn: (cx: number, cy: number, cz: number, ny: number) => THREE.Color,
): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source.clone();
  geo.computeVertexNormals();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const c = colorFn(cx, cy, cz, ny);
    for (let j = 0; j < 3; j++) {
      colors[(i + j) * 3] = c.r;
      colors[(i + j) * 3 + 1] = c.g;
      colors[(i + j) * 3 + 2] = c.b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  source.dispose();
  return geo;
}

const ISLAND_RADIUS = 6.0;
const WATER_Y = -0.14;

function oasisMask(x: number, z: number): number {
  const dx = x - 0.15;
  const dz = z - 0.45;
  const d = Math.sqrt((dx / 2.25) ** 2 + (dz / 1.72) ** 2);
  return 1 - smoothstep(0.55, 1.05, d);
}

function getSandHeight(x: number, z: number): number {
  // Gentle sweeping dunes behind the camp
  const dune1 = Math.max(0, Math.sin(x * 0.45 + 1.2) * 0.55 + Math.cos(z * 0.42 - 0.8) * 0.45) * 0.65;
  const backRidge = 1 - smoothstep(0.5, 1.15, Math.hypot((x + 2.3) / 3.4, (z + 2.6) / 2.8));
  const rightRidge = 1 - smoothstep(0.5, 1.15, Math.hypot((x - 3.2) / 2.6, (z + 2.1) / 2.6));
  let h = 0.08 + dune1 * 0.45 + backRidge * 1.15 + rightRidge * 0.72;

  // Carve turquoise oasis pool basin
  const pond = oasisMask(x, z);
  h = h * (1 - pond * 0.96) - pond * 0.58;
  return h;
}

const PALETTE = {
  sandLight: new THREE.Color('#ecd098'),
  sandMid: new THREE.Color('#d9b06d'),
  sandWet: new THREE.Color('#b68c53'),
  terracotta: new THREE.Color('#b96c45'),
  strataDark: new THREE.Color('#7a4830'),
  plinthSlate: new THREE.Color('#4a3931'),
  oasisBed: new THREE.Color('#2d7b7f'),
  oasisGrass: new THREE.Color('#6ca64f'),
  water: new THREE.Color('#35bac4'),
  tentRed: new THREE.Color('#b93830'),
  tentCream: new THREE.Color('#f1e6cd'),
  tentTrim: new THREE.Color('#d99b38'),
  wood: new THREE.Color('#7a5134'),
  woodDark: new THREE.Color('#4d3221'),
  palmTrunk: new THREE.Color('#8c6643'),
  palmLeaf: new THREE.Color('#5a9848'),
  palmLeafLight: new THREE.Color('#79b859'),
  camelTan: new THREE.Color('#cda066'),
  camelDark: new THREE.Color('#a87943'),
  rock: new THREE.Color('#b08962'),
  clay: new THREE.Color('#c26d48'),
  brass: new THREE.Color('#e0b34a'),
};

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.02, (seed - 0.5) * amount * 0.3, (seed - 0.5) * amount);
  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function DesertOasisCamp({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: DesertOasisCampProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const propsRef = useRef({ playing, speed, skyMode, weather, stageTheme });
  const resetGoalRef = useRef(0);
  const prevResetRef = useRef(resetSignal);

  useEffect(() => {
    propsRef.current = { playing, speed, skyMode, weather, stageTheme };
  }, [playing, speed, skyMode, weather, stageTheme]);

  useEffect(() => {
    if (resetSignal !== prevResetRef.current) {
      prevResetRef.current = resetSignal;
      resetGoalRef.current = 1;
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError('WebGL is not available in this browser or device.');
      return;
    }
    setWebglError(null);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#eef1f6');
    scene.fog = new THREE.FogExp2('#eef1f6', 0.014);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const defaultCamPos = new THREE.Vector3(10.8, 7.6, 12.2);
    const defaultTarget = new THREE.Vector3(0.0, 0.55, -0.15);

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 120);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 6.5;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    const cancelReset = () => {
      resetGoalRef.current = 0;
    };
    controls.addEventListener('start', cancelReset);

    // Lights
    const hemiLight = new THREE.HemisphereLight('#fff0d4', '#a87c4f', 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#ffeac2', 2.55);
    sunLight.position.set(12, 14, 8);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    const ext = 8.8;
    sunLight.shadow.camera.left = -ext;
    sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext;
    sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#a8caff', 0.45);
    rimLight.position.set(-10, 7, -9);
    scene.add(rimLight);

    // Shared materials
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, flatShading: true });
    const woodMat = new THREE.MeshStandardMaterial({ color: PALETTE.wood, roughness: 0.85, flatShading: true });
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.woodDark, roughness: 0.9, flatShading: true });
    const redMat = new THREE.MeshStandardMaterial({ color: PALETTE.tentRed, roughness: 0.8, flatShading: true });
    const creamMat = new THREE.MeshStandardMaterial({ color: PALETTE.tentCream, roughness: 0.82, flatShading: true });
    const brassMat = new THREE.MeshStandardMaterial({ color: PALETTE.brass, roughness: 0.35, metalness: 0.72, flatShading: true });
    const clayMat = new THREE.MeshStandardMaterial({ color: PALETTE.clay, roughness: 0.78, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: PALETTE.rock, roughness: 0.9, flatShading: true });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: '#fff1c9',
      emissive: '#ffaa38',
      emissiveIntensity: 0.65,
      roughness: 0.3,
      flatShading: true,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: PALETTE.water,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.8,
      flatShading: true,
    });

    const rng = createRng(73415);
    const root = new THREE.Group();
    scene.add(root);

    // -----------------------------------------------------------------------
    // 1. Octagonal sculpted desert dune plinth with sandstone strata
    // -----------------------------------------------------------------------
    const radialSegs = 24;
    const angularSegs = 24;
    const positions: number[] = [];
    const indices: number[] = [];

    positions.push(0, getSandHeight(0, 0), 0);
    for (let r = 1; r <= radialSegs; r++) {
      const rr = (r / radialSegs) * ISLAND_RADIUS;
      for (let a = 0; a < angularSegs; a++) {
        const th = (a / angularSegs) * Math.PI * 2;
        const x = Math.cos(th) * rr;
        const z = Math.sin(th) * rr;
        positions.push(x, getSandHeight(x, z), z);
      }
    }
    for (let a = 0; a < angularSegs; a++) {
      indices.push(0, 1 + ((a + 1) % angularSegs), 1 + a);
    }
    for (let r = 1; r < radialSegs; r++) {
      const s0 = 1 + (r - 1) * angularSegs;
      const s1 = 1 + r * angularSegs;
      for (let a = 0; a < angularSegs; a++) {
        const n = (a + 1) % angularSegs;
        indices.push(s0 + a, s0 + n, s1 + a, s0 + n, s1 + n, s1 + a);
      }
    }

    const rawTop = new THREE.BufferGeometry();
    rawTop.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    rawTop.setIndex(indices);
    const topGeo = makeFaceted(rawTop, (cx, cy, cz) => {
      const j = hash2D(cx * 2.0, cz * 2.0);
      const pm = oasisMask(cx, cz);
      if (cy < WATER_Y - 0.08) return varyColor(PALETTE.oasisBed, 0.08, j);
      if (cy < WATER_Y + 0.14 && pm > 0.05) return varyColor(PALETTE.sandWet, 0.06, j);
      if (pm > 0.02 && pm < 0.35) return varyColor(PALETTE.oasisGrass, 0.1, j);
      return varyColor(cy > 0.5 ? PALETTE.sandLight : PALETTE.sandMid, 0.07, j);
    });
    const topMesh = new THREE.Mesh(topGeo, vcMat);
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    root.add(topMesh);

    // Cutaway sandstone strata skirt
    const skirtPos: number[] = [];
    const skirtIdx: number[] = [];
    const midY = -0.82;
    const botY = -1.6;
    const outerStart = 1 + (radialSegs - 1) * angularSegs;
    for (let a = 0; a < angularSegs; a++) {
      const idx = outerStart + a;
      const x = positions[idx * 3];
      const y = positions[idx * 3 + 1];
      const z = positions[idx * 3 + 2];
      skirtPos.push(x, y, z, x * 0.98, midY, z * 0.98, x * 0.91, botY, z * 0.91);
    }
    const botCenter = angularSegs * 3;
    skirtPos.push(0, botY, 0);
    for (let a = 0; a < angularSegs; a++) {
      const n = (a + 1) % angularSegs;
      const t0 = a * 3;
      const t1 = n * 3;
      skirtIdx.push(t0, t1, t0 + 1, t1, t1 + 1, t0 + 1);
      skirtIdx.push(t0 + 1, t1 + 1, t0 + 2, t1 + 1, t1 + 2, t0 + 2);
      skirtIdx.push(t0 + 2, t1 + 2, botCenter);
    }
    const rawSkirt = new THREE.BufferGeometry();
    rawSkirt.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
    rawSkirt.setIndex(skirtIdx);
    const skirtGeo = makeFaceted(rawSkirt, (cx, cy, cz, ny) => {
      const j = hash2D(cx * 1.4, cz * 1.4);
      if (ny < -0.8) return PALETTE.plinthSlate.clone();
      if (cy > midY) return varyColor(PALETTE.terracotta, 0.08, j);
      return varyColor(PALETTE.strataDark, 0.08, j);
    });
    const skirtMesh = new THREE.Mesh(skirtGeo, vcMat);
    skirtMesh.receiveShadow = true;
    root.add(skirtMesh);

    // -----------------------------------------------------------------------
    // 2. Turquoise Oasis Pool Water
    // -----------------------------------------------------------------------
    const waterGeo = new THREE.CircleGeometry(2.45, 22);
    waterGeo.rotateX(-Math.PI / 2);
    const wAttr = waterGeo.attributes.position as THREE.BufferAttribute;
    const wBase = new Float32Array(wAttr.count);
    for (let i = 0; i < wAttr.count; i++) wBase[i] = wAttr.getY(i);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.set(0.15, WATER_Y, 0.45);
    waterMesh.scale.set(0.95, 1, 0.72);
    waterMesh.receiveShadow = true;
    root.add(waterMesh);

    // -----------------------------------------------------------------------
    // 3. Striped Bedouin Tent & Woven Rug
    // -----------------------------------------------------------------------
    const tent = new THREE.Group();
    const tx = -2.25;
    const tz = -1.65;
    tent.position.set(tx, getSandHeight(tx, tz) - 0.08, tz);
    tent.rotation.y = 0.72;
    root.add(tent);

    // Tent striped canopy panels
    const tentW = 2.6;
    const tentD = 2.1;
    const ridgeH = 1.65;
    const strips = 5;
    for (let i = 0; i < strips; i++) {
      const xPos = ((i + 0.5) / strips - 0.5) * tentW;
      const mat = i % 2 === 0 ? redMat : creamMat;
      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(tentW / strips + 0.01, 0.08, tentD * 0.65), mat);
        panel.position.set(xPos, ridgeH * 0.58, side * tentD * 0.28);
        panel.rotation.x = side * 0.62;
        panel.castShadow = true;
        panel.receiveShadow = true;
        tent.add(panel);
      }
    }

    // Wooden corner poles & center ridge pole
    for (const sx of [-1.22, 1.22]) {
      for (const sz of [-0.95, 0.95]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.85, 6), woodDarkMat);
        p.position.set(sx, 0.35, sz);
        p.castShadow = true;
        tent.add(p);
      }
      const centerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, ridgeH + 0.15, 6), woodDarkMat);
      centerPole.position.set(sx, ridgeH * 0.45, 0);
      centerPole.castShadow = true;
      tent.add(centerPole);
    }

    // Warm interior lantern glow
    const tentLantern = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), lanternGlowMat);
    tentLantern.position.set(0, 1.12, 0.25);
    tent.add(tentLantern);
    const tentLight = new THREE.PointLight('#ffaa44', 1.2, 6.5, 1.6);
    tentLight.position.set(0, 0.95, 0.45);
    tent.add(tentLight);

    // Colorful woven rug & throw cushions in front of tent
    const rug = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.035, 1.15), redMat);
    rug.position.set(0, 0.04, 1.05);
    rug.receiveShadow = true;
    tent.add(rug);
    const rugTrim = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.04, 0.86), new THREE.MeshStandardMaterial({ color: PALETTE.tentTrim, roughness: 0.9, flatShading: true }));
    rugTrim.position.set(0, 0.042, 1.05);
    tent.add(rugTrim);

    for (const cx of [-0.45, 0.42]) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.32), creamMat);
      cushion.position.set(cx, 0.11, 0.95);
      cushion.rotation.y = cx * 0.4;
      cushion.castShadow = true;
      tent.add(cushion);
    }

    // -----------------------------------------------------------------------
    // 4. Flickering Campfire Ring & Brass Lanterns
    // -----------------------------------------------------------------------
    const fireX = -0.35;
    const fireZ = -1.75;
    const fireY = getSandHeight(fireX, fireZ);
    const fireGroup = new THREE.Group();
    fireGroup.position.set(fireX, fireY, fireZ);
    root.add(fireGroup);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), rockMat);
      st.position.set(Math.cos(a) * 0.34, 0.06, Math.sin(a) * 0.34);
      st.castShadow = true;
      fireGroup.add(st);
    }
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.42, 5), woodDarkMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i * Math.PI) / 3;
      log.position.y = 0.08;
      fireGroup.add(log);
    }
    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.46, 6),
      new THREE.MeshStandardMaterial({ color: '#ff8a24', emissive: '#ff6614', emissiveIntensity: 1.6, flatShading: true }),
    );
    flameOuter.position.y = 0.28;
    fireGroup.add(flameOuter);
    const flameInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.28, 5),
      new THREE.MeshStandardMaterial({ color: '#fff2a6', emissive: '#ffcf48', emissiveIntensity: 2.2, flatShading: true }),
    );
    flameInner.position.y = 0.24;
    fireGroup.add(flameInner);

    const fireLight = new THREE.PointLight('#ff9a38', 1.6, 7.5, 1.6);
    fireLight.position.y = 0.55;
    fireGroup.add(fireLight);

    // Clay amphora jars & wooden crate near tent
    const addAmphora = (x: number, z: number, s = 1) => {
      const g = new THREE.Group();
      g.position.set(x, getSandHeight(x, z), z);
      g.scale.setScalar(s);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 5), clayMat);
      body.position.y = 0.18;
      body.scale.set(1, 1.25, 1);
      body.castShadow = true;
      g.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.16, 6), clayMat);
      neck.position.y = 0.42;
      g.add(neck);
      root.add(g);
    };
    addAmphora(-3.35, -0.35, 1.05);
    addAmphora(-3.02, -0.18, 0.78);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.38), woodMat);
    crate.position.set(0.75, getSandHeight(0.75, -2.55) + 0.14, -2.55);
    crate.rotation.y = 0.38;
    crate.castShadow = true;
    root.add(crate);

    // Standing brass lantern beside the pool
    const lanternPos = new THREE.Vector3(1.95, getSandHeight(1.95, -0.85), -0.85);
    const lStand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.05, 6), brassMat);
    lStand.position.set(lanternPos.x, lanternPos.y + 0.5, lanternPos.z);
    lStand.castShadow = true;
    root.add(lStand);
    const lBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), lanternGlowMat);
    lBulb.position.set(lanternPos.x, lanternPos.y + 1.08, lanternPos.z);
    root.add(lBulb);
    const oasisLanternLight = new THREE.PointLight('#ffaa44', 1.0, 5.5, 1.6);
    oasisLanternLight.position.set(lanternPos.x, lanternPos.y + 1.05, lanternPos.z);
    root.add(oasisLanternLight);

    // -----------------------------------------------------------------------
    // 5. Tall Curved Date Palm Trees
    // -----------------------------------------------------------------------
    const swayingFronds: Array<{ obj: THREE.Object3D; phase: number }> = [];
    const addPalm = (x: number, z: number, height: number, leanX: number, leanZ: number) => {
      const palm = new THREE.Group();
      palm.position.set(x, getSandHeight(x, z) - 0.1, z);
      root.add(palm);

      const segs = 7;
      let cx = 0;
      let cz = 0;
      let cy = 0;
      for (let i = 0; i < segs; i++) {
        const t = i / (segs - 1);
        const segH = height / segs;
        const nx = leanX * t * t;
        const nz = leanZ * t * t;
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.13 - t * 0.04, 0.17 - t * 0.04, segH + 0.08, 6),
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? PALETTE.palmTrunk : PALETTE.wood,
            roughness: 0.9,
            flatShading: true,
          }),
        );
        seg.position.set((cx + nx) / 2, cy + segH / 2, (cz + nz) / 2);
        seg.rotation.z = -(nx - cx) * 1.1;
        seg.rotation.x = (nz - cz) * 1.1;
        seg.castShadow = true;
        palm.add(seg);
        cx = nx;
        cz = nz;
        cy += segH;
      }

      const crown = new THREE.Group();
      crown.position.set(cx, cy, cz);
      palm.add(crown);

      // Date clusters
      for (let d = 0; d < 3; d++) {
        const da = (d / 3) * Math.PI * 2;
        const dates = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), new THREE.MeshStandardMaterial({ color: '#8f4722', flatShading: true }));
        dates.position.set(Math.cos(da) * 0.16, -0.1, Math.sin(da) * 0.16);
        crown.add(dates);
      }

      // Faceted drooping fronds
      const frondCount = 7;
      for (let f = 0; f < frondCount; f++) {
        const fa = (f / frondCount) * Math.PI * 2;
        const frondPivot = new THREE.Group();
        frondPivot.rotation.y = fa;
        const frondGeo = new THREE.ConeGeometry(0.24, 1.55, 4);
        frondGeo.scale(1.1, 1, 0.28);
        frondGeo.rotateX(Math.PI / 2);
        const frond = new THREE.Mesh(
          frondGeo,
          new THREE.MeshStandardMaterial({
            color: f % 2 === 0 ? PALETTE.palmLeaf : PALETTE.palmLeafLight,
            roughness: 0.78,
            flatShading: true,
          }),
        );
        frond.position.set(0, 0.1, 0.72);
        frond.rotation.x = 0.34;
        frond.castShadow = true;
        frondPivot.add(frond);
        crown.add(frondPivot);
      }
      swayingFronds.push({ obj: crown, phase: rng() * Math.PI * 2 });
    };

    addPalm(2.75, -0.55, 3.35, 0.45, 0.25);
    addPalm(2.05, 2.35, 2.75, -0.35, 0.4);
    addPalm(-2.35, 1.85, 2.95, -0.45, -0.2);
    addPalm(1.15, -2.95, 3.15, 0.35, -0.32);

    // -----------------------------------------------------------------------
    // 6. Resting Low-Poly Desert Camel
    // -----------------------------------------------------------------------
    const camel = new THREE.Group();
    const camX = 2.65;
    const camZ = 1.05;
    camel.position.set(camX, getSandHeight(camX, camZ), camZ);
    camel.rotation.y = -2.2;
    root.add(camel);

    const camelMat = new THREE.MeshStandardMaterial({ color: PALETTE.camelTan, roughness: 0.85, flatShading: true });
    const camelDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.camelDark, roughness: 0.88, flatShading: true });

    const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 1.15), camelMat);
    cBody.position.y = 0.44;
    cBody.castShadow = true;
    camel.add(cBody);

    const hump = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.46, 5), camelDarkMat);
    hump.position.set(0, 0.88, -0.05);
    hump.castShadow = true;
    camel.add(hump);

    // Saddle cloth blanket
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.22, 0.58), redMat);
    saddle.position.set(0, 0.62, -0.05);
    camel.add(saddle);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.26), camelMat);
    neck.position.set(0, 0.78, 0.62);
    neck.rotation.x = 0.35;
    neck.castShadow = true;
    camel.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.08, 0.75);
    camel.add(headPivot);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.46), camelMat);
    head.position.set(0, 0, 0.14);
    head.castShadow = true;
    headPivot.add(head);

    // Folded resting legs
    for (const lx of [-0.32, 0.32]) {
      for (const lz of [-0.38, 0.38]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.42), camelDarkMat);
        leg.position.set(lx, 0.14, lz);
        camel.add(leg);
      }
    }

    // Small desert rocks
    const rockCoords: Array<[number, number, number]> = [
      [-1.4, 2.25, 0.42],
      [-0.85, 2.45, 0.28],
      [1.45, 2.05, 0.36],
      [-3.5, -2.15, 0.58],
      [3.55, -2.4, 0.62],
    ];
    for (const [rx, rz, rs] of rockCoords) {
      const rMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), rockMat);
      rMesh.position.set(rx, getSandHeight(rx, rz) + rs * 0.22, rz);
      rMesh.scale.set(1.2, 0.72, 1.0);
      rMesh.castShadow = true;
      rMesh.receiveShadow = true;
      root.add(rMesh);
    }

    // -----------------------------------------------------------------------
    // 7. Ambient Dust Motes / Stars & Rain Streaks
    // -----------------------------------------------------------------------
    const starCount = 32;
    const starPos = new Float32Array(starCount * 3);
    const starBase: Array<{ x: number; y: number; z: number; phase: number }> = [];
    for (let i = 0; i < starCount; i++) {
      const x = (rng() - 0.5) * 9.5;
      const z = (rng() - 0.5) * 9.5;
      const y = 0.6 + rng() * 3.8;
      starBase.push({ x, y, z, phase: rng() * Math.PI * 2 });
      starPos[i * 3] = x;
      starPos[i * 3 + 1] = y;
      starPos[i * 3 + 2] = z;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: '#ffe38a',
      size: 0.14,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    root.add(motes);

    const rainCount = 260;
    const rainPos = new Float32Array(rainCount * 6);
    const rainSeeds = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      rainSeeds[i * 4] = (rng() - 0.5) * 14;
      rainSeeds[i * 4 + 1] = rng() * 9.5;
      rainSeeds[i * 4 + 2] = (rng() - 0.5) * 14;
      rainSeeds[i * 4 + 3] = 7.8 + rng() * 3.2;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: '#b8d7f5', transparent: true, opacity: 0, depthWrite: false });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    scene.add(rainLines);

    // -----------------------------------------------------------------------
    // Animation loop
    // -----------------------------------------------------------------------
    const bgTarget = new THREE.Color('#eef1f6');
    const bgCurr = new THREE.Color('#eef1f6');
    let simTime = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const { playing: isPlaying, speed: curSpeed, skyMode: curSky, weather: curWeather, stageTheme: curStage } =
        propsRef.current;
      const isNight = curSky === 'night';
      const isRain = curWeather === 'rain';
      const isDark = curStage === 'dark';

      if (isPlaying) simTime += dt * curSpeed;

      if (resetGoalRef.current > 0) {
        camera.position.lerp(defaultCamPos, 0.08);
        controls.target.lerp(defaultTarget, 0.08);
        if (camera.position.distanceTo(defaultCamPos) < 0.03) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultTarget);
          resetGoalRef.current = 0;
        }
      }
      controls.update();

      if (isDark) {
        bgTarget.set(isNight ? '#070b15' : isRain ? '#131926' : '#0f172a');
      } else {
        bgTarget.set(isNight ? '#1c2235' : isRain ? '#c6cfd9' : '#eef1f6');
      }
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgCurr);
        scene.fog.density += ((isRain ? 0.024 : isNight ? 0.018 : 0.012) - scene.fog.density) * 0.06;
      }

      sunLight.intensity += ((isNight ? 0.52 : isRain ? 1.15 : 2.55) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.4 : isRain ? 0.72 : 0.95) - hemiLight.intensity) * 0.06;
      lanternGlowMat.emissiveIntensity += ((isNight ? 2.4 : isRain ? 1.2 : 0.55) - lanternGlowMat.emissiveIntensity) * 0.08;

      const flicker = 1 + Math.sin(simTime * 7.2) * 0.14 + Math.sin(simTime * 12.1) * 0.08;
      fireLight.intensity += ((isNight ? 3.8 : isRain ? 1.8 : 1.0) * flicker - fireLight.intensity) * 0.12;
      tentLight.intensity += ((isNight ? 2.6 : isRain ? 1.2 : 0.4) * flicker - tentLight.intensity) * 0.08;
      oasisLanternLight.intensity += ((isNight ? 2.1 : isRain ? 0.9 : 0.25) - oasisLanternLight.intensity) * 0.08;

      // Campfire flames flicker
      flameOuter.scale.set(1, 0.9 + Math.sin(simTime * 11) * 0.18, 1);
      flameInner.scale.set(1, 0.85 + Math.cos(simTime * 14) * 0.22, 1);
      flameOuter.rotation.y = simTime * 1.4;

      // Pool gentle ripples
      const wA = waterGeo.attributes.position as THREE.BufferAttribute;
      const amp = isRain ? 0.022 : 0.01;
      for (let i = 0; i < wA.count; i++) {
        wA.setY(i, wBase[i] + Math.sin(wA.getX(i) * 2.2 + simTime * 2.0) * Math.cos(wA.getZ(i) * 2.0 - simTime * 1.5) * amp);
      }
      wA.needsUpdate = true;

      // Palm fronds breeze sway
      const breeze = isRain ? 1.8 : 1.0;
      for (const sf of swayingFronds) {
        sf.obj.rotation.z = Math.sin(simTime * 1.15 + sf.phase) * 0.045 * breeze;
        sf.obj.rotation.x = Math.cos(simTime * 0.88 + sf.phase) * 0.03 * breeze;
      }

      // Camel gentle idle nod
      headPivot.rotation.x = Math.sin(simTime * 1.1) * 0.11;
      headPivot.rotation.y = Math.sin(simTime * 0.65) * 0.18;

      // Drifting golden motes (brighter at night)
      moteMat.opacity += ((isNight ? 0.88 : 0.25) - moteMat.opacity) * 0.06;
      const mA = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < starCount; i++) {
        const b = starBase[i];
        mA.setXYZ(
          i,
          b.x + Math.sin(simTime * 0.65 + b.phase) * 0.35,
          b.y + Math.sin(simTime * 0.95 + b.phase * 1.5) * 0.22,
          b.z + Math.cos(simTime * 0.58 + b.phase) * 0.35,
        );
      }
      mA.needsUpdate = true;

      // Rain streaks
      rainLines.visible = isRain || rainMat.opacity > 0.01;
      rainMat.opacity += ((isRain ? 0.48 : 0) - rainMat.opacity) * 0.08;
      if (rainLines.visible) {
        const rA = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          const rx = rainSeeds[i * 4];
          const baseY = rainSeeds[i * 4 + 1];
          const rz = rainSeeds[i * 4 + 2];
          const spd = rainSeeds[i * 4 + 3];
          const y = ((baseY - simTime * spd) % 9.5 + 9.5) % 9.5 - 1.2;
          const idx = i * 6;
          rA.array[idx] = rx;
          rA.array[idx + 1] = y;
          rA.array[idx + 2] = rz;
          rA.array[idx + 3] = rx - 0.12;
          rA.array[idx + 4] = y + 0.56;
          rA.array[idx + 5] = rz + 0.06;
        }
        rA.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 1);
        const h = Math.max(entry.contentRect.height, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelReset);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div
        className={`flex h-full w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-6 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 ${className}`}
      >
        <div>
          <p className="font-medium">Unable to initialize 3D preview</p>
          <p className="mt-1 text-xs opacity-80">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden select-none ${className}`}
      aria-label="Interactive low-poly Desert Oasis Camp diorama"
    />
  );
}

export default DesertOasisCamp;
