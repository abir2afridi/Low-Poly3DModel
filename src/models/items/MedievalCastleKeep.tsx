import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface MedievalCastleKeepProps {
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
  c.offsetHSL((seed - 0.5) * 0.012, (seed - 0.5) * amount * 0.25, (seed - 0.5) * amount);
  return c;
}

function mixC(a: THREE.Color, b: THREE.Color, t: number): THREE.Color {
  return a.clone().lerp(b, clamp01(t));
}

// ---------------------------------------------------------------------------
// World layout (camera sits on +Z looking toward -Z, island is a diamond)
// ---------------------------------------------------------------------------
const CASTLE_Z = -2.3;
const BASE_Y = 1.12;
const MOAT_Y = 0.9;
const STREAM_Y = 1.0;
const POOL_Y = -0.45;
const POOL_BED = -0.88;
const TERR_Y = 0.42;
const PLAT_Y = 0.07;
const ANG = 140;

function islandR(theta: number): number {
  const c1 = Math.abs(Math.cos(theta - Math.PI / 4));
  const c2 = Math.abs(Math.cos(theta + Math.PI / 4));
  const n = 9;
  const base = 5.38 / Math.pow(Math.pow(c1, n) + Math.pow(c2, n), 1 / n);
  return base * (1 + 0.018 * Math.sin(3 * theta + 0.8) + 0.014 * Math.sin(5 * theta + 0.2));
}

function castleM(x: number, z: number): number {
  const dz = z - CASTLE_Z;
  const lx = (x - dz) * 0.70710678;
  const lz = (x + dz) * 0.70710678;
  return Math.max(Math.abs(lx), Math.abs(lz));
}

// Back edge of the front pool as a function of x
const POOL_BACK: Array<[number, number]> = [
  [-5.9, 0.86],
  [-4.6, 0.95],
  [-3.7, 1.03],
  [-3.4, 1.04],
  [-3.0, 1.1],
  [-2.72, 1.95],
  [-2.4, 2.52],
  [-1.85, 3.15],
  [-1.02, 3.74],
  [-0.19, 3.88],
  [0.64, 3.59],
  [1.05, 3.15],
  [1.5, 2.95],
  [2.0, 2.72],
  [2.6, 2.42],
];

function poolBackZ(x: number): number {
  const t = POOL_BACK;
  if (x <= t[0][0]) return t[0][1];
  if (x >= t[t.length - 1][0]) return t[t.length - 1][1];
  for (let i = 0; i < t.length - 1; i++) {
    if (x <= t[i + 1][0]) {
      const f = (x - t[i][0]) / (t[i + 1][0] - t[i][0]);
      return t[i][1] + (t[i + 1][1] - t[i][1]) * f;
    }
  }
  return t[t.length - 1][1];
}

// Stream from the moat (left tower side) to the waterfall lip
const STREAM_CTRL: Array<[number, number]> = [
  [-2.55, -2.3],
  [-2.82, -1.55],
  [-2.97, -0.8],
  [-3.03, -0.1],
  [-3.0, 0.5],
  [-3.0, 1.04],
];

interface StreamSample {
  x: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
}

let streamCache: StreamSample[] | null = null;

function getStreamSamples(): StreamSample[] {
  if (streamCache) return streamCache;
  const curve = new THREE.CatmullRomCurve3(
    STREAM_CTRL.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.5,
  );
  const n = 40;
  const pts = curve.getPoints(n - 1);
  const out: StreamSample[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    out.push({ x: pts[i].x, z: pts[i].z, tx, tz, nx: tz, nz: -tx });
  }
  streamCache = out;
  return out;
}

function streamSigned(x: number, z: number): number {
  const s = getStreamSamples();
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
    const v = d - 0.3;
    if (v < best) best = v;
  }
  return best;
}

function terrainH(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const m = castleM(x, z);
  let h =
    BASE_Y -
    0.1 * smoothstep(2.0, 3.0, m) -
    0.5 * smoothstep(2.6, 4.6, m) -
    0.45 * smoothstep(4.4, 7.2, r);
  h += 0.03 * Math.sin(x * 1.1 + 0.6) * Math.cos(z * 0.95 - 0.3);

  // front terrace (also wraps around the right side of the path loop)
  const zg = 0.15 - 1.85 * smoothstep(0.55, 1.5, x) - 1.85 * smoothstep(-1.55, -2.15, x);
  const leftCut = 1 - smoothstep(-3.0, -3.5, x);
  const tm = smoothstep(1.95, 2.8, m) * smoothstep(zg, zg + 0.6, z) * leftCut;
  const th =
    TERR_Y +
    0.22 * (1 - smoothstep(2.0, 3.2, m)) +
    0.03 * Math.sin(x * 1.4 + 0.5) * Math.cos(z * 1.15 + 0.4);
  h = h * (1 - tm) + th * tm;

  // rocky knoll on the right
  const kd = Math.hypot((x - 4.35) / 0.85, (z - 0.45) / 1.05);
  h += 0.42 * (1 - smoothstep(0.52, 0.82, kd));

  // left plateau with pines
  const pm =
    smoothstep(-3.2, -3.75, x) * smoothstep(-2.5, -1.7, z) * (1 - smoothstep(1.9, 2.8, z));
  h = h * (1 - pm * 0.96) + PLAT_Y * pm * 0.96;

  // stream corridor ridge + channel
  const ss0 = streamSigned(x, z);
  h += (1.1 - h) * (1 - smoothstep(0.1, 0.62, ss0)) * 0.94;
  const carveS = 1 - smoothstep(-0.22, 0.06, ss0);
  h = h * (1 - carveS) + 0.8 * carveS;

  // moat channel around the curtain wall
  const moat = smoothstep(1.6, 1.66, m) * (1 - smoothstep(1.98, 2.1, m));
  h = h * (1 - moat) + 0.74 * moat;

  // front pool basin
  const pz = poolBackZ(x);
  const inX = smoothstep(-6.0, -5.4, x) * (1 - smoothstep(2.45, 2.95, x));
  const pmk = smoothstep(0.0, 0.2, z - pz) * inX;
  h = h * (1 - pmk) + POOL_BED * pmk;
  return h;
}

function boundaryTopY(theta: number): number {
  const R = islandR(theta);
  const x = Math.cos(theta) * R;
  const z = Math.sin(theta) * R;
  const h = terrainH(x, z);
  if (z > poolBackZ(x) && x > -6.0 && x < 2.95) return POOL_Y - 0.03;
  return h;
}

const C = {
  grassLight: new THREE.Color('#9fc35f'),
  grassMid: new THREE.Color('#85ad52'),
  grassDark: new THREE.Color('#6a9444'),
  grassLip: new THREE.Color('#7fa650'),
  soilTop: new THREE.Color('#ab7a54'),
  soilLight: new THREE.Color('#bb8a62'),
  soilMid: new THREE.Color('#8a6047'),
  soilDeep: new THREE.Color('#6f4d3a'),
  rockLight: new THREE.Color('#8f959d'),
  rockMid: new THREE.Color('#79808a'),
  rockDark: new THREE.Color('#626973'),
  rockDeep: new THREE.Color('#4d535c'),
  rockTan: new THREE.Color('#a07d5a'),
  rockTanDark: new THREE.Color('#83664c'),
  pebble: new THREE.Color('#b08a66'),
  waterDeep: new THREE.Color('#2f7396'),
  waterMid: new THREE.Color('#3f8fb0'),
  waterLight: new THREE.Color('#74bcd6'),
  waterBright: new THREE.Color('#9fd4e4'),
  foam: new THREE.Color('#e6f5f9'),
  riverBed: new THREE.Color('#3a7287'),
  bank: new THREE.Color('#a98966'),
  stone: new THREE.Color('#9da3ac'),
  stoneLight: new THREE.Color('#b0b6be'),
  stoneDark: new THREE.Color('#868c96'),
  stoneShadow: new THREE.Color('#6a707a'),
  roof: new THREE.Color('#3f4863'),
  roofLight: new THREE.Color('#4b5575'),
  roofDark: new THREE.Color('#333b53'),
  banner: new THREE.Color('#c33a30'),
  wood: new THREE.Color('#a3764e'),
  woodLight: new THREE.Color('#bf9165'),
  woodMid: new THREE.Color('#8f6743'),
  woodDark: new THREE.Color('#73523a'),
  plank: new THREE.Color('#8a6340'),
  pineMid: new THREE.Color('#4f8a4e'),
  pineLight: new THREE.Color('#629f5b'),
  pineDark: new THREE.Color('#3d7343'),
  trunk: new THREE.Color('#7a5233'),
  bushMid: new THREE.Color('#6fa054'),
  bushLight: new THREE.Color('#84b465'),
  rockGray: new THREE.Color('#9aa0a5'),
  rockGrayDark: new THREE.Color('#7c8288'),
  cobble: new THREE.Color('#c1b399'),
  cobbleLight: new THREE.Color('#d3c5ab'),
  cobbleDark: new THREE.Color('#a2947c'),
  cobbleGap: new THREE.Color('#85775f'),
  glow: new THREE.Color('#ffd98a'),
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
  g.addColorStop(0, 'rgba(52, 64, 84, 0.62)');
  g.addColorStop(0.55, 'rgba(52, 64, 84, 0.34)');
  g.addColorStop(1, 'rgba(52, 64, 84, 0)');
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
  g.addColorStop(0, 'rgba(255, 228, 170, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 196, 110, 0.45)');
  g.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFlagGeo(w: number, h: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, h / 2);
  s.lineTo(w, h / 2);
  s.lineTo(w * 0.72, 0);
  s.lineTo(w, -h / 2);
  s.lineTo(0, -h / 2);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function MedievalCastleKeep({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: MedievalCastleKeepProps) {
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
    renderer.toneMappingExposure = 0.93;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e9ecf1');
    scene.fog = new THREE.FogExp2('#e9ecf1', 0.0022);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.26;
    roomEnv.dispose();

    const ELEV = (34 * Math.PI) / 180;
    const defaultTarget = new THREE.Vector3(0.0, 1.35, 0.1);
    const defaultCamPos = new THREE.Vector3(
      defaultTarget.x,
      defaultTarget.y + 50 * Math.sin(ELEV),
      defaultTarget.z + 50 * Math.cos(ELEV),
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
    const hemiLight = new THREE.HemisphereLight('#e8f0ff', '#7f8f72', 0.6);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff1d8', 2.05);
    sunLight.position.set(-11, 22, 9);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 75;
    const ext = 10.5;
    sunLight.shadow.camera.left = -ext;
    sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext;
    sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight('#dbe6ff', 0.3);
    fillLight.position.set(11, 9, 13);
    scene.add(fillLight);

    // -----------------------------------------------------------------------
    // Shared materials & textures
    // -----------------------------------------------------------------------
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    const waterVcMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
      flatShading: true,
    });
    const fallMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.25,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#ffe2a4',
      emissive: '#ff9824',
      emissiveIntensity: 2.3,
      roughness: 0.4,
      flatShading: true,
      side: THREE.DoubleSide,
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
    const bannerMat = new THREE.MeshStandardMaterial({
      color: C.banner,
      roughness: 0.75,
      flatShading: true,
      side: THREE.DoubleSide,
    });

    const rng = createRng(55211);
    const root = new THREE.Group();
    scene.add(root);

    // -----------------------------------------------------------------------
    // Primitive helpers
    // -----------------------------------------------------------------------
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
    const addBlob = (
      parent: THREE.Object3D,
      radius: number,
      x: number,
      y: number,
      z: number,
      color: string | THREE.Color,
      sx = 1,
      sy = 1,
      sz = 1,
      ry = 0,
    ) => {
      const mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(radius, 0),
        typeof color === 'string' ? mat(color, 0.9) : new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true }),
      );
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.y = ry;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    const pushTri = (
      pos: number[],
      col: number[],
      a: number[],
      b: number[],
      c: number[],
      color: THREE.Color,
    ) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (let k = 0; k < 3; k++) col.push(color.r, color.g, color.b);
    };
    const pushTriUp = (
      pos: number[],
      col: number[],
      a: number[],
      b: number[],
      c: number[],
      color: THREE.Color,
    ) => {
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
      const l = Math.hypot(nx, ny, nz) || 1;
      return ny / l;
    };
    const finishGeo = (pos: number[], col: number[]) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
      geo.computeVertexNormals();
      return geo;
    };

    // -----------------------------------------------------------------------
    // 1. Top terrain (polar grid)
    // -----------------------------------------------------------------------
    const FRACS = [
      0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.54, 0.58, 0.62, 0.66, 0.7, 0.73,
      0.76, 0.79, 0.82, 0.85, 0.875, 0.9, 0.925, 0.945, 0.962, 0.978, 0.99, 1.0,
    ];
    const grid: number[][][] = [];
    for (let i = 0; i < FRACS.length; i++) {
      const row: number[][] = [];
      for (let a = 0; a <= ANG; a++) {
        const th = ((a % ANG) / ANG) * Math.PI * 2;
        const R = islandR(th) * FRACS[i];
        const x = Math.cos(th) * R;
        const z = Math.sin(th) * R;
        const y = i === FRACS.length - 1 ? boundaryTopY(th) : terrainH(x, z);
        row.push([x, y, z]);
      }
      grid.push(row);
    }

    const terrainColor = (cx: number, cy: number, cz: number, ny: number): THREE.Color => {
      const j = hash2D(cx * 3.1 + 1.3, cz * 3.1 - 0.7);
      const pz = poolBackZ(cx);
      if (cz > pz - 0.04 && cx > -6.0 && cx < 2.95 && cy < POOL_Y + 0.06) {
        const r = Math.hypot(cx, cz);
        const dB = islandR(Math.atan2(cz, cx)) - r;
        const edge = Math.min(cz - pz, dB);
        const base = mixC(C.riverBed, C.waterDeep, 0.3 + 0.5 * j);
        const edgeTan = 1 - clamp01(dB / 0.35);
        const bankTan = 1 - clamp01(Math.abs(cz - pz - 0.05) / 0.3);
        return mixC(base, C.bank, clamp01(edgeTan * 0.8 + bankTan * 0.35));
      }
      const s = streamSigned(cx, cz);
      if (s < 0.1 && cy < 0.97 && cz < 1.25) return mixC(C.riverBed, C.waterDeep, j);
      const m = castleM(cx, cz);
      if (m > 1.58 && m < 2.12 && cy < 0.88) return mixC(C.riverBed, C.waterDeep, j);
      if (ny < 0.62) {
        const base = mixC(C.rockTan, C.rockTanDark, j);
        return varyColor(base, 0.1, hash2D(cx * 1.9, cz * 1.9));
      }
      const patch = clamp01(0.5 + 0.3 * Math.sin(cx * 0.95 + 0.5) + 0.25 * Math.cos(cz * 1.1 - 0.4));
      let base = mixC(C.grassMid, C.grassLight, clamp01(patch * 0.75 + (j - 0.5) * 0.5));
      if (j < 0.22) base = mixC(base, C.grassDark, 0.5);
      return varyColor(base, 0.1, hash2D(cx * 2.3 + 7.1, cz * 2.3 - 3.3));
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
          const c1 = terrainColor((A[0] + B[0] + Cc[0]) / 3, (A[1] + B[1] + Cc[1]) / 3, (A[2] + B[2] + Cc[2]) / 3, ny1);
          pushTri(pos, col, A, B, Cc, c1);
          const ny2 = triNy(A, Cc, D);
          const c2 = terrainColor((A[0] + Cc[0] + D[0]) / 3, (A[1] + Cc[1] + D[1]) / 3, (A[2] + Cc[2] + D[2]) / 3, ny2);
          pushTri(pos, col, A, Cc, D, c2);
        }
      }
      const terrainMesh = new THREE.Mesh(finishGeo(pos, col), vcMat);
      terrainMesh.castShadow = true;
      terrainMesh.receiveShadow = true;
      root.add(terrainMesh);
    }

    // -----------------------------------------------------------------------
    // 2. Island strata sides
    // -----------------------------------------------------------------------
    const buildBand = (
      rows: Array<{ y: number | ((th: number) => number); f: number }>,
      colorFn: (th: number, yMid: number, j: number) => THREE.Color,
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
          const j = hash2D(th0 * 2.7 + i * 3.1, yAt(r0, th0) * 3.3);
          const cm = (th0 + th1) / 2;
          const ym = (A[1] + Cc[1]) / 2;
          const c1 = colorFn(cm, ym, j);
          pushTri(pos, col, A, B, Cc, c1);
          const c2 = colorFn(cm, ym, hash2D(th1 * 2.1 + i, ym * 4.7));
          pushTri(pos, col, A, Cc, D, c2);
        }
      }
      const mesh = new THREE.Mesh(finishGeo(pos, col), vcMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    };

    const topY = (th: number) => boundaryTopY(th);
    // grass lip
    buildBand(
      [
        { y: topY, f: 1.0 },
        { y: (th) => topY(th) - 0.16, f: 1.006 },
      ],
      (th, ym, j) => varyColor(mixC(C.grassLip, C.grassDark, j * 0.6), 0.08, j),
    );
    // upper soil
    buildBand(
      [
        { y: (th) => topY(th) - 0.16, f: 1.006 },
        { y: -0.8, f: 1.016 },
      ],
      (th, ym, j) => varyColor(mixC(C.soilLight, C.soilTop, j), 0.1, j),
    );
    // lower soil
    buildBand(
      [
        { y: -0.8, f: 1.016 },
        { y: -1.42, f: 1.024 },
      ],
      (th, ym, j) => varyColor(mixC(C.soilMid, C.soilDeep, j * 0.8), 0.1, j),
    );
    // upper rock
    buildBand(
      [
        { y: -1.42, f: 1.024 },
        { y: -2.02, f: 1.026 },
      ],
      (th, ym, j) => varyColor(mixC(C.rockLight, C.rockMid, j), 0.12, j),
    );
    // rock bevel
    buildBand(
      [
        { y: -2.02, f: 1.026 },
        { y: -2.38, f: 0.95 },
      ],
      (th, ym, j) => varyColor(mixC(C.rockMid, C.rockDark, j), 0.12, j),
    );
    // bottom bevel
    buildBand(
      [
        { y: -2.38, f: 0.95 },
        { y: -2.56, f: 0.82 },
      ],
      (th, ym, j) => varyColor(mixC(C.rockDark, C.rockDeep, j), 0.1, j),
    );
    // bottom cap
    {
      const pos: number[] = [];
      const col: number[] = [];
      const f = 0.82;
      const yB = -2.56;
      const yC = -2.64;
      for (let a = 0; a < ANG; a++) {
        const th0 = (a / ANG) * Math.PI * 2;
        const th1 = ((a + 1) / ANG) * Math.PI * 2;
        const R0 = islandR(th0) * f;
        const R1 = islandR(th1) * f;
        const A = [Math.cos(th0) * R0, yB, Math.sin(th0) * R0];
        const B = [Math.cos(th1) * R1, yB, Math.sin(th1) * R1];
        const Cc = [0, yC, 0];
        pushTri(pos, col, A, Cc, B, varyColor(C.rockDeep, 0.1, hash2D(th0 * 3.3, 1.7)));
      }
      const cap = new THREE.Mesh(finishGeo(pos, col), vcMat);
      root.add(cap);
    }

    // pebbles stuck in the soil bands
    {
      const pebSpots: Array<[number, number, number]> = [
        [-1.9, -0.62, 0.09],
        [-1.55, -0.92, 0.07],
        [-1.25, -0.7, 0.06],
        [-0.55, -0.86, 0.08],
        [0.15, -0.68, 0.07],
        [0.75, -0.95, 0.09],
        [1.2, -0.75, 0.06],
        [1.62, -0.6, 0.08],
        [-2.2, -0.8, 0.06],
        [-0.95, -0.45, 0.06],
        [0.42, -1.25, 0.07],
        [-1.5, -1.3, 0.07],
        [1.0, -1.35, 0.08],
        [-0.2, -1.4, 0.06],
        [2.05, -0.9, 0.06],
      ];
      for (const [th, y, s] of pebSpots) {
        const R = islandR(th) * 1.03;
        const m = new THREE.Mesh(
          new THREE.DodecahedronGeometry(s, 0),
          mat(C.pebble.getStyle(), 0.9),
        );
        m.position.set(Math.cos(th) * R, y, Math.sin(th) * R);
        m.scale.set(1, 0.8, 0.55);
        m.rotation.y = -th;
        m.castShadow = true;
        root.add(m);
      }
    }

    // -----------------------------------------------------------------------
    // 3. Water: pool, stream, moat, waterfall
    // -----------------------------------------------------------------------
    {
      // --- front pool ---
      const pos: number[] = [];
      const col: number[] = [];
      const X0 = -5.9;
      const X1 = 2.9;
      const Z1 = 7.1;
      const step = 0.19;
      const nx = Math.ceil((X1 - X0) / step);
      const nz = Math.ceil((Z1 - 0.7) / step);
      const clampPt = (x: number, z: number): [number, number] => {
        const th = Math.atan2(z, x);
        const R = islandR(th);
        const r = Math.hypot(x, z);
        let px = x;
        let pz = z;
        if (r > R - 0.01) {
          const k = (R - 0.005) / r;
          px = x * k;
          pz = z * k;
        }
        const pb = poolBackZ(px);
        if (pz < pb - 0.05) pz = pb - 0.05;
        return [px, pz];
      };
      const inPool = (x: number, z: number) => {
        const r = Math.hypot(x, z);
        const R = islandR(Math.atan2(z, x));
        return r < R + 0.02 && z > poolBackZ(x) - 0.08 && x > X0 && x < X1;
      };
      const poolColor = (cx: number, cz: number, j: number) => {
        const pz = poolBackZ(cx);
        const dBack = cz - pz;
        const r = Math.hypot(cx, cz);
        const dB = islandR(Math.atan2(cz, cx)) - r;
        const edge = Math.min(dBack, dB);
        const wf = Math.hypot(cx + 3.0, cz - 1.55);
        let c = mixC(C.waterDeep, C.waterMid, 0.35 + 0.45 * j);
        c = mixC(c, C.waterLight, clamp01(1 - edge / 0.6) * 0.6);
        c = mixC(c, C.foam, clamp01(1 - wf / 0.85) * (0.2 + 0.32 * j));
        const qx = Math.round(cx * 2.2) / 2.2;
        const qz = Math.round(cz * 2.2) / 2.2;
        return varyColor(c, 0.03, hash2D(qx * 3.1 + 2.2, qz * 3.1 - 1.4));
      };
      for (let i = 0; i < nx; i++) {
        const xa = X0 + i * step;
        const xb = xa + step;
        for (let k = 0; k < nz; k++) {
          const za = 0.7 + k * step;
          const zb = za + step;
          if (!inPool(xa, za) && !inPool(xb, za) && !inPool(xa, zb) && !inPool(xb, zb)) continue;
          if (!inPool((xa + xb) / 2, (za + zb) / 2)) continue;
          const A0 = clampPt(xa, za);
          const B0 = clampPt(xb, za);
          const C0 = clampPt(xb, zb);
          const D0 = clampPt(xa, zb);
          const A = [A0[0], POOL_Y, A0[1]];
          const B = [B0[0], POOL_Y, B0[1]];
          const Cc = [C0[0], POOL_Y, C0[1]];
          const D = [D0[0], POOL_Y, D0[1]];
          const j1 = hash2D(xa * 2.3 + 0.4, za * 2.3 - 0.2);
          pushTriUp(pos, col, A, B, Cc, poolColor((xa + xb) / 2, (za + zb) / 2, j1));
          const j2 = hash2D(xb * 2.7 + 1.1, zb * 2.7 + 0.6);
          pushTriUp(pos, col, A, Cc, D, poolColor((xa + xb) / 2, (za + zb) / 2, j2));
        }
      }
      const poolMesh = new THREE.Mesh(finishGeo(pos, col), waterVcMat);
      poolMesh.receiveShadow = true;
      root.add(poolMesh);

      // water cut face along the rim of the pool
      const wPos: number[] = [];
      const wCol: number[] = [];
      for (let a = 0; a < ANG; a++) {
        const th0 = (a / ANG) * Math.PI * 2;
        const th1 = ((a + 1) / ANG) * Math.PI * 2;
        const xm = Math.cos((th0 + th1) / 2) * islandR((th0 + th1) / 2);
        const zm = Math.sin((th0 + th1) / 2) * islandR((th0 + th1) / 2);
        if (!(zm > poolBackZ(xm) && xm > -6.0 && xm < 2.95)) continue;
        const R0 = islandR(th0) * 1.002;
        const R1 = islandR(th1) * 1.002;
        const A = [Math.cos(th0) * R0, POOL_Y + 0.005, Math.sin(th0) * R0];
        const B = [Math.cos(th1) * R1, POOL_Y + 0.005, Math.sin(th1) * R1];
        const Cc = [Math.cos(th1) * R1 * 0.999, POOL_Y - 0.26, Math.sin(th1) * R1 * 0.999];
        const D = [Math.cos(th0) * R0 * 0.999, POOL_Y - 0.26, Math.sin(th0) * R0 * 0.999];
        const c = mixC(C.waterLight, C.waterBright, hash2D(th0 * 3.1, 2.2));
        pushTri(wPos, wCol, A, B, Cc, c);
        pushTri(wPos, wCol, A, Cc, D, c.clone().offsetHSL(0, 0, -0.04));
      }
      const cutMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.3,
        transparent: true,
        opacity: 0.85,
        flatShading: true,
        side: THREE.DoubleSide,
      });
      root.add(new THREE.Mesh(finishGeo(wPos, wCol), cutMat));
    }

    {
      // --- stream ribbon ---
      const samples = getStreamSamples();
      const pos: number[] = [];
      const col: number[] = [];
      const cols = [-1, -0.5, 0, 0.5, 1];
      const rows: number[][][] = [];
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (s.z > 1.07) break;
        const row: number[][] = [];
        for (const c of cols) {
          const hw = 0.3 * c * (s.z > 0.9 ? 1.08 : 1);
          row.push([s.x + s.nx * hw, STREAM_Y, s.z + s.nz * hw]);
        }
        rows.push(row);
      }
      for (let i = 0; i < rows.length - 1; i++) {
        for (let k = 0; k < cols.length - 1; k++) {
          const A = rows[i][k];
          const B = rows[i][k + 1];
          const Cc = rows[i + 1][k + 1];
          const D = rows[i + 1][k];
          const j = hash2D(i * 1.7 + k * 2.3, 0.4);
          let c = mixC(C.waterMid, C.waterLight, 0.35 + 0.5 * j);
          if (j > 0.82) c = mixC(c, C.foam, 0.6);
          pushTriUp(pos, col, A, B, Cc, c);
          pushTriUp(pos, col, A, Cc, D, c.clone().offsetHSL(0, 0, (j - 0.5) * 0.05));
        }
      }
      const streamMesh = new THREE.Mesh(finishGeo(pos, col), waterVcMat);
      streamMesh.receiveShadow = true;
      root.add(streamMesh);
    }

    {
      // --- moat ring (local square coords transformed to world) ---
      const pos: number[] = [];
      const col: number[] = [];
      const SEG = 96;
      const toWorld = (lx: number, lz: number): [number, number] => [
        (lx + lz) * 0.70710678,
        (-lx + lz) * 0.70710678 + CASTLE_Z,
      ];
      const ringPt = (ang: number, m: number): [number, number] => {
        const cx = Math.cos(ang);
        const cz = Math.sin(ang);
        const k = 1 / Math.max(Math.abs(cx), Math.abs(cz));
        return toWorld(cx * k * m, cz * k * m);
      };
      const mA = 1.64;
      const mB = 1.98;
      for (let a = 0; a < SEG; a++) {
        const a0 = (a / SEG) * Math.PI * 2;
        const a1 = ((a + 1) / SEG) * Math.PI * 2;
        const p0 = ringPt(a0, mA);
        const p1 = ringPt(a1, mA);
        const p2 = ringPt(a1, mB);
        const p3 = ringPt(a0, mB);
        const A = [p0[0], MOAT_Y, p0[1]];
        const B = [p3[0], MOAT_Y, p3[1]];
        const Cc = [p2[0], MOAT_Y, p2[1]];
        const D = [p1[0], MOAT_Y, p1[1]];
        const j = hash2D(a * 1.3, 0.7);
        let c = mixC(C.waterDeep, C.waterMid, 0.35 + 0.5 * j);
        const mx = (p0[0] + p2[0]) / 2;
        const mz = (p0[1] + p2[1]) / 2;
        if (Math.hypot(mx + 3.0, mz - 1.2) < 0.9) c = mixC(c, C.waterLight, 0.6);
        if (j > 0.86) c = mixC(c, C.waterLight, 0.55);
        pushTriUp(pos, col, A, B, Cc, c);
        pushTriUp(pos, col, A, Cc, D, c.clone().offsetHSL(0, 0, (j - 0.5) * 0.06));
      }
      const moatMesh = new THREE.Mesh(finishGeo(pos, col), waterVcMat);
      moatMesh.receiveShadow = true;
      root.add(moatMesh);
    }

    // --- waterfall sheet + foam ---
    const foamBlobs: THREE.Mesh[] = [];
    {
      const pos: number[] = [];
      const col: number[] = [];
      const NU = 7;
      const NV = 10;
      const pt = (u: number, v: number): number[] => {
        const w = 0.92 * (1 - 0.08 * v);
        const x = -3.0 + (u - 0.5) * w;
        const z = 1.1 + 0.5 * Math.pow(v, 1.1);
        const y = 1.02 - 1.5 * v;
        return [x, y, z];
      };
      for (let iv = 0; iv < NV; iv++) {
        for (let iu = 0; iu < NU; iu++) {
          const u0 = iu / NU;
          const u1 = (iu + 1) / NU;
          const v0 = iv / NV;
          const v1 = (iv + 1) / NV;
          const A = pt(u0, v0);
          const B = pt(u1, v0);
          const Cc = pt(u1, v1);
          const D = pt(u0, v1);
          const j = hash2D(iu * 1.9 + 0.3, iv * 2.7 + 0.8);
          let c = mixC(C.waterLight, C.waterBright, 0.3 + 0.5 * j);
          c = mixC(c, C.foam, clamp01(v0 * 0.75 + (j - 0.35) * 0.7));
          pushTri(pos, col, A, B, Cc, c);
          const j2 = hash2D(iu * 2.3 + 1.4, iv * 3.1 + 0.2);
          let c2 = mixC(C.waterLight, C.waterBright, 0.3 + 0.5 * j2);
          c2 = mixC(c2, C.foam, clamp01(v0 * 0.75 + (j2 - 0.35) * 0.7));
          pushTri(pos, col, A, Cc, D, c2);
        }
      }
      const fall = new THREE.Mesh(finishGeo(pos, col), fallMat);
      root.add(fall);

      // foam at the base
      for (let i = 0; i < 8; i++) {
        const fx = -3.4 + (i / 7) * 0.82 + (rng() - 0.5) * 0.1;
        const fz = 1.58 + rng() * 0.24;
        const fb = addBlob(root, 0.11 + rng() * 0.05, fx, POOL_Y + 0.03, fz, '#eef9fc', 1.2, 0.55, 1.1, rng() * 3);
        (fb.material as THREE.MeshStandardMaterial).roughness = 0.5;
        foamBlobs.push(fb);
      }
      // sparkles
      for (let i = 0; i < 12; i++) {
        const sx = -3.5 + rng() * 1.05;
        const sy = POOL_Y + 0.08 + rng() * 0.42;
        const sz = 1.5 + rng() * 0.5;
        const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.035 + rng() * 0.02, 0), mat('#ffffff', 0.3));
        sp.position.set(sx, sy, sz);
        (sp.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#cfeaf5');
        (sp.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5;
        root.add(sp);
      }
    }

    // -----------------------------------------------------------------------
    // 4. Curved stone retaining wall above the pool
    // -----------------------------------------------------------------------
    {
      const wallCtrl: THREE.Vector3[] = [];
      for (let i = 5; i <= 11; i++) {
        wallCtrl.push(new THREE.Vector3(POOL_BACK[i][0], 0, POOL_BACK[i][1] - 0.07));
      }
      const curve = new THREE.CatmullRomCurve3(wallCtrl, false, 'catmullrom', 0.5);
      const N = 17;
      const pts = curve.getPoints(N);
      const wallColors = ['#aab0b8', '#9fa5ae', '#b4bac1', '#969ca5', '#b0b6bd'];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz);
        const mx = (a.x + b.x) / 2;
        const mz = (a.z + b.z) / 2;
        const courses: Array<[number, number, number, number]> = [
          [-0.72, 0.52, 0.32, 0.03],
          [-0.3, 0.34, 0.3, 0.0],
          [0.03, 0.3, 0.28, 0.012],
          [0.32, 0.26, 0.27, 0.02],
        ];
        const baseTones = ['#7c8892', '#74808a'];
        for (let ci = 0; ci < courses.length; ci++) {
          const [cy, ch, cd, off] = courses[ci];
          const blocks = ci === 0 ? 1 : 2;
          for (let bi = 0; bi < blocks; bi++) {
            const f = blocks === 1 ? 0 : (bi - 0.5) * 0.5;
            const shift = ci % 2 === 0 ? 0.02 : -0.02;
            const bx = mx + Math.sin(yaw) * len * (f + shift * 0.2);
            const bz = mz + Math.cos(yaw) * len * (f + shift * 0.2);
            const colr = ci === 0 ? baseTones[(i + bi) % 2] : wallColors[Math.floor(hash2D(i * 1.7 + ci * 2.3, bi * 3.1 + 0.4) * wallColors.length) % wallColors.length];
            addBox(
              root,
              cd + off,
              ch,
              len / blocks + 0.015,
              bx,
              cy,
              bz,
              colr,
              { ry: yaw, rough: 0.9 },
            );
          }
        }
        // cap stones
        addBox(root, 0.36, 0.11, len + 0.03, mx, 0.49, mz, i % 2 === 0 ? '#bcc1c8' : '#b1b7be', { ry: yaw, rough: 0.88 });
      }
    }

    // -----------------------------------------------------------------------
    // 5. Cobblestone path loop on the terrace
    // -----------------------------------------------------------------------
    {
      const pathCtrl: Array<[number, number]> = [
        [-2.3, -1.46],
        [-2.56, -1.12],
        [-2.66, -0.66],
        [-2.46, -0.16],
        [-1.92, 0.24],
        [-1.28, 0.6],
        [-0.6, 0.94],
        [0.08, 1.3],
        [0.74, 1.52],
        [1.36, 1.32],
        [1.8, 0.8],
        [2.02, 0.14],
        [2.08, -0.5],
        [2.04, -1.06],
        [2.28, -1.46],
      ];
      const curve = new THREE.CatmullRomCurve3(
        pathCtrl.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        false,
        'catmullrom',
        0.5,
      );
      const N = 150;
      const pts = curve.getPoints(N);
      const cols = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1];
      const rows: number[][][] = [];
      for (let i = 0; i <= N; i++) {
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(N, i + 1)];
        let tx = next.x - prev.x;
        let tz = next.z - prev.z;
        const l = Math.hypot(tx, tz) || 1;
        tx /= l;
        tz /= l;
        const nx = tz;
        const nz = -tx;
        const row: number[][] = [];
        for (const c of cols) {
          const hw = 0.37 * c * (1 + 0.07 * Math.sin(i * 1.9 + c));
          const x = p.x + nx * hw;
          const z = p.z + nz * hw;
          row.push([x, terrainH(x, z) + 0.09, z]);
        }
        rows.push(row);
      }
      const pos: number[] = [];
      const col: number[] = [];
      for (let i = 0; i < rows.length - 1; i++) {
        for (let k = 0; k < cols.length - 1; k++) {
          const A = rows[i][k];
          const B = rows[i][k + 1];
          const Cc = rows[i + 1][k + 1];
          const D = rows[i + 1][k];
          const edge = k === 0 || k === cols.length - 2;
          const j = hash2D(i * 2.1 + k * 3.7, 1.1);
          let c = mixC(C.cobble, C.cobbleLight, j);
          if (j < 0.34) c = mixC(c, C.cobbleDark, 0.75);
          if (edge) c = mixC(c, C.cobbleGap, 0.55);
          const gap1 = hash2D(i * 1.13 + 0.3, k * 0.71 + 0.9) > 0.86;
          if (gap1) c = mixC(c, C.cobbleGap, 0.7);
          pushTriUp(pos, col, A, B, Cc, c);
          const j2 = hash2D(i * 3.3 + k * 1.3 + 0.7, 2.3);
          let c2 = mixC(C.cobble, C.cobbleLight, j2);
          if (j2 < 0.3) c2 = mixC(c2, C.cobbleDark, 0.7);
          if (edge) c2 = mixC(c2, C.cobbleGap, 0.55);
          if (gap1) c2 = mixC(c2, C.cobbleGap, 0.7);
          pushTriUp(pos, col, A, Cc, D, c2);
        }
      }
      const pathMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        flatShading: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const pathMesh = new THREE.Mesh(finishGeo(pos, col), pathMat);
      pathMesh.receiveShadow = true;
      root.add(pathMesh);
    }

    // -----------------------------------------------------------------------
    // 6. Castle (local frame rotated 45deg, corners at the four towers)
    // -----------------------------------------------------------------------
    const castle = new THREE.Group();
    castle.position.set(0, BASE_Y, CASTLE_Z);
    castle.rotation.y = Math.PI / 4;
    root.add(castle);

    const lanternLights: THREE.PointLight[] = [];
    const glowSprites: THREE.Sprite[] = [];
    const flags: Array<{ pivot: THREE.Group; phase: number }> = [];
    const stoneTones = ['#8b919b', '#9399a2', '#838993', '#8f959e', '#7d838d'];
    const roofTones = ['#2f374f', '#37415e', '#2a3146', '#333c56'];
    const addSprite = (parent: THREE.Object3D, x: number, y: number, z: number, scale: number, opacity = 0.85) => {
      const m = new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ffd28c',
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const s = new THREE.Sprite(m);
      s.position.set(x, y, z);
      s.scale.setScalar(scale);
      parent.add(s);
      glowSprites.push(s);
      return s;
    };

    const addTorus = (
      parent: THREE.Object3D,
      radius: number,
      tube: number,
      x: number,
      y: number,
      z: number,
      color: string,
      o: Opts & { arc?: number } = {},
    ) => {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(radius, tube, 5, 10, o.arc ?? Math.PI),
        mat(color, 0.88),
      );
      mesh.position.set(x, y, z);
      if (o.rx) mesh.rotation.x = o.rx;
      if (o.ry) mesh.rotation.y = o.ry;
      if (o.rz) mesh.rotation.z = o.rz;
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // ---- curtain walls ----
    const WALL_H = 1.85;
    const wallSpecs: Array<{ axis: 'x' | 'z'; sign: number }> = [
      { axis: 'x', sign: -1 }, // left wall (lx = -1.5) : main gate
      { axis: 'x', sign: 1 }, // back-right wall
      { axis: 'z', sign: 1 }, // front-right wall : wooden door
      { axis: 'z', sign: -1 }, // back-left wall
    ];
    for (const ws of wallSpecs) {
      const tone = stoneTones[ws.sign > 0 ? 1 : 0];
      const tone2 = stoneTones[ws.sign > 0 ? 3 : 4];
      if (ws.axis === 'x') {
        addBox(castle, 0.34, WALL_H, 2.66, ws.sign * 1.5, WALL_H / 2, 0, tone, { rough: 0.9 });
        addBox(castle, 0.46, 0.14, 2.7, ws.sign * 1.5, WALL_H + 0.04, 0, tone2, { rough: 0.9 });
        // merlons
        for (let i = -3; i <= 3; i++) {
          const z = i * 0.36;
          if (Math.abs(z) > 1.1) continue;
          addBox(castle, 0.32, 0.32, 0.24, ws.sign * 1.5, WALL_H + 0.26, z, stoneTones[(i + 5) % stoneTones.length], { rough: 0.9 });
        }
        // stone block relief
        for (let i = 0; i < 9; i++) {
          const y = 0.28 + ((i * 0.37) % 1.25);
          const z = -1.0 + ((i * 0.61) % 2.0);
          addBox(castle, 0.035, 0.13, 0.22, ws.sign * 1.68, y, z, i % 2 === 0 ? '#8f959e' : '#aab0b8', { rough: 0.9, cast: false });
        }
      } else {
        addBox(castle, 2.66, WALL_H, 0.34, 0, WALL_H / 2, ws.sign * 1.5, tone, { rough: 0.9 });
        addBox(castle, 2.7, 0.14, 0.46, 0, WALL_H + 0.04, ws.sign * 1.5, tone2, { rough: 0.9 });
        for (let i = -3; i <= 3; i++) {
          const x = i * 0.36;
          if (Math.abs(x) > 1.1) continue;
          addBox(castle, 0.24, 0.32, 0.32, x, WALL_H + 0.26, ws.sign * 1.5, stoneTones[(i + 7) % stoneTones.length], { rough: 0.9 });
        }
        for (let i = 0; i < 9; i++) {
          const y = 0.28 + ((i * 0.37) % 1.25);
          const x = -1.0 + ((i * 0.61) % 2.0);
          addBox(castle, 0.22, 0.13, 0.035, x, y, ws.sign * 1.68, i % 2 === 0 ? '#8f959e' : '#aab0b8', { rough: 0.9, cast: false });
        }
      }
    }

    // ---- main gate (left wall, lx = -1.5) ----
    {
      const fx = -1.68;
      addBox(castle, 0.12, 1.06, 0.74, fx - 0.04, 0.53, 0, '#2b2620', { rough: 0.95 });
      // jambs
      for (const s of [-1, 1]) {
        addBox(castle, 0.16, 1.0, 0.17, fx - 0.02, 0.5, s * 0.45, '#a8aeb6', { rough: 0.88 });
        addBox(castle, 0.18, 0.5, 0.14, fx - 0.02, 0.25, s * 0.43, '#989ea7', { rough: 0.88 });
      }
      // arch
      addTorus(castle, 0.45, 0.09, fx - 0.02, 1.0, 0, '#aeb4bc', { ry: Math.PI / 2, rough: 0.88 });
      addTorus(castle, 0.36, 0.06, fx - 0.02, 1.0, 0, '#949aa3', { ry: Math.PI / 2, rough: 0.88 });
      // portcullis
      for (let i = -1; i <= 1; i++) {
        addBox(castle, 0.035, 0.52, 0.035, fx - 0.09, 0.86, i * 0.17, '#6a4a30', { rough: 0.9 });
      }
      for (const yy of [0.7, 0.87, 1.04]) {
        addBox(castle, 0.035, 0.045, 0.58, fx - 0.09, yy, 0, '#7a5638', { rough: 0.9 });
      }
      // step
      addBox(castle, 0.34, 0.14, 1.0, -1.86, 0.03, 0, '#9ea4ad', { rough: 0.9 });
    }

    // ---- wooden door (front-right wall, lz = +1.5) ----
    {
      const fz = 1.66;
      for (let i = 0; i < 4; i++) {
        addBox(castle, 0.17, 1.04, 0.07, -0.26 + i * 0.175, 0.52, fz, i % 2 === 0 ? '#8d6641' : '#9a7249', { rough: 0.88 });
      }
      const archTop = new THREE.Mesh(new THREE.CircleGeometry(0.35, 10, 0, Math.PI), mat('#8f6843', 0.88));
      archTop.position.set(0, 1.04, fz + 0.03);
      castle.add(archTop);
      addTorus(castle, 0.45, 0.085, 0, 1.03, fz + 0.02, '#a8aeb6', { rough: 0.88 });
      for (const s of [-1, 1]) {
        addBox(castle, 0.16, 1.0, 0.17, s * 0.45, 0.5, fz, '#a2a8b0', { rough: 0.88 });
      }
      // iron straps + handle
      addBox(castle, 0.62, 0.05, 0.04, 0, 0.36, fz + 0.045, '#5d5f66', { rough: 0.6, cast: false });
      addBox(castle, 0.62, 0.05, 0.04, 0, 0.78, fz + 0.045, '#5d5f66', { rough: 0.6, cast: false });
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 5, 8), mat('#c9a24a', 0.4));
      handle.position.set(0.16, 0.55, fz + 0.06);
      castle.add(handle);
    }

    // ---- wall lanterns ----
    const addLantern = (x: number, y: number, z: number, dx: number, dz: number) => {
      addBox(castle, dx !== 0 ? 0.16 : 0.07, 0.06, dz !== 0 ? 0.16 : 0.07, x + dx * 0.08, y + 0.12, z + dz * 0.08, '#4b4038', { rough: 0.8 });
      addBox(castle, 0.07, 0.1, 0.07, x + dx * 0.15, y + 0.05, z + dz * 0.15, '#3f362f', { rough: 0.8 });
      addBox(castle, 0.1, 0.17, 0.1, x + dx * 0.15, y - 0.08, z + dz * 0.15, '#ffb45a', { rough: 0.4 });
      const g = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.11), glowMat);
      g.position.set(x + dx * 0.15, y - 0.08, z + dz * 0.15);
      castle.add(g);
      addCyl(castle, 0.085, 0.045, 0.07, 4, x + dx * 0.15, y + 0.03, z + dz * 0.15, '#3a322c', { ry: Math.PI / 4, rough: 0.8 });
      addSprite(castle, x + dx * 0.17, y - 0.06, z + dz * 0.17, 0.52, 0.5);
      const pl = new THREE.PointLight('#ffb45a', 1.35, 3.6, 1.7);
      pl.position.set(x + dx * 0.42, y - 0.02, z + dz * 0.42);
      castle.add(pl);
      lanternLights.push(pl);
    };
    addLantern(-1.68, 1.02, -0.82, -1, 0);
    addLantern(-1.68, 1.02, 0.82, -1, 0);
    addLantern(-0.82, 1.02, 1.68, 0, 1);
    addLantern(0.82, 1.02, 1.68, 0, 1);

    // ---- towers ----
    const addTower = (lx: number, lz: number, tall: boolean) => {
      const rB = tall ? 0.56 : 0.5;
      const rT = tall ? 0.5 : 0.46;
      const h = tall ? 2.72 : 2.25;
      const cR = tall ? 0.68 : 0.6;
      const coneH = tall ? 1.0 : 1.05;
      const rC = tall ? 0.66 : 0.6;
      addCyl(castle, rT, rB, h, 10, lx, h / 2, lz, '#8d939d', { rough: 0.9 });
      // masonry rings
      for (const yy of [0.35, 1.05, 1.75, h - 0.15]) {
        if (yy > h - 0.2) continue;
        addCyl(castle, rB - (rB - rT) * (yy / h) + 0.012, rB - (rB - rT) * (yy / h) + 0.012, 0.045, 10, lx, yy, lz, '#8d939c', { rough: 0.9, cast: false });
      }
      // protruding blocks
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2 + lx * 1.3 + lz * 0.7;
        const yy = 0.45 + ((i * 0.53) % (h - 0.8));
        const rr = rB - (rB - rT) * (yy / h) + 0.03;
        addBox(castle, 0.14, 0.16, 0.07, lx + Math.cos(ang) * rr, yy, lz + Math.sin(ang) * rr, i % 2 === 0 ? '#aab0b8' : '#8f959e', { ry: -ang + Math.PI / 2, rough: 0.9, cast: false });
      }
      // corbel + parapet
      addCyl(castle, cR, rT + 0.04, 0.15, 10, lx, h + 0.02, lz, '#9298a1', { rough: 0.9 });
      addCyl(castle, cR, cR, 0.2, 10, lx, h + 0.19, lz, '#a4aab2', { rough: 0.9 });
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const rr = cR - 0.09;
        addBox(castle, 0.24, 0.25, 0.13, lx + Math.cos(ang) * rr, h + 0.41, lz + Math.sin(ang) * rr, i % 2 === 0 ? '#a6acb4' : '#9399a2', { ry: -ang + Math.PI / 2, rough: 0.9 });
      }
      // cone roof
      const cone = new THREE.Mesh(new THREE.ConeGeometry(rC, coneH, 8), mat(roofTones[(Math.abs(Math.round(lx * 3 + lz * 5))) % roofTones.length], 0.72));
      cone.position.set(lx, h + 0.29 + coneH / 2, lz);
      cone.rotation.y = Math.PI / 8;
      cone.castShadow = true;
      castle.add(cone);
      // pole + flag
      const topY = h + 0.29 + coneH;
      addCyl(castle, 0.02, 0.02, 0.55, 4, lx, topY + 0.22, lz, '#6b4a30', { rough: 0.7 });
      const pivot = new THREE.Group();
      pivot.position.set(lx, topY + 0.34, lz);
      const flag = new THREE.Mesh(makeFlagGeo(tall ? 0.42 : 0.38, tall ? 0.19 : 0.17), bannerMat);
      flag.position.x = 0.015;
      flag.castShadow = true;
      pivot.add(flag);
      castle.add(pivot);
      flags.push({ pivot, phase: lx * 1.7 + lz * 0.9 });
      // window slits facing the camera (+Z world => local (-1,1)/sqrt2)
      const dirs: Array<[number, number]> = [
        [-0.7071, 0.7071],
        [0.7071, 0.7071],
        [-0.7071, -0.7071],
      ];
      const shown = tall ? [0, 1] : [0];
      for (const di of shown) {
        const d = dirs[di];
        const rr = (rB + rT) / 2 + 0.02;
        const wx = lx + d[0] * rr;
        const wz = lz + d[1] * rr;
        const yaw = Math.atan2(d[0], d[1]);
        addBox(castle, 0.13, 0.3, 0.05, wx, h * 0.62, wz, '#3a3f49', { ry: yaw, rough: 0.9, cast: false });
        addTorus(castle, 0.065, 0.03, wx, h * 0.62 + 0.15, wz, '#c8cdd3', { ry: yaw, rough: 0.88 });
        addBox(castle, 0.2, 0.04, 0.09, wx, h * 0.62 - 0.17, wz, '#c8cdd3', { ry: yaw, rough: 0.88, cast: false });
      }
    };
    addTower(-1.5, -1.5, false); // left
    addTower(1.5, 1.5, false); // right
    addTower(1.5, -1.5, false); // back
    addTower(-1.5, 1.5, true); // front (taller)

    // ---- central keep ----
    {
      const KH = 3.5;
      addBox(castle, 2.1, KH, 2.1, 0, KH / 2, 0, '#8c929c', { rough: 0.9 });
      addBox(castle, 2.28, 0.15, 2.28, 0, KH + 0.04, 0, '#959ba4', { rough: 0.9 });
      // parapet merlons along the 4 top edges
      for (let s = 0; s < 4; s++) {
        for (let i = -2; i <= 2; i++) {
          const p = i * 0.44;
          if (Math.abs(p) > 0.88) continue;
          if (s === 0) addBox(castle, 0.26, 0.3, 0.22, p, KH + 0.26, 1.03, stoneTones[(i + 6) % 5], { rough: 0.9 });
          if (s === 1) addBox(castle, 0.26, 0.3, 0.22, p, KH + 0.26, -1.03, stoneTones[(i + 7) % 5], { rough: 0.9 });
          if (s === 2) addBox(castle, 0.22, 0.3, 0.26, -1.03, KH + 0.26, p, stoneTones[(i + 8) % 5], { rough: 0.9 });
          if (s === 3) addBox(castle, 0.22, 0.3, 0.26, 1.03, KH + 0.26, p, stoneTones[(i + 9) % 5], { rough: 0.9 });
        }
      }
      // corner posts of the keep
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(castle, 0.44, 1.5, 0.44, sx * 0.96, KH - 0.35, sz * 0.96, '#9197a1', { rough: 0.9 });
          addBox(castle, 0.5, 0.12, 0.5, sx * 0.96, KH + 0.44, sz * 0.96, '#9aa0a9', { rough: 0.9 });
          addBox(castle, 0.3, 0.2, 0.3, sx * 0.96, KH + 0.6, sz * 0.96, '#868c96', { rough: 0.9 });
        }
      }
      // glowing arched windows on the two visible faces (lx=-1.05 and lz=+1.05)
      const addKeepWindow = (face: 'x' | 'z', along: number, y: number) => {
        const off = 1.09;
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.46), glowMat);
        const arc = new THREE.Mesh(new THREE.CircleGeometry(0.15, 8, 0, Math.PI), glowMat);
        if (face === 'z') {
          pane.position.set(along, y, off);
          arc.position.set(along, y + 0.23, off);
          castle.add(pane);
          castle.add(arc);
          addTorus(castle, 0.165, 0.04, along, y + 0.23, off + 0.01, '#b3b9c1', { rough: 0.88 });
          addBox(castle, 0.44, 0.06, 0.1, along, y - 0.26, off + 0.02, '#b3b9c1', { rough: 0.88 });
          for (const s of [-1, 1]) addBox(castle, 0.06, 0.5, 0.06, along + s * 0.18, y + 0.04, off + 0.01, '#a9afb8', { rough: 0.88 });
          addBox(castle, 0.022, 0.66, 0.03, along, y + 0.1, off + 0.03, '#7a5a3a', { rough: 0.85, cast: false });
          addBox(castle, 0.32, 0.022, 0.03, along, y + 0.06, off + 0.03, '#7a5a3a', { rough: 0.85, cast: false });
        } else {
          pane.rotation.y = -Math.PI / 2;
          pane.position.set(-off, y, along);
          arc.rotation.y = -Math.PI / 2;
          arc.position.set(-off, y + 0.23, along);
          castle.add(pane);
          castle.add(arc);
          addTorus(castle, 0.165, 0.04, -off - 0.01, y + 0.23, along, '#b3b9c1', { ry: Math.PI / 2, rough: 0.88 });
          addBox(castle, 0.1, 0.06, 0.44, -off - 0.02, y - 0.26, along, '#b3b9c1', { rough: 0.88 });
          for (const s of [-1, 1]) addBox(castle, 0.06, 0.5, 0.06, -off - 0.01, y + 0.04, along + s * 0.18, '#a9afb8', { rough: 0.88 });
          addBox(castle, 0.03, 0.66, 0.022, -off - 0.03, y + 0.1, along, '#7a5a3a', { rough: 0.85, cast: false });
          addBox(castle, 0.03, 0.022, 0.32, -off - 0.03, y + 0.06, along, '#7a5a3a', { rough: 0.85, cast: false });
        }
      };
      addKeepWindow('z', -0.45, 2.72);
      addKeepWindow('z', 0.45, 2.72);
      addKeepWindow('x', -0.45, 2.72);
      addKeepWindow('x', 0.45, 2.72);
      const kl = new THREE.PointLight('#ffb658', 0.9, 4.2, 1.8);
      kl.position.set(-1.9, 2.8, 1.9);
      castle.add(kl);
      lanternLights.push(kl);

      // belfry stage
      const BH = 1.05;
      const b0 = KH;
      addBox(castle, 1.08, BH, 1.08, 0, b0 + BH / 2, 0, '#8a909a', { rough: 0.9 });
      addBox(castle, 1.2, 0.12, 1.2, 0, b0 + BH + 0.02, 0, '#959ba4', { rough: 0.9 });
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(castle, 0.3, BH + 0.42, 0.3, sx * 0.48, b0 + BH / 2 + 0.2, sz * 0.48, '#9298a1', { rough: 0.9 });
          addBox(castle, 0.34, 0.1, 0.34, sx * 0.48, b0 + BH + 0.46, sz * 0.48, '#9ca2ab', { rough: 0.9 });
        }
      }
      for (let i = -1; i <= 1; i++) {
        addBox(castle, 0.18, 0.22, 0.18, i * 0.3, b0 + BH + 0.2, 0.48, '#8b919b', { rough: 0.9 });
        addBox(castle, 0.18, 0.22, 0.18, -0.48, b0 + BH + 0.2, i * 0.3, '#8b919b', { rough: 0.9 });
      }
      // arched openings on visible faces
      for (const face of ['z', 'x'] as const) {
        const off = 0.57;
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.42), mat('#8b6a48', 0.9));
        const arc = new THREE.Mesh(new THREE.CircleGeometry(0.14, 8, 0, Math.PI), mat('#8b6a48', 0.9));
        if (face === 'z') {
          pane.position.set(0, b0 + 0.45, off);
          arc.position.set(0, b0 + 0.66, off);
          castle.add(pane);
          castle.add(arc);
          addTorus(castle, 0.16, 0.04, 0, b0 + 0.66, off + 0.01, '#b0b6be', { rough: 0.88 });
          addBox(castle, 0.05, 0.46, 0.05, -0.16, b0 + 0.48, off + 0.01, '#c1c6cc', { rough: 0.88 });
          addBox(castle, 0.05, 0.46, 0.05, 0.16, b0 + 0.48, off + 0.01, '#c1c6cc', { rough: 0.88 });
        } else {
          pane.rotation.y = -Math.PI / 2;
          pane.position.set(-off, b0 + 0.45, 0);
          arc.rotation.y = -Math.PI / 2;
          arc.position.set(-off, b0 + 0.66, 0);
          castle.add(pane);
          castle.add(arc);
          addTorus(castle, 0.16, 0.04, -off - 0.01, b0 + 0.66, 0, '#b0b6be', { ry: Math.PI / 2, rough: 0.88 });
          addBox(castle, 0.05, 0.46, 0.05, -off - 0.01, b0 + 0.48, -0.16, '#c1c6cc', { rough: 0.88 });
          addBox(castle, 0.05, 0.46, 0.05, -off - 0.01, b0 + 0.48, 0.16, '#c1c6cc', { rough: 0.88 });
        }
      }
      // pyramid spire
      const roofBase = b0 + BH + 0.06;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.78 * Math.SQRT2, 1.22, 4), mat('#3b4461', 0.72));
      spire.position.set(0, roofBase + 0.61, 0);
      spire.rotation.y = Math.PI / 4;
      spire.castShadow = true;
      castle.add(spire);
      const spTop = roofBase + 1.22;
      addCyl(castle, 0.02, 0.02, 0.34, 4, 0, spTop + 0.16, 0, '#6b4a30', { rough: 0.7 });
      const pivot = new THREE.Group();
      pivot.position.set(0, spTop + 0.2, 0);
      const flag = new THREE.Mesh(makeFlagGeo(0.44, 0.19), bannerMat);
      flag.position.x = 0.015;
      flag.castShadow = true;
      pivot.add(flag);
      castle.add(pivot);
      flags.push({ pivot, phase: 1.4 });

      // courtyard floor, inner walkways and wooden stairs
      addBox(castle, 2.6, 0.06, 2.6, 0, 0.03, 0, '#84735e', { rough: 0.95 });
      addBox(castle, 0.34, 0.08, 2.3, -1.18, 1.3, 0, '#a0764e', { rough: 0.88 });
      addBox(castle, 2.3, 0.08, 0.34, 0, 1.3, 1.18, '#a0764e', { rough: 0.88 });
      addBox(castle, 0.34, 0.08, 2.3, 1.18, 1.3, 0, '#966d47', { rough: 0.88 });
      addBox(castle, 2.3, 0.08, 0.34, 0, 1.3, -1.18, '#966d47', { rough: 0.88 });
      // ramps down into the courtyard
      addBox(castle, 0.26, 0.07, 1.35, -1.02, 0.68, 0.72, '#a67c52', { rx: -0.82, rough: 0.88 });
      addBox(castle, 1.35, 0.07, 0.26, 0.72, 0.68, 1.02, '#a67c52', { rz: 0.82, rough: 0.88 });
    }

    // -----------------------------------------------------------------------
    // 7. Bridges & chains
    // -----------------------------------------------------------------------
    const addChain = (parent: THREE.Object3D, p1: THREE.Vector3, p2: THREE.Vector3) => {
      const len = p1.distanceTo(p2);
      const n = Math.max(4, Math.round(len / 0.105));
      const dir = p2.clone().sub(p1);
      const yaw = Math.atan2(dir.x, dir.z);
      const pitch = Math.acos(clamp01(dir.y / (len || 1)));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const link = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.07, 0.03),
          mat('#4f555e', 0.55),
        );
        link.position.set(p1.x + dir.x * t, p1.y + dir.y * t, p1.z + dir.z * t);
        link.rotation.set(pitch, yaw, i % 2 === 0 ? 0 : Math.PI / 2, 'YXZ');
        link.castShadow = true;
        parent.add(link);
      }
    };

    const addBridge = (
      ax: number,
      az: number,
      ay: number,
      bx: number,
      bz: number,
      by: number,
      withRails: boolean,
    ) => {
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const pitch = Math.atan2(by - ay, len);
      const g = new THREE.Group();
      g.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
      g.rotation.y = yaw;
      root.add(g);
      const deck = new THREE.Group();
      deck.rotation.x = pitch;
      g.add(deck);
      const planks = Math.round(len / 0.15);
      for (let i = 0; i < planks; i++) {
        const z = -len / 2 + (i + 0.5) * (len / planks);
        const tone = ['#a87a50', '#9c7049', '#b08256', '#946a44'][i % 4];
        addBox(deck, 0.9, 0.055, len / planks - 0.012, 0, 0, z, tone, { rough: 0.86 });
      }
      for (const s of [-1, 1]) {
        addBox(deck, 0.09, 0.11, len + 0.04, s * 0.4, -0.07, 0, '#7c5a3c', { rough: 0.86 });
      }
      if (withRails) {
        for (const s of [-1, 1]) {
          for (let i = 0; i <= 2; i++) {
            const z = -len / 2 + 0.1 + (i / 2) * (len - 0.2);
            addBox(deck, 0.09, 0.52, 0.09, s * 0.43, 0.26, z, '#7d5a3b', { rough: 0.86, rx: -pitch });
          }
          addBox(deck, 0.075, 0.075, len + 0.04, s * 0.43, 0.5, 0, '#a3764e', { rough: 0.86 });
          addBox(deck, 0.05, 0.06, len, s * 0.43, 0.27, 0, '#8a6340', { rough: 0.86 });
        }
      }
      return { g, yaw, len };
    };

    // left bridge (ramp with chains)
    {
      const ax = -1.08;
      const az = -1.24;
      const ay = 1.24;
      const bx = -2.3;
      const bz = -1.46;
      const by = terrainH(bx, bz) + 0.06;
      addBridge(ax, az, ay, bx, bz, by, false);
      for (const s of [-1, 1]) {
        addChain(
          root,
          new THREE.Vector3(ax - 0.08, 1.66, az + s * 0.46),
          new THREE.Vector3(ax + (bx - ax) * 0.8, ay + (by - ay) * 0.8 + 0.05, az + (bz - az) * 0.8 + s * 0.4),
        );
      }
    }
    // right bridge (with railings + chains)
    {
      const ax = 1.08;
      const az = -1.24;
      const ay = 1.24;
      const bx = 2.3;
      const bz = -1.46;
      const by = terrainH(bx, bz) + 0.06;
      addBridge(ax, az, ay, bx, bz, by, true);
      for (const s of [-1, 1]) {
        addChain(
          root,
          new THREE.Vector3(ax + 0.08, 1.66, az + s * 0.46),
          new THREE.Vector3(ax + (bx - ax) * 0.78, ay + (by - ay) * 0.78 + 0.5, az + (bz - az) * 0.78 + s * 0.43),
        );
      }
    }

    // -----------------------------------------------------------------------
    // 8. Cart, pines, bushes, rocks, grass tufts
    // -----------------------------------------------------------------------
    {
      const g = new THREE.Group();
      const cx = 0.72;
      const cz = 1.02;
      g.position.set(cx, terrainH(cx, cz) + 0.09, cz);
      g.rotation.y = 0.62;
      g.scale.setScalar(0.9);
      root.add(g);
      // bed
      addBox(g, 0.5, 0.07, 0.76, 0, 0.36, 0, '#a97c52', { rough: 0.86 });
      addBox(g, 0.04, 0.22, 0.76, -0.25, 0.48, 0, '#93683f', { rough: 0.86 });
      addBox(g, 0.04, 0.22, 0.76, 0.25, 0.48, 0, '#93683f', { rough: 0.86 });
      addBox(g, 0.5, 0.22, 0.04, 0, 0.48, -0.37, '#9a6f46', { rough: 0.86 });
      addBox(g, 0.5, 0.22, 0.04, 0, 0.48, 0.37, '#9a6f46', { rough: 0.86 });
      // wheels
      for (const sx of [-0.31, 0.31]) {
        for (const sz of [-0.24, 0.24]) {
          const r = sz > 0 ? 0.17 : 0.15;
          addCyl(g, r, r, 0.06, 10, sx, r, sz, '#7b5738', { rz: Math.PI / 2, rough: 0.86 });
          addCyl(g, 0.05, 0.05, 0.075, 6, sx, r, sz, '#c19a66', { rz: Math.PI / 2, rough: 0.8 });
        }
      }
      // posts + canopy
      for (const sx of [-0.23, 0.23]) {
        for (const sz of [-0.34, 0.34]) {
          addBox(g, 0.05, 0.52, 0.05, sx, 0.68, sz, '#8a6340', { rough: 0.86 });
        }
      }
      addBox(g, 0.56, 0.045, 0.84, 0, 0.95, 0, '#a17c54', { rough: 0.84, rx: 0.05 });
      addBox(g, 0.62, 0.04, 0.12, 0, 0.93, 0.44, '#b58c60', { rough: 0.84 });
      // shafts
      addBox(g, 0.045, 0.045, 0.55, -0.17, 0.34, 0.66, '#8a6340', { rx: 0.32, rough: 0.86 });
      addBox(g, 0.045, 0.045, 0.55, 0.17, 0.34, 0.66, '#8a6340', { rx: 0.32, rough: 0.86 });
      // cargo
      addBox(g, 0.2, 0.16, 0.22, -0.08, 0.48, -0.1, '#b0895c', { rough: 0.86 });
      addBox(g, 0.16, 0.14, 0.18, 0.1, 0.47, 0.14, '#a37a50', { rough: 0.86, ry: 0.3 });
    }

    const addPine = (x: number, z: number, s: number) => {
      const y = terrainH(x, z) - 0.03;
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(s);
      g.rotation.y = x * 1.3;
      root.add(g);
      addCyl(g, 0.07, 0.11, 0.42, 6, 0, 0.21, 0, '#7a5233', { rough: 0.9 });
      const layers: Array<[number, number, number, THREE.Color]> = [
        [0.54, 0.76, 0.6, C.pineMid],
        [0.44, 0.64, 1.0, C.pineLight],
        [0.31, 0.56, 1.38, C.pineMid],
      ];
      for (let i = 0; i < layers.length; i++) {
        const [r, h, yy, col] = layers[i];
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), new THREE.MeshStandardMaterial({ color: col.clone().offsetHSL(0, 0, (i - 1) * 0.03), roughness: 0.9, flatShading: true }));
        cone.position.y = yy;
        cone.rotation.y = i * 0.5;
        cone.castShadow = true;
        cone.receiveShadow = true;
        g.add(cone);
      }
    };
    addPine(-6.35, 0.1, 1.08);
    addPine(-5.62, 0.32, 0.82);
    addPine(-6.05, 0.95, 0.7);
    addPine(-4.02, -2.4, 0.95);
    addPine(3.82, -3.2, 0.98);
    addPine(5.6, -0.12, 0.88);
    addPine(6.32, 0.12, 1.02);

    const addBush = (x: number, z: number, s: number, seed: number) => {
      const y = terrainH(x, z);
      addBlob(root, 0.3 * s, x, y + 0.2 * s, z, C.bushMid.clone().offsetHSL(0, 0, (seed - 0.5) * 0.06), 1.1, 0.82, 1.0, seed * 2.1);
      addBlob(root, 0.2 * s, x + 0.2 * s, y + 0.14 * s, z + 0.12 * s, C.bushLight.clone().offsetHSL(0, 0, (seed - 0.5) * 0.05), 1.0, 0.85, 1.0, seed * 1.3);
    };
    addBush(-4.3, -1.35, 1.0, 0.3);
    addBush(-5.92, 0.62, 0.95, 0.6);
    addBush(-1.72, -0.7, 0.95, 0.2);
    addBush(2.52, -0.86, 0.85, 0.8);
    addBush(2.6, 2.78, 0.95, 0.45);
    addBush(-1.5, 2.0, 0.7, 0.7);
    addBush(-3.9, 0.35, 0.7, 0.15);

    const addRock = (x: number, z: number, s: number, seed: number, yBase?: number) => {
      const y = yBase ?? terrainH(x, z);
      const m = addBlob(root, s, x, y + s * 0.42, z, seed > 0.5 ? C.rockGray : C.rockGrayDark, 1.15, 0.78, 1.0, seed * 3.1);
      m.rotation.z = (seed - 0.5) * 0.3;
    };
    addRock(-3.58, 0.92, 0.4, 0.6, terrainH(-3.58, 0.92) - 0.1);
    addRock(-2.42, 1.0, 0.42, 0.2, terrainH(-2.42, 1.0) - 0.14);
    addRock(-3.62, 1.22, 0.2, 0.35, terrainH(-3.62, 1.1) - 0.06);
    addRock(-2.3, 2.42, 0.26, 0.7, POOL_Y - 0.02);
    addRock(1.32, 3.34, 0.28, 0.4, POOL_Y - 0.02);
    addRock(-4.62, 2.15, 0.22, 0.85, POOL_Y - 0.02);
    addRock(-5.05, 1.72, 0.15, 0.3, POOL_Y - 0.02);
    addRock(-3.62, -1.32, 0.36, 0.55, terrainH(-3.62, -1.32) - 0.06);
    addRock(-4.52, -1.72, 0.2, 0.25, terrainH(-4.52, -1.72) - 0.02);
    addRock(-5.15, 0.12, 0.3, 0.75, terrainH(-5.15, 0.12) - 0.04);
    addRock(3.35, -0.42, 0.3, 0.35, terrainH(3.35, -0.42) - 0.03);
    addRock(3.02, -0.86, 0.2, 0.65, terrainH(3.02, -0.86) - 0.02);
    addRock(2.55, 2.12, 0.2, 0.5, terrainH(2.55, 2.12) - 0.03);
    addRock(2.82, 1.8, 0.12, 0.9, terrainH(2.82, 1.8) - 0.02);
    addRock(4.7, -0.35, 0.26, 0.15, terrainH(4.7, -0.35) + 0.02);
    addRock(-0.55, 2.55, 0.16, 0.45, terrainH(-0.55, 2.55) - 0.02);

    const addTuft = (x: number, z: number, s: number) => {
      const y = terrainH(x, z);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + x;
        const h = (0.2 + 0.12 * ((i * 0.37) % 1)) * s;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.028 * s, h, 4), mat(i % 2 === 0 ? '#5f9748' : '#6ea653', 0.9));
        blade.position.set(x + Math.cos(a) * 0.06 * s, y + h / 2 - 0.01, z + Math.sin(a) * 0.06 * s);
        blade.rotation.z = Math.cos(a) * 0.35;
        blade.rotation.x = -Math.sin(a) * 0.35;
        blade.castShadow = true;
        root.add(blade);
      }
    };
    const tuftSpots: Array<[number, number, number]> = [
      [-5.5, 0.9, 1], [-5.0, 0.35, 0.9], [-4.3, 0.75, 1], [-4.75, 1.2, 0.8], [-3.6, -0.55, 1],
      [-3.3, 0.2, 0.9], [-2.55, 1.55, 1], [-1.95, 2.25, 0.9], [-1.1, 2.4, 1], [-0.4, 2.1, 0.8],
      [0.25, 2.55, 0.9], [1.0, 2.35, 1], [1.55, 1.95, 0.8], [2.75, 1.35, 1], [3.05, 0.55, 0.9],
      [3.6, 0.75, 1], [4.4, 1.15, 0.9], [5.05, 0.55, 1], [4.9, -1.4, 0.9], [4.15, -1.75, 1],
      [3.3, -1.95, 0.8], [2.45, -2.3, 0.9], [2.15, 2.9, 0.8], [1.9, -1.75, 0.8], [-4.75, -0.85, 0.9],
      [5.55, 1.05, 0.9], [-2.75, 3.55, 0.8], [-1.6, 3.25, 0.7],
    ];
    for (const [x, z, s] of tuftSpots) {
      if (Math.hypot(x, z) > islandR(Math.atan2(z, x)) - 0.35) continue;
      addTuft(x, z, s);
    }

    // -----------------------------------------------------------------------
    // 9. Soft ground shadow
    // -----------------------------------------------------------------------
    {
      const sh = new THREE.Mesh(
        new THREE.PlaneGeometry(16.5, 12.5),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.85 }),
      );
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(0.5, -2.66, 0.4);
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
    const bgTarget = new THREE.Color('#e9ecf1');
    const bgCurr = new THREE.Color('#e9ecf1');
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
      else bgTarget.set(isNight ? '#162035' : isRain ? '#c5d1dc' : '#e9ecf1');
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgCurr);
        scene.fog.density += ((isRain ? 0.006 : isNight ? 0.005 : 0.0022) - scene.fog.density) * 0.06;
      }

      sunLight.intensity += ((isNight ? 0.6 : isRain ? 1.1 : 2.05) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.36 : isRain ? 0.52 : 0.6) - hemiLight.intensity) * 0.06;
      fillLight.intensity += ((isNight ? 0.14 : isRain ? 0.24 : 0.3) - fillLight.intensity) * 0.06;
      glowMat.emissiveIntensity += ((isNight ? 2.8 : isRain ? 1.8 : 1.5) - glowMat.emissiveIntensity) * 0.08;

      const flicker = 1 + Math.sin(simTime * 7.3) * 0.08 + Math.sin(simTime * 13.1) * 0.05;
      for (let i = 0; i < lanternLights.length; i++) {
        const base = i < 4 ? (isNight ? 2.9 : isRain ? 1.5 : 1.35) : isNight ? 2.0 : 0.9;
        lanternLights[i].intensity += (base * flicker - lanternLights[i].intensity) * 0.2;
      }
      for (const s of glowSprites) {
        const m = s.material as THREE.SpriteMaterial;
        m.opacity += ((isNight ? 1 : isRain ? 0.55 : 0.72) * flicker - m.opacity) * 0.15;
      }

      for (const f of flags) {
        f.pivot.rotation.y = Math.sin(simTime * (isRain ? 5.2 : 2.6) + f.phase) * 0.28;
      }
      for (let i = 0; i < foamBlobs.length; i++) {
        const s = 1 + 0.12 * Math.sin(simTime * 5.5 + i * 1.7);
        foamBlobs[i].scale.y = 0.55 * s;
      }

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
      aria-label="Interactive low-poly Medieval Castle Keep diorama"
    />
  );
}

export default MedievalCastleKeep;
