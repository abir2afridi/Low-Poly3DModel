import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface SnowySkiCabinProps {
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
// Diorama dimensions & palette
// ---------------------------------------------------------------------------
const BASE_A = 5.05;
const BASE_B = 4.25;
const BASE_P = 1.22;
const ANGULAR_SEGMENTS = 28;
const SNOW_BOTTOM = -0.28;
const ROCK1_BOTTOM = -0.78;
const ICE_BAND_BOTTOM = -1.02;
const BOTTOM_Y = -1.78;
const ICE_Y = 0.075;
const POND = { x: 0.0, z: 2.82, rx: 2.1, rz: 1.4 };

function baseRadius(theta: number): number {
  const c = Math.abs(Math.cos(theta));
  const s = Math.abs(Math.sin(theta));
  const v = Math.pow(c / BASE_A, BASE_P) + Math.pow(s / BASE_B, BASE_P);
  return Math.pow(v, -1 / BASE_P);
}

function pondDist(x: number, z: number): number {
  const dx = (x - POND.x) / POND.rx;
  const dz = (z - POND.z) / POND.rz;
  return Math.hypot(dx, dz);
}

function snowHeight(x: number, z: number): number {
  const d = pondDist(x, z);
  const rimRise = 0.05 * Math.exp(-Math.pow((d - 1.08) / 0.15, 2));
  const backDrift = 0.1 * Math.exp(-Math.pow((x + 2.6) / 1.8, 2) - Math.pow((z + 1.8) / 1.5, 2));
  const rightDrift = 0.07 * Math.exp(-Math.pow((x - 3.0) / 1.6, 2) - Math.pow((z + 0.4) / 1.6, 2));
  const undulate = 0.035 * Math.sin(x * 1.15 + 0.4) + 0.03 * Math.cos(z * 0.95 - 0.3);
  let h = 0.13 + undulate + backDrift + rightDrift + rimRise;
  const carve = 1 - smoothstep(0.86, 1.05, d);
  h = h * (1 - carve * 0.96) - carve * 0.13;
  return h;
}

const C = {
  snowLight: new THREE.Color('#f5f9fe'),
  snowMid: new THREE.Color('#e2ecf7'),
  snowShade: new THREE.Color('#cbd9ea'),
  snowBlue: new THREE.Color('#b7cade'),
  rockLight: new THREE.Color('#7f8d9c'),
  rockMid: new THREE.Color('#65727f'),
  rockDark: new THREE.Color('#4a5563'),
  rockDeep: new THREE.Color('#333d4a'),
  iceLight: new THREE.Color('#bcd8e8'),
  iceMid: new THREE.Color('#98c2d8'),
  iceDeep: new THREE.Color('#7fb1cb'),
  pondLight: new THREE.Color('#8fc9e3'),
  pondMid: new THREE.Color('#6cb5d6'),
  pondDeep: new THREE.Color('#519fc5'),
  pondWarm: new THREE.Color('#e6c8a4'),
  logLight: new THREE.Color('#b28353'),
  logMid: new THREE.Color('#9c6d43'),
  logDark: new THREE.Color('#85562f'),
  logEnd: new THREE.Color('#d2a56e'),
  roofWood: new THREE.Color('#6d4527'),
  trimWood: new THREE.Color('#8c5c34'),
  trimLight: new THREE.Color('#a06c40'),
  stoneLight: new THREE.Color('#a6afbb'),
  stoneMid: new THREE.Color('#8c96a3'),
  stoneDark: new THREE.Color('#737e8c'),
  pineDark: new THREE.Color('#3d6a4d'),
  pineMid: new THREE.Color('#4a7a58'),
  pineLight: new THREE.Color('#5c8b66'),
  skiRed: new THREE.Color('#d13a2f'),
  skiBlue: new THREE.Color('#3d74a8'),
  skiWhite: new THREE.Color('#e8ecf0'),
  sledWood: new THREE.Color('#c39a66'),
  sledDark: new THREE.Color('#8a5f39'),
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
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  g.addColorStop(0, 'rgba(58, 78, 108, 0.62)');
  g.addColorStop(0.5, 'rgba(58, 78, 108, 0.36)');
  g.addColorStop(1, 'rgba(58, 78, 108, 0)');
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
  g.addColorStop(0, 'rgba(255, 218, 158, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 188, 112, 0.5)');
  g.addColorStop(1, 'rgba(255, 170, 90, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.translate(32, 32);
  ctx.strokeStyle = 'rgba(128, 164, 200, 0.95)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -24);
    ctx.moveTo(0, -11);
    ctx.lineTo(-7, -17);
    ctx.moveTo(0, -11);
    ctx.lineTo(7, -17);
    ctx.moveTo(0, -18);
    ctx.lineTo(-5, -23);
    ctx.moveTo(0, -18);
    ctx.lineTo(5, -23);
    ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Geometry builders
// ---------------------------------------------------------------------------
function buildGablePanel(halfW: number, rise: number, thickness: number, plankCount: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const cols: number[] = [];
  const woodTones = [C.logLight, C.logMid, C.logLight, C.logDark, C.logMid];
  const pushTri = (a: number[], b: number[], c: number[], col: THREE.Color) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
  };
  const zf = thickness / 2;
  const zb = -thickness / 2;
  for (let i = 0; i < plankCount; i++) {
    const x0 = -halfW + (i / plankCount) * 2 * halfW;
    const x1 = -halfW + ((i + 1) / plankCount) * 2 * halfW;
    const y0 = Math.max(0, rise * (1 - Math.abs(x0) / halfW));
    const y1 = Math.max(0, rise * (1 - Math.abs(x1) / halfW));
    if (y0 < 0.005 && y1 < 0.005) continue;
    const col = varyColor(woodTones[i % woodTones.length], 0.1, hash2D(i * 3.1, 1.7));
    pushTri([x0, 0, zf], [x1, 0, zf], [x1, y1, zf], col);
    pushTri([x0, 0, zf], [x1, y1, zf], [x0, y0, zf], col);
    pushTri([x0, 0, zb], [x1, y1, zb], [x1, 0, zb], col);
    pushTri([x0, 0, zb], [x0, y0, zb], [x1, y1, zb], col);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

function subtractOpenings(
  from: number,
  to: number,
  y: number,
  r: number,
  openings: Array<{ c: number; w: number; y0: number; y1: number }>,
): Array<[number, number]> {
  const active = openings.filter((o) => y + r > o.y0 && y - r < o.y1).sort((p, q) => p.c - q.c);
  const runs: Array<[number, number]> = [];
  let start = from;
  for (const o of active) {
    const a = o.c - o.w / 2;
    const b = o.c + o.w / 2;
    if (a > start + 0.02) runs.push([start, a]);
    start = Math.max(start, b);
  }
  if (to > start + 0.02) runs.push([start, to]);
  return runs;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function SnowySkiCabin({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: SnowySkiCabinProps) {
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
    renderer.toneMappingExposure = 0.96;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#eef0f4');
    scene.fog = new THREE.FogExp2('#eef0f4', 0.006);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.26;
    roomEnv.dispose();

    const defaultCamPos = new THREE.Vector3(0.0, 8.6, 16.8);
    const defaultTarget = new THREE.Vector3(0.05, 0.82, 0.2);

    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 150);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 7;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const cancelReset = () => {
      resetGoalRef.current = 0;
    };
    controls.addEventListener('start', cancelReset);

    // -----------------------------------------------------------------------
    // Lights
    // -----------------------------------------------------------------------
    const hemiLight = new THREE.HemisphereLight('#f2f7ff', '#a8b8ce', 0.82);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff5e6', 2.05);
    sunLight.position.set(-7, 15, 9);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 46;
    const ext = 9.2;
    sunLight.shadow.camera.left = -ext;
    sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext;
    sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight('#d7e6ff', 0.46);
    fillLight.position.set(9, 7.5, 9.5);
    scene.add(fillLight);

    // -----------------------------------------------------------------------
    // Shared materials & textures
    // -----------------------------------------------------------------------
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, flatShading: true });
    const snowVcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
    const iceWallMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.22,
      metalness: 0.05,
      flatShading: true,
      transparent: true,
      opacity: 0.88,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#ffe6a8',
      emissive: '#ffab3d',
      emissiveIntensity: 1.35,
      roughness: 0.4,
      flatShading: true,
    });
    const shadowTex = createShadowTexture();
    const glowTex = createGlowTexture();
    const flakeTex = createSnowflakeTexture();

    const rng = createRng(48271);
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

    // -----------------------------------------------------------------------
    // 1. Snow slab top surface (polar grid clipped to rounded-diamond outline)
    // -----------------------------------------------------------------------
    const N = ANGULAR_SEGMENTS;
    const ringFracs = [0.2, 0.38, 0.55, 0.7, 0.82, 0.91, 0.97, 1.0];
    const topPos: number[] = [];
    const topIdx: number[] = [];
    topPos.push(0, snowHeight(0, 0), 0);
    const ringStart: number[] = [];
    for (let k = 0; k < ringFracs.length; k++) {
      ringStart.push(topPos.length / 3);
      const f = ringFracs[k];
      for (let i = 0; i < N; i++) {
        const theta = (i / N) * Math.PI * 2;
        const rBase = baseRadius(theta);
        const fUse = f >= 0.999 ? 1 : f * (1 + (hash2D(i * 1.7 + k * 5.3, k * 2.1 + i * 0.3) - 0.5) * 0.07);
        const x = Math.cos(theta) * rBase * fUse;
        const z = Math.sin(theta) * rBase * fUse;
        let y = snowHeight(x, z);
        if (f < 0.999) y += (hash2D(x * 2.3 + k, z * 2.1 - k) - 0.5) * 0.055 * f;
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
    const topGeoRaw = new THREE.BufferGeometry();
    topGeoRaw.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
    topGeoRaw.setIndex(topIdx);
    const topGeo = makeFaceted(topGeoRaw, (cx, cy, cz, ny) => {
      const j = hash2D(cx * 2.1 + 0.7, cz * 2.3 - 0.4);
      const light = clamp01(0.28 + (cy - 0.02) * 1.4 + j * 0.42 + (ny - 0.85) * 0.9);
      const base = mixC(C.snowMid, C.snowLight, light);
      if (ny < 0.82) return mixC(base, C.snowShade, (0.82 - ny) * 1.1);
      return varyColor(base, 0.045, j);
    });
    const topMesh = new THREE.Mesh(topGeo, snowVcMat);
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    root.add(topMesh);

    // -----------------------------------------------------------------------
    // 2. Strata cutaway bands
    // -----------------------------------------------------------------------
    const buildBand = (
      rows: Array<{ y: (x: number, z: number, theta: number) => number; f: number; jit: number }>,
      colorFn: (cx: number, cy: number, cz: number) => THREE.Color,
      mat: THREE.Material = vcMat,
    ) => {
      const pos: number[] = [];
      const idx: number[] = [];
      const rowLen = N + 1;
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        for (let i = 0; i <= N; i++) {
          const theta = (i / N) * Math.PI * 2;
          const ii = i % N;
          const rBase = baseRadius(theta);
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
      const m = new THREE.Mesh(geo, mat);
      m.receiveShadow = true;
      root.add(m);
      return m;
    };

    // Snow cap band
    buildBand(
      [
        { y: (x, z) => snowHeight(x, z), f: 1.0, jit: 0.0 },
        { y: () => -0.04, f: 0.992, jit: 0.03 },
        { y: () => SNOW_BOTTOM, f: 0.975, jit: 0.035 },
      ],
      (cx, cy, cz) => {
        const j = hash2D(cx * 2.7 + cy * 1.3, cz * 2.9 - cy * 1.7);
        const t = clamp01((cy + 0.02) / 0.2);
        const base = mixC(C.snowMid, C.snowLight, t);
        return varyColor(mixC(base, C.snowBlue, clamp01((-cy - 0.04) * 1.6)), 0.06, j);
      },
      snowVcMat,
    );

    // Rock strata
    buildBand(
      [
        { y: () => SNOW_BOTTOM, f: 0.975, jit: 0.02 },
        { y: () => -0.53, f: 1.012, jit: 0.055 },
        { y: () => ROCK1_BOTTOM, f: 1.0, jit: 0.055 },
      ],
      (cx, cy, cz) => {
        const j = hash2D(cx * 1.9 + cy * 1.1, cz * 2.1 - cy * 0.7);
        const t = clamp01((cy - ROCK1_BOTTOM) / (SNOW_BOTTOM - ROCK1_BOTTOM));
        const base = t > 0.55 ? mixC(C.rockMid, C.rockLight, (t - 0.55) / 0.45) : mixC(C.rockDark, C.rockMid, t / 0.55);
        return varyColor(base, 0.11, j);
      },
    );

    // Ice band
    buildBand(
      [
        { y: () => ROCK1_BOTTOM, f: 1.0, jit: 0.02 },
        { y: () => -0.9, f: 1.01, jit: 0.03 },
        { y: () => ICE_BAND_BOTTOM, f: 0.99, jit: 0.02 },
      ],
      (cx, cy, cz) => {
        const j = hash2D(cx * 2.3 + cy * 1.9, cz * 2.5);
        const t = clamp01((cy - ICE_BAND_BOTTOM) / (ROCK1_BOTTOM - ICE_BAND_BOTTOM));
        const base = t > 0.5 ? mixC(C.iceMid, C.iceLight, (t - 0.5) / 0.5) : mixC(C.iceDeep, C.iceMid, t / 0.5);
        return varyColor(base, 0.08, j);
      },
    );

    // Bottom rock layer
    buildBand(
      [
        { y: () => ICE_BAND_BOTTOM, f: 0.995, jit: 0.02 },
        { y: () => -1.45, f: 1.005, jit: 0.04 },
        { y: () => BOTTOM_Y, f: 0.965, jit: 0.035 },
      ],
      (cx, cy, cz) => {
        const j = hash2D(cx * 2.1 + cy * 1.3, cz * 2.3);
        const t = clamp01((cy - BOTTOM_Y) / (ICE_BAND_BOTTOM - BOTTOM_Y));
        return varyColor(mixC(C.rockDeep, C.rockDark, t), 0.1, j);
      },
    );

    // Bottom cap
    {
      const pos: number[] = [0, BOTTOM_Y, 0];
      for (let i = 0; i < N; i++) {
        const theta = (i / N) * Math.PI * 2;
        const r = baseRadius(theta) * 0.965;
        pos.push(Math.cos(theta) * r, BOTTOM_Y, Math.sin(theta) * r);
      }
      const idx: number[] = [];
      for (let i = 0; i < N; i++) {
        idx.push(0, 1 + i, 1 + ((i + 1) % N));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      const geo = makeFaceted(g, (cx, cy, cz) => varyColor(C.rockDeep, 0.08, hash2D(cx * 2.3, cz * 2.1)));
      const m = new THREE.Mesh(geo, vcMat);
      root.add(m);
    }

    // Soft contact shadow blob
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(15.5, 12.8),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.85 }),
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0.8, BOTTOM_Y - 0.06, 0.8);
    root.add(shadowMesh);

    // -----------------------------------------------------------------------
    // 3. Frozen pond with faceted ice surface and translucent cut wall
    // -----------------------------------------------------------------------
    const pN = 20;
    const pRings = [0.22, 0.45, 0.66, 0.84, 0.95, 1.0];
    const pPos: number[] = [];
    const pIdx: number[] = [];
    pPos.push(POND.x, ICE_Y + 0.01, POND.z);
    const pRingStart: number[] = [];
    for (let k = 0; k < pRings.length; k++) {
      pRingStart.push(pPos.length / 3);
      const f = pRings[k];
      for (let i = 0; i < pN; i++) {
        const theta = (i / pN) * Math.PI * 2;
        const fUse = f >= 0.999 ? 1 : f * (1 + (hash2D(i * 1.9 + k * 4.7, k * 2.3 + i * 0.4) - 0.5) * 0.06);
        const x = POND.x + Math.cos(theta) * POND.rx * fUse;
        const z = POND.z + Math.sin(theta) * POND.rz * fUse;
        const y = ICE_Y + (f < 0.999 ? (hash2D(x * 2.7 + k, z * 2.9) - 0.5) * 0.014 * (1 - f * 0.5) : 0);
        pPos.push(x, y, z);
      }
    }
    for (let i = 0; i < pN; i++) {
      pIdx.push(0, pRingStart[0] + ((i + 1) % pN), pRingStart[0] + i);
    }
    for (let k = 0; k < pRings.length - 1; k++) {
      for (let i = 0; i < pN; i++) {
        const a = pRingStart[k] + i;
        const b = pRingStart[k] + ((i + 1) % pN);
        const c = pRingStart[k + 1] + i;
        const d = pRingStart[k + 1] + ((i + 1) % pN);
        pIdx.push(a, d, c, a, b, d);
      }
    }
    const pondRaw = new THREE.BufferGeometry();
    pondRaw.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
    pondRaw.setIndex(pIdx);
    const pondGeo = makeFaceted(pondRaw, (cx, cy, cz, ny) => {
      const j = hash2D(cx * 2.5 + 0.3, cz * 2.7 - 0.6);
      const dx = (cx - POND.x) / POND.rx;
      const dz = (cz - POND.z) / POND.rz;
      const edge = clamp01(Math.hypot(dx, dz));
      const base = mixC(C.pondLight, C.pondMid, 0.25 + edge * 0.6 + (j - 0.5) * 0.5);
      const deep = mixC(base, C.pondDeep, clamp01((0.72 - ny) * 2.2) * 0.6 + clamp01(edge - 0.8) * 0.7);
      const wd = Math.hypot((cx + 0.5) / 1.1, (cz - 2.55) / 0.95);
      const warm = (1 - smoothstep(0.1, 0.95, wd)) * 0.55;
      return varyColor(mixC(deep, C.pondWarm, warm), 0.07, j);
    });
    const pondMesh = new THREE.Mesh(pondGeo, snowVcMat);
    pondMesh.receiveShadow = true;
    root.add(pondMesh);

    // Ice wall cutaway (front arc)
    {
      const rowsDef = [
        { y: 0.14, f: 1.018 },
        { y: ICE_Y, f: 1.0 },
        { y: -0.16, f: 1.03 },
        { y: -0.52, f: 1.022 },
        { y: -0.86, f: 1.012 },
      ];
      const segs = 24;
      const a0 = -0.07 * Math.PI;
      const a1 = 1.07 * Math.PI;
      const pos: number[] = [];
      const idx: number[] = [];
      for (let r = 0; r < rowsDef.length; r++) {
        const row = rowsDef[r];
        for (let i = 0; i <= segs; i++) {
          const theta = a0 + (a1 - a0) * (i / segs);
          const ii = i % segs;
          const jit = 1 + (hash2D(ii * 2.9 + r * 5.1, r * 3.3 + ii * 0.2) - 0.5) * 0.05;
          const x = POND.x + Math.cos(theta) * POND.rx * row.f * jit;
          const z = POND.z + Math.sin(theta) * POND.rz * row.f * jit;
          pos.push(x, row.y, z);
        }
      }
      const rowLen = segs + 1;
      for (let r = 0; r < rowsDef.length - 1; r++) {
        for (let i = 0; i < segs; i++) {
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
      const geo = makeFaceted(g, (cx, cy, cz) => {
        const j = hash2D(cx * 2.7 + cy * 1.7, cz * 2.9 - cy * 1.1);
        let base: THREE.Color;
        if (cy > 0.1) base = mixC(C.snowLight, C.iceLight, 0.5);
        else if (cy > -0.12) base = mixC(C.iceLight, C.iceMid, clamp01((0.05 - cy) / 0.17));
        else if (cy > -0.52) base = mixC(C.iceMid, C.iceDeep, clamp01((-0.12 - cy) / 0.4));
        else base = mixC(C.iceDeep, C.pondDeep, clamp01((-0.52 - cy) / 0.34) * 0.7);
        const facet = j > 0.78 ? mixC(base, C.iceLight, 0.55) : j < 0.22 ? mixC(base, C.iceDeep, 0.45) : base;
        return varyColor(facet, 0.12, j);
      });
      const wall = new THREE.Mesh(geo, iceWallMat);
      wall.castShadow = false;
      wall.receiveShadow = true;
      root.add(wall);
    }

    // Warm reflections on the ice
    const addReflection = (x: number, z: number, w: number, h: number, rot: number, opacity: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({
          map: glowTex,
          color: '#ffcf9a',
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rot;
      m.position.set(x, ICE_Y + 0.018, z);
      root.add(m);
      return m;
    };
    addReflection(-0.5, 2.48, 1.25, 0.8, 0.35, 0.17);
    addReflection(0.42, 2.8, 0.75, 0.55, -0.3, 0.11);

    // Snow lumps around the pond rim (sides and back)
    {
      const lumpAngles = [0.03, 0.97, 1.1, 1.24, 1.38, 1.5, 1.63, 1.77, 1.9, 2.02];
      for (let i = 0; i < lumpAngles.length; i++) {
        const theta = lumpAngles[i] * Math.PI;
        const f = 1.06 + (hash2D(i * 3.1, 7.7) - 0.5) * 0.05;
        const x = POND.x + Math.cos(theta) * POND.rx * f;
        const z = POND.z + Math.sin(theta) * POND.rz * f;
        const backFade = 1 - 0.35 * smoothstep(1.15, 1.5, lumpAngles[i]);
        const s = (0.22 + hash2D(i * 5.3, 2.1) * 0.12) * backFade;
        const g = new THREE.IcosahedronGeometry(1, 0);
        const geo = makeFaceted(g, (px, py, pz) => varyColor(py > 0 ? C.snowLight : C.snowMid, 0.06, hash2D(px * 3 + i, pz * 3)));
        const m = new THREE.Mesh(geo, snowVcMat);
        m.scale.set(s * 1.25, s * 0.5, s * 1.0);
        m.position.set(x, snowHeight(x, z) - 0.04, z);
        m.rotation.y = i * 1.1;
        m.castShadow = true;
        m.receiveShadow = true;
        root.add(m);
      }
    }

    // -----------------------------------------------------------------------
    // 4. Log cabin
    // -----------------------------------------------------------------------
    const CW = 2.75;
    const CD = 2.75;
    const FLOOR = 0.34;
    const WALL_H = 1.92;
    const RIDGE_H = 3.12;
    const OV_SIDE = 0.36;
    const OV_FRONT = 0.86;
    const OV_BACK = 0.35;
    const WALL_TOP = FLOOR + WALL_H;
    const PEAK = FLOOR + RIDGE_H;
    const RISE = RIDGE_H - WALL_H;
    const roofAngle = Math.atan2(RISE, CW / 2);
    const sinA = Math.sin(roofAngle);
    const cosA = Math.cos(roofAngle);
    const slopeLen = (CW / 2 + OV_SIDE) / cosA;
    const eaveY = PEAK - slopeLen * sinA;
    const roofLen = CD + OV_FRONT + OV_BACK;
    const roofCz = (OV_FRONT - OV_BACK) / 2;

    const cabin = new THREE.Group();
    cabin.position.set(0.38, snowHeight(0.38, -1.38) - 0.05, -1.38);
    cabin.rotation.y = -0.62;
    root.add(cabin);

    const doorCx = -0.3;
    const doorW = 0.66;
    const doorH = 1.46;
    const winCx = 0.68;
    const winW = 0.6;
    const winH = 0.62;
    const winSill = 0.82;
    const winRz = -0.22;
    const winRW = 0.68;
    const winRH = 0.64;
    const winRSill = 0.8;

    // Stone foundation blocks
    const blockRow = (from: number, to: number, fixed: number, alongX: boolean, count: number) => {
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const c = from + (to - from) * t;
        const w = Math.abs(to - from) / count - 0.03;
        const j = hash2D(i * 2.7 + (alongX ? 1 : 5), fixed * 3.1);
        const tone = j > 0.66 ? C.stoneLight : j > 0.33 ? C.stoneMid : C.stoneDark;
        if (alongX) {
          addBox(cabin, w, 0.38, 0.4, c, 0.15 + (j - 0.5) * 0.03, fixed, tone, { vary: 0.14 });
        } else {
          addBox(cabin, 0.4, 0.38, w, fixed, 0.15 + (j - 0.5) * 0.03, c, tone, { vary: 0.14 });
        }
      }
    };
    blockRow(-CW / 2 - 0.05, CW / 2 + 0.05, CD / 2 - 0.02, true, 6);
    blockRow(-CW / 2 - 0.05, CW / 2 + 0.05, -CD / 2 + 0.02, true, 6);
    blockRow(-CD / 2 - 0.05, CD / 2 + 0.05, CW / 2 - 0.02, false, 6);
    blockRow(-CD / 2 - 0.05, CD / 2 + 0.05, -CW / 2 + 0.02, false, 6);

    // Log walls
    const logR = 0.105;
    const courses = 10;
    const courseH = WALL_H / courses;
    const openingsFront = [
      { c: doorCx, w: doorW, y0: FLOOR - 0.02, y1: FLOOR + doorH + 0.02 },
      { c: winCx, w: winW, y0: FLOOR + winSill, y1: FLOOR + winSill + winH },
    ];
    const openingsRight = [{ c: winRz, w: winRW, y0: FLOOR + winRSill, y1: FLOOR + winRSill + winRH }];

    const addLog = (r: number, len: number, axis: 'x' | 'z', x: number, y: number, z: number, tone: THREE.Color) => {
      const g = new THREE.CylinderGeometry(r, r, len, 8, 1);
      if (axis === 'x') g.rotateZ(Math.PI / 2);
      else g.rotateX(Math.PI / 2);
      const geo = makeFaceted(g, (px, py, pz) => {
        const j = hash2D(px * 4.3 + y * 7.1, pz * 4.7 + y * 2.9);
        return varyColor(tone, 0.15, j);
      });
      const m = new THREE.Mesh(geo, vcMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      cabin.add(m);
    };

    for (let k = 0; k < courses; k++) {
      const y = FLOOR + courseH * (k + 0.5);
      const tone = k % 2 === 0 ? C.logMid : C.logLight;
      const frontExt = k % 2 === 0 ? 0.16 : 0.0;
      const sideExt = k % 2 === 0 ? 0.0 : 0.16;
      const frontHalf = CW / 2 + frontExt;
      for (const [a, b] of subtractOpenings(-frontHalf, frontHalf, y, logR, openingsFront)) {
        if (b - a < 0.08) continue;
        addLog(logR, b - a, 'x', (a + b) / 2, y, CD / 2, tone);
      }
      addLog(logR, frontHalf * 2, 'x', 0, y, -CD / 2, tone);
      const sideHalf = CD / 2 + sideExt;
      for (const [a, b] of subtractOpenings(-sideHalf, sideHalf, y, logR, openingsRight)) {
        if (b - a < 0.08) continue;
        addLog(logR, b - a, 'z', CW / 2, y, (a + b) / 2, tone);
      }
      addLog(logR, sideHalf * 2, 'z', -CW / 2, y, 0, tone);
    }

    // Gable panels
    const gableFront = new THREE.Mesh(buildGablePanel(CW / 2, RISE, 0.09, 11), vcMat);
    gableFront.position.set(0, WALL_TOP, CD / 2 - 0.03);
    gableFront.castShadow = true;
    gableFront.receiveShadow = true;
    cabin.add(gableFront);
    const gableBack = new THREE.Mesh(buildGablePanel(CW / 2, RISE, 0.09, 11), vcMat);
    gableBack.position.set(0, WALL_TOP, -CD / 2 + 0.03);
    gableBack.castShadow = true;
    cabin.add(gableBack);

    // Front gable truss
    addBox(cabin, CW + 0.04, 0.13, 0.12, 0, WALL_TOP + 0.06, CD / 2 + 0.03, C.logMid, { vary: 0.1 });
    addBox(cabin, 0.11, RISE + 0.04, 0.1, 0, WALL_TOP + RISE / 2, CD / 2 + 0.035, C.logDark, { vary: 0.1 });
    addBox(cabin, 1.32, 0.09, 0.1, 0, WALL_TOP + 0.44, CD / 2 + 0.035, C.logMid, { vary: 0.1 });
    const braceLen = Math.hypot(0.54, 0.32);
    const braceAng = Math.atan2(0.32, 0.54);
    addBox(cabin, braceLen, 0.085, 0.09, 0.33, WALL_TOP + 0.25, CD / 2 + 0.04, C.logMid, { rz: -braceAng, vary: 0.1 });
    addBox(cabin, braceLen, 0.085, 0.09, -0.33, WALL_TOP + 0.25, CD / 2 + 0.04, C.logMid, { rz: braceAng, vary: 0.1 });

    // Window builder
    const addWindow = (
      face: 'front' | 'right' | 'back',
      lateral: number,
      cy: number,
      w: number,
      h: number,
      wallCoord: number,
    ) => {
      const g = new THREE.Group();
      if (face === 'front') g.position.set(lateral, cy, wallCoord);
      else if (face === 'back') {
        g.position.set(lateral, cy, wallCoord);
        g.rotation.y = Math.PI;
      } else {
        g.position.set(wallCoord, cy, lateral);
        g.rotation.y = Math.PI / 2;
      }
      cabin.add(g);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), glowMat);
      pane.position.set(0, 0, -0.04);
      g.add(pane);
      const fT = 0.085;
      addBox(g, w + 0.2, fT, 0.14, 0, h / 2 + fT / 2 - 0.01, 0.03, C.trimWood, { vary: 0.09 });
      addBox(g, w + 0.2, fT, 0.14, 0, -h / 2 - fT / 2 + 0.01, 0.03, C.trimWood, { vary: 0.09 });
      addBox(g, fT, h + 0.06, 0.14, -w / 2 - fT / 2 + 0.01, 0, 0.03, C.trimWood, { vary: 0.09 });
      addBox(g, fT, h + 0.06, 0.14, w / 2 + fT / 2 - 0.01, 0, 0.03, C.trimWood, { vary: 0.09 });
      addBox(g, 0.036, h, 0.06, 0, 0, 0.0, C.logDark, { vary: 0.06 });
      addBox(g, w, 0.036, 0.06, 0, 0.01, 0.0, C.logDark, { vary: 0.06 });
      addBox(g, w + 0.26, 0.07, 0.22, 0, -h / 2 - fT - 0.03, 0.08, C.trimWood, { vary: 0.09 });
      addBox(g, w + 0.28, 0.045, 0.1, 0, -h / 2 - fT - 0.08, 0.16, C.snowLight, { vary: 0.05 });
    };
    addWindow('front', winCx, FLOOR + winSill + winH / 2, winW, winH, CD / 2 + 0.1);
    addWindow('right', winRz, FLOOR + winRSill + winRH / 2, winRW, winRH, CW / 2 + 0.1);
    addWindow('front', 0, WALL_TOP + 0.7, 0.4, 0.4, CD / 2 + 0.08);

    // Door
    {
      const g = new THREE.Group();
      g.position.set(doorCx, FLOOR, CD / 2 + 0.05);
      cabin.add(g);
      const plankCount = 4;
      const pw = doorW / plankCount;
      for (let i = 0; i < plankCount; i++) {
        const tone = i % 2 === 0 ? C.logMid : C.logDark;
        addBox(g, pw - 0.012, doorH, 0.07, -doorW / 2 + pw * (i + 0.5), doorH / 2, 0, tone, { vary: 0.14 });
      }
      addBox(g, 0.09, doorH + 0.12, 0.16, -doorW / 2 - 0.045, (doorH + 0.12) / 2, 0.03, C.trimWood, { vary: 0.1 });
      addBox(g, 0.09, doorH + 0.12, 0.16, doorW / 2 + 0.045, (doorH + 0.12) / 2, 0.03, C.trimWood, { vary: 0.1 });
      addBox(g, doorW + 0.26, 0.1, 0.16, 0, doorH + 0.07, 0.03, C.trimWood, { vary: 0.1 });
      addBox(g, doorW + 0.02, 0.07, 0.09, 0, doorH * 0.22, 0.04, C.logDark, { vary: 0.08 });
      addBox(g, doorW + 0.02, 0.07, 0.09, 0, doorH * 0.78, 0.04, C.logDark, { vary: 0.08 });
      addBox(g, 0.045, 0.13, 0.06, doorW / 2 - 0.11, doorH * 0.48, 0.055, C.stoneDark, { vary: 0.05 });
    }

    // Porch deck
    const postX = CW / 2 + 0.05;
    const postZ = CD / 2 + 0.68;
    {
      const deckW = CW + 0.26;
      const plankD = 0.108;
      const plankCount = 7;
      for (let i = 0; i < plankCount; i++) {
        const tone = i % 2 === 0 ? C.logLight : C.logMid;
        addBox(cabin, deckW, 0.07, plankD, 0, 0.315, CD / 2 + 0.06 + i * 0.112, tone, { vary: 0.12 });
      }
      addBox(cabin, deckW + 0.04, 0.12, 0.09, 0, 0.27, CD / 2 + 0.79, C.logDark, { vary: 0.1 });
      // support posts + header
      for (const sx of [-postX, postX]) {
        addBox(cabin, 0.12, 2.0, 0.12, sx, 1.0, postZ, C.logLight, { vary: 0.12 });
        addBox(cabin, 0.17, 0.06, 0.17, sx, 2.02, postZ, C.snowLight, { vary: 0.05 });
      }
      addBox(cabin, CW + 0.36, 0.14, 0.16, 0, 2.03, postZ, C.logMid, { vary: 0.1 });
      // front railings (leave a gap for the steps)
      const railTopY = FLOOR + 0.62;
      const railBotY = FLOOR + 0.14;
      const railGapL = doorCx - 0.5;
      const railGapR = doorCx + 0.5;
      const addRailingX = (x0: number, x1: number) => {
        const len = x1 - x0;
        const mx = (x0 + x1) / 2;
        addBox(cabin, len, 0.075, 0.085, mx, railTopY, postZ, C.logLight, { vary: 0.1 });
        addBox(cabin, len, 0.065, 0.075, mx, railBotY, postZ, C.logMid, { vary: 0.1 });
        const n = Math.max(2, Math.round(len / 0.15));
        for (let i = 0; i < n; i++) {
          const bx = x0 + (len * (i + 0.5)) / n;
          addBox(cabin, 0.036, railTopY - railBotY, 0.036, bx, (railTopY + railBotY) / 2, postZ, C.logMid, { vary: 0.1 });
        }
      };
      addRailingX(-postX + 0.06, railGapL);
      addRailingX(railGapR, postX - 0.06);
      // side railings
      for (const sx of [-postX, postX]) {
        const z0 = CD / 2 + 0.04;
        const z1 = postZ - 0.06;
        const len = z1 - z0;
        const mz = (z0 + z1) / 2;
        addBox(cabin, 0.075, 0.08, len, sx, railTopY, mz, C.logLight, { vary: 0.1 });
        addBox(cabin, 0.065, 0.07, len, sx, railBotY, mz, C.logMid, { vary: 0.1 });
        for (const bz of [z0 + len * 0.3, z0 + len * 0.7]) {
          addBox(cabin, 0.036, railTopY - railBotY, 0.036, sx, (railTopY + railBotY) / 2, bz, C.logMid, { vary: 0.1 });
        }
      }
      // steps
      for (let s = 0; s < 3; s++) {
        const topY = 0.25 - s * 0.095;
        addBox(cabin, 0.88, 0.11, 0.28, doorCx, topY - 0.055, CD / 2 + 0.94 + s * 0.255, s % 2 === 0 ? C.logLight : C.logMid, {
          vary: 0.12,
        });
      }
    }

    // Porch hanging lantern
    {
      const lx = -postX + 0.42;
      const lz = CD / 2 + 0.62;
      const ly = 1.78;
      addBox(cabin, 0.022, 0.16, 0.022, lx, ly + 0.12, lz, C.logDark, { vary: 0.05 });
      addBox(cabin, 0.21, 0.055, 0.21, lx, ly + 0.03, lz, C.logDark, { vary: 0.06 });
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.13), glowMat);
      bulb.position.set(lx, ly - 0.08, lz);
      cabin.add(bulb);
      for (const bx of [-0.082, 0.082]) {
        for (const bz of [-0.082, 0.082]) {
          addBox(cabin, 0.024, 0.2, 0.024, lx + bx, ly - 0.08, lz + bz, C.logDark, { vary: 0.05 });
        }
      }
      addBox(cabin, 0.19, 0.04, 0.19, lx, ly - 0.19, lz, C.logDark, { vary: 0.06 });
    }
    const porchLight = new THREE.PointLight('#ffb257', 1.0, 5.0, 1.8);
    porchLight.position.set(-postX + 0.42, 1.62, CD / 2 + 0.72);
    cabin.add(porchLight);
    const cabinLight = new THREE.PointLight('#ffb257', 0.75, 5.5, 1.8);
    cabinLight.position.set(0.35, 1.5, CD / 2 + 0.55);
    cabin.add(cabinLight);

    // Roof decks, snow blankets, eave rolls, barge boards
    const midX = (CW / 2 + OV_SIDE) / 2;
    const midY = (PEAK + eaveY) / 2;

    const makeSnowSlab = (len: number, thick: number, depth: number) => {
      const g = new THREE.BoxGeometry(len, thick, depth, 8, 1, 9);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i);
        const py = p.getY(i);
        const pz = p.getZ(i);
        const edge = Math.min(1, Math.abs(px) / (len / 2));
        const h1 = hash2D(px * 1.9 + pz * 0.7, pz * 2.3 - px * 0.4);
        const bump = py > 0 ? (h1 - 0.5) * 0.1 + (1 - edge * edge) * 0.04 : 0;
        const taper = py > 0 ? 1 - edge * edge * 0.3 : 1 - edge * 0.1;
        p.setY(i, py * taper + bump);
        if (py > 0) p.setZ(i, pz + (h1 - 0.5) * 0.04);
      }
      p.needsUpdate = true;
      return makeFaceted(g, (cx, cy, cz, ny) => {
        const j = hash2D(cx * 2.7 + cy * 1.3, cz * 2.9);
        if (ny > 0.45) return varyColor(j > 0.55 ? C.snowLight : C.snowMid, 0.06, j);
        return varyColor(ny < -0.5 ? C.snowBlue : C.snowShade, 0.07, j);
      });
    };

    const makeRoll = (radius: number, length: number, seed: number) => {
      const g = new THREE.CylinderGeometry(radius, radius, length, 8, 7);
      g.rotateX(Math.PI / 2);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i);
        const py = p.getY(i);
        const pz = p.getZ(i);
        const ang = Math.atan2(py, px);
        const k = 1 + (hash2D(pz * 2.3 + ang * 1.7 + seed, ang * 3.1 + seed * 1.3) - 0.5) * 0.34;
        p.setX(i, px * k);
        p.setY(i, py * k);
      }
      p.needsUpdate = true;
      return makeFaceted(g, (cx, cy, cz, ny) => {
        const j = hash2D(cx * 2.5 + seed, cz * 2.7 + cy * 1.9);
        return varyColor(ny > 0.25 ? C.snowLight : C.snowMid, 0.06, j);
      });
    };

    for (const s of [-1, 1]) {
      addBox(cabin, slopeLen, 0.12, roofLen, s * (midX + sinA * 0.03), midY + cosA * 0.03, roofCz, C.roofWood, {
        rz: -s * roofAngle,
        vary: 0.1,
      });

      const slab = new THREE.Mesh(makeSnowSlab(slopeLen + 0.14, 0.32, roofLen + 0.1), snowVcMat);
      slab.position.set(s * (midX + sinA * 0.22), midY + cosA * 0.22, roofCz);
      slab.rotation.z = -s * roofAngle;
      slab.castShadow = true;
      slab.receiveShadow = true;
      cabin.add(slab);

      const roll = new THREE.Mesh(makeRoll(0.155, roofLen + 0.14, s + 2), snowVcMat);
      roll.position.set(s * 1.86, 2.0, roofCz);
      roll.castShadow = true;
      roll.receiveShadow = true;
      cabin.add(roll);

      for (const dz of [-1.5, -0.75, 0, 0.75, 1.5]) {
        const g = new THREE.IcosahedronGeometry(1, 0);
        const geo = makeFaceted(g, (px, py, pz) => varyColor(py > 0 ? C.snowLight : C.snowMid, 0.06, hash2D(px * 3 + dz, pz * 3 + s)));
        const puff = new THREE.Mesh(geo, snowVcMat);
        puff.scale.set(0.17, 0.13, 0.2);
        puff.position.set(s * 1.88, 2.0 + (hash2D(dz * 3.1, s * 2.7) - 0.5) * 0.05, roofCz + dz);
        puff.castShadow = true;
        cabin.add(puff);
      }

      for (const zEnd of [CD / 2 + OV_FRONT + 0.02, -(CD / 2 + OV_BACK) - 0.02]) {
        addBox(cabin, slopeLen + 0.08, 0.16, 0.07, s * (midX + sinA * 0.01), midY + cosA * 0.01 - 0.055, zEnd, C.trimLight, {
          rz: -s * roofAngle,
          vary: 0.1,
        });
      }
    }

    const ridgeRoll = new THREE.Mesh(makeRoll(0.18, roofLen + 0.16, 9), snowVcMat);
    ridgeRoll.position.set(0, 3.74, roofCz);
    ridgeRoll.castShadow = true;
    cabin.add(ridgeRoll);
    for (const dz of [-1.45, -0.5, 0.5, 1.45]) {
      const g = new THREE.IcosahedronGeometry(1, 0);
      const geo = makeFaceted(g, (px, py, pz) => varyColor(py > 0 ? C.snowLight : C.snowMid, 0.06, hash2D(px * 3 + dz, pz * 3)));
      const puff = new THREE.Mesh(geo, snowVcMat);
      puff.scale.set(0.2, 0.16, 0.23);
      puff.position.set((hash2D(dz * 4.1, 2.3) - 0.5) * 0.06, 3.8, roofCz + dz);
      puff.castShadow = true;
      cabin.add(puff);
    }

    // Stone chimney on the right roof slope
    {
      const chX = 0.64;
      const chZ = -0.38;
      const chTop = 4.02;
      addBox(cabin, 0.46, chTop - 2.5, 0.46, chX, (chTop + 2.5) / 2, chZ, C.stoneMid, { vary: 0.12 });
      // relief stone blocks on the visible faces (+x and +z)
      const rowsY = [2.95, 3.18, 3.41, 3.64, 3.85];
      for (let r = 0; r < rowsY.length; r++) {
        for (let c = 0; c < 2; c++) {
          const j = hash2D(r * 3.1 + c * 1.7, 5.3);
          const tone = j > 0.62 ? C.stoneLight : j > 0.3 ? C.stoneMid : C.stoneDark;
          const off = c === 0 ? -0.115 : 0.115;
          addBox(cabin, 0.2, 0.24, 0.06, chX + off, rowsY[r], chZ + 0.25, tone, { vary: 0.14, cast: false });
          addBox(cabin, 0.06, 0.24, 0.2, chX + 0.25, rowsY[r], chZ + off, tone, { vary: 0.14, cast: false });
        }
      }
      addBox(cabin, 0.56, 0.1, 0.56, chX, chTop + 0.03, chZ, C.stoneDark, { vary: 0.1 });
      addBox(cabin, 0.5, 0.14, 0.5, chX, chTop + 0.14, chZ, C.snowLight, { vary: 0.05 });
      const capG = new THREE.IcosahedronGeometry(1, 0);
      const capM = new THREE.Mesh(
        makeFaceted(capG, (px, py, pz) => varyColor(py > 0 ? C.snowLight : C.snowMid, 0.05, hash2D(px * 3, pz * 3))),
        snowVcMat,
      );
      capM.scale.set(0.27, 0.1, 0.27);
      capM.position.set(chX, chTop + 0.22, chZ);
      cabin.add(capM);
    }

    // Firewood stack against the right wall
    {
      const fx = CW / 2 + 0.38;
      const fz = -0.3;
      const rows = [
        { n: 3, y: 0.11 },
        { n: 2, y: 0.29 },
        { n: 1, y: 0.47 },
      ];
      for (const row of rows) {
        for (let i = 0; i < row.n; i++) {
          const z = fz + (i - (row.n - 1) / 2) * 0.215;
          const g = new THREE.CylinderGeometry(0.102, 0.102, 0.5, 8, 1);
          g.rotateZ(Math.PI / 2);
          const geo = makeFaceted(g, (px, py, pz) => {
            const j = hash2D(px * 4 + i, pz * 4 + row.y * 3);
            if (Math.abs(px) > 0.235) return varyColor(C.logEnd, 0.1, j);
            return varyColor(j > 0.5 ? C.logMid : C.logDark, 0.15, j);
          });
          const m = new THREE.Mesh(geo, vcMat);
          m.position.set(fx + (hash2D(i * 3.3, row.y * 7.1) - 0.5) * 0.06, row.y, z);
          m.castShadow = true;
          cabin.add(m);
        }
      }
    }

    // Red skis and blue poles leaning on the right wall
    {
      const makeSki = (z: number, tilt: number) => {
        const g = new THREE.Group();
        g.position.set(CW / 2 + 0.48, 0.82, z);
        g.rotation.z = tilt;
        cabin.add(g);
        addBox(g, 0.11, 1.62, 0.04, 0, 0, 0, C.skiRed, { vary: 0.06 });
        addBox(g, 0.115, 0.24, 0.045, 0, 0.14, 0, C.skiBlue, { vary: 0.06 });
        addBox(g, 0.115, 0.06, 0.045, 0, 0.3, 0, C.skiWhite, { vary: 0.04 });
        addBox(g, 0.115, 0.05, 0.045, 0, -0.02, 0, C.skiWhite, { vary: 0.04 });
        addBox(g, 0.13, 0.12, 0.09, 0, -0.18, 0.02, C.logDark, { vary: 0.08 });
        addBox(g, 0.11, 0.22, 0.045, 0, 0.86, 0.05, C.skiRed, { rx: -0.55, vary: 0.06 });
      };
      makeSki(0.44, 0.17);
      makeSki(0.66, 0.24);

      const makePole = (z: number, tilt: number, lean: number) => {
        const g = new THREE.Group();
        g.position.set(CW / 2 + 0.56, 0.7, z);
        g.rotation.z = tilt;
        g.rotation.x = lean;
        cabin.add(g);
        const shaft = new THREE.Mesh(
          makeFaceted(new THREE.CylinderGeometry(0.02, 0.02, 1.32, 6), (px, py, pz) => varyColor(C.skiBlue, 0.08, hash2D(px * 9 + z, pz * 9 + py))),
          vcMat,
        );
        shaft.castShadow = true;
        g.add(shaft);
        addBox(g, 0.05, 0.16, 0.05, 0, 0.6, 0, C.logDark, { vary: 0.06 });
        const basket = new THREE.Mesh(
          makeFaceted(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 7), (px, py, pz) => varyColor(C.skiWhite, 0.05, hash2D(px * 5, pz * 5))),
          vcMat,
        );
        basket.position.y = -0.5;
        g.add(basket);
        addBox(g, 0.11, 0.03, 0.03, 0, -0.63, 0, C.skiRed, { vary: 0.05 });
      };
      makePole(0.88, 0.27, -0.06);
      makePole(1.02, 0.22, 0.05);
    }

    // -----------------------------------------------------------------------
    // 5. Chimney smoke puffs
    // -----------------------------------------------------------------------
    root.updateMatrixWorld(true);
    const smokeOrigin = cabin.localToWorld(new THREE.Vector3(0.64, 4.3, -0.38));
    const smokePuffs: Array<{ mesh: THREE.Mesh; phase: number; wob: number }> = [];
    for (let i = 0; i < 7; i++) {
      const g = new THREE.IcosahedronGeometry(0.19, 0);
      const geo = makeFaceted(g, (px, py, pz) => varyColor(py > 0 ? new THREE.Color('#f3f5f9') : new THREE.Color('#dfe4ec'), 0.05, hash2D(px * 3 + i, pz * 3)));
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 1,
        flatShading: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = false;
      root.add(m);
      smokePuffs.push({ mesh: m, phase: i / 7, wob: rng() * 6.28 });
    }

    // -----------------------------------------------------------------------
    // 6. Snow-laden pines
    // -----------------------------------------------------------------------
    const addPine = (x: number, z: number, height: number, baseR: number, seed: number) => {
      const g = new THREE.Group();
      g.position.set(x, snowHeight(x, z) - 0.06, z);
      g.rotation.y = seed * 0.37;
      root.add(g);

      const trunkH = height * 0.22;
      const trunkMesh = new THREE.Mesh(
        makeFaceted(new THREE.CylinderGeometry(0.085, 0.135, trunkH, 7), (px, py, pz) => varyColor(C.logDark, 0.14, hash2D(px * 5 + seed, pz * 5 + py * 3))),
        vcMat,
      );
      trunkMesh.position.y = trunkH / 2;
      trunkMesh.castShadow = true;
      g.add(trunkMesh);

      const tiers = 4;
      const tierStep = (height - trunkH * 0.5) / tiers;
      for (let t = 0; t < tiers; t++) {
        const f = t / (tiers - 1);
        const r = baseR * (1 - 0.62 * f);
        const th = height * (0.34 - 0.08 * f);
        const baseY = trunkH * 0.5 + t * tierStep * 0.86;

        const greenMesh = new THREE.Mesh(
          makeFaceted(new THREE.ConeGeometry(r, th, 8, 1, false), (px, py, pz) => {
            const j = hash2D(px * 3.3 + seed + t, pz * 3.1 + py * 2.2);
            const tone = j > 0.6 ? C.pineLight : j > 0.3 ? C.pineMid : C.pineDark;
            return varyColor(tone, 0.1, j);
          }),
          vcMat,
        );
        greenMesh.position.y = baseY + th / 2;
        greenMesh.castShadow = true;
        g.add(greenMesh);

        const snowG = new THREE.ConeGeometry(r * 1.05, th * 0.85, 8, 2, false);
        const sp = snowG.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sp.count; i++) {
          const px = sp.getX(i);
          const py = sp.getY(i);
          const pz = sp.getZ(i);
          const j = hash2D(px * 2.1 + seed * 0.7 + t * 3.1, pz * 2.3 + py * 1.9);
          sp.setXYZ(i, px * (1 + (j - 0.5) * 0.12), py + (j - 0.5) * 0.05, pz * (1 + (j - 0.5) * 0.12));
        }
        sp.needsUpdate = true;
        const snowMesh = new THREE.Mesh(
          makeFaceted(snowG, (px, py, pz, ny) => {
            const j = hash2D(px * 2.9 + seed, pz * 2.7 + py * 1.7);
            return varyColor(ny > 0.1 ? C.snowLight : C.snowMid, 0.06, j);
          }),
          snowVcMat,
        );
        snowMesh.position.y = baseY + th * 0.69;
        snowMesh.castShadow = true;
        snowMesh.receiveShadow = true;
        g.add(snowMesh);
      }

      const spire = new THREE.Mesh(
        makeFaceted(new THREE.ConeGeometry(baseR * 0.26, height * 0.2, 7), (px, py, pz, ny) => varyColor(ny > 0 ? C.snowLight : C.snowMid, 0.05, hash2D(px * 3 + seed, pz * 3))),
        snowVcMat,
      );
      spire.position.y = height * 0.94;
      spire.castShadow = true;
      g.add(spire);
    };

    addPine(-3.88, 0.1, 2.72, 1.04, 11);
    addPine(-2.55, -2.42, 3.02, 0.92, 22);
    addPine(3.42, -1.18, 2.58, 0.92, 33);
    addPine(4.22, -0.3, 2.94, 1.0, 44);

    // -----------------------------------------------------------------------
    // 7. Fence, sled, rocks, lamp post
    // -----------------------------------------------------------------------
    const addFence = (x0: number, z0: number, x1: number, z1: number, posts: number) => {
      const pts: Array<{ x: number; z: number; y: number }> = [];
      for (let i = 0; i < posts; i++) {
        const t = i / (posts - 1);
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        const y = snowHeight(x, z);
        pts.push({ x, z, y });
        addBox(root, 0.12, 0.66, 0.12, x, y + 0.3, z, C.logMid, { vary: 0.14, ry: 0.3 * i });
        addBox(root, 0.18, 0.08, 0.18, x, y + 0.66, z, C.snowLight, { vary: 0.05, ry: 0.3 * i });
      }
      for (let i = 0; i < posts - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        const ang = Math.atan2(dx, dz);
        const mx = (a.x + b.x) / 2;
        const mz = (a.z + b.z) / 2;
        const my = (a.y + b.y) / 2;
        addBox(root, 0.07, 0.08, len + 0.08, mx, my + 0.24, mz, C.logLight, { ry: ang, vary: 0.12 });
        addBox(root, 0.07, 0.08, len + 0.08, mx, my + 0.47, mz, C.logMid, { ry: ang, vary: 0.12 });
        addBox(root, 0.095, 0.045, len * 0.92, mx, my + 0.535, mz, C.snowLight, { ry: ang, vary: 0.05 });
      }
    };
    addFence(-3.35, -1.25, -1.75, -2.45, 4);

    // Sled
    {
      const g = new THREE.Group();
      g.position.set(2.15, snowHeight(2.15, 0.95) + 0.02, 0.95);
      g.rotation.y = -0.5;
      root.add(g);
      for (const sx of [-0.21, 0.21]) {
        addBox(g, 0.055, 0.05, 0.92, sx, 0.05, 0, C.sledDark, { vary: 0.08 });
        addBox(g, 0.055, 0.05, 0.26, sx, 0.115, 0.52, C.sledDark, { rx: -0.75, vary: 0.08 });
        for (const sz of [-0.3, 0.3]) {
          addBox(g, 0.045, 0.14, 0.045, sx, 0.14, sz, C.sledDark, { vary: 0.08 });
        }
      }
      for (let i = 0; i < 5; i++) {
        addBox(g, 0.5, 0.035, 0.075, 0, 0.225, -0.3 + i * 0.15, C.sledWood, { vary: 0.12 });
      }
      for (const sx of [-0.22, 0.22]) addBox(g, 0.045, 0.045, 0.7, sx, 0.27, 0, C.sledWood, { vary: 0.1 });
      for (const sz of [-0.32, 0.32]) addBox(g, 0.48, 0.04, 0.045, 0, 0.265, sz, C.sledWood, { vary: 0.1 });
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.12, 0.26, 0.36),
        new THREE.Vector3(-0.08, 0.06, 0.62),
        new THREE.Vector3(0.06, 0.02, 0.86),
        new THREE.Vector3(0.14, 0.02, 1.02),
      ]);
      const rope = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 14, 0.016, 5, false),
        new THREE.MeshStandardMaterial({ color: '#d9cfbe', roughness: 0.9, flatShading: true }),
      );
      rope.castShadow = true;
      g.add(rope);
    }

    // Snow-capped rocks
    const addSnowRock = (x: number, z: number, sx: number, sy: number, sz: number, rot: number, seed: number) => {
      const g = new THREE.Group();
      g.position.set(x, snowHeight(x, z) - 0.05, z);
      g.rotation.y = rot;
      root.add(g);
      const rockMesh = new THREE.Mesh(
        makeFaceted(new THREE.IcosahedronGeometry(1, 0), (px, py, pz) =>
          varyColor(py > 0.15 ? C.rockLight : C.rockMid, 0.14, hash2D(px * 3.1 + seed, pz * 3.3 + py * 2.1)),
        ),
        vcMat,
      );
      rockMesh.scale.set(sx, sy, sz);
      rockMesh.position.y = sy * 0.42;
      rockMesh.castShadow = true;
      rockMesh.receiveShadow = true;
      g.add(rockMesh);
      const cap = new THREE.Mesh(
        makeFaceted(new THREE.IcosahedronGeometry(1, 0), (px, py, pz) =>
          varyColor(py > 0 ? C.snowLight : C.snowMid, 0.06, hash2D(px * 2.7 + seed, pz * 3.1)),
        ),
        snowVcMat,
      );
      cap.scale.set(sx * 0.98, sy * 0.42, sz * 0.98);
      cap.position.y = sy * 0.74;
      cap.castShadow = true;
      g.add(cap);
    };
    addSnowRock(-3.05, 0.55, 0.56, 0.38, 0.48, 0.4, 3);
    addSnowRock(-3.66, 0.98, 0.3, 0.21, 0.28, 1.1, 5);
    addSnowRock(3.05, 0.58, 0.62, 0.42, 0.52, 0.8, 7);
    addSnowRock(3.64, 0.95, 0.28, 0.2, 0.26, 0.2, 9);
    addSnowRock(1.3, 1.1, 0.42, 0.3, 0.36, 0.6, 12);
    addSnowRock(1.68, 0.96, 0.2, 0.15, 0.2, 1.4, 14);
    addSnowRock(-2.72, -1.1, 0.24, 0.17, 0.22, 0.9, 16);

    // Lamp post with warm glow
    const lampX = -2.05;
    const lampZ = 0.75;
    const lampY = snowHeight(lampX, lampZ);
    const lampPool = (() => {
      addBox(root, 0.24, 0.14, 0.24, lampX, lampY + 0.05, lampZ, C.stoneMid, { vary: 0.1 });
      addBox(root, 0.075, 1.12, 0.075, lampX, lampY + 0.66, lampZ, C.logDark, { vary: 0.1 });
      addBox(root, 0.2, 0.045, 0.2, lampX, lampY + 1.24, lampZ, C.logDark, { vary: 0.08 });
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.14), glowMat);
      bulb.position.set(lampX, lampY + 1.36, lampZ);
      root.add(bulb);
      for (const bx of [-0.088, 0.088]) {
        for (const bz of [-0.088, 0.088]) {
          addBox(root, 0.026, 0.22, 0.026, lampX + bx, lampY + 1.36, lampZ + bz, C.logDark, { vary: 0.05 });
        }
      }
      const roof = new THREE.Mesh(
        makeFaceted(new THREE.ConeGeometry(0.2, 0.15, 4), (px, py, pz) => varyColor(C.logDark, 0.1, hash2D(px * 4, pz * 4))),
        vcMat,
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.set(lampX, lampY + 1.55, lampZ);
      roof.castShadow = true;
      root.add(roof);
      addBox(root, 0.2, 0.05, 0.2, lampX, lampY + 1.64, lampZ, C.snowLight, { vary: 0.05 });
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 2.3),
        new THREE.MeshBasicMaterial({
          map: glowTex,
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lampX, lampY + 0.22, lampZ);
      root.add(pool);
      return pool;
    })();
    const lampLight = new THREE.PointLight('#ffb257', 1.7, 6.2, 1.9);
    lampLight.position.set(lampX, lampY + 1.34, lampZ);
    root.add(lampLight);

    // -----------------------------------------------------------------------
    // 8. Floating snowflake sprites
    // -----------------------------------------------------------------------
    const flakeSprites: Array<{ sprite: THREE.Sprite; baseY: number; phase: number; spin: number }> = [];
    {
      const positions: Array<[number, number, number, number]> = [
        [-2.75, 3.45, -1.4, 0.38],
        [-1.25, 4.2, -2.1, 0.42],
        [2.55, 3.85, -1.0, 0.36],
        [3.55, 3.3, 0.55, 0.4],
        [-3.95, 2.75, 0.8, 0.34],
        [0.85, 4.55, 0.45, 0.4],
        [-0.35, 3.15, 1.95, 0.32],
        [4.4, 2.5, -0.25, 0.34],
        [-2.4, 2.05, 2.2, 0.33],
      ];
      for (let i = 0; i < positions.length; i++) {
        const [px, py, pz, sc] = positions[i];
        const mat = new THREE.SpriteMaterial({ map: flakeTex, transparent: true, opacity: 0.72, depthWrite: false });
        const sp = new THREE.Sprite(mat);
        sp.position.set(px, py, pz);
        sp.scale.set(sc, sc, 1);
        root.add(sp);
        flakeSprites.push({ sprite: sp, baseY: py, phase: rng() * 6.28, spin: (rng() - 0.5) * 0.4 });
      }
    }

    // -----------------------------------------------------------------------
    // 9. Falling snow (only visible in storm weather)
    // -----------------------------------------------------------------------
    const flakeCount = 240;
    const flakePos = new Float32Array(flakeCount * 3);
    const flakeSeeds = new Float32Array(flakeCount * 4);
    for (let i = 0; i < flakeCount; i++) {
      flakeSeeds[i * 4] = (rng() - 0.5) * 13;
      flakeSeeds[i * 4 + 1] = rng() * 8.5;
      flakeSeeds[i * 4 + 2] = (rng() - 0.5) * 11;
      flakeSeeds[i * 4 + 3] = 0.55 + rng() * 0.65;
    }
    const flakeGeo = new THREE.BufferGeometry();
    flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
    const flakeMat = new THREE.PointsMaterial({
      color: '#ffffff',
      size: 0.11,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const fallingSnow = new THREE.Points(flakeGeo, flakeMat);
    scene.add(fallingSnow);

    // -----------------------------------------------------------------------
    // Animation loop
    // -----------------------------------------------------------------------
    const bgTarget = new THREE.Color('#eef0f4');
    const bgCurr = new THREE.Color('#eef0f4');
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
      const isStorm = curWeather === 'rain';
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

      if (isDark) bgTarget.set(isNight ? '#060a14' : isStorm ? '#131b2b' : '#0f172a');
      else bgTarget.set(isNight ? '#162035' : isStorm ? '#c3ccd8' : '#eef0f4');
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgCurr);
        scene.fog.density += ((isStorm ? 0.012 : isNight ? 0.01 : 0.006) - scene.fog.density) * 0.06;
      }

      sunLight.intensity += ((isNight ? 0.6 : isStorm ? 1.15 : 1.95) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.42 : isStorm ? 0.68 : 0.82) - hemiLight.intensity) * 0.06;
      fillLight.intensity += ((isNight ? 0.2 : isStorm ? 0.34 : 0.46) - fillLight.intensity) * 0.06;
      glowMat.emissiveIntensity += ((isNight ? 2.7 : isStorm ? 1.7 : 1.35) - glowMat.emissiveIntensity) * 0.08;
      cabinLight.intensity += ((isNight ? 2.4 : isStorm ? 1.1 : 0.75) - cabinLight.intensity) * 0.08;
      porchLight.intensity += ((isNight ? 2.3 : isStorm ? 1.3 : 1.0) - porchLight.intensity) * 0.08;
      lampLight.intensity += ((isNight ? 2.8 : isStorm ? 1.3 : 1.7) - lampLight.intensity) * 0.08;
      const poolMat = lampPool.material as THREE.MeshBasicMaterial;
      poolMat.opacity += ((isNight ? 0.8 : isStorm ? 0.3 : 0.32) - poolMat.opacity) * 0.08;
      flakeMat.opacity += ((isStorm ? 0.85 : 0) - flakeMat.opacity) * 0.1;
      fallingSnow.visible = flakeMat.opacity > 0.01;

      // Smoke drifting up and to the right
      for (const sp of smokePuffs) {
        const t = (simTime * 0.17 + sp.phase) % 1;
        const sway = Math.sin(t * 6.0 + sp.wob) * 0.12;
        sp.mesh.position.set(
          smokeOrigin.x + t * 1.35 + t * t * 0.4 + sway * t,
          smokeOrigin.y + t * 0.62 + t * t * 0.22,
          smokeOrigin.z + t * 0.26 + Math.cos(t * 5.2 + sp.wob) * 0.1 * t,
        );
        const sc = 0.45 + t * 1.5;
        sp.mesh.scale.setScalar(sc * (1 + Math.sin(sp.wob + t * 3) * 0.06));
        sp.mesh.rotation.set(t * 1.4 + sp.wob, t * 2.1, sp.wob);
        const mat = sp.mesh.material as THREE.MeshStandardMaterial;
        mat.opacity = smoothstep(0, 0.1, t) * (1 - smoothstep(0.62, 1.0, t)) * 0.88;
      }

      // Floating snowflake glyphs
      for (const fs of flakeSprites) {
        fs.sprite.position.y = fs.baseY + Math.sin(simTime * 0.75 + fs.phase) * 0.13;
        const mat = fs.sprite.material as THREE.SpriteMaterial;
        mat.rotation = simTime * fs.spin + fs.phase;
        mat.opacity = 0.6 + Math.sin(simTime * 1.1 + fs.phase) * 0.15;
      }

      // Falling snow during storms
      if (fallingSnow.visible) {
        const fA = flakeGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < flakeCount; i++) {
          const bx = flakeSeeds[i * 4];
          const by = flakeSeeds[i * 4 + 1];
          const bz = flakeSeeds[i * 4 + 2];
          const sp = flakeSeeds[i * 4 + 3];
          const y = (((by - simTime * sp * 1.6) % 8.5) + 8.5) % 8.5 - 0.6;
          const x = bx + Math.sin(simTime * 0.9 + i) * 0.3 + (((simTime * 0.7) % 4) - 2);
          fA.setXYZ(i, x, y, bz);
        }
        fA.needsUpdate = true;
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
      flakeTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Sprite) {
          obj.geometry?.dispose();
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
      aria-label="Interactive low-poly Snowy Ski Cabin diorama"
    />
  );
}

export default SnowySkiCabin;
