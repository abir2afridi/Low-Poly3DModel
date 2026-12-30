import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface VolcanoObservatoryProps {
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

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.012, (seed - 0.5) * amount * 0.3, (seed - 0.5) * amount);
  return c;
}

function mixC(a: THREE.Color, b: THREE.Color, t: number): THREE.Color {
  return a.clone().lerp(b, clamp01(t));
}

// ---------------------------------------------------------------------------
// World layout: wide hexagonal volcanic slab
// ---------------------------------------------------------------------------
const HEX_R = 6.6;
const Z_SCALE = 0.5;
const Y_BOT = -0.5;
const ANG = 156;
const OBS_X = 3.5;
const OBS_Z = -2.4;
const VOLC_X = -2.8;
const VOLC_Z = -2.5;
const POOL_X = 0.5;
const POOL_Z = 1.9;

const HEX_EDGES: Array<[number, number]> = (() => {
  const ap = HEX_R * Math.cos(Math.PI / 6) * Z_SCALE;
  const verts: Array<[number, number]> = [
    [HEX_R, 0],
    [HEX_R / 2, ap],
    [-HEX_R / 2, ap],
    [-HEX_R, 0],
    [-HEX_R / 2, -ap],
    [HEX_R / 2, -ap],
  ];
  const out: Array<[number, number]> = [];
  for (let i = 0; i < verts.length; i++) {
    const [x0, z0] = verts[i];
    const [x1, z1] = verts[(i + 1) % verts.length];
    const ex = x1 - x0;
    const ez = z1 - z0;
    const l = Math.hypot(ex, ez);
    let nx = -ez / l;
    let nz = ex / l;
    if (nx * ((x0 + x1) / 2) + nz * ((z0 + z1) / 2) < 0) {
      nx = -nx;
      nz = -nz;
    }
    out.push([Math.atan2(nz, nx), nx * x0 + nz * z0]);
  }
  return out;
})();

function islandR(theta: number): number {
  let r = 1e9;
  for (const [ang, dist] of HEX_EDGES) {
    const c = Math.cos(theta - ang);
    if (c > 0.001) r = Math.min(r, dist / c);
  }
  return r * (1 + 0.01 * Math.sin(5 * theta + 0.7) + 0.008 * Math.sin(7 * theta + 1.9));
}

// Lava river centerline: [x, z, y, halfWidth] from crater lip to front pool
const LAVA_CTRL: Array<[number, number, number, number]> = [
  [-2.6, -1.95, 5.3, 0.34],
  [-2.05, -1.3, 4.6, 0.3],
  [-1.6, -0.55, 3.4, 0.26],
  [-1.0, 0.05, 2.7, 0.24],
  [-0.55, 0.75, 2.35, 0.25],
  [0.0, 1.35, 2.1, 0.28],
  [0.45, 1.9, 1.45, 0.38],
];

interface LavaSample {
  x: number;
  y: number;
  z: number;
  hw: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
}

let lavaCache: LavaSample[] | null = null;

function getLavaSamples(): LavaSample[] {
  if (lavaCache) return lavaCache;
  const curve = new THREE.CatmullRomCurve3(
    LAVA_CTRL.map(([x, z, y]) => new THREE.Vector3(x, y, z)),
    false,
    'catmullrom',
    0.5,
  );
  const n = 80;
  const pts = curve.getPoints(n - 1);
  const m = LAVA_CTRL.length - 1;
  const out: LavaSample[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const fi = t * m;
    const i0 = Math.min(m - 1, Math.floor(fi));
    const fr = fi - i0;
    const hw = LAVA_CTRL[i0][3] * (1 - fr) + LAVA_CTRL[i0 + 1][3] * fr;
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    out.push({ x: pts[i].x, y: pts[i].y, z: pts[i].z, hw, tx, tz, nx: tz, nz: -tx });
  }
  lavaCache = out;
  return out;
}

function lavaSigned(x: number, z: number): number {
  const s = getLavaSamples();
  let best = 1e9;
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[i];
    const b = s[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const l2 = abx * abx + abz * abz || 1e-6;
    let t = ((x - a.x) * abx + (z - a.z) * abz) / l2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(x - (a.x + abx * t), z - (a.z + abz * t));
    const hw = a.hw + (b.hw - a.hw) * t;
    const v = d - hw;
    if (v < best) best = v;
  }
  return best;
}

function terrainH(x: number, z: number): number {
  let h =
    2.8 -
    0.32 * z +
    0.35 * Math.pow(Math.min(1, Math.abs(x) / HEX_R), 2) +
    0.13 * Math.sin(x * 1.25 + 0.4) * Math.cos(z * 1.05 - 0.3);
  // rocky outcrops on the flanks
  h += 0.4 * (1 - smoothstep(0.25, 1.05, Math.hypot((x + 3.85) / 0.95, (z - 1.35) / 0.85)));
  h += 0.3 * (1 - smoothstep(0.25, 1.0, Math.hypot((x - 4.9) / 0.8, (z - 0.3) / 0.75)));

  // volcanic cone with a jagged crater rim
  const vd = Math.hypot((x - VOLC_X) / 1.0, (z - VOLC_Z) / 0.92);
  const vAng = Math.atan2(z - VOLC_Z, x - VOLC_X);
  const rimJag = 0.15 * Math.sin(5 * vAng + 0.7) + 0.08 * Math.cos(7 * vAng - 0.4);
  h += 2.95 * (1 - smoothstep(0.3, 2.75, vd));
  h += rimJag * (1 - smoothstep(0.55, 1.6, vd));
  const bowl = 1 - smoothstep(0.6, 1.18, vd);
  h = h * (1 - bowl) + (5.2 + rimJag * 0.3) * bowl;

  // observatory plateau
  const od = Math.hypot((x - OBS_X) / 1.4, (z - OBS_Z) / 1.2);
  const plat = 1 - smoothstep(0.75, 1.35, od);
  h = h * (1 - plat) + 3.0 * plat;

  // ledge under the observation platform
  const sh = 1 - smoothstep(0.48, 1.15, Math.hypot(x + 1.3, z + 1.1));
  h = h * (1 - sh) + 1.55 * sh;

  // stepped rocky ledges on the right flank
  h += Math.sin((z + 1.5) * 2.5) * 0.1 * smoothstep(1.6, 3.0, x);

  // shallow depression behind the pool (keeps its back bank low)
  const backDep = 1 - smoothstep(1.3, 2.3, z);
  const pdB = Math.hypot((x - POOL_X) / 2.0, (z - POOL_Z) / 1.5);
  h -= 0.32 * backDep * (1 - smoothstep(0.8, 2.0, pdB));
  // front lava basin
  const pd = Math.hypot((x - POOL_X) / 1.55, (z - POOL_Z) / 0.9);
  const poolCarve = 1 - smoothstep(0.9, 1.06, pd);
  h = h * (1 - poolCarve) + 1.82 * poolCarve;

  // lava channel groove
  const rd = lavaSigned(x, z);
  h -= (1 - smoothstep(-0.3, 0.3, rd)) * 0.22;
  return h;
}

function boundaryTopY(theta: number): number {
  const R = islandR(theta);
  return terrainH(Math.cos(theta) * R, Math.sin(theta) * R);
}

const C = {
  rockLight: new THREE.Color('#6e6663'),
  rockMid: new THREE.Color('#5b5452'),
  rockDark: new THREE.Color('#4a4443'),
  rockDeep: new THREE.Color('#3a383b'),
  rockWarm: new THREE.Color('#7a5a4c'),
  rockWarmDark: new THREE.Color('#5e443a'),
  soilBand: new THREE.Color('#746b66'),
  bandMid: new THREE.Color('#5e585b'),
  bandLow: new THREE.Color('#46403f'),
  bandBot: new THREE.Color('#343234'),
  lavaHot: new THREE.Color('#ffd24a'),
  lavaBright: new THREE.Color('#ff9a24'),
  lavaMid: new THREE.Color('#f26413'),
  lavaDeep: new THREE.Color('#c73c0b'),
  lavaCrust: new THREE.Color('#4a2a24'),
  windowGlow: new THREE.Color('#ffd07a'),
};

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------
function createShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  g.addColorStop(0, 'rgba(48, 58, 76, 0.62)');
  g.addColorStop(0.55, 'rgba(48, 58, 76, 0.32)');
  g.addColorStop(1, 'rgba(48, 58, 76, 0)');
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
  g.addColorStop(0, 'rgba(255, 226, 150, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 146, 50, 0.45)');
  g.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function VolcanoObservatory({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: VolcanoObservatoryProps) {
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
    renderer.toneMappingExposure = 0.95;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#d6dfe6');
    scene.fog = new THREE.FogExp2('#d6dfe6', 0.0024);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.25;
    roomEnv.dispose();

    const ELEV = (35 * Math.PI) / 180;
    const defaultTarget = new THREE.Vector3(0.0, 2.2, 0.15);
    const defaultCamPos = new THREE.Vector3(
      defaultTarget.x,
      defaultTarget.y + 42 * Math.sin(ELEV),
      defaultTarget.z + 42 * Math.cos(ELEV),
    );
    const camera = new THREE.PerspectiveCamera(16, width / height, 0.5, 260);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 16;
    controls.maxDistance = 120;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const cancelReset = () => {
      resetGoalRef.current = 0;
    };
    controls.addEventListener('start', cancelReset);

    // -----------------------------------------------------------------------
    // Lights
    // -----------------------------------------------------------------------
    const hemiLight = new THREE.HemisphereLight('#e8f1ff', '#5b5150', 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#f8efe2', 1.85);
    sunLight.position.set(-11, 22, 10);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 80;
    const ext = 10.5;
    sunLight.shadow.camera.left = -ext;
    sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext;
    sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight('#dbe7ff', 0.34);
    fillLight.position.set(12, 9, 13);
    scene.add(fillLight);

    const craterLight = new THREE.PointLight('#ff701c', 3.2, 10, 1.7);
    craterLight.position.set(VOLC_X, 5.6, VOLC_Z + 0.15);
    scene.add(craterLight);

    const poolLight = new THREE.PointLight('#ff5d12', 2.2, 9, 1.7);
    poolLight.position.set(POOL_X, 2.15, POOL_Z);
    scene.add(poolLight);

    const riverLight = new THREE.PointLight('#ff6a16', 1.4, 7, 1.8);
    riverLight.position.set(1.2, 1.9, -0.5);
    scene.add(riverLight);

    // -----------------------------------------------------------------------
    // Shared materials & primitives
    // -----------------------------------------------------------------------
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
    const lavaMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: new THREE.Color('#ff4a0c'),
      emissiveIntensity: 0.5,
      roughness: 0.45,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const lavaVeinMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    const lavaHaloMat = new THREE.MeshBasicMaterial({
      color: '#ff5a12',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const windowMat = new THREE.MeshStandardMaterial({
      color: '#ffe2a0',
      emissive: '#ffb646',
      emissiveIntensity: 1.4,
      roughness: 0.4,
      flatShading: true,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#ff6a5c',
      emissive: '#ff2a18',
      emissiveIntensity: 2.0,
      roughness: 0.35,
      flatShading: true,
    });

    const shadowTex = createShadowTexture();
    const glowTex = createGlowTexture();
    const matCache = new Map<string, THREE.MeshStandardMaterial>();
    const mat = (hex: string, rough = 0.86) => {
      const key = `${hex}|${rough}`;
      let m = matCache.get(key);
      if (!m) {
        m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, flatShading: true });
        matCache.set(key, m);
      }
      return m;
    };

    const rng = createRng(91733);
    const root = new THREE.Group();
    scene.add(root);

    type Opts = { rx?: number; ry?: number; rz?: number; cast?: boolean; recv?: boolean; rough?: number };
    const addBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      color: string | THREE.Color,
      o: Opts = {},
    ) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        typeof color === 'string' ? mat(color, o.rough ?? 0.86) : new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.86, flatShading: true }),
      );
      mesh.position.set(x, y, z);
      if (o.rx) mesh.rotation.x = o.rx;
      if (o.ry) mesh.rotation.y = o.ry;
      if (o.rz) mesh.rotation.z = o.rz;
      mesh.castShadow = o.cast ?? true;
      mesh.receiveShadow = o.recv ?? true;
      parent.add(mesh);
      return mesh;
    };
    const addCyl = (
      parent: THREE.Object3D,
      rTop: number,
      rBot: number,
      h: number,
      seg: number,
      x: number,
      y: number,
      z: number,
      color: string | THREE.Color,
      o: Opts = {},
    ) => {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, h, seg),
        typeof color === 'string' ? mat(color, o.rough ?? 0.86) : new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.86, flatShading: true }),
      );
      mesh.position.set(x, y, z);
      if (o.rx) mesh.rotation.x = o.rx;
      if (o.ry) mesh.rotation.y = o.ry;
      if (o.rz) mesh.rotation.z = o.rz;
      mesh.castShadow = o.cast ?? true;
      mesh.receiveShadow = o.recv ?? true;
      parent.add(mesh);
      return mesh;
    };
    const addRock = (
      parent: THREE.Object3D,
      radius: number,
      x: number,
      y: number,
      z: number,
      color: string,
      sx = 1,
      sy = 0.8,
      sz = 1,
      ry = 0,
    ) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 0), mat(color, 0.94));
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(0.2 * (ry % 1), ry, 0.15 * ((ry * 1.7) % 1));
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    const makeSprite = (scale: number, opacity = 0.6) =>
      new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: '#ff8c2c',
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
    const addSprite = (x: number, y: number, z: number, scale: number, opacity = 0.6) => {
      const s = makeSprite(scale, opacity);
      s.position.set(x, y, z);
      s.scale.setScalar(scale);
      root.add(s);
      return s;
    };
    const pushTri = (pos: number[], col: number[], a: number[], b: number[], c: number[], color: THREE.Color) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (let k = 0; k < 3; k++) col.push(color.r, color.g, color.b);
    };
    const pushTriUp = (pos: number[], col: number[], a: number[], b: number[], c: number[], color: THREE.Color) => {
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      if (up >= 0) pushTri(pos, col, a, b, c, color);
      else pushTri(pos, col, a, c, b, color);
    };
    const triNy = (a: number[], b: number[], c: number[]): number => {
      const ux = b[0] - a[0];
      const uy = b[1] - a[1];
      const uz = b[2] - a[2];
      const vx = c[0] - a[0];
      const vy = c[1] - a[1];
      const vz = c[2] - a[2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      return ny / (Math.hypot(nx, ny, nz) || 1);
    };
    const finishGeo = (pos: number[], col: number[]) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
      geo.computeVertexNormals();
      return geo;
    };

    // -----------------------------------------------------------------------
    // 1. Top terrain (polar grid, faceted volcanic rock)
    // -----------------------------------------------------------------------
    const FRACS = [
      0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.54, 0.58, 0.62, 0.66, 0.7, 0.73,
      0.76, 0.79, 0.82, 0.85, 0.875, 0.9, 0.925, 0.945, 0.962, 0.978, 0.99, 1.0,
    ];
    const grid: number[][][] = [];
    for (let i = 0; i < FRACS.length; i++) {
      const row: number[][] = [];
      for (let a = 0; a <= ANG; a++) {
        const baseTh = ((a % ANG) / ANG) * Math.PI * 2;
        const inner = i > 0 && i < FRACS.length - 1;
        const th = baseTh + (inner ? 0.03 * Math.sin(a * 3.1 + i * 2.3) : 0);
        const R = islandR(baseTh) * FRACS[i] * (inner ? 1 + 0.022 * Math.sin(a * 2.2 + i * 1.7) : 1);
        const x = Math.cos(th) * R;
        const z = Math.sin(th) * R;
        const y = i === FRACS.length - 1 ? boundaryTopY(th) : terrainH(x, z);
        row.push([x, y, z]);
      }
      grid.push(row);
    }

    const terrainColor = (cx: number, cy: number, cz: number, ny: number): THREE.Color => {
      const j = hash2D(cx * 2.3 + 1.3, cz * 2.3 - 0.7);
      const j2 = hash2D(cx * 5.7 - 4.1, cz * 5.7 + 2.3);
      const rd = lavaSigned(cx, cz);
      const pd = Math.hypot((cx - POOL_X) / 1.55, (cz - POOL_Z) / 0.9);
      const vd = Math.hypot((cx - VOLC_X) / 1.05, (cz - VOLC_Z) / 0.95);
      if (rd < 0.5 || pd < 1.1) {
        const heat = clamp01(1 - Math.min(Math.max(rd, 0), (pd - 0.7) * 1.5) / 0.5);
        const base = mixC(C.rockDark, C.rockWarmDark, 0.2 + j * 0.16 - heat * 0.08);
        return varyColor(base, 0.08, j2);
      }
      let base: THREE.Color;
      if (ny < 0.74) {
        base = mixC(C.rockDark, C.rockDeep, 0.15 + j * 0.6);
      } else {
        base = mixC(C.rockMid, C.rockLight, 0.08 + j * 0.62);
        if (j2 > 0.78) base = mixC(base, C.rockLight, 0.35);
      }
      if (vd < 2.4) base = mixC(base, C.rockWarmDark, (1 - vd / 2.4) * 0.4 * (0.5 + j * 0.5));
      return varyColor(base, 0.1, j2);
    };

    {
      const pos: number[] = [];
      const col: number[] = [];
      for (let i = 0; i < FRACS.length - 1; i++) {
        for (let a = 0; a < ANG; a++) {
          const A = grid[i][a];
          const B = grid[i][a + 1];
          const Cc = grid[i + 1][a + 1];
          const D = grid[i + 1][a];
          const ny1 = triNy(A, B, Cc);
          pushTri(pos, col, A, B, Cc, terrainColor((A[0] + B[0] + Cc[0]) / 3, (A[1] + B[1] + Cc[1]) / 3, (A[2] + B[2] + Cc[2]) / 3, ny1));
          const ny2 = triNy(A, Cc, D);
          pushTri(pos, col, A, Cc, D, terrainColor((A[0] + Cc[0] + D[0]) / 3, (A[1] + Cc[1] + D[1]) / 3, (A[2] + Cc[2] + D[2]) / 3, ny2));
        }
      }
      const mesh = new THREE.Mesh(finishGeo(pos, col), vcMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
    }

    // -----------------------------------------------------------------------
    // 2. Island strata sides (blocky dark rock layers)
    // -----------------------------------------------------------------------
    const buildBand = (
      rows: Array<{ y: number | ((th: number) => number); f: number }>,
      colorFn: (th: number, ym: number, j: number) => THREE.Color,
    ) => {
      const pos: number[] = [];
      const col: number[] = [];
      const yAt = (row: { y: number | ((th: number) => number) }, th: number) =>
        typeof row.y === 'function' ? row.y(th) : row.y;
      for (let i = 0; i < rows.length - 1; i++) {
        const r0 = rows[i];
        const r1 = rows[i + 1];
        for (let a = 0; a < ANG; a++) {
          const th0 = (a / ANG) * Math.PI * 2;
          const th1 = ((a + 1) / ANG) * Math.PI * 2;
          const pt = (th: number, row: { y: number | ((t: number) => number); f: number }) => {
            const R = islandR(th) * row.f;
            return [Math.cos(th) * R, yAt(row, th), Math.sin(th) * R];
          };
          const A = pt(th0, r0);
          const B = pt(th1, r0);
          const Cc = pt(th1, r1);
          const D = pt(th0, r1);
          const cm = (th0 + th1) / 2;
          const ym = (A[1] + Cc[1]) / 2;
          const j = hash2D(Math.round(th0 * 9.5) * 0.7 + i * 3.1, Math.round(ym * 2.2) * 0.9);
          const j2 = hash2D(Math.round(th1 * 9.5) * 0.7 + i * 3.1, Math.round(ym * 2.2) * 0.9);
          pushTri(pos, col, A, B, Cc, colorFn(cm, ym, j));
          pushTri(pos, col, A, Cc, D, colorFn(cm, ym, j2));
        }
      }
      const mesh = new THREE.Mesh(finishGeo(pos, col), vcMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
    };

    const topY = (th: number) => boundaryTopY(th);
    buildBand(
      [
        { y: topY, f: 1.0 },
        { y: (th) => topY(th) - 0.45, f: 1.012 },
      ],
      (th, ym, j) => varyColor(mixC(C.rockMid, C.rockDark, j), 0.06, j),
    );
    buildBand(
      [
        { y: (th) => topY(th) - 0.45, f: 1.012 },
        { y: 0.95, f: 1.02 },
      ],
      (th, ym, j) => varyColor(mixC(C.soilBand, C.bandMid, j), 0.06, j),
    );
    buildBand(
      [
        { y: 0.95, f: 1.02 },
        { y: 0.3, f: 1.026 },
      ],
      (th, ym, j) => varyColor(mixC(C.bandMid, C.bandLow, j), 0.06, j),
    );
    buildBand(
      [
        { y: 0.3, f: 1.026 },
        { y: Y_BOT, f: 0.95 },
      ],
      (th, ym, j) => varyColor(mixC(C.bandLow, C.bandBot, j), 0.06, j),
    );
    {
      const pos: number[] = [];
      const col: number[] = [];
      for (let a = 0; a < ANG; a++) {
        const th0 = (a / ANG) * Math.PI * 2;
        const th1 = ((a + 1) / ANG) * Math.PI * 2;
        const R0 = islandR(th0) * 0.95;
        const R1 = islandR(th1) * 0.95;
        pushTri(
          pos,
          col,
          [Math.cos(th0) * R0, Y_BOT, Math.sin(th0) * R0],
          [0, Y_BOT - 0.08, 0],
          [Math.cos(th1) * R1, Y_BOT, Math.sin(th1) * R1],
          C.rockDeep,
        );
      }
      root.add(new THREE.Mesh(finishGeo(pos, col), vcMat));
    }

    const sideStones: Array<[number, number, number]> = [
      [-2.9, 0.15, 0.2], [-2.55, -0.85, 0.16], [-2.2, -1.5, 0.18], [-1.85, 0.45, 0.15],
      [-1.35, -0.35, 0.2], [-0.9, -1.2, 0.18], [-0.4, 0.1, 0.16], [0.15, -0.75, 0.2],
      [0.65, -1.55, 0.16], [1.1, 0.35, 0.2], [1.5, -0.45, 0.17], [2.05, -1.25, 0.18],
      [2.55, 0.25, 0.15], [-3.0, -1.45, 0.16], [-0.15, -1.9, 0.16], [0.9, -1.95, 0.18],
    ];
    for (const [th, y, s] of sideStones) {
      const R = islandR(th) * 1.035;
      const yy = 0.45 + (y - 0.45) * 0.333;
      addRock(root, s, Math.cos(th) * R, yy, Math.sin(th) * R, '#6e6a6c', 1.2, 0.55, 0.55, th * 2);
    }

    // -----------------------------------------------------------------------
    // 3. Glowing lava veins on the slab sides
    // -----------------------------------------------------------------------
    const buildCrack = (pts: Array<[number, number]>, width: number, halo: boolean) => {
      const pos: number[] = [];
      const col: number[] = [];
      const fFace = (yy: number) => {
        if (yy > 1.45) return 1.006;
        if (yy > 0.95) return 1.012 + ((1.45 - yy) / 0.5) * 0.008;
        if (yy > 0.3) return 1.02 + ((0.95 - yy) / 0.65) * 0.006;
        const tt = Math.min(1, (0.3 - yy) / 0.8);
        return 1.026 + tt * (0.95 - 1.026);
      };
      for (let i = 0; i < pts.length - 1; i++) {
        const [t0, y0] = pts[i];
        const [t1, y1] = pts[i + 1];
        const f0 = fFace(y0) + 0.008;
        const f1 = fFace(y1) + 0.008;
        const R0 = islandR(t0) * f0;
        const R1 = islandR(t1) * f1;
        const A = [Math.cos(t0) * R0, y0, Math.sin(t0) * R0];
        const B = [Math.cos(t1) * R1, y1, Math.sin(t1) * R1];
        const w = width * (halo ? 2.6 : 1) * (i / (pts.length - 1) < 0.5 ? 1 : 0.75);
        const nx0 = -Math.sin(t0) * w;
        const nz0 = Math.cos(t0) * w;
        const nx1 = -Math.sin(t1) * w;
        const nz1 = Math.cos(t1) * w;
        const p0 = [A[0] - nx0, A[1], A[2] - nz0];
        const p1 = [A[0] + nx0, A[1], A[2] + nz0];
        const p2 = [B[0] + nx1, B[1], B[2] + nz1];
        const p3 = [B[0] - nx1, B[1], B[2] - nz1];
        const c = halo ? C.lavaDeep : mixC(C.lavaMid, C.lavaBright, 0.15 + 0.35 * hash2D(t0 * 7.1, y0 * 3.3));
        pushTri(pos, col, p0, p1, p2, c);
        pushTri(pos, col, p0, p2, p3, c);
      }
      const mesh = new THREE.Mesh(finishGeo(pos, col), halo ? lavaHaloMat : lavaVeinMat);
      root.add(mesh);
    };

    const cracks: Array<Array<[number, number]>> = [
      [[0.62, 2.4], [0.66, 1.5], [0.58, 0.65], [0.65, -0.2], [0.58, -1.1], [0.68, -2.1], [0.72, -2.3]],
      [[0.65, -0.2], [0.8, -0.55], [0.92, -1.0], [1.0, -1.7], [1.08, -2.35]],
      [[0.58, 0.65], [0.48, 0.15], [0.4, -0.45], [0.44, -1.3], [0.34, -2.2]],
      [[1.32, 2.1], [1.36, 1.1], [1.28, 0.3], [1.35, -0.5], [1.28, -1.45], [1.38, -2.4]],
      [[1.35, -0.5], [1.52, -0.9], [1.62, -1.5], [1.66, -2.3]],
      [[1.28, 0.3], [1.18, -0.3], [1.14, -1.1], [1.06, -1.9]],
      [[0.15, 1.9], [0.11, 0.9], [0.16, 0.0], [0.08, -0.9], [0.14, -1.9], [0.1, -2.3]],
      [[0.16, 0.0], [0.28, -0.4], [0.34, -1.1], [0.3, -2.0]],
      [[2.05, 1.4], [2.1, 0.4], [2.02, -0.6], [2.12, -1.5], [2.05, -2.35]],
      [[2.08, -0.6], [2.22, -1.1], [2.28, -1.9]],
      [[-0.35, 1.8], [-0.32, 0.7], [-0.4, -0.3], [-0.33, -1.2], [-0.4, -2.3]],
      [[-0.36, -0.3], [-0.5, -0.8], [-0.55, -1.6]],
      [[-1.35, 2.5], [-1.3, 1.3], [-1.38, 0.2], [-1.32, -0.9], [-1.38, -2.1]],
      [[-1.35, 0.2], [-1.2, -0.4], [-1.15, -1.3]],
      [[-2.55, 1.9], [-2.5, 0.7], [-2.58, -0.3], [-2.5, -1.3], [-2.55, -2.3]],
    ];
    for (const c of cracks) {
      const mapped = c.map(([t, y]) => [t, 1.42 + (y - 2.4) * 0.392] as [number, number]);
      buildCrack(mapped, 0.06, true);
      buildCrack(mapped, 0.032, false);
    }

    // -----------------------------------------------------------------------
    // 4. Lava: crater lake, descending river, front pool, cracks
    // -----------------------------------------------------------------------
    const lavaDisc = (cx: number, cz: number, y: number, rx: number, rz: number, segs: number) => {
      const pos: number[] = [];
      const col: number[] = [];
      const center = [cx, y + 0.01, cz];
      const ring: number[][] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const wob = 1 + 0.08 * Math.sin(a * 3 + cx) + 0.05 * Math.cos(a * 5 + cz);
        ring.push([cx + Math.cos(a) * rx * wob, y + 0.01, cz + Math.sin(a) * rz * wob]);
      }
      const inner: number[][] = [];
      for (let i = 0; i < segs; i++) {
        const a = ((i + 0.5) / segs) * Math.PI * 2;
        inner.push([cx + Math.cos(a) * rx * 0.45, y + 0.01, cz + Math.sin(a) * rz * 0.45]);
      }
      for (let i = 0; i < segs; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % segs];
        const c = inner[(i + 1) % segs];
        const d = inner[i];
        const flatC = mixC(C.lavaMid, C.lavaBright, 0.3);
        pushTriUp(pos, col, a, b, c, flatC);
        pushTriUp(pos, col, a, c, d, flatC);
        pushTriUp(pos, col, d, c, center, flatC);
      }
      root.add(new THREE.Mesh(finishGeo(pos, col), lavaMat));
    };
    lavaDisc(VOLC_X, VOLC_Z, 5.28, 1.18, 0.96, 20);
    lavaDisc(POOL_X, POOL_Z, 1.85, 1.7, 0.95, 22);
    addSprite(VOLC_X, 5.55, VOLC_Z, 1.4, 0.28);
    addSprite(POOL_X, 2.12, POOL_Z, 1.6, 0.4);

    {
      const samples = getLavaSamples();
      const pos: number[] = [];
      const col: number[] = [];
      const cols = [-1, -0.55, 0, 0.55, 1];
      const rows: number[][][] = [];
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const row: number[][] = [];
        for (const c of cols) {
          const wob = 1 + 0.2 * Math.sin(i * 0.65 + c * 1.4);
          const hw = s.hw * c * wob;
          const wx = s.x + s.nx * hw;
          const wz = s.z + s.nz * hw;
          const ty = Math.max(s.y, terrainH(wx, wz)) + 0.07;
          row.push([wx, ty, wz]);
        }
        rows.push(row);
      }
      for (let i = 0; i < rows.length - 1; i++) {
        for (let k = 0; k < cols.length - 1; k++) {
          const A = rows[i][k];
          const B = rows[i][k + 1];
          const Cc = rows[i + 1][k + 1];
          const D = rows[i + 1][k];
          const j = hash2D(i * 2.1 + k * 3.3, 1.7);
          const center = k === 1 || k === 2;
          let c = center ? mixC(C.lavaMid, C.lavaBright, 0.05 + 0.25 * j) : mixC(C.lavaDeep, C.lavaMid, 0.35 + 0.5 * j);
          if (j > 0.84) c = mixC(c, C.lavaCrust, 0.5);
          pushTriUp(pos, col, A, B, Cc, c);
          pushTriUp(pos, col, A, Cc, D, c.clone().offsetHSL(0, 0, (j - 0.5) * 0.06));
        }
      }
      root.add(new THREE.Mesh(finishGeo(pos, col), lavaMat));
      for (const idx of [14, 34, 55]) {
        const s = samples[idx];
        addSprite(s.x, s.y + 0.3, s.z, 1.0, 0.3);
      }
    }

    const crusts: Array<[number, number, number, number]> = [
      [POOL_X - 0.42, POOL_Z - 0.12, 0.19, 0.3],
      [POOL_X + 0.48, POOL_Z + 0.22, 0.16, 0.7],
      [POOL_X - 0.15, POOL_Z + 0.4, 0.13, 1.2],
      [POOL_X + 0.75, POOL_Z - 0.25, 0.12, 1.8],
      [VOLC_X + 0.25, VOLC_Z + 0.05, 0.12, 0.5],
    ];
    for (const [x, z, s, ry] of crusts) {
      const y = x < -1 ? 5.32 : 1.87;
      addRock(root, s * 0.78, x, y, z, '#8a3c18', 1.2, 0.32, 1.0, ry);
    }

    const surfaceCracks: Array<Array<[number, number]>> = [
      [[-1.75, 1.3], [-1.4, 1.45], [-1.1, 1.38], [-0.8, 1.55]],
      [[2.1, 1.45], [2.35, 1.6], [2.6, 1.5]],
      [[-2.6, 0.6], [-2.35, 0.75], [-2.1, 0.68]],
      [[2.15, 0.25], [2.3, 0.45], [2.5, 0.55]],
      [[-3.1, 0.9], [-2.7, 1.05], [-2.35, 0.95]],
      [[0.9, 0.62], [1.25, 0.75], [1.5, 0.7]],
    ];
    const surfaceCrackMat = new THREE.MeshBasicMaterial({ color: '#f06a18', toneMapped: false });
    for (const sc of surfaceCracks) {
      for (let i = 0; i < sc.length - 1; i++) {
        const [x0, z0] = sc[i];
        const [x1, z1] = sc[i + 1];
        const y0 = terrainH(x0, z0) + 0.05;
        const y1 = terrainH(x1, z1) + 0.05;
        const p0 = new THREE.Vector3(x0, y0, z0);
        const p1 = new THREE.Vector3(x1, y1, z1);
        const dir = p1.clone().sub(p0);
        const len = dir.length();
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, len), surfaceCrackMat);
        m.position.copy(p0).add(p1).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize());
        root.add(m);
      }
    }

    // -----------------------------------------------------------------------
    // 5. Observatory building & dome
    // -----------------------------------------------------------------------
    {
      const obs = new THREE.Group();
      obs.position.set(OBS_X, 3.0, OBS_Z);
      obs.rotation.y = 0.22;
      obs.scale.setScalar(0.92);
      root.add(obs);

      addBox(obs, 2.5, 0.22, 2.0, 0, 0.11, 0, '#767d87', { rough: 0.9 });
      addBox(obs, 2.15, 1.05, 1.65, -0.12, 0.74, 0, '#b4bac3', { rough: 0.84 });
      addBox(obs, 2.25, 0.1, 1.75, -0.12, 1.28, 0, '#939aa5', { rough: 0.84 });
      addBox(obs, 1.15, 0.82, 1.25, 1.28, 0.62, 0.25, '#a9b0ba', { rough: 0.84 });
      addBox(obs, 1.22, 0.09, 1.32, 1.28, 1.05, 0.25, '#8d949f', { rough: 0.84 });
      for (const wx of [-0.72, 0.12]) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.36), windowMat);
        pane.position.set(wx, 0.78, 0.835);
        obs.add(pane);
        addBox(obs, 0.035, 0.4, 0.06, wx, 0.78, 0.86, '#818993', { rough: 0.8 });
        addBox(obs, 0.46, 0.05, 0.08, wx, 0.58, 0.86, '#929aa4', { rough: 0.8 });
      }
      for (const wx of [0.96, 1.55]) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), windowMat);
        pane.position.set(wx, 0.66, 0.885);
        obs.add(pane);
        addBox(obs, 0.32, 0.04, 0.06, wx, 0.5, 0.9, '#8c939d', { rough: 0.8 });
      }
      addCyl(obs, 1.06, 1.1, 0.22, 12, -0.12, 1.42, 0, '#c3c9d2', { rough: 0.8 });
      const innerDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.96, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2),
        mat('#2e333c', 0.9),
      );
      innerDome.position.set(-0.12, 1.53, 0);
      obs.add(innerDome);
      const outerDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.04, 14, 8, 0.95, Math.PI * 2 - 1.75, 0, Math.PI / 2),
        mat('#dce1e8', 0.72),
      );
      outerDome.position.set(-0.12, 1.53, 0);
      outerDome.castShadow = true;
      obs.add(outerDome);
      for (const ang of [0.95, Math.PI * 2 - 0.8]) {
        addBox(obs, 0.08, 1.05, 0.12, -0.12 + Math.sin(ang) * 1.0, 2.02, Math.cos(ang) * 1.0, '#aab1bc', { rough: 0.8, ry: ang, rz: 0.08 });
      }
      addCyl(obs, 1.08, 1.08, 0.06, 14, -0.12, 1.56, 0, '#a8b0bb', { rough: 0.8 });

      const scope = new THREE.Group();
      scope.position.set(-0.62, 2.28, 0.55);
      scope.rotation.set(0.4, -0.55, -0.62);
      obs.add(scope);
      addCyl(scope, 0.34, 0.38, 1.15, 10, 0, 0, 0, '#b2bac6', { rough: 0.65 });
      addCyl(scope, 0.37, 0.37, 0.09, 10, 0, 0.58, 0, '#7c8593', { rough: 0.6 });
      addCyl(scope, 0.27, 0.27, 0.05, 10, 0, 0.64, 0, '#232830', { rough: 0.4 });
      addCyl(scope, 0.06, 0.06, 0.34, 6, 0.28, 0.02, 0.06, '#8d95a1', { rough: 0.7, rz: Math.PI / 2 });

      const mast = new THREE.Group();
      mast.position.set(1.38, 1.08, -0.42);
      obs.add(mast);
      addBox(mast, 0.04, 1.5, 0.04, -0.11, 0.75, 0, '#4c535e', { rough: 0.65 });
      addBox(mast, 0.04, 1.5, 0.04, 0.11, 0.75, 0, '#4c535e', { rough: 0.65 });
      for (let i = 0; i < 5; i++) {
        addBox(mast, 0.26, 0.03, 0.03, 0, 0.2 + i * 0.28, 0, '#59616d', { rough: 0.65 });
        addBox(mast, 0.26, 0.025, 0.025, 0, 0.34 + i * 0.28, 0, '#59616d', { rough: 0.65, rz: i % 2 === 0 ? 0.9 : -0.9 });
      }
      addCyl(mast, 0.015, 0.015, 0.32, 4, 0, 1.62, 0, '#4c535e', { rough: 0.6 });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), beaconMat);
      beacon.position.set(0, 1.8, 0);
      mast.add(beacon);
      const bSprite = makeSprite(0.32, 0.55);
      (bSprite.material as THREE.SpriteMaterial).color.set('#ff4434');
      bSprite.position.set(0, 1.8, 0);
      bSprite.scale.setScalar(0.32);
      mast.add(bSprite);
      const dish = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.1, 8, 1, true), mat('#9ba3ae', 0.7));
      dish.position.set(0.18, 1.05, 0.12);
      dish.rotation.z = -1.1;
      mast.add(dish);

      addBox(obs, 0.28, 0.3, 0.3, -1.35, 1.5, -0.55, '#858d98', { rough: 0.8 });
      addBox(obs, 0.05, 0.05, 0.05, -1.35, 1.68, -0.55, '#555c66', { rough: 0.6 });
    }

    // -----------------------------------------------------------------------
    // 6. Metal observation platform & truss catwalk
    // -----------------------------------------------------------------------
    {
      const px = -1.4;
      const pz = -1.55;
      const py = 2.6;
      const plat = new THREE.Group();
      plat.position.set(px, py, pz);
      plat.rotation.y = -0.32;
      root.add(plat);

      addBox(plat, 1.6, 0.08, 1.25, 0, 0, 0, '#7d8590', { rough: 0.72 });
      for (let i = -2; i <= 2; i++) {
        addBox(plat, 1.3, 0.02, 0.03, 0, 0.05, i * 0.2, '#9aa2ad', { rough: 0.7, cast: false });
      }
      for (const sx of [-0.68, 0.68]) {
        for (const sz of [-0.5, 0.5]) {
          const wx = px + sx * Math.cos(-0.32) + sz * Math.sin(-0.32);
          const wz = pz - sx * Math.sin(-0.32) + sz * Math.cos(-0.32);
          const gy = terrainH(wx, wz);
          const h = py - gy;
          addCyl(plat, 0.035, 0.04, h, 5, sx, -h / 2, sz, '#565e69', { rough: 0.75 });
        }
      }
      const railColor = '#9aa2ad';
      for (const sx of [-0.78, 0.78]) {
        for (const sz of [-0.6, 0, 0.6]) {
          addCyl(plat, 0.02, 0.02, 0.5, 4, sx, 0.28, sz, railColor, { rough: 0.7 });
        }
        addBox(plat, 0.03, 0.03, 1.26, sx, 0.52, 0, railColor, { rough: 0.7 });
        addBox(plat, 0.02, 0.02, 1.26, sx, 0.28, 0, '#7f8792', { rough: 0.7 });
      }
      addBox(plat, 1.6, 0.03, 0.03, 0, 0.52, -0.6, railColor, { rough: 0.7 });
      addBox(plat, 1.6, 0.02, 0.02, 0, 0.28, -0.6, '#7f8792', { rough: 0.7 });
      addBox(plat, 0.34, 0.36, 0.3, -0.42, 0.24, -0.18, '#b8bfc8', { rough: 0.7 });
      addBox(plat, 0.2, 0.13, 0.03, -0.42, 0.28, -0.025, '#4a515b', { rough: 0.6, cast: false });
      addBox(plat, 0.16, 0.03, 0.12, 0.3, 0.08, 0.1, '#666e79', { rough: 0.7 });

      const ax = -0.78;
      const az = -1.95;
      const ay = py + 0.02;
      const bx = 1.95;
      const bz = -3.05;
      const by = 3.02;
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const pitch = Math.atan2(by - ay, len);
      const walk = new THREE.Group();
      walk.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
      walk.rotation.y = yaw;
      root.add(walk);
      const deck = new THREE.Group();
      deck.rotation.x = pitch;
      walk.add(deck);
      addBox(deck, 0.78, 0.05, len, 0, 0, 0, '#6f7783', { rough: 0.75 });
      const planks = Math.round(len / 0.2);
      for (let i = 0; i < planks; i++) {
        const z = -len / 2 + (i + 0.5) * (len / planks);
        addBox(deck, 0.64, 0.015, 0.02, 0, 0.032, z, '#949ca7', { rough: 0.7, cast: false });
      }
      const bays = 9;
      for (const s of [-1, 1]) {
        addBox(deck, 0.055, 0.055, len, s * 0.39, 0.52, 0, '#d5dae0', { rough: 0.7 });
        addBox(deck, 0.045, 0.045, len, s * 0.39, 0.12, 0, '#aab2bd', { rough: 0.7 });
        for (let i = 0; i <= bays; i++) {
          const z = -len / 2 + (i / bays) * len;
          addBox(deck, 0.055, 0.54, 0.055, s * 0.39, 0.27, z, '#b9c0ca', { rough: 0.7, rx: -pitch });
        }
        for (let i = 0; i < bays; i++) {
          const z0 = -len / 2 + (i / bays) * len;
          const z1 = -len / 2 + ((i + 1) / bays) * len;
          const bw = len / bays;
          addBox(deck, 0.042, 0.042, Math.hypot(bw, 0.4), s * 0.39, 0.32, (z0 + z1) / 2, '#a5adb8', {
            rough: 0.7,
            rx: (i % 2 === 0 ? 1 : -1) * Math.atan2(0.4, bw),
          });
        }
      }
    }

    // -----------------------------------------------------------------------
    // 7. Stairs cut into the rocky slopes
    // -----------------------------------------------------------------------
    const addStairs = (ax: number, az: number, bx: number, bz: number, steps: number, width: number) => {
      const ay = terrainH(ax, az) + 0.04;
      const by = terrainH(bx, bz) + 0.04;
      const yaw = Math.atan2(bx - ax, bz - az);
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        const y = ay + (by - ay) * t;
        addBox(root, width, 0.13, 0.22, x, y, z, i % 2 === 0 ? '#4f4b4d' : '#5a5556', { ry: yaw, rough: 0.92 });
        addBox(root, width + 0.04, 0.035, 0.19, x, y + 0.075, z, '#6b6565', { ry: yaw, rough: 0.9, cast: false });
      }
    };
    addStairs(-4.25, -0.45, -3.35, 0.45, 7, 0.62);
    addStairs(-2.75, 0.55, -1.95, 1.35, 7, 0.6);
    addStairs(4.6, -1.85, 5.0, -0.95, 6, 0.6);
    addStairs(3.75, -0.85, 4.55, -0.1, 6, 0.58);
    addStairs(2.75, 0.15, 3.6, 0.95, 6, 0.58);

    // -----------------------------------------------------------------------
    // 8. Scattered boulders & small field instruments
    // -----------------------------------------------------------------------
    const boulders: Array<[number, number, number, string]> = [
      [-4.5, 0.6, 0.32, '#6b6365'], [-3.9, 1.2, 0.24, '#5d5a5d'], [-3.3, -0.1, 0.22, '#686163'],
      [-2.7, 1.1, 0.28, '#57565a'], [-1.9, 0.3, 0.2, '#655e60'], [-1.6, 1.8, 0.24, '#5f595b'],
      [-3.9, -1.3, 0.26, '#716a6c'], [4.55, 0.65, 0.38, '#58575c'], [3.95, 1.15, 0.26, '#666062'],
      [3.1, 1.85, 0.3, '#5e5b5f'], [2.3, 1.25, 0.22, '#6b6466'], [4.9, -2.1, 0.25, '#615f62'],
      [2.15, -0.95, 0.23, '#645d5f'], [1.35, -2.1, 0.28, '#6a6264'], [-0.4, -2.25, 0.26, '#675f61'],
      [-0.95, 1.95, 0.2, '#665b58'], [2.75, 0.5, 0.22, '#5c575a'], [5.4, -0.5, 0.24, '#59585d'],
      [-5.05, -0.8, 0.28, '#655f61'], [-2.2, -0.55, 0.18, '#7d6b62'], [1.95, 2.15, 0.2, '#615654'],
      [3.4, -0.3, 0.18, '#5e595c'], [-1.15, 0.7, 0.16, '#72635e'], [4.1, 2.1, 0.16, '#5a575b'],
    ];
    for (let i = 0; i < boulders.length; i++) {
      const [x, z, s, col] = boulders[i];
      addRock(root, s, x, terrainH(x, z) + s * 0.35, z, col, 1.1, 0.82, 1.0, i * 1.37);
    }

    const addInstrument = (x: number, z: number, ry: number, beacon: boolean) => {
      const y = terrainH(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      root.add(g);
      addBox(g, 0.26, 0.24, 0.22, 0, 0.13, 0, '#aeb5bf', { rough: 0.75 });
      addBox(g, 0.18, 0.1, 0.03, 0, 0.16, 0.115, '#4c535e', { rough: 0.6, cast: false });
      addCyl(g, 0.012, 0.012, 0.24, 4, 0.09, 0.34, -0.05, '#767e8a', { rough: 0.6 });
      if (beacon) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), beaconMat);
        b.position.set(0.09, 0.47, -0.05);
        g.add(b);
      }
    };
    addInstrument(-3.25, -0.15, 0.4, false);
    addInstrument(-0.65, 1.35, -0.5, true);
    addInstrument(4.7, 0.05, 0.8, false);
    addBox(root, 0.24, 0.22, 0.28, -2.75, terrainH(-2.75, -0.25) + 0.11, -0.25, '#878f9a', { ry: 0.3, rough: 0.8 });

    // -----------------------------------------------------------------------
    // 9. Soft ground shadow
    // -----------------------------------------------------------------------
    {
      const sh = new THREE.Mesh(
        new THREE.PlaneGeometry(15.5, 11.5),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75 }),
      );
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(1.0, Y_BOT - 0.08, 0.45);
      root.add(sh);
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
      rainSeeds[i * 4 + 2] = (rng() - 0.5) * 14;
      rainSeeds[i * 4 + 3] = 8 + rng() * 3.5;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: '#c2d8f0', transparent: true, opacity: 0, depthWrite: false });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    scene.add(rainLines);

    // -----------------------------------------------------------------------
    // Animation loop
    // -----------------------------------------------------------------------
    const bgTarget = new THREE.Color('#d6dfe6');
    const bgCurr = new THREE.Color('#d6dfe6');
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
      else bgTarget.set(isNight ? '#162035' : isRain ? '#bcc8d4' : '#d6dfe6');
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgCurr);
        scene.fog.density += ((isRain ? 0.006 : isNight ? 0.005 : 0.0024) - scene.fog.density) * 0.06;
      }

      sunLight.intensity += ((isNight ? 0.58 : isRain ? 1.05 : 1.95) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.4 : isRain ? 0.58 : 0.72) - hemiLight.intensity) * 0.06;
      fillLight.intensity += ((isNight ? 0.18 : isRain ? 0.28 : 0.34) - fillLight.intensity) * 0.06;

      const flicker = 1 + 0.09 * Math.sin(simTime * 4.3) + 0.06 * Math.sin(simTime * 9.7 + 1.4);
      const lavaBoost = isNight ? 1.7 : isRain ? 0.85 : 1.0;
      lavaMat.emissiveIntensity += (1.45 * lavaBoost * flicker - lavaMat.emissiveIntensity) * 0.15;
      craterLight.intensity += (2.6 * lavaBoost * flicker - craterLight.intensity) * 0.15;
      poolLight.intensity += (2.4 * lavaBoost * (2 - flicker) - poolLight.intensity) * 0.15;
      riverLight.intensity += (1.4 * lavaBoost * flicker - riverLight.intensity) * 0.15;
      windowMat.emissiveIntensity += ((isNight ? 2.6 : isRain ? 1.8 : 1.4) - windowMat.emissiveIntensity) * 0.08;
      beaconMat.emissiveIntensity += ((isNight ? 3.4 : 2.0) * (0.6 + 0.4 * Math.sin(simTime * 3.5)) - beaconMat.emissiveIntensity) * 0.12;

      rainLines.visible = isRain || rainMat.opacity > 0.01;
      rainMat.opacity += ((isRain ? 0.48 : 0) - rainMat.opacity) * 0.08;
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
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Sprite) {
          obj.geometry?.dispose?.();
          const m = obj.material as THREE.Material | THREE.Material[];
          if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
          else m?.dispose();
        }
      });
      matCache.forEach((m) => m.dispose());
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
      aria-label="Interactive low-poly Volcano Observatory diorama"
    />
  );
}

export default VolcanoObservatory;
