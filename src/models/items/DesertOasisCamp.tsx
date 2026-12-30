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
// Deterministic RNG & math helpers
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

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.012, (seed - 0.5) * amount * 0.35, (seed - 0.5) * amount);
  return c;
}

function cylinderBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  rBottom: number,
  rTop: number,
  material: THREE.Material,
  radialSegments = 6,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, len, radialSegments, 1), material);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return mesh;
}

// ---------------------------------------------------------------------------
// Island shape & terrain
// ---------------------------------------------------------------------------
const ISLAND_RADIUS = 5.0;
const WATER_Y = 0.055;
const TOP_LAYER_BOTTOM = -0.38;
const MID_LAYER_BOTTOM = -0.88;
const BOTTOM_Y = -1.42;
const ANGULAR_SEGMENTS = 16;

const POOL = { x: -1.5, z: 1.72, rx: 2.14, rz: 1.64, rot: -0.12 };
const POOL_COS = Math.cos(POOL.rot);
const POOL_SIN = Math.sin(POOL.rot);

function poolDist(x: number, z: number): number {
  const dx = x - POOL.x;
  const dz = z - POOL.z;
  const lx = dx * POOL_COS + dz * POOL_SIN;
  const lz = -dx * POOL_SIN + dz * POOL_COS;
  return Math.sqrt((lx / POOL.rx) ** 2 + (lz / POOL.rz) ** 2);
}

function boundaryRadius(theta: number): number {
  return ISLAND_RADIUS * (1 + 0.024 * Math.sin(3 * theta + 0.7) + 0.017 * Math.sin(5 * theta + 2.1));
}

function sandHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // Soft dunes rising along the back rim, behind the tent and palms
  const backLeft = 0.78 * Math.exp(-(((x + 2.0) / 2.3) ** 2 + ((z + 2.1) / 1.2) ** 2));
  const backRight = 0.38 * Math.exp(-(((x - 2.5) / 2.4) ** 2 + ((z + 2.85) / 1.2) ** 2));
  const leftSwell = 0.16 * Math.exp(-(((x + 3.7) / 1.2) ** 2 + ((z + 0.3) / 1.6) ** 2));
  const rimSwell = 0.07 * smoothstep(0.78, 1.0, r / ISLAND_RADIUS);
  const undulation = 0.045 * Math.sin(x * 1.35 + 0.8) * Math.cos(z * 1.1 - 0.3) + 0.025 * Math.sin(x * 2.2 + z * 1.6);
  let h = 0.22 + backLeft + backRight + leftSwell + rimSwell + undulation;

  // Carve the oasis basin
  const d = poolDist(x, z);
  const carve = 1 - smoothstep(0.68, 1.0, d);
  h = h * (1 - carve * 0.94) - carve * 0.78;
  return h;
}

const PALETTE = {
  sandLight: new THREE.Color('#edd199'),
  sandMid: new THREE.Color('#ddb978'),
  sandDeep: new THREE.Color('#c99e5e'),
  sandPale: new THREE.Color('#f0dfb8'),
  sandWet: new THREE.Color('#e2c99a'),
  sandBed: new THREE.Color('#5e8a88'),
  sandSide: new THREE.Color('#d3b074'),
  terracotta: new THREE.Color('#b96f4d'),
  strataBrown: new THREE.Color('#a37e5f'),
  strataBottom: new THREE.Color('#967356'),
  tentRed: new THREE.Color('#ab544d'),
  tentRedDark: new THREE.Color('#96453f'),
  tentCream: new THREE.Color('#e7d6b9'),
  tentCreamDark: new THREE.Color('#cfbb9a'),
  wood: new THREE.Color('#7f5436'),
  woodLight: new THREE.Color('#986a45'),
  woodDark: new THREE.Color('#573925'),
  trunk: new THREE.Color('#a0734a'),
  trunkDark: new THREE.Color('#885f3e'),
  trunkRing: new THREE.Color('#936744'),
  camelTan: new THREE.Color('#ad814e'),
  camelLight: new THREE.Color('#bc915e'),
  camelDark: new THREE.Color('#8a633d'),
  camelMuzzle: new THREE.Color('#c6a678'),
  rock: new THREE.Color('#c0a37e'),
  rockDark: new THREE.Color('#ac8e6b'),
  clay: new THREE.Color('#c47452'),
  clayLight: new THREE.Color('#d08560'),
  clayDark: new THREE.Color('#a25d40'),
  brass: new THREE.Color('#b07f2c'),
  brassDark: new THREE.Color('#825d25'),
  fireStone: new THREE.Color('#c9b18d'),
  grass: new THREE.Color('#648d43'),
  grassDark: new THREE.Color('#4c7439'),
};

const FROND_GREENS = [
  new THREE.Color('#538d45'),
  new THREE.Color('#699e4e'),
  new THREE.Color('#80b057'),
  new THREE.Color('#5d9549'),
  new THREE.Color('#76a853'),
  new THREE.Color('#49823f'),
];

// ---------------------------------------------------------------------------
// Custom geometry builders
// ---------------------------------------------------------------------------
function buildFrondGeometry(length: number, halfWidth: number): THREE.BufferGeometry {
  const N = 6;
  const positions: number[] = [];
  const colors: number[] = [];

  const spine = (t: number) => new THREE.Vector3(0, length * (0.46 * t - 0.72 * t * t), length * t);
  const halfAt = (t: number) => halfWidth * Math.pow(Math.max(0, Math.sin(Math.PI * (0.1 + 0.88 * t))), 0.6);

  const edgePoint = (t: number, side: number, widthFactor: number) => {
    const s = spine(t);
    const w = halfAt(t) * widthFactor;
    return new THREE.Vector3(side * w, s.y - 0.04 * (w / Math.max(halfWidth, 0.001)) + side * 0.012, s.z + 0.02 * widthFactor);
  };

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: THREE.Color) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  };

  for (const side of [-1, 1]) {
    for (let j = 0; j < N; j++) {
      const t0 = j / N;
      const t1 = (j + 1) / N;
      const tm = (j + 0.52) / N;
      const s0 = spine(t0);
      const s1 = spine(t1);
      const notch0 = edgePoint(t0, side, 0.66);
      const notch1 = edgePoint(t1, side, 0.66);
      const tip = edgePoint(tm, side, 1.0);
      const cInner = FROND_GREENS[(j + (side > 0 ? 1 : 0)) % FROND_GREENS.length];
      const cLeaf = FROND_GREENS[(j + (side > 0 ? 3 : 2)) % FROND_GREENS.length];
      const cNotch = FROND_GREENS[(j + (side > 0 ? 4 : 1)) % FROND_GREENS.length];
      pushTri(s0, tip, notch0, cLeaf);
      pushTri(s0, s1, tip, cInner);
      pushTri(s1, notch1, tip, cNotch);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildGableGeometry(
  width: number,
  eaveY: number,
  ridgeY: number,
  bandColors: THREE.Color[],
  z: number,
  front: boolean,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const bandW = width / bandColors.length;
  const halfW = width / 2;

  const push = (x: number, y: number, c: THREE.Color) => {
    positions.push(x, y, z);
    colors.push(c.r, c.g, c.b);
  };

  for (let b = 0; b < bandColors.length; b++) {
    const x0 = -halfW + b * bandW;
    const x1 = x0 + bandW;
    const top0 = ridgeY - ((ridgeY - eaveY) * Math.abs(x0)) / halfW;
    const top1 = ridgeY - ((ridgeY - eaveY) * Math.abs(x1)) / halfW;
    const c = bandColors[b];
    if (front) {
      push(x0, eaveY, c);
      push(x1, eaveY, c);
      push(x1, top1, c);
      push(x0, eaveY, c);
      push(x1, top1, c);
      push(x0, top0, c);
    } else {
      push(x0, eaveY, c);
      push(x1, top1, c);
      push(x1, eaveY, c);
      push(x0, eaveY, c);
      push(x0, top0, c);
      push(x1, top1, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildCurtainGeometry(
  rows: Array<{ y: number; xs: number[] }>,
  zBase: number,
  light: THREE.Color,
  dark: THREE.Color,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const cols = rows[0].xs.length;
  const zAt = (r: number, c: number) => zBase + 0.03 + 0.028 * Math.sin(c * 2.35 + r * 0.7) + 0.012 * c;

  const push = (r: number, c: number, color: THREE.Color) => {
    positions.push(rows[r].xs[c], rows[r].y, zAt(r, c));
    colors.push(color.r, color.g, color.b);
  };

  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const cA = (c + r) % 2 === 0 ? light : dark;
      const cB = (c + r) % 2 === 0 ? dark : light;
      push(r, c, cA);
      push(r + 1, c, cA);
      push(r + 1, c + 1, cB);
      push(r, c, cA);
      push(r + 1, c + 1, cB);
      push(r, c + 1, cB);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function createRugTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const g = canvas.getContext('2d');
  if (g) {
    const diamond = (cx: number, cy: number, rx: number, ry: number, color: string) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(cx, cy - ry);
      g.lineTo(cx + rx, cy);
      g.lineTo(cx, cy + ry);
      g.lineTo(cx - rx, cy);
      g.closePath();
      g.fill();
    };

    // Brick-red outer border
    g.fillStyle = '#a84237';
    g.fillRect(0, 0, 512, 320);

    // Cream diamonds woven around the border
    for (let x = 16; x < 512; x += 32) {
      diamond(x, 14, 9, 8, '#ecd6ab');
      diamond(x + 16, 306, 9, 8, '#ecd6ab');
    }
    for (let y = 30; y < 300; y += 32) {
      diamond(13, y, 8, 9, '#ecd6ab');
      diamond(499, y, 8, 9, '#ecd6ab');
    }

    // Navy band + cream piping
    g.fillStyle = '#29465d';
    g.fillRect(26, 26, 460, 268);
    g.strokeStyle = '#ead7b0';
    g.lineWidth = 5;
    g.strokeRect(35, 35, 442, 250);

    // Warm orange field
    g.fillStyle = '#cd7c45';
    g.fillRect(43, 43, 426, 234);

    // Field frame
    g.strokeStyle = '#29465d';
    g.lineWidth = 9;
    g.strokeRect(52, 52, 408, 216);
    g.strokeStyle = '#3e8f95';
    g.lineWidth = 4;
    g.strokeRect(66, 66, 380, 188);

    // Corner medallions
    const corner = (cx: number, cy: number) => {
      diamond(cx, cy, 28, 24, '#29465d');
      diamond(cx, cy, 20, 17, '#3e8f95');
      diamond(cx, cy, 11, 9, '#ecd6ab');
      diamond(cx, cy, 5, 4, '#a84237');
    };
    corner(92, 90);
    corner(420, 90);
    corner(92, 230);
    corner(420, 230);

    // Side lozenges
    for (const cx of [160, 352]) {
      diamond(cx, 160, 24, 22, '#29465d');
      diamond(cx, 160, 15, 14, '#3e8f95');
      diamond(cx, 160, 7, 6, '#dfa64c');
    }

    // Central stepped diamond medallion
    diamond(256, 160, 136, 99, '#29465d');
    diamond(256, 160, 123, 89, '#ecd6ab');
    diamond(256, 160, 109, 79, '#a84237');
    diamond(256, 160, 94, 68, '#ecd6ab');
    diamond(256, 160, 80, 58, '#dfa64c');
    diamond(256, 160, 66, 48, '#3e8f95');
    diamond(256, 160, 52, 38, '#29465d');
    diamond(256, 160, 38, 27, '#ecd6ab');
    diamond(256, 160, 24, 17, '#a84237');
    diamond(256, 160, 10, 7, '#ecd6ab');

    // Little woven accents
    g.fillStyle = '#ecd6ab';
    for (let x = 100; x <= 412; x += 26) {
      g.fillRect(x - 3, 60, 6, 6);
      g.fillRect(x - 3, 254, 6, 6);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPinwheelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  if (g) {
    const cx = 64;
    const cy = 64;
    const tri = (x1: number, y1: number, x2: number, y2: number, color: string) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(x1, y1);
      g.lineTo(x2, y2);
      g.closePath();
      g.fill();
    };
    // Four pinwheel quadrants
    tri(0, 0, 128, 0, '#6f9a44');
    tri(128, 0, 128, 128, '#cf8341');
    tri(128, 128, 0, 128, '#d4ae45');
    tri(0, 128, 0, 0, '#558447');
    // Subtle seams
    g.strokeStyle = 'rgba(70,55,35,0.25)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(64, 64);
    g.lineTo(64, 0);
    g.moveTo(64, 64);
    g.lineTo(128, 64);
    g.moveTo(64, 64);
    g.lineTo(64, 128);
    g.moveTo(64, 64);
    g.lineTo(0, 64);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.arc(64, 64, 15, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShadowBlobTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(128, 128, 28, 128, 128, 126);
    grad.addColorStop(0, 'rgba(86,100,126,0.42)');
    grad.addColorStop(0.56, 'rgba(86,100,126,0.2)');
    grad.addColorStop(0.82, 'rgba(86,100,126,0.06)');
    grad.addColorStop(1, 'rgba(86,100,126,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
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
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color('#edeff3');
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2('#edeff3', 0.006);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.26;
    roomEnv.dispose();
    pmrem.dispose();

    const defaultCamPos = new THREE.Vector3(0.06, 7.65, 16.1);
    const defaultTarget = new THREE.Vector3(0.12, 0.25, 0.3);

    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 120);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 7;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    const cancelReset = () => {
      resetGoalRef.current = 0;
    };
    controls.addEventListener('start', cancelReset);

    // -----------------------------------------------------------------------
    // Lights
    // -----------------------------------------------------------------------
    const hemiLight = new THREE.HemisphereLight('#fff6e6', '#b5946a', 0.8);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff0d8', 2.0);
    sunLight.position.set(-6.0, 14.5, 10.0);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    const shadowExt = 8.2;
    sunLight.shadow.camera.left = -shadowExt;
    sunLight.shadow.camera.right = shadowExt;
    sunLight.shadow.camera.top = shadowExt;
    sunLight.shadow.camera.bottom = -shadowExt;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight('#e4ecff', 0.62);
    fillLight.position.set(9, 7.5, 9.5);
    scene.add(fillLight);

    // -----------------------------------------------------------------------
    // Shared materials
    // -----------------------------------------------------------------------
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    const frondMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: PALETTE.wood, roughness: 0.88, flatShading: true });
    const woodLightMat = new THREE.MeshStandardMaterial({ color: PALETTE.woodLight, roughness: 0.88, flatShading: true });
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.woodDark, roughness: 0.9, flatShading: true });
    const redMat = new THREE.MeshStandardMaterial({ color: PALETTE.tentRed, roughness: 0.86, flatShading: true });
    const redDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.tentRedDark, roughness: 0.88, flatShading: true });
    const creamMat = new THREE.MeshStandardMaterial({ color: PALETTE.tentCream, roughness: 0.88, flatShading: true });
    const creamDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.tentCreamDark, roughness: 0.9, flatShading: true });
    const brassMat = new THREE.MeshStandardMaterial({ color: PALETTE.brass, roughness: 0.38, metalness: 0.55, flatShading: true });
    const brassDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.brassDark, roughness: 0.45, metalness: 0.5, flatShading: true });
    const clayMat = new THREE.MeshStandardMaterial({ color: PALETTE.clay, roughness: 0.82, flatShading: true });
    const clayLightMat = new THREE.MeshStandardMaterial({ color: PALETTE.clayLight, roughness: 0.82, flatShading: true });
    const clayDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.clayDark, roughness: 0.85, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: PALETTE.rock, roughness: 0.95, flatShading: true });
    const rockDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.rockDark, roughness: 0.95, flatShading: true });
    const fireStoneMat = new THREE.MeshStandardMaterial({ color: PALETTE.fireStone, roughness: 0.92, flatShading: true });
    const trunkMatA = new THREE.MeshStandardMaterial({ color: PALETTE.trunk, roughness: 0.9, flatShading: true });
    const trunkMatB = new THREE.MeshStandardMaterial({ color: PALETTE.trunkDark, roughness: 0.9, flatShading: true });
    const trunkRingMat = new THREE.MeshStandardMaterial({ color: PALETTE.trunkRing, roughness: 0.92, flatShading: true });
    const camelTanMat = new THREE.MeshStandardMaterial({ color: PALETTE.camelTan, roughness: 0.88, flatShading: true });
    const camelLightMat = new THREE.MeshStandardMaterial({ color: PALETTE.camelLight, roughness: 0.88, flatShading: true });
    const camelDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.camelDark, roughness: 0.9, flatShading: true });
    const camelMuzzleMat = new THREE.MeshStandardMaterial({ color: PALETTE.camelMuzzle, roughness: 0.88, flatShading: true });
    const camelHoofMat = new THREE.MeshStandardMaterial({ color: '#6d4d37', roughness: 0.9, flatShading: true });
    const camelEyeMat = new THREE.MeshStandardMaterial({ color: '#2a1d15', roughness: 0.5, flatShading: true });
    const grassMat = new THREE.MeshStandardMaterial({ color: PALETTE.grass, roughness: 0.85, flatShading: true, side: THREE.DoubleSide });
    const grassDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.grassDark, roughness: 0.85, flatShading: true, side: THREE.DoubleSide });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffd88f',
      emissive: '#ff9f2f',
      emissiveIntensity: 1.15,
      roughness: 0.25,
      flatShading: true,
    });
    const emberMat = new THREE.MeshStandardMaterial({
      color: '#ff7a14',
      emissive: '#ff5608',
      emissiveIntensity: 1.8,
      roughness: 0.6,
      flatShading: true,
    });
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: '#ff8a1c', toneMapped: false });
    const flameMidMat = new THREE.MeshBasicMaterial({ color: '#ffb433', toneMapped: false });
    const flameInnerMat = new THREE.MeshBasicMaterial({ color: '#fff0a0', toneMapped: false });

    const rng = createRng(48271);
    const root = new THREE.Group();
    scene.add(root);

    // -----------------------------------------------------------------------
    // 1. Low-poly island base: sculpted dune top + three sandstone strata
    // -----------------------------------------------------------------------
    const ringFractions = [0.2, 0.45, 0.72, 1.0];
    const boundary: Array<{ x: number; y: number; z: number }> = [];
    for (let a = 0; a < ANGULAR_SEGMENTS; a++) {
      const theta = (a / ANGULAR_SEGMENTS) * Math.PI * 2 + 0.09 * Math.sin(a * 2.3 + 0.4);
      const r = boundaryRadius(theta);
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      boundary.push({ x, y: sandHeight(x, z), z });
    }

    const topPositions: number[] = [0, sandHeight(0, 0), 0];
    const topIndices: number[] = [];
    const ringStart: number[] = [];
    for (let r = 0; r < ringFractions.length; r++) {
      ringStart.push(1 + r * ANGULAR_SEGMENTS);
      const frac = ringFractions[r];
      for (let a = 0; a < ANGULAR_SEGMENTS; a++) {
        if (r === ringFractions.length - 1) {
          const b = boundary[a];
          topPositions.push(b.x, b.y, b.z);
          continue;
        }
        const baseTheta = (a / ANGULAR_SEGMENTS) * Math.PI * 2;
        const theta =
          baseTheta +
          (r % 2 === 0 ? 0.16 : -0.14) * ((Math.PI * 2) / ANGULAR_SEGMENTS) +
          0.06 * Math.sin(a * 3.7 + r * 1.9);
        const rr = ISLAND_RADIUS * frac * (1 + 0.055 * Math.sin(a * 2.6 + r * 1.7) + 0.035 * Math.sin(a * 4.1 - r));
        const x = Math.cos(theta) * rr;
        const z = Math.sin(theta) * rr;
        topPositions.push(x, sandHeight(x, z), z);
      }
    }

    // Center fan
    for (let a = 0; a < ANGULAR_SEGMENTS; a++) {
      topIndices.push(0, ringStart[0] + ((a + 1) % ANGULAR_SEGMENTS), ringStart[0] + a);
    }
    // Ring-to-ring quads, alternating diagonals for organic facets
    for (let r = 0; r < ringFractions.length - 1; r++) {
      const s0 = ringStart[r];
      const s1 = ringStart[r + 1];
      for (let a = 0; a < ANGULAR_SEGMENTS; a++) {
        const n = (a + 1) % ANGULAR_SEGMENTS;
        const alt = (r + a) % 2 === 0;
        if (alt) {
          topIndices.push(s0 + a, s0 + n, s1 + a, s0 + n, s1 + n, s1 + a);
        } else {
          topIndices.push(s0 + a, s0 + n, s1 + n, s0 + a, s1 + n, s1 + a);
        }
      }
    }

    const rawTop = new THREE.BufferGeometry();
    rawTop.setAttribute('position', new THREE.Float32BufferAttribute(topPositions, 3));
    rawTop.setIndex(topIndices);
    const topGeo = makeFaceted(rawTop, (cx, cy, cz) => {
      const j = hash2D(cx * 1.7, cz * 1.7);
      const pd = poolDist(cx, cz);
      if (pd < 1.08) {
        const rim = PALETTE.sandWet.clone().lerp(PALETTE.sandPale, 0.5);
        return varyColor(cy < WATER_Y - 0.05 ? rim.multiplyScalar(0.88) : rim, 0.07, j);
      }
      const heightMix = smoothstep(0.2, 0.66, cy) + (j - 0.5) * 0.3;
      const c = PALETTE.sandDeep.clone().lerp(PALETTE.sandMid, smoothstep(0.05, 0.42, heightMix));
      c.lerp(PALETTE.sandLight, smoothstep(0.42, 0.92, heightMix));
      c.offsetHSL((j - 0.5) * 0.014, (j - 0.5) * 0.03, (j - 0.5) * 0.055);
      return c;
    });
    const topMesh = new THREE.Mesh(topGeo, vcMat);
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    root.add(topMesh);

    // Three stacked cutaway strata
    const strataPositions: number[] = [];
    const strataIndices: number[] = [];
    let vCursor = 0;
    const layers = [
      { top: null as number | null, bottom: TOP_LAYER_BOTTOM, rTop: 1.0, rBottom: 0.992 },
      { top: TOP_LAYER_BOTTOM, bottom: MID_LAYER_BOTTOM, rTop: 0.992, rBottom: 0.978 },
      { top: MID_LAYER_BOTTOM, bottom: BOTTOM_Y, rTop: 0.978, rBottom: 0.962 },
    ];
    for (const layer of layers) {
      const start = vCursor;
      for (let a = 0; a < ANGULAR_SEGMENTS; a++) {
        const b = boundary[a];
        const yTop = layer.top === null ? b.y : layer.top;
        strataPositions.push(b.x * layer.rTop, yTop, b.z * layer.rTop);
        strataPositions.push(b.x * layer.rBottom, layer.bottom, b.z * layer.rBottom);
        vCursor += 2;
      }
      for (let a = 0; a < ANGULAR_SEGMENTS; a++) {
        const n = (a + 1) % ANGULAR_SEGMENTS;
        const ti = start + a * 2;
        const bi = ti + 1;
        const tn = start + n * 2;
        const bn = tn + 1;
        strataIndices.push(ti, tn, bn, ti, bn, bi);
      }
    }
    // Bottom cap
    const bottomCenter = vCursor;
    strataPositions.push(0, BOTTOM_Y, 0);
    vCursor += 1;
    const bottomStart = vCursor;
    for (let a = 0; a < ANGULAR_SEGMENTS; a++) {
      const b = boundary[a];
      strataPositions.push(b.x * 0.962, BOTTOM_Y, b.z * 0.962);
      vCursor += 1;
    }
    for (let a = 0; a < ANGULAR_SEGMENTS; a++) {
      const n = (a + 1) % ANGULAR_SEGMENTS;
      strataIndices.push(bottomCenter, bottomStart + n, bottomStart + a);
    }

    const rawStrata = new THREE.BufferGeometry();
    rawStrata.setAttribute('position', new THREE.Float32BufferAttribute(strataPositions, 3));
    rawStrata.setIndex(strataIndices);
    const strataGeo = makeFaceted(rawStrata, (cx, cy, cz, ny) => {
      const j = hash2D(cx * 1.25 + 3.1, cz * 1.25 - 1.7);
      if (ny < -0.8) return varyColor(PALETTE.strataBottom, 0.05, j);
      if (cy > TOP_LAYER_BOTTOM - 0.05) return varyColor(PALETTE.sandSide, 0.07, j);
      if (cy > MID_LAYER_BOTTOM - 0.04) return varyColor(PALETTE.terracotta, 0.08, j);
      return varyColor(PALETTE.strataBrown, 0.07, j);
    });
    const strataMesh = new THREE.Mesh(strataGeo, vcMat);
    strataMesh.receiveShadow = true;
    root.add(strataMesh);

    // Soft contact shadow blob under / to the right of the island
    const shadowBlobTex = createShadowBlobTexture();
    const shadowBlobMat = new THREE.MeshBasicMaterial({
      map: shadowBlobTex,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });
    const shadowBlob = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 13.2), shadowBlobMat);
    shadowBlob.rotation.x = -Math.PI / 2;
    shadowBlob.position.set(0.9, BOTTOM_Y - 0.03, 0.45);
    shadowBlob.renderOrder = -1;
    scene.add(shadowBlob);

    // -----------------------------------------------------------------------
    // 2. Faceted turquoise oasis pool
    // -----------------------------------------------------------------------
    const waterSegs = 20;
    const waterRingFractions = [0.27, 0.5, 0.74, 0.99];
    const waterPositions: number[] = [];
    const waterIndices: number[] = [];
    const poolPoint = (theta: number, frac: number) => {
      const lx = Math.cos(theta) * POOL.rx * frac;
      const lz = Math.sin(theta) * POOL.rz * frac;
      const x = POOL.x + lx * POOL_COS - lz * POOL_SIN;
      const z = POOL.z + lx * POOL_SIN + lz * POOL_COS;
      return { x, z };
    };
    waterPositions.push(POOL.x - 0.05, WATER_Y, POOL.z + 0.03);
    const waterRingStart: number[] = [];
    for (let r = 0; r < waterRingFractions.length; r++) {
      waterRingStart.push(1 + r * waterSegs);
      const fracBase = waterRingFractions[r];
      for (let a = 0; a < waterSegs; a++) {
        const theta =
          ((a + (r % 2 === 0 ? 0.2 : -0.16)) / waterSegs) * Math.PI * 2 + 0.045 * Math.sin(a * 2.7 + r * 1.3);
        const jitter = 1 + 0.055 * Math.sin(a * 2.3 + r * 1.9 + 0.6) + 0.03 * Math.cos(a * 3.9 - r);
        const edgeWobble =
          r === waterRingFractions.length - 1 ? 1 + 0.04 * Math.sin(3 * theta + 0.4) + 0.028 * Math.sin(5 * theta + 1.7) : 1;
        const p = poolPoint(theta, fracBase * jitter * edgeWobble);
        waterPositions.push(p.x, WATER_Y, p.z);
      }
    }
    // center to first ring
    for (let a = 0; a < waterSegs; a++) {
      const n = (a + 1) % waterSegs;
      waterIndices.push(0, waterRingStart[0] + n, waterRingStart[0] + a);
    }
    // ring-to-ring quads with alternating diagonals
    for (let r = 0; r < waterRingFractions.length - 1; r++) {
      const s0 = waterRingStart[r];
      const s1 = waterRingStart[r + 1];
      for (let a = 0; a < waterSegs; a++) {
        const n = (a + 1) % waterSegs;
        if ((r + a) % 2 === 0) {
          waterIndices.push(s0 + a, s0 + n, s1 + a, s0 + n, s1 + n, s1 + a);
        } else {
          waterIndices.push(s0 + a, s0 + n, s1 + n, s0 + a, s1 + n, s1 + a);
        }
      }
    }
    const rawWater = new THREE.BufferGeometry();
    rawWater.setAttribute('position', new THREE.Float32BufferAttribute(waterPositions, 3));
    rawWater.setIndex(waterIndices);
    const WATER_COLORS = [
      new THREE.Color('#2b849e'),
      new THREE.Color('#3893ac'),
      new THREE.Color('#4aa4ba'),
      new THREE.Color('#24738f'),
      new THREE.Color('#328ba4'),
      new THREE.Color('#5bb1c3'),
    ];
    const waterGeo = makeFaceted(rawWater, (cx, cy, cz) => {
      const j = hash2D(cx * 3.3 + 1.2, cz * 3.3 + 4.4);
      const pd = poolDist(cx, cz);
      const base = WATER_COLORS[Math.floor(j * WATER_COLORS.length) % WATER_COLORS.length].clone();
      if (pd > 0.8) base.lerp(new THREE.Color('#93d2d9'), smoothstep(0.8, 0.97, pd) * 0.3);
      base.offsetHSL((j - 0.5) * 0.012, 0, (j - 0.5) * 0.028);
      return base;
    });
    const waterMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.24,
      metalness: 0.04,
      transparent: true,
      opacity: 0.97,
      flatShading: true,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.receiveShadow = true;
    root.add(waterMesh);

    // Two tiny pale glints on the water
    const glintMat = new THREE.MeshBasicMaterial({ color: '#d9f3f1', transparent: true, opacity: 0.55 });
    for (const [gx, gz, gs] of [
      [-1.82, 1.42, 0.105],
      [-0.72, 2.2, 0.07],
    ] as const) {
      const glint = new THREE.Mesh(new THREE.CircleGeometry(gs, 4), glintMat);
      glint.rotation.x = -Math.PI / 2;
      glint.rotation.z = 0.6;
      glint.scale.set(1, 0.38, 1);
      glint.position.set(gx, WATER_Y + 0.006, gz);
      root.add(glint);
    }

    // -----------------------------------------------------------------------
    // 3. Striped Bedouin tent, rug, cushions, lanterns
    // -----------------------------------------------------------------------
    const tentX = 0.9;
    const tentZ = -1.38;
    const tentY = sandHeight(tentX, tentZ) - 0.025;
    const tentRot = -0.72;
    const tentW = 1.96;
    const tentD = 1.6;
    const wallH = 1.24;
    const ridgeH = 2.06;
    const doorHalf = 0.43;
    const doorTop = 1.02;

    const tent = new THREE.Group();
    tent.position.set(tentX, tentY, tentZ);
    tent.rotation.y = tentRot;
    root.add(tent);

    const tentToWorld = (lx: number, lz: number) => ({
      x: tentX + lx * Math.cos(tentRot) + lz * Math.sin(tentRot),
      z: tentZ - lx * Math.sin(tentRot) + lz * Math.cos(tentRot),
    });

    const wallBandColors = [
      creamMat,
      redMat,
      creamMat,
      redMat,
      creamMat,
      redMat,
      creamMat,
    ];
    const roofBandColors = [
      creamMat,
      redMat,
      creamMat,
      redMat,
      creamMat,
      redMat,
      creamMat,
      redMat,
      creamMat,
    ];

    // Front & back walls (7 vertical stripes)
    const wallBandW = tentW / wallBandColors.length;
    for (let i = 0; i < wallBandColors.length; i++) {
      const mat = wallBandColors[i];
      const cx = -tentW / 2 + (i + 0.5) * wallBandW;
      const isDoorBand = i >= 2 && i <= 4;
      // front wall
      if (isDoorBand) {
        const lintelH = wallH - doorTop;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(wallBandW + 0.006, lintelH, 0.05), mat);
        lintel.position.set(cx, doorTop + lintelH / 2, tentD / 2);
        lintel.castShadow = true;
        lintel.receiveShadow = true;
        tent.add(lintel);
      } else {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(wallBandW + 0.006, wallH, 0.05), mat);
        panel.position.set(cx, wallH / 2, tentD / 2);
        panel.castShadow = true;
        panel.receiveShadow = true;
        tent.add(panel);
      }
      // back wall
      const back = new THREE.Mesh(new THREE.BoxGeometry(wallBandW + 0.006, wallH, 0.05), mat);
      back.position.set(cx, wallH / 2, -tentD / 2);
      back.castShadow = true;
      back.receiveShadow = true;
      tent.add(back);
    }

    // Side walls (9 vertical stripes along depth)
    const sideBandD = tentD / roofBandColors.length;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < roofBandColors.length; i++) {
        const mat = roofBandColors[i];
        const zPos = -tentD / 2 + (i + 0.5) * sideBandD;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.05, wallH, sideBandD + 0.006), mat);
        panel.position.set(sx * (tentW / 2), wallH / 2, zPos);
        panel.castShadow = true;
        panel.receiveShadow = true;
        tent.add(panel);
      }
    }

    // Gable triangles (front & back)
    const gableColorObjs = wallBandColors.map((m, i) =>
      (m.color as THREE.Color).clone().offsetHSL(0, 0, i % 2 === 0 ? 0.0 : -0.02),
    );
    const frontGable = new THREE.Mesh(
      buildGableGeometry(tentW, wallH, ridgeH, gableColorObjs, tentD / 2 + 0.022, true),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
    );
    frontGable.castShadow = true;
    tent.add(frontGable);
    const backGable = new THREE.Mesh(
      buildGableGeometry(tentW, wallH, ridgeH, gableColorObjs, -tentD / 2 - 0.022, false),
      frontGable.material,
    );
    backGable.castShadow = true;
    tent.add(backGable);

    // Sloped striped roof panels
    const roofOverhang = 0.11;
    const roofHalf = tentW / 2 + roofOverhang;
    const eaveY = wallH - 0.025;
    const roofRise = ridgeH - eaveY;
    const slopeLen = Math.hypot(roofHalf, roofRise);
    const slopeAngle = Math.atan2(roofRise, roofHalf);
    const roofBandD = (tentD + 0.22) / roofBandColors.length;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < roofBandColors.length; i++) {
        const mat = roofBandColors[i];
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.015, 0.05, roofBandD + 0.006), mat);
        stripe.position.set(sx * (roofHalf / 2), (ridgeH + eaveY) / 2 + 0.03, -(tentD + 0.22) / 2 + (i + 0.5) * roofBandD);
        stripe.rotation.z = sx === 1 ? -slopeAngle : slopeAngle;
        stripe.castShadow = true;
        stripe.receiveShadow = true;
        tent.add(stripe);
      }
      // eave trim
      const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.085, tentD + 0.24), creamDarkMat);
      eaveTrim.position.set(sx * (roofHalf + 0.015), eaveY - 0.03, 0);
      eaveTrim.castShadow = true;
      tent.add(eaveTrim);
    }
    // Ridge trim
    const ridgeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.055, tentD + 0.26), creamMat);
    ridgeTrim.position.set(0, ridgeH + 0.055, 0);
    ridgeTrim.castShadow = true;
    tent.add(ridgeTrim);

    // Wooden poles
    const poleGeoCorner = new THREE.CylinderGeometry(0.036, 0.044, wallH + 0.3, 6);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pole = new THREE.Mesh(poleGeoCorner, woodMat);
        pole.position.set(sx * (tentW / 2), (wallH + 0.3) / 2 - 0.1, sz * (tentD / 2));
        pole.castShadow = true;
        tent.add(pole);
      }
    }
    const finialGeo = new THREE.CylinderGeometry(0.034, 0.04, 0.38, 6);
    for (const sz of [-1, 1]) {
      const finial = new THREE.Mesh(finialGeo, woodMat);
      finial.position.set(0, ridgeH + 0.08, sz * (tentD / 2));
      finial.castShadow = true;
      tent.add(finial);
    }
    // Interior support poles (visible in the doorway)
    for (const sz of [-1, 1]) {
      const support = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, ridgeH - 0.06, 6), woodDarkMat);
      support.position.set(0, (ridgeH - 0.06) / 2, sz * (tentD / 2 - 0.035));
      support.castShadow = true;
      tent.add(support);
    }

    // Tent interior shell, floor & rug
    const interiorMat = new THREE.MeshStandardMaterial({ color: '#57392d', roughness: 0.96, flatShading: true, side: THREE.DoubleSide });
    const innerBack = new THREE.Mesh(new THREE.PlaneGeometry(tentW - 0.08, wallH - 0.02), interiorMat);
    innerBack.position.set(0, (wallH - 0.02) / 2, -tentD / 2 + 0.035);
    tent.add(innerBack);
    for (const sx of [-1, 1]) {
      const innerSide = new THREE.Mesh(new THREE.PlaneGeometry(tentD - 0.08, wallH - 0.02), interiorMat);
      innerSide.rotation.y = sx === 1 ? -Math.PI / 2 : Math.PI / 2;
      innerSide.position.set(sx * (tentW / 2 - 0.035), (wallH - 0.02) / 2, 0);
      tent.add(innerSide);
    }
    const tentFloor = new THREE.Mesh(new THREE.BoxGeometry(tentW - 0.08, 0.04, tentD - 0.08), interiorMat);
    tentFloor.position.set(0, 0.02, 0);
    tentFloor.receiveShadow = true;
    tent.add(tentFloor);

    // Interior carpet
    const innerCarpet = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 0.95),
      new THREE.MeshStandardMaterial({ color: '#7d3a33', roughness: 0.95, flatShading: true }),
    );
    innerCarpet.rotation.x = -Math.PI / 2;
    innerCarpet.position.set(0, 0.045, 0.08);
    tent.add(innerCarpet);
    const innerCarpetBorder = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.72),
      new THREE.MeshStandardMaterial({ color: '#2b4558', roughness: 0.95, flatShading: true }),
    );
    innerCarpetBorder.rotation.x = -Math.PI / 2;
    innerCarpetBorder.position.set(0, 0.05, 0.08);
    tent.add(innerCarpetBorder);
    const innerCarpetCore = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.32),
      new THREE.MeshStandardMaterial({ color: '#b98a4d', roughness: 0.95, flatShading: true }),
    );
    innerCarpetCore.rotation.x = -Math.PI / 2;
    innerCarpetCore.position.set(0, 0.054, 0.08);
    tent.add(innerCarpetCore);

    // Warm interior glow
    const tentLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), lanternGlowMat);
    tentLantern.position.set(0, wallH - 0.28, 0.1);
    tent.add(tentLantern);
    const tentLight = new THREE.PointLight('#ffae58', 0.45, 4.6, 1.9);
    tentLight.position.set(0, 0.9, 0.15);
    tent.add(tentLight);

    // Drapery curtains tied back on both sides of the entrance
    const curtainLight = new THREE.Color('#eadbc0');
    const curtainDark = new THREE.Color('#c9b492');
    const curtainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const leftCurtainRows = [
      { y: doorTop, xs: [-0.46, -0.36, -0.26, -0.15] },
      { y: 0.86, xs: [-0.46, -0.39, -0.31, -0.23] },
      { y: 0.67, xs: [-0.46, -0.42, -0.38, -0.33] },
      { y: 0.42, xs: [-0.47, -0.41, -0.35, -0.29] },
      { y: 0.09, xs: [-0.48, -0.42, -0.36, -0.3] },
    ];
    const rightCurtainRows = [
      { y: doorTop, xs: [0.16, 0.27, 0.37, 0.46] },
      { y: 0.86, xs: [0.24, 0.32, 0.39, 0.46] },
      { y: 0.67, xs: [0.34, 0.38, 0.42, 0.46] },
      { y: 0.42, xs: [0.3, 0.36, 0.42, 0.48] },
      { y: 0.09, xs: [0.31, 0.37, 0.43, 0.49] },
    ];
    const leftCurtain = new THREE.Mesh(buildCurtainGeometry(leftCurtainRows, tentD / 2 + 0.02, curtainLight, curtainDark), curtainMat);
    leftCurtain.castShadow = true;
    tent.add(leftCurtain);
    const rightCurtain = new THREE.Mesh(buildCurtainGeometry(rightCurtainRows, tentD / 2 + 0.02, curtainLight, curtainDark), curtainMat);
    rightCurtain.castShadow = true;
    tent.add(rightCurtain);
    // Tie-back bands
    for (const sx of [-1, 1]) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.09), redMat);
      tie.position.set(sx * 0.415, 0.67, tentD / 2 + 0.1);
      tie.rotation.z = sx * 0.12;
      tie.castShadow = true;
      tent.add(tie);
    }

    // Woven rug in front of the tent
    const rugTex = createRugTexture();
    rugTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const rugW = 1.86;
    const rugD = 1.16;
    const rugCenterLocalZ = tentD / 2 + 0.7;
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(rugW, rugD),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.96, flatShading: true }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.02, 0.028, rugCenterLocalZ);
    rug.receiveShadow = true;
    tent.add(rug);
    // Cream tassel fringe on the short ends
    const fringeMat = new THREE.MeshStandardMaterial({ color: '#efe0c1', roughness: 0.95, flatShading: true });
    const fringeCount = 11;
    for (const end of [-1, 1]) {
      for (let i = 0; i < fringeCount; i++) {
        const tassel = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.014, 0.028), fringeMat);
        tassel.position.set(0.02 + end * (rugW / 2 + 0.05), 0.022, rugCenterLocalZ - rugD / 2 + (i + 0.5) * (rugD / fringeCount));
        tassel.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.12;
        tent.add(tassel);
      }
    }

    // Pinwheel cushion leaning at the left of the rug
    const pinwheelTex = createPinwheelTexture();
    const pinwheelMat = new THREE.MeshStandardMaterial({ map: pinwheelTex, roughness: 0.92, flatShading: true });
    const cushionSideMat = new THREE.MeshStandardMaterial({ color: '#d8a35e', roughness: 0.92, flatShading: true });
    const pinwheel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.14), [
      cushionSideMat,
      cushionSideMat,
      cushionSideMat,
      cushionSideMat,
      pinwheelMat,
      pinwheelMat,
    ]);
    pinwheel.position.set(-0.68, 0.22, tentD / 2 + 0.58);
    pinwheel.rotation.set(-0.34, 0.26, 0.04);
    pinwheel.castShadow = true;
    pinwheel.receiveShadow = true;
    tent.add(pinwheel);

    // Teal cushion with a small golden diamond, lying on the rug
    const tealMat = new THREE.MeshStandardMaterial({ color: '#4f9aa3', roughness: 0.92, flatShading: true });
    const tealCushion = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.4), tealMat);
    tealCushion.position.set(0.44, 0.085, tentD / 2 + 1.03);
    tealCushion.rotation.y = Math.PI / 4;
    tealCushion.rotation.x = 0.06;
    tealCushion.castShadow = true;
    tealCushion.receiveShadow = true;
    tent.add(tealCushion);
    const tealDiamond = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.12), new THREE.MeshStandardMaterial({ color: '#e2a55b', roughness: 0.9, flatShading: true }));
    tealDiamond.position.set(0.44, 0.16, tentD / 2 + 1.03);
    tealDiamond.rotation.y = Math.PI / 4;
    tent.add(tealDiamond);

    // Coral cushion tucked against the right curtain
    const coralMat = new THREE.MeshStandardMaterial({ color: '#d97b66', roughness: 0.92, flatShading: true });
    const coralCushion = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.15), coralMat);
    coralCushion.position.set(0.72, 0.21, tentD / 2 + 0.5);
    coralCushion.rotation.set(-0.42, -0.38, -0.08);
    coralCushion.castShadow = true;
    coralCushion.receiveShadow = true;
    tent.add(coralCushion);

    // Cream pillow just inside the doorway
    const pillowMat = new THREE.MeshStandardMaterial({ color: '#ab9577', roughness: 0.94, flatShading: true });
    const innerPillow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.3), pillowMat);
    innerPillow.position.set(-0.24, 0.1, tentD / 2 - 0.3);
    innerPillow.rotation.set(-0.12, 0.3, 0);
    innerPillow.castShadow = true;
    tent.add(innerPillow);
    const innerCushion = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.2), redDarkMat);
    innerCushion.position.set(0.16, 0.17, 0.05);
    innerCushion.rotation.y = -0.2;
    tent.add(innerCushion);

    // Guy ropes & stakes
    const ropeMat = new THREE.MeshStandardMaterial({ color: '#b79a76', roughness: 0.92, flatShading: true });
    const pegMat = woodDarkMat;
    const addGuyRope = (lxTop: number, lyTop: number, lzTop: number, lxStake: number, lzStake: number) => {
      const top = tentToWorld(lxTop, lzTop);
      const stake = tentToWorld(lxStake, lzStake);
      const topY = tentY + lyTop;
      const stakeY = sandHeight(stake.x, stake.z) + 0.07;
      const rope = cylinderBetween(
        new THREE.Vector3(top.x, topY, top.z),
        new THREE.Vector3(stake.x, stakeY, stake.z),
        0.014,
        0.011,
        ropeMat,
        5,
      );
      rope.castShadow = true;
      root.add(rope);
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.19, 6), pegMat);
      peg.position.set(stake.x, stakeY - 0.01, stake.z);
      peg.rotation.z = 0.25;
      peg.castShadow = true;
      root.add(peg);
      const pegHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), pegMat);
      pegHead.position.set(stake.x - 0.025, stakeY + 0.1, stake.z);
      pegHead.castShadow = true;
      root.add(pegHead);
    };
    addGuyRope(-tentW / 2 - 0.02, wallH + 0.12, tentD / 2, -tentW / 2 - 0.82, tentD / 2 - 0.42);
    addGuyRope(tentW / 2 + 0.02, wallH + 0.12, tentD / 2, tentW / 2 + 1.12, tentD / 2 + 0.42);
    addGuyRope(tentW / 2 + 0.02, wallH + 0.06, -tentD / 2, tentW / 2 + 1.0, -tentD / 2 - 0.22);
    addGuyRope(-tentW / 2 - 0.02, wallH + 0.06, -tentD / 2, -tentW / 2 - 0.85, -tentD / 2 - 0.15);

    // -----------------------------------------------------------------------
    // 4. Amphora jars, lanterns, wooden crate
    // -----------------------------------------------------------------------
    const addAmphora = (x: number, z: number, scale = 1) => {
      const g = new THREE.Group();
      g.position.set(x, sandHeight(x, z) - 0.015, z);
      g.scale.setScalar(scale);
      g.rotation.y = x * 0.7;
      const profile = [
        new THREE.Vector2(0.1, 0.0),
        new THREE.Vector2(0.155, 0.035),
        new THREE.Vector2(0.2, 0.13),
        new THREE.Vector2(0.218, 0.24),
        new THREE.Vector2(0.2, 0.33),
        new THREE.Vector2(0.145, 0.41),
        new THREE.Vector2(0.1, 0.46),
        new THREE.Vector2(0.092, 0.54),
        new THREE.Vector2(0.128, 0.59),
        new THREE.Vector2(0.14, 0.62),
        new THREE.Vector2(0.105, 0.62),
      ];
      const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 10), clayMat);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      // Thrown-clay ridges
      const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.016, 5, 10), clayLightMat);
      ridge.rotation.x = Math.PI / 2;
      ridge.position.y = 0.255;
      ridge.scale.set(1, 1.08, 1);
      g.add(ridge);
      // Two loop handles
      for (const sx of [-1, 1]) {
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.024, 5, 8, Math.PI * 1.08), clayMat);
        handle.position.set(sx * 0.185, 0.525, 0);
        handle.rotation.z = sx === 1 ? -Math.PI * 0.54 : Math.PI * 0.54 + Math.PI;
        handle.scale.set(1, 1.05, 1);
        handle.castShadow = true;
        g.add(handle);
      }
      // Dark opening
      const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), clayDarkMat);
      mouth.rotation.x = -Math.PI / 2;
      mouth.position.y = 0.623;
      g.add(mouth);
      root.add(g);
    };
    addAmphora(-1.62, -1.12, 1.12);
    addAmphora(-0.56, -1.22, 1.02);

    const lanternLights: THREE.PointLight[] = [];
    const addLantern = (x: number, z: number, scale = 1, lightIntensity = 0.55) => {
      const g = new THREE.Group();
      g.position.set(x, sandHeight(x, z) - 0.005, z);
      g.scale.setScalar(scale);
      g.rotation.y = -0.3;

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.24), brassDarkMat);
      base.position.y = 0.018;
      base.castShadow = true;
      g.add(base);

      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.24, 0.145), lanternGlowMat);
      glow.position.y = 0.17;
      g.add(glow);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.28, 0.028), brassMat);
          post.position.set(sx * 0.092, 0.175, sz * 0.092);
          post.castShadow = true;
          g.add(post);
        }
      }
      // Thin cross bars
      for (const sz of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.02), brassMat);
        bar.position.set(0, 0.3, sz * 0.092);
        g.add(bar);
      }
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.032, 0.225), brassDarkMat);
      rim.position.y = 0.305;
      rim.castShadow = true;
      g.add(rim);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.115, 4), brassMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 0.378;
      roof.castShadow = true;
      g.add(roof);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 5, 9), brassMat);
      ring.position.y = 0.475;
      ring.castShadow = true;
      g.add(ring);

      const light = new THREE.PointLight('#ffb45a', lightIntensity, 2.8, 2);
      light.position.y = 0.18;
      g.add(light);
      lanternLights.push(light);
      root.add(g);
    };
    const leftLanternPos = tentToWorld(-tentW / 2 - 0.62, tentD / 2 + 0.38);
    addLantern(leftLanternPos.x, leftLanternPos.z, 1.0, 0.42);
    addLantern(1.46, 0.66, 1.14, 0.62);

    // Wooden crate to the right of the tent
    const crateX = 2.3;
    const crateZ = -0.46;
    const crate = new THREE.Group();
    crate.position.set(crateX, sandHeight(crateX, crateZ) - 0.01, crateZ);
    crate.rotation.y = 0.38;
    root.add(crate);
    const crateS = 0.56;
    const crateBody = new THREE.Mesh(new THREE.BoxGeometry(crateS * 0.88, crateS * 0.88, crateS * 0.88), woodMat);
    crateBody.position.y = crateS * 0.45;
    crateBody.castShadow = true;
    crateBody.receiveShadow = true;
    crate.add(crateBody);
    // Corner posts and rails
    const slatT = 0.06;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(slatT, crateS, slatT), woodLightMat);
        post.position.set(sx * (crateS / 2 - slatT / 2), crateS / 2, sz * (crateS / 2 - slatT / 2));
        post.castShadow = true;
        crate.add(post);
      }
    }
    for (const y of [slatT / 2, crateS - slatT / 2]) {
      for (const sz of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(crateS, slatT, slatT * 0.8), woodLightMat);
        rail.position.set(0, y, sz * (crateS / 2 - slatT * 0.4));
        rail.castShadow = true;
        crate.add(rail);
      }
      for (const sx of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(slatT * 0.8, slatT, crateS), woodLightMat);
        rail.position.set(sx * (crateS / 2 - slatT * 0.4), y, 0);
        rail.castShadow = true;
        crate.add(rail);
      }
    }
    // Diagonal braces on front/back faces
    const braceLen = Math.hypot(crateS * 0.86, crateS * 0.86);
    for (const sz of [-1, 1]) {
      for (const dir of [-1, 1]) {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(braceLen * 0.92, 0.05, 0.035), woodDarkMat);
        brace.position.set(0, crateS * 0.5, sz * (crateS / 2 + 0.008));
        brace.rotation.z = dir * (Math.PI / 4);
        brace.castShadow = true;
        crate.add(brace);
      }
    }
    // Top braces forming a shallow V
    for (const dir of [-1, 1]) {
      const topBrace = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, braceLen * 0.9), woodDarkMat);
      topBrace.position.set(0, crateS + 0.012, 0);
      topBrace.rotation.y = dir * (Math.PI / 4);
      topBrace.castShadow = true;
      crate.add(topBrace);
    }

    // -----------------------------------------------------------------------
    // 5. Three date palms (tall left, tall centre, shorter right)
    // -----------------------------------------------------------------------
    const swayingCrowns: Array<{ obj: THREE.Object3D; phase: number }> = [];
    const addPalm = (
      bx: number,
      bz: number,
      trunkHeight: number,
      leanX: number,
      leanZ: number,
      frondLen: number,
      seed: number,
    ) => {
      const palm = new THREE.Group();
      palm.position.set(bx, sandHeight(bx, bz) - 0.04, bz);
      root.add(palm);
      const prng = createRng(seed);
      const segs = 8;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        pts.push(new THREE.Vector3(leanX * t * t, trunkHeight * t, leanZ * t * t));
      }
      for (let i = 0; i < segs; i++) {
        const t = i / segs;
        const rB = 0.18 * (1 - 0.36 * t);
        const rT = 0.18 * (1 - 0.36 * (t + 1 / segs));
        const seg = cylinderBetween(pts[i], pts[i + 1], rB, rT, i % 2 === 0 ? trunkMatA : trunkMatB, 7);
        seg.castShadow = true;
        seg.receiveShadow = true;
        palm.add(seg);
        if (i > 0) {
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(rB * 1.15, rB * 1.15, 0.055, 7), trunkRingMat);
          ring.position.copy(pts[i]);
          ring.quaternion.copy(seg.quaternion);
          ring.castShadow = true;
          palm.add(ring);
        }
      }

      const crown = new THREE.Group();
      crown.position.copy(pts[segs]);
      palm.add(crown);

      // Main ring of arching fronds
      const frondCount = 10;
      for (let f = 0; f < frondCount; f++) {
        const yaw = (f / frondCount) * Math.PI * 2 + (prng() - 0.5) * 0.24;
        const len = frondLen * (0.86 + prng() * 0.24);
        const geo = buildFrondGeometry(len, len * 0.21);
        const mesh = new THREE.Mesh(geo, frondMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const holder = new THREE.Group();
        holder.rotation.y = yaw;
        const tiltBase = f % 4 === 0 ? -0.52 : f % 4 === 1 ? -0.3 : f % 4 === 2 ? -0.06 : -0.2;
        holder.rotation.x = tiltBase + (prng() - 0.5) * 0.12;
        holder.add(mesh);
        crown.add(holder);
      }
      // Two young upright fronds in the centre
      for (let f = 0; f < 2; f++) {
        const len = frondLen * 0.78;
        const geo = buildFrondGeometry(len, len * 0.2);
        const mesh = new THREE.Mesh(geo, frondMat);
        mesh.castShadow = true;
        const holder = new THREE.Group();
        holder.rotation.y = f * Math.PI + 0.4;
        holder.rotation.x = -0.92;
        holder.add(mesh);
        crown.add(holder);
      }

      // Hanging date bunches
      const dateMatA = new THREE.MeshStandardMaterial({ color: '#c47a34', roughness: 0.85, flatShading: true });
      const dateMatB = new THREE.MeshStandardMaterial({ color: '#a85f2a', roughness: 0.85, flatShading: true });
      for (let d = 0; d < 2; d++) {
        const ang = Math.PI * 0.52 + d * Math.PI * 0.9 + (prng() - 0.5) * 0.3;
        const cluster = new THREE.Group();
        cluster.position.set(Math.cos(ang) * 0.19, -0.03, Math.sin(ang) * 0.19);
        const stem = cylinderBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.16, 0), 0.028, 0.034, trunkMatB, 5);
        cluster.add(stem);
        for (let k = 0; k < 12; k++) {
          const level = Math.floor(k / 4);
          const rowAng = (k % 4) * (Math.PI / 2) + level * 0.65;
          const rad = 0.085 - level * 0.012;
          const date = new THREE.Mesh(new THREE.DodecahedronGeometry(0.062, 0), k % 2 === 0 ? dateMatA : dateMatB);
          date.position.set(Math.cos(rowAng) * rad, -0.15 - level * 0.075, Math.sin(rowAng) * rad);
          date.castShadow = true;
          cluster.add(date);
        }
        crown.add(cluster);
      }

      swayingCrowns.push({ obj: crown, phase: prng() * Math.PI * 2 });
    };

    addPalm(3.12, -1.15, 3.05, -0.56, 0.12, 1.58, 101);
    addPalm(3.68, -1.38, 3.32, 0.03, 0.18, 1.66, 202);
    addPalm(4.14, -0.86, 2.4, 0.5, 0.22, 1.4, 303);

    // Small grass tufts near the palms and camel
    const addGrassTuft = (x: number, z: number, scale = 1) => {
      const g = new THREE.Group();
      g.position.set(x, sandHeight(x, z) - 0.01, z);
      g.scale.setScalar(scale);
      const bladeGeo = new THREE.ConeGeometry(0.032, 0.46, 3);
      for (let i = 0; i < 6; i++) {
        const blade = new THREE.Mesh(bladeGeo, i % 2 === 0 ? grassMat : grassDarkMat);
        const ang = (i / 6) * Math.PI * 2 + 0.3;
        blade.position.set(Math.cos(ang) * 0.07, 0.2, Math.sin(ang) * 0.07);
        blade.rotation.z = Math.cos(ang) * 0.62;
        blade.rotation.x = Math.sin(ang) * 0.62;
        blade.scale.setScalar(0.82 + (i % 3) * 0.16);
        blade.castShadow = true;
        g.add(blade);
      }
      root.add(g);
    };
    addGrassTuft(3.05, -0.35, 1.15);
    addGrassTuft(3.55, -0.42, 0.95);
    addGrassTuft(4.1, -0.25, 1.15);
    addGrassTuft(4.42, -0.05, 0.9);

    // -----------------------------------------------------------------------
    // 6. Resting low-poly camel
    // -----------------------------------------------------------------------
    const camX = 3.36;
    const camZ = 1.5;
    const camel = new THREE.Group();
    camel.position.set(camX, sandHeight(camX, camZ) - 0.015, camZ);
    camel.rotation.y = Math.PI / 2 + 0.1;
    camel.scale.set(1.26, 0.96, 1.26);
    root.add(camel);

    const camelBody = new THREE.Mesh(new THREE.SphereGeometry(0.5, 7, 5), camelTanMat);
    camelBody.scale.set(0.58, 0.58, 1.08);
    camelBody.position.set(0, 0.47, 0.02);
    camelBody.castShadow = true;
    camelBody.receiveShadow = true;
    camel.add(camelBody);

    const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.33, 0), camelTanMat);
    hump.scale.set(0.9, 0.94, 1.14);
    hump.position.set(0, 0.77, 0.06);
    hump.rotation.y = 0.3;
    hump.castShadow = true;
    camel.add(hump);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 4), camelLightMat);
    chest.scale.set(0.9, 1.0, 0.92);
    chest.position.set(0, 0.43, -0.39);
    chest.castShadow = true;
    camel.add(chest);

    // Neck + head (grouped so it can gently nod)
    const neckGroup = new THREE.Group();
    neckGroup.position.set(0, 0.49, -0.37);
    camel.add(neckGroup);

    const neckLower = cylinderBetween(
      new THREE.Vector3(0, -0.04, 0.0),
      new THREE.Vector3(0, 0.3, -0.16),
      0.23,
      0.185,
      camelTanMat,
      6,
    );
    neckLower.castShadow = true;
    neckGroup.add(neckLower);
    const neckUpper = cylinderBetween(
      new THREE.Vector3(0, 0.27, -0.13),
      new THREE.Vector3(0, 0.53, -0.28),
      0.185,
      0.145,
      camelTanMat,
      6,
    );
    neckUpper.castShadow = true;
    neckGroup.add(neckUpper);
    // Lighter throat stripe
    const throat = cylinderBetween(
      new THREE.Vector3(0, 0.02, -0.16),
      new THREE.Vector3(0, 0.42, -0.36),
      0.085,
      0.065,
      camelLightMat,
      5,
    );
    neckGroup.add(throat);

    const head = new THREE.Group();
    head.position.set(0, 0.585, -0.37);
    head.rotation.x = 0.08;
    neckGroup.add(head);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 4), camelTanMat);
    cranium.scale.set(0.95, 0.95, 1.05);
    cranium.position.set(0, 0.03, 0.0);
    cranium.castShadow = true;
    head.add(cranium);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.155, 0.29), camelMuzzleMat);
    snout.position.set(0, -0.05, -0.21);
    snout.castShadow = true;
    head.add(snout);
    const muzzleBridge = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.1, 0.21), camelTanMat);
    muzzleBridge.position.set(0, 0.03, -0.16);
    head.add(muzzleBridge);
    const noseTip = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.06, 0.055), camelHoofMat);
    noseTip.position.set(0, -0.015, -0.365);
    head.add(noseTip);
    const mouthLine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.17), camelDarkMat);
    mouthLine.position.set(0, -0.118, -0.25);
    head.add(mouthLine);

    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 4), camelDarkMat);
      ear.position.set(sx * 0.108, 0.185, 0.06);
      ear.rotation.z = -sx * 0.38;
      ear.castShadow = true;
      head.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 5, 4), camelEyeMat);
      eye.position.set(sx * 0.13, 0.06, -0.09);
      head.add(eye);
    }

    // Folded front and hind legs
    for (const sx of [-1, 1]) {
      const fx = sx * 0.235;
      const frontUpper = cylinderBetween(
        new THREE.Vector3(fx, 0.43, -0.3),
        new THREE.Vector3(fx, 0.18, -0.5),
        0.105,
        0.086,
        camelTanMat,
        6,
      );
      frontUpper.castShadow = true;
      camel.add(frontUpper);
      const frontLower = cylinderBetween(
        new THREE.Vector3(fx, 0.135, -0.52),
        new THREE.Vector3(fx, 0.085, -0.16),
        0.082,
        0.068,
        camelTanMat,
        6,
      );
      frontLower.castShadow = true;
      camel.add(frontLower);
      const frontKnee = new THREE.Mesh(new THREE.DodecahedronGeometry(0.088, 0), camelTanMat);
      frontKnee.position.set(fx, 0.145, -0.5);
      frontKnee.castShadow = true;
      camel.add(frontKnee);
      const frontHoof = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.09, 0.13), camelHoofMat);
      frontHoof.position.set(fx, 0.065, -0.105);
      frontHoof.castShadow = true;
      camel.add(frontHoof);

      const hx = sx * 0.3;
      const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 4), camelTanMat);
      haunch.scale.set(0.6, 0.92, 1.0);
      haunch.position.set(hx, 0.33, 0.38);
      haunch.castShadow = true;
      camel.add(haunch);
      const hindLower = cylinderBetween(
        new THREE.Vector3(hx, 0.14, 0.42),
        new THREE.Vector3(hx, 0.085, 0.02),
        0.084,
        0.066,
        camelTanMat,
        6,
      );
      hindLower.castShadow = true;
      camel.add(hindLower);
      const hindHoof = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.085, 0.13), camelHoofMat);
      hindHoof.position.set(hx, 0.06, -0.03);
      hindHoof.castShadow = true;
      camel.add(hindHoof);
    }

    const tail = cylinderBetween(
      new THREE.Vector3(0, 0.58, 0.52),
      new THREE.Vector3(0.03, 0.18, 0.65),
      0.026,
      0.022,
      camelDarkMat,
      5,
    );
    camel.add(tail);
    const tailTuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), camelDarkMat);
    tailTuft.position.set(0.035, 0.15, 0.66);
    camel.add(tailTuft);

    // -----------------------------------------------------------------------
    // 7. Campfire ring
    // -----------------------------------------------------------------------
    const fireX = 1.92;
    const fireZ = 2.28;
    const fireY = sandHeight(fireX, fireZ);
    const fireGroup = new THREE.Group();
    fireGroup.position.set(fireX, fireY, fireZ);
    fireGroup.scale.setScalar(1.22);
    root.add(fireGroup);

    const fireRng = createRng(913);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.12;
      const rad = 0.42 + (fireRng() - 0.5) * 0.04;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.115, 0), i % 3 === 0 ? rockDarkMat : fireStoneMat);
      stone.position.set(Math.cos(a) * rad, 0.075, Math.sin(a) * rad);
      stone.scale.set(1.08, 0.7, 0.92);
      stone.rotation.set(fireRng() * 0.5, a, fireRng() * 0.5);
      stone.castShadow = true;
      stone.receiveShadow = true;
      fireGroup.add(stone);
    }
    // Ash bed
    const ash = new THREE.Mesh(new THREE.CircleGeometry(0.32, 10), new THREE.MeshStandardMaterial({ color: '#5d4638', roughness: 1, flatShading: true }));
    ash.rotation.x = -Math.PI / 2;
    ash.position.y = 0.022;
    fireGroup.add(ash);
    const embers = new THREE.Mesh(new THREE.CircleGeometry(0.2, 8), emberMat);
    embers.rotation.x = -Math.PI / 2;
    embers.position.y = 0.028;
    fireGroup.add(embers);

    // Crossed logs
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI + 0.3;
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.52, 6), i % 2 === 0 ? woodDarkMat : woodMat);
      log.position.set(Math.cos(a) * 0.09, 0.12 + (i % 2) * 0.025, Math.sin(a) * 0.09);
      log.rotation.z = Math.PI / 2 - 0.28;
      log.rotation.y = a + 0.35;
      log.castShadow = true;
      fireGroup.add(log);
    }

    // Faceted flame tongues
    const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.185, 0.58, 5), flameOuterMat);
    flameOuter.position.y = 0.43;
    fireGroup.add(flameOuter);
    const flameMid = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.56, 5), flameMidMat);
    flameMid.position.set(0, 0.43, 0.05);
    flameMid.rotation.y = 0.4;
    fireGroup.add(flameMid);
    const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 5), flameInnerMat);
    flameInner.position.set(0, 0.36, 0.09);
    fireGroup.add(flameInner);
    const sideFlameL = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.36, 4), flameOuterMat);
    sideFlameL.position.set(-0.15, 0.34, 0.04);
    sideFlameL.rotation.z = 0.28;
    fireGroup.add(sideFlameL);
    const sideFlameR = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 4), flameMidMat);
    sideFlameR.position.set(0.15, 0.33, 0.02);
    sideFlameR.rotation.z = -0.3;
    fireGroup.add(sideFlameR);
    const sparkA = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), flameInnerMat);
    sparkA.position.set(-0.045, 0.86, 0.02);
    fireGroup.add(sparkA);
    const sparkB = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), flameMidMat);
    sparkB.position.set(0.1, 0.79, -0.03);
    fireGroup.add(sparkB);

    const fireLight = new THREE.PointLight('#ff9b3d', 1.5, 5.5, 1.8);
    fireLight.position.y = 0.55;
    fireGroup.add(fireLight);

    // -----------------------------------------------------------------------
    // 8. Rocks & pebbles around the pool
    // -----------------------------------------------------------------------
    const addRock = (x: number, z: number, sx: number, sy: number, sz: number, rot: number, dark = false) => {
      const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), dark ? rockDarkMat : rockMat);
      rock.scale.set(sx, sy, sz);
      rock.position.set(x, sandHeight(x, z) + sy * 0.35, z);
      rock.rotation.set(rot * 0.35, rot, rot * 0.25);
      rock.castShadow = true;
      rock.receiveShadow = true;
      root.add(rock);
    };
    // Upper-left rim of the pool
    addRock(-3.42, 0.3, 0.32, 0.24, 0.28, 0.5);
    addRock(-3.8, 0.5, 0.17, 0.13, 0.16, 1.4, true);
    addRock(-3.24, -0.02, 0.13, 0.1, 0.13, 2.1);
    addRock(-3.08, 0.62, 0.09, 0.07, 0.09, 0.9, true);
    // Front rim of the pool
    addRock(0.1, 3.32, 0.3, 0.22, 0.26, 0.8);
    addRock(-0.24, 3.14, 0.16, 0.11, 0.15, 1.8, true);
    addRock(0.42, 3.22, 0.1, 0.08, 0.1, 2.4);
    addRock(-0.62, 3.05, 0.075, 0.055, 0.07, 0.3, true);
    // Pebbles near rug and campfire
    addRock(-0.26, 0.92, 0.065, 0.05, 0.06, 0.7);
    addRock(1.02, 1.25, 0.06, 0.045, 0.055, 1.9, true);
    addRock(2.42, 1.92, 0.07, 0.05, 0.065, 2.7);

    // -----------------------------------------------------------------------
    // 9. Night dust motes / rain streaks
    // -----------------------------------------------------------------------
    const starCount = 34;
    const starPos = new Float32Array(starCount * 3);
    const starBase: Array<{ x: number; y: number; z: number; phase: number }> = [];
    for (let i = 0; i < starCount; i++) {
      const x = (rng() - 0.5) * 9.5;
      const z = (rng() - 0.5) * 8.5 - 0.5;
      const y = 0.7 + rng() * 3.8;
      starBase.push({ x, y, z, phase: rng() * Math.PI * 2 });
      starPos[i * 3] = x;
      starPos[i * 3 + 1] = y;
      starPos[i * 3 + 2] = z;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: '#ffe08a',
      size: 0.13,
      transparent: true,
      opacity: 0,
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
    const bgTarget = new THREE.Color('#edeff3');
    const bgCurr = new THREE.Color('#edeff3');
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
      const animT = simTime;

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

      // Background / stage theming
      if (isNight) {
        bgTarget.set(isDark ? '#070b15' : '#141c30');
      } else if (isRain) {
        bgTarget.set(isDark ? '#19212c' : '#c4ccd8');
      } else {
        bgTarget.set(isDark ? '#101827' : '#edeff3');
      }
      bgCurr.lerp(bgTarget, 0.06);
      (scene.background as THREE.Color).copy(bgCurr);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgCurr);
        scene.fog.density += ((isRain ? 0.014 : 0.006) - scene.fog.density) * 0.06;
      }

      const lightBlend = 0.07;
      sunLight.intensity += ((isNight ? 0.32 : isRain ? 1.1 : 2.0) - sunLight.intensity) * lightBlend;
      hemiLight.intensity += ((isNight ? 0.34 : isRain ? 0.6 : 0.8) - hemiLight.intensity) * lightBlend;
      fillLight.intensity += ((isNight ? 0.14 : isRain ? 0.34 : 0.62) - fillLight.intensity) * lightBlend;
      scene.environmentIntensity += ((isNight ? 0.06 : isRain ? 0.18 : 0.26) - scene.environmentIntensity) * lightBlend;
      shadowBlobMat.opacity += ((isNight ? 0.14 : isRain ? 0.4 : 0.8) - shadowBlobMat.opacity) * lightBlend;

      const flicker = 1 + Math.sin(animT * 7.4) * 0.13 + Math.sin(animT * 12.3 + 0.7) * 0.07;
      lanternGlowMat.emissiveIntensity += ((isNight ? 2.6 : isRain ? 1.5 : 1.1) - lanternGlowMat.emissiveIntensity) * 0.08;
      fireLight.intensity += ((isNight ? 3.8 : isRain ? 1.9 : 1.35) * flicker - fireLight.intensity) * 0.14;
      tentLight.intensity += ((isNight ? 2.2 : isRain ? 0.8 : 0.32) * flicker - tentLight.intensity) * 0.08;
      for (const l of lanternLights) {
        l.intensity += ((isNight ? 1.8 : isRain ? 0.8 : 0.42) * (0.92 + 0.08 * Math.sin(animT * 5.2 + l.id)) - l.intensity) * 0.08;
      }

      // Campfire flicker
      const flameFlick = 0.9 + Math.sin(animT * 10.5) * 0.13 + Math.sin(animT * 16.7 + 1.2) * 0.06;
      flameOuter.scale.set(1, flameFlick, 1);
      flameMid.scale.set(1, 0.9 + Math.sin(animT * 12.8 + 0.5) * 0.16, 1);
      flameInner.scale.set(1, 0.86 + Math.cos(animT * 14.2) * 0.2, 1);
      sideFlameL.scale.set(1, 0.88 + Math.sin(animT * 11.3 + 1.4) * 0.2, 1);
      sideFlameR.scale.set(1, 0.9 + Math.cos(animT * 9.7 + 0.3) * 0.2, 1);
      flameOuter.rotation.y = animT * 0.9;
      flameMid.rotation.y = -animT * 1.2;
      sideFlameL.rotation.z = 0.28 + Math.sin(animT * 8.5) * 0.06;
      sideFlameR.rotation.z = -0.3 + Math.cos(animT * 8.1) * 0.06;
      sparkA.position.y = 0.86 + Math.sin(animT * 3.4) * 0.045;
      sparkB.position.y = 0.79 + Math.cos(animT * 4.1 + 0.8) * 0.04;

      // Palm crowns sway in the breeze
      const breeze = isRain ? 1.9 : 1.0;
      for (const crown of swayingCrowns) {
        crown.obj.rotation.z = Math.sin(animT * 1.0 + crown.phase) * 0.032 * breeze;
        crown.obj.rotation.x = Math.cos(animT * 0.8 + crown.phase * 1.3) * 0.024 * breeze;
      }

      // Camel gentle idle nod
      neckGroup.rotation.x = Math.sin(animT * 0.85) * 0.035;
      neckGroup.rotation.y = Math.sin(animT * 0.55 + 0.6) * 0.05;

      // Night fireflies
      const targetMoteOpacity = isNight && !isRain ? 0.85 : 0;
      moteMat.opacity += (targetMoteOpacity - moteMat.opacity) * 0.06;
      motes.visible = moteMat.opacity > 0.01;
      if (motes.visible) {
        const mA = moteGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < starCount; i++) {
          const b = starBase[i];
          mA.setXYZ(
            i,
            b.x + Math.sin(animT * 0.6 + b.phase) * 0.3,
            b.y + Math.sin(animT * 0.9 + b.phase * 1.5) * 0.2,
            b.z + Math.cos(animT * 0.55 + b.phase) * 0.3,
          );
        }
        mA.needsUpdate = true;
      }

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
          const y = (((baseY - animT * spd) % 9.5) + 9.5) % 9.5 - 1.2;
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
      const disposedTextures = new Set<THREE.Texture>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            const m = mat as THREE.MeshStandardMaterial;
            for (const key of ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap'] as const) {
              const tex = m[key];
              if (tex && !disposedTextures.has(tex)) {
                disposedTextures.add(tex);
                tex.dispose();
              }
            }
            mat.dispose();
          }
        }
      });
      envTarget.dispose();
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
