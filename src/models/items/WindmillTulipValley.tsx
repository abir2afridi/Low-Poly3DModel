import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface WindmillTulipValleyProps {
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

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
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

// ---------------------------------------------------------------------------
// Diorama dimensions, island outline & river
// ---------------------------------------------------------------------------
const ISLAND_R = 5.62; // apothem of the octagonal slab
const WATER_Y = -0.17;
const ANGULAR_SEGMENTS = 48;
const SOIL1_Y = -0.55;
const SOIL2_Y = -0.95;
const ROCK1_Y = -1.66;
const BOTTOM_Y = -2.08;

function islandRadius(theta: number): number {
  const sector = Math.PI / 4;
  const delta = theta - Math.round(theta / sector) * sector;
  const base = ISLAND_R / Math.cos(delta);
  return base * (1 + 0.014 * Math.sin(3 * theta + 0.8) + 0.012 * Math.sin(5 * theta + 2.1));
}

// River centerline: [x, z, halfWidth] from the back-right basin, under the
// footbridge, down to the wedge-shaped pond at the front-left rim.
const RIVER_CTRL: Array<[number, number, number]> = [
  [4.5, -4.45, 0.8],
  [3.95, -3.35, 0.88],
  [3.15, -2.4, 1.02],
  [2.75, -1.5, 1.05],
  [2.4, -0.7, 0.98],
  [2.2, -0.05, 0.7],
  [1.75, 0.45, 0.58],
  [0.95, 0.88, 0.62],
  [0.15, 1.5, 0.8],
  [-0.55, 2.2, 0.95],
  [-1.3, 2.85, 1.15],
  [-2.05, 3.45, 1.25],
  [-2.7, 3.98, 1.05],
  [-3.15, 4.42, 0.78],
];

interface RiverSample {
  x: number;
  z: number;
  hw: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
}

let riverCache: RiverSample[] | null = null;

function getRiverSamples(): RiverSample[] {
  if (riverCache) return riverCache;
  const curve = new THREE.CatmullRomCurve3(
    RIVER_CTRL.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.5,
  );
  const n = 110;
  const pts = curve.getPoints(n - 1);
  const m = RIVER_CTRL.length - 1;
  const samples: RiverSample[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const fi = t * m;
    const i0 = Math.min(m - 1, Math.floor(fi));
    const fr = fi - i0;
    const hw = RIVER_CTRL[i0][2] * (1 - fr) + RIVER_CTRL[i0 + 1][2] * fr;
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    samples.push({ x: pts[i].x, z: pts[i].z, hw, tx, tz, nx: tz, nz: -tx });
  }
  riverCache = samples;
  return samples;
}

function riverSigned(x: number, z: number): number {
  const s = getRiverSamples();
  let best = 1e9;
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[i];
    const b = s[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const l2 = abx * abx + abz * abz || 1e-6;
    let t = ((x - a.x) * abx + (z - a.z) * abz) / l2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const d = Math.hypot(x - px, z - pz);
    const hw = a.hw + (b.hw - a.hw) * t;
    const val = d - hw;
    if (val < best) best = val;
  }
  return best;
}

function groundY(x: number, z: number): number {
  const s = riverSigned(x, z);
  const base = 0.14 + 0.03 * Math.sin(x * 0.75 + 0.8) + 0.025 * Math.cos(z * 0.62 - 0.4);
  const carve = 1 - smoothstep(-0.32, 0.06, s);
  return base * (1 - carve * 0.9) - carve * 0.55;
}

function boundaryTopY(theta: number): number {
  const r = islandRadius(theta);
  const x = Math.cos(theta) * r;
  const z = Math.sin(theta) * r;
  return Math.max(groundY(x, z), WATER_Y - 0.04);
}

const C = {
  grassLight: new THREE.Color('#9cba65'),
  grassMid: new THREE.Color('#86ac57'),
  grassDark: new THREE.Color('#6b9145'),
  grassLip: new THREE.Color('#7da651'),
  grassWarm: new THREE.Color('#b6be66'),
  soilTop: new THREE.Color('#87603f'),
  soilMid: new THREE.Color('#5f422f'),
  soilDeep: new THREE.Color('#4f382a'),
  rockLight: new THREE.Color('#737a83'),
  rockMid: new THREE.Color('#5a6069'),
  rockDark: new THREE.Color('#474d56'),
  rockDeep: new THREE.Color('#363c44'),
  pebble: new THREE.Color('#b08a62'),
  waterDeep: new THREE.Color('#33777c'),
  waterMid: new THREE.Color('#4a9094'),
  waterLight: new THREE.Color('#63a2a6'),
  foam: new THREE.Color('#c6e4e3'),
  bank: new THREE.Color('#a98a68'),
  bankLight: new THREE.Color('#bd9d7c'),
  riverBed: new THREE.Color('#3f8186'),
  cream: new THREE.Color('#efe2c4'),
  creamShade: new THREE.Color('#d3c0a0'),
  brick: new THREE.Color('#d9c6a2'),
  terra: new THREE.Color('#c2523c'),
  terraDark: new THREE.Color('#a53e2e'),
  terraLight: new THREE.Color('#d0664e'),
  roofRed: new THREE.Color('#b04a3a'),
  roofDark: new THREE.Color('#92392e'),
  roofLight: new THREE.Color('#c65b45'),
  stone: new THREE.Color('#9aa0a8'),
  stoneLight: new THREE.Color('#b3b9c0'),
  stoneDark: new THREE.Color('#80878f'),
  wood: new THREE.Color('#b1885c'),
  woodLight: new THREE.Color('#c49a6c'),
  woodMid: new THREE.Color('#9c7549'),
  woodDark: new THREE.Color('#7a5a38'),
  trunk: new THREE.Color('#7b5330'),
  leafLight: new THREE.Color('#98b866'),
  leafMid: new THREE.Color('#7fa24f'),
  leafDark: new THREE.Color('#627f3a'),
  fenceWhite: new THREE.Color('#f4f2ec'),
  tulipRed: ['#d94c45', '#e25a50', '#c9423c'],
  tulipYellow: ['#efc043', '#f4cb5a', '#e4b437'],
  tulipPink: ['#e88ba6', '#f098b2', '#de7d99'],
  tulipPurple: ['#996cc7', '#a67bd2', '#8c5fbb'],
  stem: '#4f8a3f',
  leaf: '#5f9a48',
  rockTan: new THREE.Color('#b7a488'),
  rockTanDark: new THREE.Color('#97866c'),
};

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.015, (seed - 0.5) * amount * 0.25, (seed - 0.5) * amount);
  return c;
}

function mixC(a: THREE.Color, b: THREE.Color, t: number): THREE.Color {
  return a.clone().lerp(b, clamp01(t));
}

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------
function createShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  g.addColorStop(0, 'rgba(48, 62, 86, 0.72)');
  g.addColorStop(0.52, 'rgba(48, 62, 86, 0.4)');
  g.addColorStop(1, 'rgba(48, 62, 86, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 226, 170, 0.9)');
  g.addColorStop(0.38, 'rgba(255, 200, 120, 0.42)');
  g.addColorStop(1, 'rgba(255, 180, 100, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function WindmillTulipValley({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: WindmillTulipValleyProps) {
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
    renderer.toneMappingExposure = 0.98;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e6e8ed');
    scene.fog = new THREE.FogExp2('#e6e8ed', 0.0025);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.28;
    roomEnv.dispose();

    // Long lens: keeps the slab's front and back at nearly the same scale,
    // like the reference render.
    const defaultCamPos = new THREE.Vector3(0.0, 23.5, 42.2);
    const defaultTarget = new THREE.Vector3(0.0, 1.22, 0.1);

    const camera = new THREE.PerspectiveCamera(14, width / height, 0.5, 220);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 16;
    controls.maxDistance = 110;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const cancelReset = () => {
      resetGoalRef.current = 0;
    };
    controls.addEventListener('start', cancelReset);

    // -----------------------------------------------------------------------
    // Lights
    // -----------------------------------------------------------------------
    const hemiLight = new THREE.HemisphereLight('#f2f6ff', '#93a67e', 0.84);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff3df', 1.85);
    sunLight.position.set(13.5, 24, -5.2);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 70;
    const ext = 9.8;
    sunLight.shadow.camera.left = -ext;
    sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext;
    sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight('#e6ebff', 0.44);
    fillLight.position.set(-12, 11, 15);
    scene.add(fillLight);

    // -----------------------------------------------------------------------
    // Shared materials & textures
    // -----------------------------------------------------------------------
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, flatShading: true });
    const waterVcMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.0,
      flatShading: true,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: C.fenceWhite, roughness: 0.82, flatShading: true });
    const stemMat = new THREE.MeshStandardMaterial({ color: C.stem, roughness: 0.85, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: C.leaf, roughness: 0.85, flatShading: true });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#ffe9ae',
      emissive: '#ffb040',
      emissiveIntensity: 1.35,
      roughness: 0.4,
      flatShading: true,
    });
    const shadowTex = createShadowTexture();
    const glowTex = createGlowTexture();

    const rng = createRng(73129);
    const root = new THREE.Group();
    scene.add(root);

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------
    const addBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      tone: THREE.Color,
      opts?: { rx?: number; ry?: number; rz?: number; cast?: boolean; receive?: boolean; vary?: number; mat?: THREE.Material },
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      const geo = makeFaceted(g, (px, py, pz) =>
        varyColor(tone, opts?.vary ?? 0.12, hash2D(px * 3.1 + x * 1.3 + py * 2.7, pz * 2.9 + y * 1.7 + z * 1.1)),
      );
      const m = new THREE.Mesh(geo, opts?.mat ?? vcMat);
      m.position.set(x, y, z);
      if (opts?.rx) m.rotation.x = opts.rx;
      if (opts?.ry) m.rotation.y = opts.ry;
      if (opts?.rz) m.rotation.z = opts.rz;
      m.castShadow = opts?.cast ?? true;
      m.receiveShadow = opts?.receive ?? true;
      parent.add(m);
      return m;
    };

    const addCyl = (
      parent: THREE.Object3D,
      rTop: number,
      rBottom: number,
      h: number,
      seg: number,
      x: number,
      y: number,
      z: number,
      tone: THREE.Color,
      opts?: { ry?: number; rx?: number; rz?: number; vary?: number; colorFn?: (cx: number, cy: number, cz: number, ny: number) => THREE.Color },
    ) => {
      const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1);
      const geo = makeFaceted(
        g,
        opts?.colorFn ??
          ((px, py, pz) => varyColor(tone, opts?.vary ?? 0.12, hash2D(px * 4.1 + x * 1.7, pz * 4.3 + y * 2.1 + py * 1.3))),
      );
      const m = new THREE.Mesh(geo, vcMat);
      m.position.set(x, y, z);
      if (opts?.ry) m.rotation.y = opts.ry;
      if (opts?.rx) m.rotation.x = opts.rx;
      if (opts?.rz) m.rotation.z = opts.rz;
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // -----------------------------------------------------------------------
    // 1. Island top surface (grass, tan river banks, carved riverbed)
    // -----------------------------------------------------------------------
    const N = ANGULAR_SEGMENTS;
    const ringFracs = [0.16, 0.3, 0.44, 0.57, 0.69, 0.8, 0.89, 0.955, 1.0];
    const topPos: number[] = [];
    const topIdx: number[] = [];
    topPos.push(0, groundY(0, 0), 0);
    const ringStart: number[] = [];
    for (let k = 0; k < ringFracs.length; k++) {
      ringStart.push(topPos.length / 3);
      const f = ringFracs[k];
      for (let i = 0; i < N; i++) {
        const theta = (i / N) * Math.PI * 2;
        const rBase = islandRadius(theta);
        const fUse = f >= 0.999 ? 1 : f * (1 + (hash2D(i * 1.7 + k * 5.3, k * 2.1 + i * 0.3) - 0.5) * 0.05);
        const x = Math.cos(theta) * rBase * fUse;
        const z = Math.sin(theta) * rBase * fUse;
        let y = groundY(x, z);
        if (f < 0.999) y += (hash2D(x * 2.3 + k, z * 2.1 - k) - 0.5) * 0.03 * f;
        topPos.push(x, y, z);
      }
    }
    for (let i = 0; i < N; i++) {
      const a = ringStart[0] + i;
      const b = ringStart[0] + ((i + 1) % N);
      topIdx.push(0, b, a);
    }
    for (let k = 0; k < ringFracs.length - 1; k++) {
      for (let i = 0; i < N; i++) {
        const a = ringStart[k] + i;
        const b = ringStart[k] + ((i + 1) % N);
        const c = ringStart[k + 1] + i;
        const d = ringStart[k + 1] + ((i + 1) % N);
        topIdx.push(a, d, c, a, b, d);
      }
    }
    const topRaw = new THREE.BufferGeometry();
    topRaw.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
    topRaw.setIndex(topIdx);
    const LAMP_X = 0.42;
    const LAMP_Z = -1.77;
    const topGeo = makeFaceted(topRaw, (cx, cy, cz, ny) => {
      const j = hash2D(cx * 2.1 + 0.7, cz * 2.3 - 0.4);
      const s = riverSigned(cx, cz);
      if (s < 0.02) return varyColor(mixC(C.riverBed, C.waterDeep, 0.45 + (j - 0.5) * 0.3), 0.07, j);
      if (s < 0.18) {
        const t = smoothstep(0.02, 0.18, s);
        return varyColor(mixC(C.bank, C.bankLight, 0.35 + (j - 0.5) * 0.6 + t * 0.25), 0.07, j);
      }
      const n = 0.5 + 0.5 * Math.sin(cx * 0.72 + 0.9) * Math.cos(cz * 0.58 - 0.35);
      let base = mixC(C.grassMid, C.grassLight, clamp01(n * 0.7 + (j - 0.5) * 0.55));
      if (j < 0.2) base = mixC(base, C.grassDark, 0.55);
      if (ny < 0.9) base = mixC(base, C.grassDark, (0.9 - ny) * 0.9);
      const dl = Math.hypot(cx - LAMP_X, cz - LAMP_Z);
      const warm = Math.pow(clamp01(1 - dl / 1.6), 1.7) * 0.52;
      if (warm > 0.01) base = mixC(base, C.grassWarm, warm);
      return varyColor(base, 0.05, j);
    });
    const topMesh = new THREE.Mesh(topGeo, vcMat);
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    root.add(topMesh);

    // -----------------------------------------------------------------------
    // 2. Layered soil & rock cutaway
    // -----------------------------------------------------------------------
    const buildBand = (
      rows: Array<{ y: (x: number, z: number, theta: number) => number; f: number; jit: number }>,
      colorFn: (cx: number, cy: number, cz: number) => THREE.Color,
    ) => {
      const pos: number[] = [];
      const idx: number[] = [];
      const rowLen = N + 1;
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        for (let i = 0; i <= N; i++) {
          const theta = (i / N) * Math.PI * 2;
          const ii = i % N;
          const rBase = islandRadius(theta);
          const jit = 1 + (hash2D(ii * 2.3 + r * 7.7, r * 3.1 + ii * 0.11) - 0.5) * row.jit;
          const x = Math.cos(theta) * rBase * row.f * jit;
          const z = Math.sin(theta) * rBase * row.f * jit;
          pos.push(x, row.y(x, z, theta), z);
        }
      }
      for (let r = 0; r < rows.length - 1; r++) {
        for (let i = 0; i < N; i++) {
          const a = r * rowLen + i;
          const b = a + 1;
          const c = (r + 1) * rowLen + i;
          const d = c + 1;
          idx.push(a, b, d, a, d, c);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      const geo = makeFaceted(g, (cx, cy, cz) => colorFn(cx, cy, cz));
      const m = new THREE.Mesh(geo, vcMat);
      m.receiveShadow = true;
      root.add(m);
      return m;
    };

    // grass lip
    buildBand(
      [
        { y: (_x, _z, th) => boundaryTopY(th), f: 1.0, jit: 0.0 },
        { y: (_x, _z, th) => Math.max(boundaryTopY(th) - 0.11, -0.2), f: 1.004, jit: 0.012 },
      ],
      (cx, cy, cz) => varyColor(cy > -0.02 ? C.grassLip : C.grassDark, 0.07, hash2D(cx * 2.7 + cy * 1.3, cz * 2.9)),
    );
    // upper soil
    buildBand(
      [
        { y: (_x, _z, th) => Math.max(boundaryTopY(th) - 0.11, -0.2), f: 1.004, jit: 0.012 },
        { y: () => SOIL1_Y, f: 1.012, jit: 0.02 },
      ],
      (cx, cy, cz) => {
        const j = hash2D(cx * 2.1 + cy * 1.7, cz * 2.4 - cy * 0.9);
        const t = clamp01((cy - SOIL1_Y) / 0.48);
        return varyColor(mixC(C.soilMid, C.soilTop, clamp01(t * 0.95 + (j - 0.5) * 0.35)), 0.08, j);
      },
    );
    // lower soil
    buildBand(
      [
        { y: () => SOIL1_Y, f: 1.012, jit: 0.02 },
        { y: () => SOIL2_Y, f: 1.02, jit: 0.03 },
      ],
      (cx, cy, cz) => {
        const j = hash2D(cx * 1.9 + cy * 1.3, cz * 2.2 + cy * 0.7);
        const t = clamp01((cy - SOIL2_Y) / (SOIL1_Y - SOIL2_Y));
        return varyColor(mixC(C.soilDeep, C.soilMid, clamp01(t * 0.9 + (j - 0.5) * 0.3)), 0.08, j);
      },
    );
    // rock band
    buildBand(
      [
        { y: () => SOIL2_Y, f: 1.02, jit: 0.03 },
        { y: () => -1.26, f: 1.036, jit: 0.04 },
        { y: () => ROCK1_Y, f: 1.005, jit: 0.035 },
      ],
      (cx, cy, cz) => {
        const j = hash2D(cx * 2.3 + cy * 1.9, cz * 2.5 - cy * 0.8);
        const t = clamp01((cy - ROCK1_Y) / (SOIL2_Y - ROCK1_Y));
        const base = t > 0.5 ? mixC(C.rockMid, C.rockLight, (t - 0.5) / 0.5) : mixC(C.rockDark, C.rockMid, t / 0.5);
        return varyColor(base, 0.08, j);
      },
    );
    // bottom rock
    buildBand(
      [
        { y: () => ROCK1_Y, f: 1.005, jit: 0.035 },
        { y: () => BOTTOM_Y, f: 0.975, jit: 0.03 },
      ],
      (cx, cy, cz) => {
        const j = hash2D(cx * 2.1 + cy * 1.3, cz * 2.3);
        const t = clamp01((cy - BOTTOM_Y) / (ROCK1_Y - BOTTOM_Y));
        return varyColor(mixC(C.rockDeep, C.rockMid, t * 0.55), 0.08, j);
      },
    );
    // bottom cap
    {
      const pos: number[] = [0, BOTTOM_Y, 0];
      for (let i = 0; i < N; i++) {
        const theta = (i / N) * Math.PI * 2;
        const r = islandRadius(theta) * 0.975;
        pos.push(Math.cos(theta) * r, BOTTOM_Y, Math.sin(theta) * r);
      }
      const idx: number[] = [];
      for (let i = 0; i < N; i++) idx.push(0, 1 + i, 1 + ((i + 1) % N));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      const geo = makeFaceted(g, (cx, cy, cz) => varyColor(C.rockDeep, 0.07, hash2D(cx * 2.3, cz * 2.1)));
      root.add(new THREE.Mesh(geo, vcMat));
    }

    // Soil pebbles embedded in the earth bands
    for (let i = 0; i < 22; i++) {
      const theta = -0.55 + (i / 21) * (Math.PI + 1.0) + (hash2D(i * 3.1, 5.7) - 0.5) * 0.12;
      const r = islandRadius(theta) * 1.02;
      const y = -0.3 - hash2D(i * 5.3, 2.9) * 0.62;
      const s = 0.05 + hash2D(i * 2.7, 8.1) * 0.04;
      const geo = makeFaceted(new THREE.IcosahedronGeometry(1, 0), (px, py, pz) =>
        varyColor(py > 0 ? C.pebble : new THREE.Color('#9c7a55'), 0.08, hash2D(px * 3 + i, pz * 3)),
      );
      const m = new THREE.Mesh(geo, vcMat);
      m.scale.set(s * 1.35, s * 0.85, s * 0.8);
      m.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
      m.rotation.y = -theta;
      root.add(m);
    }

    // Contact shadow
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(18.5, 15.5),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 1.0 }),
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(-1.3, BOTTOM_Y - 0.05, 1.2);
    root.add(shadowMesh);

    // -----------------------------------------------------------------------
    // 3. Faceted river water ribbon
    // -----------------------------------------------------------------------
    {
      const samples = getRiverSamples();
      const step = 2;
      const cols = [-1, -0.56, 0, 0.56, 1];
      const pos: number[] = [];
      const idx: number[] = [];
      const rowCount = Math.floor((samples.length - 1) / step) + 1;
      for (let r = 0; r < rowCount; r++) {
        const sm = samples[Math.min(samples.length - 1, r * step)];
        for (let c = 0; c < cols.length; c++) {
          const frac = cols[c];
          const jit = 1 + (hash2D(r * 1.9 + c * 4.3, c * 2.7 + r * 0.3) - 0.5) * 0.05;
          const lat = frac * sm.hw * 1.03 * jit;
          let x = sm.x + sm.nx * lat;
          let z = sm.z + sm.nz * lat;
          const rr = Math.hypot(x, z);
          const maxR = islandRadius(Math.atan2(z, x)) - 0.012;
          if (rr > maxR) {
            x *= maxR / rr;
            z *= maxR / rr;
          }
          const y = WATER_Y + (Math.abs(frac) < 0.9 ? (hash2D(x * 2.7 + r, z * 2.9 + c) - 0.5) * 0.012 : 0);
          pos.push(x, y, z);
        }
      }
      for (let r = 0; r < rowCount - 1; r++) {
        for (let c = 0; c < cols.length - 1; c++) {
          const a = r * cols.length + c;
          const b = a + 1;
          const cc = (r + 1) * cols.length + c;
          const d = cc + 1;
          idx.push(a, cc, d, a, d, b);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      const geo = makeFaceted(g, (cx, cy, cz) => {
        const j = hash2D(cx * 2.5 + 0.3, cz * 2.7 - 0.6);
        const s = riverSigned(cx, cz);
        if (s > -0.05 && j > 0.62) return varyColor(mixC(C.foam, C.waterLight, 0.2 + j * 0.4), 0.05, j);
        let base = mixC(C.waterMid, C.waterDeep, clamp01(-s * 0.5 + (j - 0.5) * 0.6));
        if (j > 0.72) base = mixC(base, C.waterLight, 0.5);
        if (j < 0.2) base = mixC(base, C.waterDeep, 0.45);
        return varyColor(base, 0.07, j);
      });
      const waterMesh = new THREE.Mesh(geo, waterVcMat);
      waterMesh.receiveShadow = true;
      root.add(waterMesh);
    }

    // -----------------------------------------------------------------------
    // 4. Windmill with rotating lattice blades
    // -----------------------------------------------------------------------
    const MILL_X = -1.75;
    const MILL_Z = -3.7;
    const mill = new THREE.Group();
    mill.position.set(MILL_X, groundY(MILL_X, MILL_Z) + 0.03, MILL_Z);
    mill.rotation.y = 0.12;
    root.add(mill);

    const oct = Math.PI / 8;
    const H_BASE = 0.44;
    const H_SKIRT = 0.24;
    const H_TOWER = 2.44;
    const H_BAND = 0.16;
    const Y_SKIRT0 = H_BASE;
    const Y_TOWER0 = H_BASE + H_SKIRT;
    const Y_TOWER1 = Y_TOWER0 + H_TOWER;
    const Y_BAND1 = Y_TOWER1 + H_BAND;
    const R_BASE_B = 1.38;
    const R_BASE_T = 1.28;
    const R_SKIRT_B = 1.31;
    const R_SKIRT_T = 1.18;
    const R_TOWER_B = 1.18;
    const R_TOWER_T = 0.86;
    const R_BAND_T = 0.93;
    const towerR = (y: number) => R_TOWER_B + (R_TOWER_T - R_TOWER_B) * clamp01((y - Y_TOWER0) / H_TOWER);

    // Stone base
    addCyl(mill, R_BASE_T, R_BASE_B, H_BASE, 8, 0, H_BASE / 2, 0, C.stone, {
      ry: oct,
      colorFn: (px, py, pz, ny) => {
        const j = hash2D(px * 2.3 + py * 1.7, pz * 2.7 - py * 0.9);
        const base = ny > 0.4 ? C.stoneLight : j > 0.62 ? C.stoneLight : j > 0.3 ? C.stone : C.stoneDark;
        return varyColor(base, 0.1, j);
      },
    });
    // Protruding stone blocks on the base
    for (let i = 0; i < 22; i++) {
      const ang = -2.05 + (i % 11) * 0.37 + (hash2D(i * 3.7, 1.3) - 0.5) * 0.07;
      const row = Math.floor(i / 11);
      const y = 0.14 + row * 0.18 + (hash2D(i * 1.9, 4.1) - 0.5) * 0.03;
      const t = clamp01(y / H_BASE);
      const rad = (R_BASE_B + (R_BASE_T - R_BASE_B) * t) * 0.965;
      const j = hash2D(i * 2.3, 6.1);
      const tone = j > 0.55 ? C.stoneLight : j > 0.25 ? C.stone : C.stoneDark;
      addBox(mill, 0.28, 0.11, 0.06, Math.sin(ang) * rad, y, Math.cos(ang) * rad, tone, { ry: ang, vary: 0.09, cast: false });
    }

    // Red skirt band above the stone base
    addCyl(mill, R_SKIRT_T, R_SKIRT_B, H_SKIRT, 8, 0, Y_SKIRT0 + H_SKIRT / 2, 0, C.terra, {
      ry: oct,
      colorFn: (px, py, pz, ny) => {
        const j = hash2D(px * 2.1 + py * 1.3, pz * 2.5);
        const base = j > 0.6 ? C.terraLight : j > 0.3 ? C.terra : C.terraDark;
        return varyColor(ny > 0.3 ? mixC(base, C.terraLight, 0.35) : base, 0.09, j);
      },
    });

    // Cream plaster tower
    addCyl(mill, R_TOWER_T, R_TOWER_B, H_TOWER, 8, 0, Y_TOWER0 + H_TOWER / 2, 0, C.cream, {
      ry: oct,
      colorFn: (px, py, pz, ny) => {
        const j = hash2D(px * 1.9 + py * 1.1, pz * 2.3 - py * 0.7);
        const light = clamp01(0.35 + (ny - 0.2) * 0.6 + (j - 0.5) * 0.7);
        const base = mixC(C.creamShade, C.cream, light);
        if (ny < 0.05) return varyColor(mixC(base, C.creamShade, 0.35), 0.06, j);
        return varyColor(base, 0.05, j);
      },
    });

    // Brick patches on the plaster
    {
      const patches: Array<[number, number, number, number]> = [
        [0.35, 1.02, 0.2, 0.1],
        [0.42, 1.32, 0.16, 0.085],
        [-0.42, 1.16, 0.18, 0.09],
        [0.2, 1.62, 0.2, 0.09],
        [0.48, 1.86, 0.15, 0.08],
        [-0.36, 1.96, 0.17, 0.085],
        [0.12, 2.36, 0.18, 0.085],
        [0.4, 2.58, 0.16, 0.08],
        [-0.46, 2.5, 0.14, 0.075],
        [-0.2, 1.42, 0.14, 0.075],
      ];
      for (let i = 0; i < patches.length; i++) {
        const [lx, y, w, h] = patches[i];
        const r = towerR(y);
        const ang = Math.atan2(lx, 1);
        const rad = r * 0.93;
        addBox(mill, w, h, 0.035, Math.sin(ang) * rad, y, Math.cos(ang) * rad, C.brick, {
          ry: ang,
          vary: 0.06,
          cast: false,
        });
      }
    }

    // Red band under the cap
    addCyl(mill, R_BAND_T, R_TOWER_T + 0.03, H_BAND, 8, 0, Y_TOWER1 + H_BAND / 2, 0, C.terra, {
      ry: oct,
      colorFn: (px, py, pz, ny) => varyColor(ny > 0.3 ? C.terraLight : hash2D(px * 2, pz * 2) > 0.5 ? C.terra : C.terraDark, 0.09, hash2D(px * 2.3, pz * 2.1)),
    });

    // Tiered red shingle dome
    {
      const tiers: Array<[number, number, number, number]> = [
        [0.0, 1.16, 1.08, 0.18],
        [0.18, 1.12, 1.0, 0.22],
        [0.4, 1.04, 0.86, 0.24],
        [0.64, 0.9, 0.68, 0.24],
        [0.88, 0.72, 0.46, 0.22],
        [1.1, 0.5, 0.22, 0.18],
        [1.28, 0.26, 0.04, 0.14],
      ];
      for (let t = 0; t < tiers.length; t++) {
        const [dy, rB, rT, h] = tiers[t];
        addCyl(mill, rT, rB, h, 8, 0, Y_BAND1 + dy + h / 2, 0, C.roofRed, {
          ry: oct,
          colorFn: (px, py, pz, ny) => {
            const j = hash2D(px * 2.1 + py * 3.7 + t * 1.9, pz * 2.3 + py * 1.3);
            const rowBase = t === 0 ? mixC(C.roofRed, C.roofDark, 0.45) : t === 2 || t === 4 ? mixC(C.roofRed, C.roofLight, 0.3) : C.roofRed;
            let base = j > 0.62 ? mixC(rowBase, C.roofLight, 0.55) : j > 0.32 ? rowBase : mixC(rowBase, C.roofDark, 0.6);
            if (ny > 0.5) base = mixC(base, C.roofLight, 0.4);
            return varyColor(base, 0.07, j);
          },
        });
      }
    }

    // Door with red gabled frame on the front-right face
    {
      const face = Math.PI / 4;
      const dg = new THREE.Group();
      dg.position.set(Math.sin(face) * R_TOWER_B * 0.924, Y_TOWER0, Math.cos(face) * R_TOWER_B * 0.924);
      dg.rotation.y = face;
      mill.add(dg);
      const doorH = 1.04;
      for (let i = 0; i < 3; i++) {
        const tone = i % 2 === 0 ? C.woodLight : C.wood;
        addBox(dg, 0.18, doorH, 0.05, -0.19 + i * 0.19, 0.34, 0, tone, { vary: 0.1 });
      }
      addBox(dg, 0.08, 1.1, 0.12, -0.335, 0.38, 0.02, C.terra, { vary: 0.09 });
      addBox(dg, 0.08, 1.1, 0.12, 0.335, 0.38, 0.02, C.terra, { vary: 0.09 });
      addBox(dg, 0.46, 0.08, 0.13, -0.17, 1.02, 0.02, C.terra, { rz: 0.8, vary: 0.09 });
      addBox(dg, 0.46, 0.08, 0.13, 0.17, 1.02, 0.02, C.terra, { rz: -0.8, vary: 0.09 });
      addBox(dg, 0.075, 0.035, 0.07, 0.17, 0.42, 0.045, new THREE.Color('#d9a441'), { vary: 0.05 });
      // stone step
      addBox(dg, 0.82, 0.16, 0.36, 0, -0.31, 0.3, C.stoneLight, { vary: 0.08 });
    }

    // Glowing window with red pointed frame on the front face
    {
      const wy = 2.12;
      const wg = new THREE.Group();
      wg.position.set(-0.06, wy, towerR(wy) * 0.924 + 0.02);
      mill.add(wg);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.05), glowMat);
      wg.add(pane);
      addBox(wg, 0.065, 0.6, 0.1, -0.225, 0.02, 0.02, C.terra, { vary: 0.09 });
      addBox(wg, 0.065, 0.6, 0.1, 0.225, 0.02, 0.02, C.terra, { vary: 0.09 });
      addBox(wg, 0.34, 0.065, 0.1, -0.12, 0.35, 0.02, C.terra, { rz: 0.78, vary: 0.09 });
      addBox(wg, 0.34, 0.065, 0.1, 0.12, 0.35, 0.02, C.terra, { rz: -0.78, vary: 0.09 });
      addBox(wg, 0.56, 0.075, 0.14, 0, -0.29, 0.03, C.terra, { vary: 0.09 });
      addBox(wg, 0.04, 0.48, 0.06, 0, 0, 0.02, C.woodDark, { vary: 0.05 });
      addBox(wg, 0.38, 0.04, 0.06, 0, 0.02, 0.02, C.woodDark, { vary: 0.05 });
    }
    const millLight = new THREE.PointLight('#ffc070', 0.85, 4.8, 1.9);
    millLight.position.set(0.35, 1.9, 2.15);
    mill.add(millLight);

    // Hub + 4 lattice blades
    const hubY = 3.68;
    const hubPivot = new THREE.Group();
    hubPivot.position.set(0.12, hubY, 1.34);
    mill.add(hubPivot);
    const hubCyl = addCyl(hubPivot, 0.18, 0.2, 0.36, 8, 0, 0, 0.0, C.wood, { rx: Math.PI / 2, vary: 0.1 });
    hubCyl.castShadow = true;
    addCyl(hubPivot, 0.12, 0.13, 0.09, 8, 0, 0, 0.23, C.woodLight, { rx: Math.PI / 2, vary: 0.08 });
    addCyl(hubPivot, 0.055, 0.06, 0.07, 6, 0, 0, 0.3, C.woodDark, { rx: Math.PI / 2, vary: 0.06 });

    const bladeBaseAngle = 0.58;
    const bladeLen = 2.8;
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = bladeBaseAngle + (i * Math.PI) / 2;
      hubPivot.add(arm);
      const spar = addBox(arm, 0.085, bladeLen + 0.16, 0.07, 0, (bladeLen + 0.16) / 2 - 0.08, 0, C.wood, { vary: 0.11 });
      spar.castShadow = true;
      const y0 = 0.48;
      const y1 = 2.75;
      const panelLen = y1 - y0;
      const panelMid = (y0 + y1) / 2;
      const xIn = 0.05;
      const xMid = 0.27;
      const xOut = 0.48;
      addBox(arm, 0.04, panelLen, 0.05, xMid, panelMid, 0, C.woodLight, { vary: 0.09 });
      addBox(arm, 0.04, panelLen, 0.05, xOut, panelMid, 0, C.woodLight, { vary: 0.09 });
      addBox(arm, xOut - xIn + 0.02, 0.05, 0.055, (xIn + xOut) / 2, y0, 0, C.woodLight, { vary: 0.09 });
      addBox(arm, xOut - xIn + 0.02, 0.05, 0.055, (xIn + xOut) / 2, y1, 0, C.woodLight, { vary: 0.09 });
      const bars = 8;
      for (let b = 1; b <= bars; b++) {
        const by = y0 + (panelLen * b) / (bars + 1);
        addBox(arm, xOut - xIn, 0.035, 0.042, (xIn + xOut) / 2, by, 0, C.woodLight, { vary: 0.09 });
      }
    }

    // -----------------------------------------------------------------------
    // 5. Tulip field with white picket fence
    // -----------------------------------------------------------------------
    const FA = { x: -5.25, z: 1.28 };
    const FU = { x: 0.652, z: -0.758 };
    const FV = { x: 0.758, z: 0.652 };
    const fieldAt = (s: number, t: number) => ({ x: FA.x + FU.x * s + FV.x * t, z: FA.z + FU.z * s + FV.z * t });
    const bedYaw = Math.atan2(FU.x, FU.z);
    const insideRim = (x: number, z: number, margin: number) => {
      const r = Math.hypot(x, z);
      return r < islandRadius(Math.atan2(z, x)) - margin;
    };

    const tulipGeo = new THREE.DodecahedronGeometry(0.105, 0);
    const stemGeo = new THREE.CylinderGeometry(0.018, 0.024, 0.25, 5);
    const leafGeo = new THREE.BoxGeometry(0.04, 0.2, 0.012);
    const petalMats: Record<string, THREE.MeshStandardMaterial[]> = {};
    const mkPetals = (key: string, hexes: string[]) => {
      petalMats[key] = hexes.map((h) => new THREE.MeshStandardMaterial({ color: h, roughness: 0.62, flatShading: true }));
    };
    mkPetals('red', C.tulipRed);
    mkPetals('yellow', C.tulipYellow);
    mkPetals('pink', C.tulipPink);
    mkPetals('purple', C.tulipPurple);

    const bedCount = 10;
    const colCount = 9;
    for (let i = 0; i < bedCount; i++) {
      const t = -1.2 + i * 0.3;
      let s0 = 0.48;
      let s1 = 4.02;
      while (s0 < 4.0 && !insideRim(fieldAt(s0, t).x, fieldAt(s0, t).z, 0.26)) s0 += 0.04;
      while (s1 > s0 && !insideRim(fieldAt(s1, t).x, fieldAt(s1, t).z, 0.26)) s1 -= 0.04;
      if (s1 - s0 < 0.7) continue;
      const bedMid = fieldAt((s0 + s1) / 2, t);
      const gy = groundY(bedMid.x, bedMid.z);
      addBox(root, 0.21, 0.06, s1 - s0, bedMid.x, gy + 0.02, bedMid.z, new THREE.Color('#5e422c'), {
        ry: bedYaw,
        vary: 0.1,
        cast: false,
      });
      for (let j = 0; j < colCount; j++) {
        const s = 0.54 + j * 0.4;
        if (s < s0 + 0.12 || s > s1 - 0.12) continue;
        const stagger = (j % 2 === 0 ? -1 : 1) * 0.012;
        const p = fieldAt(s, t + stagger);
        const py = groundY(p.x, p.z);
        const key =
          j <= 4
            ? 'red'
            : j <= 5
              ? t < 0.05
                ? 'yellow'
                : 'pink'
              : j <= 6
                ? t < -0.1
                  ? 'yellow'
                  : t > 0.55
                    ? 'purple'
                    : 'pink'
                : t < 0.0
                  ? 'pink'
                  : 'purple';
        const mats = petalMats[key];
        const mat = mats[Math.floor(hash2D(i * 3.7 + j * 1.3, 5.1) * mats.length) % mats.length];

        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.position.set(p.x, py + 0.13, p.z);
        stem.castShadow = true;
        root.add(stem);

        for (let l = 0; l < 2; l++) {
          const leaf = new THREE.Mesh(leafGeo, leafMat);
          const la = l * 2.4 + i + j * 0.7;
          leaf.position.set(p.x + Math.cos(la) * 0.045, py + 0.09, p.z + Math.sin(la) * 0.045);
          leaf.rotation.set(Math.sin(la) * 0.5, la, Math.cos(la) * 0.5);
          root.add(leaf);
        }

        const bloom = new THREE.Mesh(tulipGeo, mat);
        bloom.position.set(p.x, py + 0.31, p.z);
        bloom.scale.set(0.86, 1.2, 0.86);
        bloom.rotation.y = i * 0.9 + j * 0.5;
        bloom.castShadow = true;
        root.add(bloom);
      }
    }

    // White picket fence along the two front edges of the field
    const addFenceRun = (x0: number, z0: number, x1: number, z1: number) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const n = Math.max(1, Math.round(len / 0.195));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = x0 + dx * t;
        const z = z0 + dz * t;
        const gy = groundY(x, z);
        const end = i === 0 || i === n;
        addBox(root, 0.15, end ? 0.46 : 0.42, 0.05, x, gy + (end ? 0.25 : 0.23), z, C.fenceWhite, { ry: yaw, vary: 0.02, mat: whiteMat });
        addCyl(root, 0.006, 0.108, 0.085, 4, x, gy + (end ? 0.505 : 0.465), z, C.fenceWhite, { ry: yaw + Math.PI / 4, vary: 0.02 });
      }
      for (const h of [0.13, 0.3]) {
        const mx = (x0 + x1) / 2;
        const mz = (z0 + z1) / 2;
        const gy = groundY(mx, mz);
        addBox(root, 0.04, 0.045, len, mx, gy + h, mz, C.fenceWhite, { ry: yaw, vary: 0.02, mat: whiteMat, cast: false });
      }
    };
    const FB = fieldAt(0, 1.79);
    const FC = fieldAt(4.35, 1.79);
    addFenceRun(FA.x, FA.z, FB.x, FB.z);
    addFenceRun(FB.x, FB.z, FC.x, FC.z);

    // -----------------------------------------------------------------------
    // 6. Wheelbarrow
    // -----------------------------------------------------------------------
    {
      const g = new THREE.Group();
      const wx = -1.72;
      const wz = -1.28;
      g.position.set(wx, groundY(wx, wz), wz);
      g.rotation.y = 0.8;
      root.add(g);
      // wheel (axis along local x)
      addCyl(g, 0.17, 0.17, 0.08, 10, 0, 0.17, 0.46, C.woodDark, { rz: Math.PI / 2, vary: 0.08 });
      addCyl(g, 0.06, 0.06, 0.1, 6, 0, 0.17, 0.46, C.woodLight, { rz: Math.PI / 2, vary: 0.06 });
      // tray: outer shell + dark inner
      addBox(g, 0.62, 0.22, 0.7, 0, 0.42, -0.02, C.wood, { rx: 0.1, vary: 0.1 });
      addBox(g, 0.5, 0.06, 0.58, 0, 0.52, -0.03, new THREE.Color('#6f4a2b'), { rx: 0.1, vary: 0.07, cast: false });
      addBox(g, 0.68, 0.055, 0.74, 0, 0.52, -0.02, C.woodLight, { rx: 0.1, vary: 0.09 });
      // handles
      addBox(g, 0.05, 0.05, 0.86, -0.24, 0.44, -0.46, C.woodMid, { rx: 0.1, vary: 0.09 });
      addBox(g, 0.05, 0.05, 0.86, 0.24, 0.44, -0.46, C.woodMid, { rx: 0.1, vary: 0.09 });
      // legs
      addBox(g, 0.05, 0.36, 0.05, -0.24, 0.16, -0.3, C.woodDark, { vary: 0.09 });
      addBox(g, 0.05, 0.36, 0.05, 0.24, 0.16, -0.3, C.woodDark, { vary: 0.09 });
      // struts to the axle
      addBox(g, 0.045, 0.045, 0.6, -0.22, 0.27, 0.16, C.woodDark, { rx: -0.38, vary: 0.09 });
      addBox(g, 0.045, 0.045, 0.6, 0.22, 0.27, 0.16, C.woodDark, { rx: -0.38, vary: 0.09 });
    }

    // -----------------------------------------------------------------------
    // 7. Arched wooden footbridge
    // -----------------------------------------------------------------------
    {
      const bridge = new THREE.Group();
      bridge.position.set(0.85, 0.06, 0.68);
      bridge.rotation.y = -0.478;
      root.add(bridge);
      const halfLen = 1.55;
      const halfW = 0.46;
      const arch = (t: number) => 0.14 + 0.36 * Math.sin(Math.PI * clamp01(t));
      const slope = (t: number) => Math.atan((0.36 * Math.PI * Math.cos(Math.PI * clamp01(t))) / (halfLen * 2));

      // deck planks
      const planks = 14;
      for (let i = 0; i < planks; i++) {
        const t = (i + 0.5) / planks;
        const x = (t - 0.5) * halfLen * 2;
        const y = arch(t);
        const tone = i % 2 === 0 ? C.woodLight : C.wood;
        addBox(bridge, 0.2, 0.06, halfW * 2, x, y + 0.02, 0, tone, { rz: -slope(t), vary: 0.11 });
      }
      // side stringers following the arch
      for (const sz of [-halfW + 0.05, halfW - 0.05]) {
        const segs = 4;
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const x0 = (t0 - 0.5) * halfLen * 2;
          const x1 = (t1 - 0.5) * halfLen * 2;
          const y0 = arch(t0);
          const y1 = arch(t1);
          const len = Math.hypot(x1 - x0, y1 - y0) + 0.04;
          const ang = Math.atan2(y1 - y0, x1 - x0);
          addBox(bridge, len, 0.12, 0.07, (x0 + x1) / 2, (y0 + y1) / 2 - 0.06, sz, C.woodDark, { rz: ang, vary: 0.09 });
        }
      }
      // posts, handrails and mid rails
      const postTs = [0.03, 0.35, 0.65, 0.97];
      for (const sz of [-halfW, halfW]) {
        for (const t of postTs) {
          const x = (t - 0.5) * halfLen * 2;
          const y = arch(t);
          addBox(bridge, 0.1, 0.66, 0.1, x, y + 0.31, sz, C.wood, { vary: 0.11 });
          addBox(bridge, 0.13, 0.05, 0.13, x, y + 0.66, sz, C.woodLight, { vary: 0.08 });
        }
        for (let s = 0; s < postTs.length - 1; s++) {
          const t0 = postTs[s];
          const t1 = postTs[s + 1];
          const x0 = (t0 - 0.5) * halfLen * 2;
          const x1 = (t1 - 0.5) * halfLen * 2;
          const y0 = arch(t0);
          const y1 = arch(t1);
          const len = Math.hypot(x1 - x0, y1 - y0) + 0.12;
          const ang = Math.atan2(y1 - y0, x1 - x0);
          addBox(bridge, len, 0.08, 0.07, (x0 + x1) / 2, (y0 + y1) / 2 + 0.56, sz, C.woodLight, { rz: ang, vary: 0.09 });
          addBox(bridge, len, 0.05, 0.05, (x0 + x1) / 2, (y0 + y1) / 2 + 0.3, sz, C.woodMid, { rz: ang, vary: 0.09 });
        }
      }
      // abutments
      for (const sx of [-halfLen - 0.08, halfLen + 0.08]) {
        addBox(bridge, 0.34, 0.3, halfW * 2 + 0.18, sx, 0.02, 0, C.rockTan, { vary: 0.1 });
      }
    }

    // -----------------------------------------------------------------------
    // 8. Garden lamp post beside the bridge
    // -----------------------------------------------------------------------
    const lampY = groundY(LAMP_X, LAMP_Z);
    {
      addCyl(root, 0.1, 0.15, 0.16, 8, LAMP_X, lampY + 0.06, LAMP_Z, C.stoneDark, { vary: 0.09 });
      addCyl(root, 0.045, 0.07, 0.94, 8, LAMP_X, lampY + 0.6, LAMP_Z, C.woodDark, { vary: 0.09 });
      addCyl(root, 0.075, 0.06, 0.07, 8, LAMP_X, lampY + 1.08, LAMP_Z, C.woodMid, { vary: 0.08 });
      addBox(root, 0.26, 0.035, 0.045, LAMP_X, lampY + 0.98, LAMP_Z, C.woodDark, { vary: 0.07 });
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.24, 0.17), glowMat);
      bulb.position.set(LAMP_X, lampY + 1.23, LAMP_Z);
      root.add(bulb);
      for (const bx of [-0.1, 0.1]) {
        for (const bz of [-0.1, 0.1]) {
          addBox(root, 0.03, 0.26, 0.03, LAMP_X + bx, lampY + 1.23, LAMP_Z + bz, C.woodDark, { vary: 0.05 });
        }
      }
      const roof = addCyl(root, 0.025, 0.23, 0.18, 4, LAMP_X, lampY + 1.45, LAMP_Z, C.woodDark, { ry: Math.PI / 4, vary: 0.09 });
      roof.castShadow = true;
      addBox(root, 0.06, 0.08, 0.06, LAMP_X, lampY + 1.57, LAMP_Z, C.woodDark, { vary: 0.06 });
    }
    const lampPool = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 3.0),
      new THREE.MeshBasicMaterial({
        map: glowTex,
        color: '#f6d98a',
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    lampPool.rotation.x = -Math.PI / 2;
    lampPool.position.set(LAMP_X, lampY + 0.08, LAMP_Z);
    root.add(lampPool);
    const lampLight = new THREE.PointLight('#ffbe6a', 1.6, 6.5, 1.9);
    lampLight.position.set(LAMP_X, lampY + 1.23, LAMP_Z);
    root.add(lampLight);

    // -----------------------------------------------------------------------
    // 9. Trees, bushes, grass tufts, rocks, bank posts
    // -----------------------------------------------------------------------
    const addTree = (x: number, z: number, s: number, seed: number) => {
      const g = new THREE.Group();
      g.position.set(x, groundY(x, z) - 0.05, z);
      g.scale.setScalar(s);
      g.rotation.y = seed * 0.7;
      root.add(g);
      const trunk = new THREE.Mesh(
        makeFaceted(new THREE.CylinderGeometry(0.13, 0.22, 1.0, 7), (px, py, pz) =>
          varyColor(C.trunk, 0.13, hash2D(px * 5 + seed, pz * 5 + py * 3)),
        ),
        vcMat,
      );
      trunk.position.y = 0.48;
      trunk.castShadow = true;
      g.add(trunk);
      addBox(g, 0.11, 0.62, 0.11, 0.2, 0.95, 0, C.trunk, { rz: -0.62, vary: 0.1 });
      addBox(g, 0.1, 0.5, 0.1, -0.19, 0.92, 0.06, C.trunk, { rz: 0.58, vary: 0.1 });
      const blobs: Array<[number, number, number, number, number]> = [
        [0, 1.72, 0, 0.8, 0],
        [-0.5, 1.34, 0.2, 0.54, 1],
        [0.5, 1.4, -0.12, 0.5, 2],
        [0.05, 1.2, 0.46, 0.44, 3],
        [-0.16, 1.9, -0.34, 0.42, 4],
      ];
      for (const [bx, by, bz, br, k] of blobs) {
        const geo = makeFaceted(new THREE.IcosahedronGeometry(br, 0), (px, py, pz, ny) => {
          const j = hash2D(px * 3.1 + seed + k * 1.7, pz * 3.3 + py * 2.1);
          const base = ny > 0.3 ? C.leafLight : ny > -0.15 ? C.leafMid : C.leafDark;
          return varyColor(base, 0.11, j);
        });
        const m = new THREE.Mesh(geo, vcMat);
        m.position.set(bx, by, bz);
        m.scale.set(1, 0.94, 1);
        m.rotation.y = k * 1.1 + seed;
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      }
    };

    const addBush = (x: number, z: number, r: number, seed: number) => {
      const gy = groundY(x, z);
      const geo = makeFaceted(new THREE.IcosahedronGeometry(r, 0), (px, py, pz, ny) => {
        const j = hash2D(px * 3.3 + seed, pz * 3.1 + py * 2.3);
        const base = ny > 0.25 ? C.leafLight : ny > -0.15 ? C.leafMid : C.leafDark;
        return varyColor(base, 0.11, j);
      });
      const m = new THREE.Mesh(geo, vcMat);
      m.position.set(x, gy + r * 0.7, z);
      m.scale.set(1.1, 0.86, 1.05);
      m.rotation.y = seed * 1.3;
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
    };

    addTree(-4.6, -3.2, 0.95, 3);
    addTree(0.88, -4.95, 0.9, 7);
    addTree(1.67, -4.1, 1.08, 11);
    addTree(4.15, 1.92, 1.02, 15);
    addTree(4.88, -0.2, 0.92, 19);
    addBush(2.42, -4.05, 0.36, 5);
    addBush(4.52, 2.62, 0.34, 9);
    addBush(1.15, 3.95, 0.32, 13);
    addBush(-0.05, 4.55, 0.24, 17);

    const tuftGeo = new THREE.ConeGeometry(0.032, 0.28, 4);
    const tuftMat = new THREE.MeshStandardMaterial({ color: '#588f42', roughness: 0.85, flatShading: true });
    const addGrass = (x: number, z: number, s = 1) => {
      if (riverSigned(x, z) < 0.42) return;
      const gy = groundY(x, z);
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2 + x * 2.3;
        const tilt = 0.3 + hash2D(x + i * 1.3, z) * 0.28;
        const m = new THREE.Mesh(tuftGeo, tuftMat);
        m.position.set(x + Math.cos(ang) * 0.035, gy + 0.12 * s, z + Math.sin(ang) * 0.035);
        m.rotation.set(Math.sin(ang) * tilt, ang, Math.cos(ang) * tilt);
        m.scale.setScalar(s);
        m.castShadow = true;
        root.add(m);
      }
    };
    const tuftSpots: Array<[number, number, number]> = [
      [-4.3, -2.05, 0.95],
      [-3.45, -3.35, 0.9],
      [-1.15, -4.65, 0.9],
      [0.25, -4.3, 0.9],
      [0.95, -3.35, 0.95],
      [2.05, -3.3, 0.9],
      [2.9, -3.95, 0.85],
      [3.45, 0.95, 0.95],
      [2.95, 2.55, 0.9],
      [2.3, 3.35, 0.9],
      [1.85, 1.35, 0.85],
      [1.4, 2.65, 0.85],
      [0.15, 4.15, 0.85],
      [-0.2, -2.5, 0.85],
      [0.95, -1.9, 0.85],
      [4.0, -1.35, 0.9],
      [3.35, -0.95, 0.85],
      [-0.35, 4.35, 0.8],
      [3.9, 0.35, 0.85],
      [1.55, -1.55, 0.8],
    ];
    for (const [tx, tz, ts] of tuftSpots) addGrass(tx, tz, ts);

    const addRock = (x: number, z: number, sx: number, sy: number, sz: number, seed: number) => {
      const gy = groundY(x, z);
      const geo = makeFaceted(new THREE.IcosahedronGeometry(1, 0), (px, py, pz, ny) => {
        const j = hash2D(px * 3.1 + seed, pz * 3.3 + py * 2.1);
        return varyColor(ny > 0.15 ? C.rockTan : C.rockTanDark, 0.09, j);
      });
      const m = new THREE.Mesh(geo, vcMat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, gy + sy * 0.55, z);
      m.rotation.y = seed;
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
    };
    addRock(-0.22, 3.08, 0.32, 0.25, 0.28, 1.3);
    addRock(0.22, 3.62, 0.15, 0.11, 0.14, 2.7);
    addRock(0.32, 3.88, 0.1, 0.075, 0.095, 3.1);
    addRock(2.54, -2.42, 0.32, 0.26, 0.28, 3.9);
    addRock(2.28, -2.72, 0.17, 0.13, 0.15, 4.4);
    addRock(2.05, -1.7, 0.2, 0.15, 0.18, 5.2);

    // Brown wooden posts along the river banks
    {
      const postSpots: Array<[number, number]> = [
        [2.77, 0.86],
        [3.26, 0.22],
        [3.75, -0.36],
        [0.87, 2.83],
        [0.17, 3.8],
      ];
      for (const [px, pz] of postSpots) {
        const gy = groundY(px, pz);
        addBox(root, 0.13, 0.48, 0.13, px, gy + 0.2, pz, C.wood, { ry: px * 1.7, vary: 0.13 });
        addBox(root, 0.15, 0.055, 0.15, px, gy + 0.465, pz, C.woodLight, { ry: px * 1.7, vary: 0.09 });
      }
    }

    // -----------------------------------------------------------------------
    // 10. Rain (weather="rain")
    // -----------------------------------------------------------------------
    const rainCount = 240;
    const rainPos = new Float32Array(rainCount * 6);
    const rainSeeds = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      rainSeeds[i * 4] = (rng() - 0.5) * 16;
      rainSeeds[i * 4 + 1] = rng() * 10;
      rainSeeds[i * 4 + 2] = (rng() - 0.5) * 16;
      rainSeeds[i * 4 + 3] = 8 + rng() * 3.5;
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
    const bgTarget = new THREE.Color('#e6e8ed');
    const bgCurr = new THREE.Color('#e6e8ed');
    let simTime = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const {
        playing: isPlaying,
        speed: curSpeed,
        skyMode: curSky,
        weather: curWeather,
        stageTheme: curStage,
      } = propsRef.current;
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

      if (isDark) bgTarget.set(isNight ? '#060a14' : isRain ? '#111827' : '#0f172a');
      else bgTarget.set(isNight ? '#162035' : isRain ? '#c5d1dc' : '#e6e8ed');
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgCurr);
        scene.fog.density += ((isRain ? 0.006 : isNight ? 0.005 : 0.0025) - scene.fog.density) * 0.06;
      }

      sunLight.intensity += ((isNight ? 0.56 : isRain ? 1.05 : 1.85) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.4 : isRain ? 0.64 : 0.84) - hemiLight.intensity) * 0.06;
      fillLight.intensity += ((isNight ? 0.18 : isRain ? 0.3 : 0.44) - fillLight.intensity) * 0.06;
      glowMat.emissiveIntensity += ((isNight ? 2.6 : isRain ? 1.7 : 1.35) - glowMat.emissiveIntensity) * 0.08;
      millLight.intensity += ((isNight ? 2.2 : isRain ? 1.0 : 0.85) - millLight.intensity) * 0.08;
      lampLight.intensity += ((isNight ? 2.9 : isRain ? 1.3 : 1.6) - lampLight.intensity) * 0.08;
      const poolMat = lampPool.material as THREE.MeshBasicMaterial;
      poolMat.opacity += ((isNight ? 0.8 : isRain ? 0.26 : 0.34) - poolMat.opacity) * 0.08;

      // Windmill sails
      hubPivot.rotation.z = bladeBaseAngle - simTime * (isRain ? 1.15 : 0.55);

      rainLines.visible = isRain || rainMat.opacity > 0.01;
      rainMat.opacity += ((isRain ? 0.5 : 0) - rainMat.opacity) * 0.08;
      if (rainLines.visible) {
        const rA = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          const rx = rainSeeds[i * 4];
          const baseY = rainSeeds[i * 4 + 1];
          const rz = rainSeeds[i * 4 + 2];
          const spd = rainSeeds[i * 4 + 3];
          const y = (((baseY - simTime * spd) % 10) + 10) % 10 - 1.2;
          const idx = i * 6;
          rA.array[idx] = rx;
          rA.array[idx + 1] = y;
          rA.array[idx + 2] = rz;
          rA.array[idx + 3] = rx - 0.12;
          rA.array[idx + 4] = y + 0.5;
          rA.array[idx + 5] = rz + 0.05;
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
      shadowTex.dispose();
      glowTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          const mat = obj.material as THREE.Material | THREE.Material[];
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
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
      aria-label="Interactive low-poly Windmill Tulip Valley diorama"
    />
  );
}

export default WindmillTulipValley;
