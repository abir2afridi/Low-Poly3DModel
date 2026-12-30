import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface TreehouseHideoutProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.012, (seed - 0.5) * amount * 0.35, (seed - 0.5) * amount);
  return c;
}

function mixC(a: THREE.Color, b: THREE.Color, t: number): THREE.Color {
  return a.clone().lerp(b, clamp01(t));
}

// ---------------------------------------------------------------------------
// World layout
// ---------------------------------------------------------------------------
const APOTHEM = 5.0;
const Y_BOT = -2.95;
const STREAM_CTRL: Array<[number, number, number]> = [
  [-4.9, -1.1, 0.4],
  [-3.6, -0.75, 0.42],
  [-2.5, -0.05, 0.44],
  [-1.5, 0.75, 0.46],
  [-0.45, 1.55, 0.5],
  [0.65, 2.35, 0.56],
  [1.7, 3.1, 0.68],
  [2.6, 3.85, 0.82],
  [3.25, 4.75, 0.95],
];

function streamDist(x: number, z: number): { d: number; hw: number } {
  let best = 1e9;
  let bhw = 0.4;
  for (let i = 0; i < STREAM_CTRL.length - 1; i++) {
    const a = STREAM_CTRL[i];
    const b = STREAM_CTRL[i + 1];
    const abx = b[0] - a[0];
    const abz = b[1] - a[1];
    const l2 = abx * abx + abz * abz || 1e-6;
    let t = ((x - a[0]) * abx + (z - a[1]) * abz) / l2;
    t = Math.max(0, Math.min(1, t));
    const px = a[0] + abx * t;
    const pz = a[1] + abz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) {
      best = d;
      bhw = a[2] + (b[2] - a[2]) * t;
    }
  }
  return { d: best, hw: bhw };
}

function octR(theta: number): number {
  const n = 8;
  const seg = (Math.PI * 2) / n;
  const off = Math.PI / n; // flat face centered on +Z
  const phi = (((theta + off) % seg) + seg) % seg - off;
  return APOTHEM / Math.cos(phi);
}

function terrainH(x: number, z: number): number {
  let h = 0.14 * Math.sin(x * 0.72 + 0.5) * Math.cos(z * 0.62 - 0.3);
  h += 0.34 * (1 - smoothstep(0.6, 3.0, Math.hypot((x - 0.7) / 1.3, (z + 1.5) / 1.2)));
  const { d, hw } = streamDist(x, z);
  const carve = 1 - smoothstep(hw * 0.5, hw * 1.05, d);
  h = h * (1 - carve) + -0.42 * carve;
  return h;
}

const C = {
  grassLight: new THREE.Color('#567236'),
  grassMid: new THREE.Color('#4a6a2e'),
  grassDark: new THREE.Color('#3d5a27'),
  grassWarm: new THREE.Color('#637d38'),
  soilLight: new THREE.Color('#c08848'),
  soilMid: new THREE.Color('#96622f'),
  soilDark: new THREE.Color('#5a3a1e'),
  soilDeep: new THREE.Color('#452c17'),
  rockBand: new THREE.Color('#a89a7e'),
  bank: new THREE.Color('#9a6b3e'),
  waterLight: new THREE.Color('#7cc4de'),
  waterMid: new THREE.Color('#4aa6cc'),
  waterDeep: new THREE.Color('#3a8db8'),
  foam: new THREE.Color('#dff2f7'),
  barkDark: new THREE.Color('#5c3c22'),
  plankLight: new THREE.Color('#b98a55'),
  plankMid: new THREE.Color('#9f7343'),
  plankDark: new THREE.Color('#855c34'),
  shingle: new THREE.Color('#8a5a33'),
  shingleDark: new THREE.Color('#6e4622'),
  shingleLight: new THREE.Color('#a06a3a'),
  leafGreenA: new THREE.Color('#567c34'),
  leafGreenB: new THREE.Color('#5f8539'),
  leafGreenC: new THREE.Color('#46682f'),
  leafGoldA: new THREE.Color('#d19a36'),
  leafGoldB: new THREE.Color('#bb8828'),
  leafGoldC: new THREE.Color('#daa944'),
  fern: new THREE.Color('#4f7a3a'),
  fernLight: new THREE.Color('#6b9a48'),
};

function createShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  g.addColorStop(0, 'rgba(48, 58, 76, 0.5)');
  g.addColorStop(0.55, 'rgba(48, 58, 76, 0.24)');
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
  g.addColorStop(0.4, 'rgba(255, 170, 70, 0.4)');
  g.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function TreehouseHideout({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: TreehouseHideoutProps) {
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
    renderer.toneMappingExposure = 1.0;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e9edf4');
    scene.fog = new THREE.FogExp2('#e9edf4', 0.003);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.3;
    roomEnv.dispose();

    const ELEV = (35 * Math.PI) / 180;
    const DIST = 63;
    const defaultTarget = new THREE.Vector3(0.0, 4.05, 0.3);
    const defaultCamPos = new THREE.Vector3(
      defaultTarget.x,
      defaultTarget.y + DIST * Math.sin(ELEV),
      defaultTarget.z + DIST * Math.cos(ELEV),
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

    const hemiLight = new THREE.HemisphereLight('#e8f2ff', '#6a7a5a', 0.66);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight('#fff1dc', 1.78);
    sunLight.position.set(-10, 26, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 90;
    const ext = 11;
    sunLight.shadow.camera.left = -ext;
    sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext;
    sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);
    const fillLight = new THREE.DirectionalLight('#dbe7ff', 0.36);
    fillLight.position.set(12, 10, 12);
    scene.add(fillLight);

    // -----------------------------------------------------------------------
    // Materials & helpers
    // -----------------------------------------------------------------------
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    const vcMatDS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, flatShading: true, side: THREE.DoubleSide });
    const waterMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.18,
      metalness: 0.06,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#ffe0a0',
      emissive: '#ffb244',
      emissiveIntensity: 0.75,
      roughness: 0.4,
      flatShading: true,
    });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#ffd98a',
      emissive: '#ffb244',
      emissiveIntensity: 0.9,
      roughness: 0.4,
      flatShading: true,
    });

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

    const rng = createRng(77123);
    const root = new THREE.Group();
    scene.add(root);
    const tree = new THREE.Group();
    const TS = 0.78;
    tree.scale.setScalar(TS);
    root.add(tree);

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
        typeof color === 'string'
          ? mat(color, o.rough ?? 0.86)
          : new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.86, flatShading: true }),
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
        typeof color === 'string'
          ? mat(color, o.rough ?? 0.86)
          : new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.86, flatShading: true }),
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
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 0), mat(color, 0.92));
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(0.2 * (ry % 1), ry, 0.15 * ((ry * 1.7) % 1));
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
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
    const pushQuadUp = (pos: number[], col: number[], a: number[], b: number[], c: number[], d: number[], color: THREE.Color) => {
      pushTriUp(pos, col, a, b, c, color);
      pushTriUp(pos, col, a, c, d, color);
    };
    const finishGeo = (pos: number[], col: number[]) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
      geo.computeVertexNormals();
      return geo;
    };
    const addRod = (
      parent: THREE.Object3D,
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number,
      r: number,
      color: string | THREE.Color,
      cast = true,
    ) => {
      const a = new THREE.Vector3(ax, ay, az);
      const b = new THREE.Vector3(bx, by, bz);
      const d = b.clone().sub(a);
      const len = d.length();
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 1.05, len, 6),
        typeof color === 'string' ? mat(color, 0.88) : new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true }),
      );
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    const shadowTex = createShadowTexture();
    const glowTex = createGlowTexture();
    const addSprite = (x: number, y: number, z: number, scale: number, opacity = 0.5, color = '#ffb050') => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      s.position.set(x, y, z);
      s.scale.setScalar(scale);
      root.add(s);
      return s;
    };

    // -----------------------------------------------------------------------
    // 1. Layered octagonal earth plinth
    // -----------------------------------------------------------------------
    const ANG = 144;
    {
      const pos: number[] = [];
      const col: number[] = [];
      const rows: Array<{ y: number; f: number; c: THREE.Color }> = [
        { y: 0.0, f: 1.0, c: C.grassDark },
        { y: -0.14, f: 1.022, c: C.grassMid },
        { y: -0.58, f: 1.03, c: C.soilLight },
        { y: -1.12, f: 1.02, c: C.soilMid },
        { y: -1.72, f: 1.036, c: C.rockBand },
        { y: -2.42, f: 1.0, c: C.soilDark },
        { y: Y_BOT, f: 0.93, c: C.soilDeep },
      ];
      for (let i = 0; i < rows.length - 1; i++) {
        const r0 = rows[i];
        const r1 = rows[i + 1];
        for (let a = 0; a < ANG; a++) {
          const th0 = (a / ANG) * Math.PI * 2;
          const th1 = ((a + 1) / ANG) * Math.PI * 2;
          const R0 = octR(th0) * r0.f;
          const R1 = octR(th1) * r0.f;
          const R2 = octR(th1) * r1.f;
          const R3 = octR(th0) * r1.f;
          const A = [Math.cos(th0) * R0, r0.y, Math.sin(th0) * R0];
          const B = [Math.cos(th1) * R1, r0.y, Math.sin(th1) * R1];
          const Cc = [Math.cos(th1) * R2, r1.y, Math.sin(th1) * R2];
          const D = [Math.cos(th0) * R3, r1.y, Math.sin(th0) * R3];
          const j = hash2D(Math.round(th0 * 12) * 0.73 + i * 3.1, i * 2.3);
          const j2 = hash2D(Math.round(th1 * 12) * 0.73 + i * 3.1, i * 2.3 + 1.7);
          const blockA = hash2D(Math.round(th0 * 5.2) * 1.9 + i * 7.3, Math.floor(r0.y * 2.2) * 1.3);
          let cA = varyColor(mixC(r0.c, r1.c, 0.3), 0.1, j);
          if (blockA > 0.72) cA = mixC(cA, C.rockBand, 0.3);
          let cB = varyColor(mixC(r0.c, r1.c, 0.72), 0.1, j2);
          if (blockA > 0.72) cB = mixC(cB, C.rockBand, 0.3);
          pushTri(pos, col, A, B, Cc, cA);
          pushTri(pos, col, A, Cc, D, cB);
        }
      }
      for (let a = 0; a < ANG; a++) {
        const th0 = (a / ANG) * Math.PI * 2;
        const th1 = ((a + 1) / ANG) * Math.PI * 2;
        const R0 = octR(th0) * 0.93;
        const R1 = octR(th1) * 0.93;
        pushTri(
          pos,
          col,
          [Math.cos(th0) * R0, Y_BOT, Math.sin(th0) * R0],
          [0, Y_BOT - 0.06, 0],
          [Math.cos(th1) * R1, Y_BOT, Math.sin(th1) * R1],
          C.soilDeep,
        );
      }
      const mesh = new THREE.Mesh(finishGeo(pos, col), vcMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);

      const sideStones: Array<[number, number, number, string]> = [
        [0.35, -1.35, 0.26, '#9a8a6c'], [0.95, -1.55, 0.22, '#8a7c62'], [1.55, -1.2, 0.24, '#a0906e'],
        [2.2, -1.6, 0.2, '#8f8168'], [2.85, -1.3, 0.25, '#9a8a6c'], [3.4, -1.55, 0.22, '#857860'],
        [4.0, -1.25, 0.24, '#a0906e'], [4.55, -1.5, 0.2, '#8f8168'], [5.1, -1.3, 0.23, '#9a8a6c'],
        [5.65, -0.4, 0.2, '#8a7c62'], [0.6, -0.5, 0.17, '#93764a'], [1.8, -0.75, 0.16, '#a3743f'],
        [3.1, -0.6, 0.18, '#93764a'], [4.3, -0.8, 0.16, '#8a6a3c'], [5.4, -1.95, 0.19, '#7a6c58'],
        [-0.1, -2.0, 0.2, '#8f8168'],
      ];
      for (const [th, y, s, c] of sideStones) {
        const R = octR(th) * (y < -1.1 && y > -1.8 ? 1.05 : 1.02);
        addRock(root, s, Math.cos(th) * R, y, Math.sin(th) * R, c, 1.5, 0.78, 0.7, th * 2.1);
      }
    }

    // -----------------------------------------------------------------------
    // 2. Grassy top terrain
    // -----------------------------------------------------------------------
    const FRACS = [0, 0.08, 0.16, 0.24, 0.32, 0.4, 0.48, 0.55, 0.62, 0.68, 0.74, 0.79, 0.84, 0.88, 0.915, 0.945, 0.968, 0.985, 1.0];
    {
      const grid: number[][][] = [];
      for (let i = 0; i < FRACS.length; i++) {
        const row: number[][] = [];
        for (let a = 0; a <= ANG; a++) {
          const baseTh = ((a % ANG) / ANG) * Math.PI * 2;
          const inner = i > 0 && i < FRACS.length - 1;
          const th = baseTh + (inner ? 0.012 * Math.sin(a * 3.1 + i * 2.3) : 0);
          const R = octR(baseTh) * FRACS[i] * (inner ? 1 + 0.012 * Math.sin(a * 2.2 + i * 1.7) : 1);
          const x = Math.cos(th) * R;
          const z = Math.sin(th) * R;
          row.push([x, terrainH(x, z), z]);
        }
        grid.push(row);
      }
      const pos: number[] = [];
      const col: number[] = [];
      const groundColor = (cx: number, cz: number, ny: number): THREE.Color => {
        const { d, hw } = streamDist(cx, cz);
        const j = hash2D(cx * 1.9 + 1.3, cz * 1.9 - 0.7);
        const j2 = hash2D(cx * 4.3 - 2.1, cz * 4.3 + 1.4);
        if (d < hw * 1.02) {
          return varyColor(mixC(C.bank, C.waterDeep, 0.45), 0.08, j2);
        }
        if (d < hw + 0.34) {
          const t = smoothstep(hw + 0.34, hw * 1.02, d);
          return varyColor(mixC(C.grassMid, C.bank, 0.35 + t * 0.55), 0.08, j2);
        }
        let base = mixC(C.grassDark, C.grassMid, 0.3 + j * 0.6);
        if (j > 0.62) base = mixC(base, C.grassLight, 0.3);
        if (j2 > 0.78) base = mixC(base, C.grassWarm, 0.5);
        if (ny < 0.86) base = mixC(base, C.grassDark, 0.3);
        return varyColor(base, 0.04, j2);
      };
      const triNy = (a: number[], b: number[], c: number[]) => {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        return ny / (Math.hypot(nx, ny, nz) || 1);
      };
      for (let i = 0; i < FRACS.length - 1; i++) {
        for (let a = 0; a < ANG; a++) {
          const A = grid[i][a];
          const B = grid[i][a + 1];
          const Cc = grid[i + 1][a + 1];
          const D = grid[i + 1][a];
          pushTriUp(pos, col, A, B, Cc, groundColor((A[0] + B[0] + Cc[0]) / 3, (A[2] + B[2] + Cc[2]) / 3, triNy(A, B, Cc)));
          pushTriUp(pos, col, A, Cc, D, groundColor((A[0] + Cc[0] + D[0]) / 3, (A[2] + Cc[2] + D[2]) / 3, triNy(A, Cc, D)));
        }
      }
      const mesh = new THREE.Mesh(finishGeo(pos, col), vcMatDS);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
    }

    // -----------------------------------------------------------------------
    // 3. Stream water ribbon + bank rocks
    // -----------------------------------------------------------------------
    {
      const curve = new THREE.CatmullRomCurve3(
        STREAM_CTRL.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        false,
        'catmullrom',
        0.5,
      );
      const N = 70;
      const pts = curve.getPoints(N - 1);
      const pos: number[] = [];
      const col: number[] = [];
      const cols = [-1, -0.5, 0, 0.5, 1];
      const rows: number[][][] = [];
      for (let i = 0; i < N; i++) {
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(N - 1, i + 1)];
        let tx = next.x - prev.x;
        let tz = next.z - prev.z;
        const l = Math.hypot(tx, tz) || 1;
        tx /= l;
        tz /= l;
        const nx = tz;
        const nz = -tx;
        const { hw } = streamDist(p.x, p.z);
        const row: number[][] = [];
        for (const c of cols) {
          const w = hw * c * (1 + 0.1 * Math.sin(i * 0.8 + c * 2));
          let wx = p.x + nx * w;
          let wz = p.z + nz * w;
          {
            const rr = Math.hypot(wx, wz);
            const Rlim = octR(Math.atan2(wz, wx)) * 0.985;
            if (rr > Rlim) {
              wx *= Rlim / rr;
              wz *= Rlim / rr;
            }
          }
          const depth = Math.max(0, 1 - Math.abs(c));
          row.push([wx, -0.14 + depth * 0.02 + 0.02 * Math.sin(i * 1.1 + c), wz]);
        }
        rows.push(row);
      }
      for (let i = 0; i < rows.length - 1; i++) {
        for (let k = 0; k < cols.length - 1; k++) {
          const A = rows[i][k];
          const B = rows[i][k + 1];
          const Cc = rows[i + 1][k + 1];
          const D = rows[i + 1][k];
          const j = hash2D(i * 1.9 + k * 2.7, 3.1);
          const jf = hash2D(i * 2.3 + k * 1.1, 7.7);
          const center = k === 1 || k === 2;
          let c = center ? mixC(C.waterMid, C.waterLight, 0.3 + j * 0.5) : mixC(C.waterDeep, C.waterMid, 0.35 + j * 0.4);
          if (jf > 0.88) c = mixC(c, C.foam, 0.35);
          pushTriUp(pos, col, A, B, Cc, c);
          pushTriUp(pos, col, A, Cc, D, varyColor(c, 0.06, jf));
        }
      }
      const water = new THREE.Mesh(finishGeo(pos, col), waterMat);
      water.receiveShadow = true;
      root.add(water);

      const bankRocks: Array<[number, number, number, number, string]> = [
        [-3.7, -1.35, 0.26, 0.9, '#8a8d89'], [-3.0, -0.75, 0.3, 0.7, '#828582'], [-2.35, -0.55, 0.2, 1.3, '#93958f'],
        [-2.15, 0.55, 0.24, 0.6, '#7f827f'], [-1.55, 0.2, 0.3, 1.1, '#8a8d89'], [-0.95, 1.0, 0.22, 0.8, '#828582'],
        [-0.2, 0.95, 0.26, 1.5, '#93958f'], [0.25, 1.85, 0.2, 0.5, '#7f827f'], [0.95, 1.85, 0.3, 0.9, '#8a8d89'],
        [1.35, 2.65, 0.24, 1.2, '#828582'], [1.1, 3.1, 0.34, 0.4, '#93958f'], [2.15, 3.2, 0.26, 1.0, '#7f827f'],
        [2.65, 4.0, 0.3, 0.7, '#8a8d89'], [3.35, 3.7, 0.24, 1.4, '#828582'], [3.75, 4.6, 0.28, 0.5, '#93958f'],
        [-0.75, 1.75, 0.18, 1.1, '#7d807d'], [0.6, 2.6, 0.16, 0.8, '#8a8d89'],
      ];
      for (const [x, z, r, ry, c] of bankRocks) {
        addRock(root, r, x, terrainH(x, z) + r * 0.3, z, c, 1.15, 0.75, 1.0, ry);
      }
    }

    // -----------------------------------------------------------------------
    // 4. Giant gnarled oak: roots, trunk, branches
    // -----------------------------------------------------------------------
    const addBranch = (pts: Array<[number, number, number]>, r0: number, r1: number) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const t0 = i / (pts.length - 1);
        const t1 = (i + 1) / (pts.length - 1);
        const ra = r0 + (r1 - r0) * t0;
        const rb = r0 + (r1 - r0) * t1;
        const a = pts[i];
        const b = pts[i + 1];
        const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const len = d.length();
        const mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(rb, ra, len * 1.06, 7),
          mat(i % 2 === 0 ? '#7a5230' : '#6b4729', 0.9),
        );
        mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        tree.add(mesh);
      }
    };

    const TRUNK: Array<[number, number, number]> = [
      [0.62, 0.0, 0.42],
      [0.56, 1.5, 0.36],
      [0.62, 3.0, 0.34],
      [0.72, 4.5, 0.28],
      [0.8, 5.9, 0.2],
      [0.78, 7.1, 0.08],
      [0.7, 8.1, 0.0],
    ];
    addBranch(TRUNK, 0.8, 0.3);
    for (const ang of [0.35, 1.25, 2.2, 3.15, 4.15, 5.1]) {
      const ex = 0.62 + Math.cos(ang) * 1.45;
      const ez = 0.42 + Math.sin(ang) * 1.35;
      addBranch(
        [
          [0.62 + Math.cos(ang) * 0.25, 1.15, 0.42 + Math.sin(ang) * 0.25],
          [0.62 + Math.cos(ang) * 0.85, 0.42, 0.42 + Math.sin(ang) * 0.8],
          [ex, terrainH(ex, ez) + 0.06, ez],
        ],
        0.3,
        0.1,
      );
    }
    addBranch([[0.55, 4.7, 0.35], [-0.5, 5.0, 0.4], [-1.35, 4.85, 0.5]], 0.24, 0.12);
    addBranch([[0.78, 5.5, 0.3], [1.8, 5.25, 0.45], [2.75, 5.45, 0.55], [3.3, 5.75, 0.5]], 0.3, 0.11);
    addBranch([[0.78, 5.0, 0.32], [1.5, 4.65, 0.5], [2.15, 4.6, 0.6]], 0.2, 0.1);
    addBranch([[0.72, 6.6, 0.15], [-0.6, 7.3, 0.1], [-1.8, 7.85, 0.05], [-2.45, 8.15, 0.1]], 0.26, 0.1);
    addBranch([[0.8, 6.8, 0.15], [1.7, 7.5, 0.0], [2.35, 8.1, -0.05]], 0.24, 0.1);
    addBranch([[0.76, 7.3, 0.1], [0.5, 8.5, 0.0], [0.4, 9.3, -0.05]], 0.22, 0.09);
    addBranch([[0.68, 5.9, 0.35], [-0.4, 6.25, 0.5], [-1.1, 6.35, 0.6]], 0.16, 0.07);

    // -----------------------------------------------------------------------
    // 5. Canopy puffs (faceted leaf balls, green + autumn gold)
    // -----------------------------------------------------------------------
    const addPuff = (x: number, y: number, z: number, r: number, base: THREE.Color, seed: number) => {
      const geo = new THREE.IcosahedronGeometry(r, 1);
      const posA = geo.attributes.position as THREE.BufferAttribute;
      const colors = new Float32Array(posA.count * 3);
      for (let i = 0; i < posA.count; i += 3) {
        const ax = posA.getX(i), ay = posA.getY(i), az = posA.getZ(i);
        const bx = posA.getX(i + 1), by = posA.getY(i + 1), bz = posA.getZ(i + 1);
        const cx = posA.getX(i + 2), cy = posA.getY(i + 2), cz = posA.getZ(i + 2);
        const ux = bx - ax, uy = by - ay, uz = bz - az;
        const vx = cx - ax, vy = cy - ay, vz = cz - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        const nyN = ny / nl;
        const h = hash2D(seed * 3.7 + i * 0.31, nyN * 2.3 + 1.1);
        let c = varyColor(base, 0.1, h);
        if (nyN > 0.35) c = mixC(c, C.grassLight, 0.15 * (0.5 + h * 0.5));
        else if (nyN < -0.2) c = mixC(c, C.barkDark, 0.3);
        if (h > 0.82) c = mixC(c, C.grassWarm, 0.25);
        for (let k = 0; k < 3; k++) {
          colors[(i + k) * 3] = c.r;
          colors[(i + k) * 3 + 1] = c.g;
          colors[(i + k) * 3 + 2] = c.b;
        }
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mesh = new THREE.Mesh(geo, vcMat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = seed * 1.7;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tree.add(mesh);
      return mesh;
    };

    const puffs: Array<[number, number, number, number, THREE.Color]> = [
      [-1.35, 9.6, -0.25, 1.12, C.leafGreenA], [-0.45, 10.6, 0.05, 1.28, C.leafGreenB],
      [0.55, 10.85, -0.2, 1.18, C.leafGreenA], [1.45, 9.9, -0.35, 1.1, C.leafGreenC],
      [0.0, 9.45, 0.5, 0.98, C.leafGreenB], [0.95, 9.75, 0.42, 0.92, C.leafGreenA],
      [-0.95, 9.15, 0.5, 0.82, C.leafGreenC], [1.85, 9.25, 0.12, 0.8, C.leafGreenB],
      [0.35, 9.9, -0.85, 0.9, C.leafGreenC],
      [-2.55, 8.25, 0.1, 0.95, C.leafGoldA], [-2.0, 7.65, 0.45, 0.72, C.leafGoldB],
      [-3.0, 7.7, -0.15, 0.78, C.leafGoldC], [-2.75, 8.75, 0.35, 0.62, C.leafGoldB],
      [2.45, 8.45, -0.2, 0.88, C.leafGoldA], [3.05, 7.95, 0.0, 0.72, C.leafGoldB],
      [2.05, 7.95, 0.35, 0.68, C.leafGoldC], [2.8, 8.9, 0.2, 0.58, C.leafGoldC],
      [3.25, 6.0, 0.55, 0.82, C.leafGreenB], [3.8, 5.6, 0.42, 0.68, C.leafGreenA],
      [2.85, 5.6, 0.8, 0.56, C.leafGreenC], [3.55, 6.45, 0.35, 0.5, C.leafGreenC],
      [-1.25, 6.45, 0.62, 0.55, C.leafGreenB],
    ];
    for (let i = 0; i < puffs.length; i++) {
      const [x, y, z, r, c] = puffs[i];
      addPuff(x * 1.28, y + 0.55, z, r * 1.32, c, i + 1);
    }

    // -----------------------------------------------------------------------
    // 6. Treehouse: cabin, shingle roof, balcony, rope ladder
    // -----------------------------------------------------------------------
    const FLOOR_Y = 4.88;
    const lanternLights: THREE.PointLight[] = [];
    {
      const house = new THREE.Group();
      house.position.set(-0.4, FLOOR_Y, 0.55);
      house.rotation.y = 0.14;
      house.scale.setScalar(0.98);
      tree.add(house);

      const CW = 1.95;
      const CD = 1.85;
      const CH = 1.62;
      const RIDGE = 0.98;

      const boards = 8;
      for (let b = 0; b < boards; b++) {
        const y = 0.06 + ((CH - 0.1) * b) / boards;
        const bh = (CH - 0.1) / boards - 0.02;
        const j = hash2D(b * 1.9 + 0.4, 2.3);
        const c = varyColor(mixC(C.plankMid, C.plankLight, j), 0.07, j);
        addBox(house, CW + 0.04, bh, CD + 0.04, 0, y + bh / 2, 0, c, { cast: b === boards - 1 });
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(house, 0.11, CH + 0.05, 0.11, sx * (CW / 2 + 0.01), CH / 2, sz * (CD / 2 + 0.01), '#7c5634', { cast: false });
        }
      }
      const pos: number[] = [];
      const col: number[] = [];
      for (const sz of [-1, 1]) {
        const zg = sz * (CD / 2 + 0.028);
        const A = [-CW / 2 - 0.02, CH, zg];
        const B = [CW / 2 + 0.02, CH, zg];
        const T = [0, CH + RIDGE, zg];
        const c = varyColor(C.plankMid, 0.05, sz > 0 ? 0.35 : 0.7);
        pushTri(pos, col, A, B, T, c);
      }
      house.add(new THREE.Mesh(finishGeo(pos, col), vcMatDS));

      for (let i = 0; i < 4; i++) {
        const yy = CH + 0.12 + i * 0.24;
        const halfW = (CW / 2 + 0.02) * (1 - (yy - CH) / RIDGE);
        if (halfW > 0.2) addBox(house, halfW * 2, 0.035, 0.05, 0, yy, CD / 2 + 0.045, varyColor(C.plankDark, 0.08, i * 0.3 + 0.2), { cast: false });
      }

      const slopeLen = Math.hypot(CD / 2 + 0.3, RIDGE);
      const slopeAng = Math.atan2(RIDGE, CD / 2 + 0.3);
      const roofW = CW + 0.52;
      for (const sz of [-1, 1]) {
        const slab = addBox(house, roofW, 0.1, slopeLen + 0.06, 0, CH + RIDGE / 2 + 0.07, sz * (CD / 4 + 0.13), C.shingleDark, { rx: sz * slopeAng, rough: 0.85 });
        slab.castShadow = true;
        const rows = 6;
        for (let r = 0; r < rows; r++) {
          const t = (r + 0.5) / rows;
          const zz = sz * (0.06 + (CD / 2 + 0.27) * t);
          const yy = CH + RIDGE + 0.115 - RIDGE * t * 1.02;
          const j = hash2D(r * 2.3 + sz * 1.1, 3.7);
          const base = r % 2 === 0 ? C.shingleLight : C.shingleDark;
          const c = varyColor(mixC(base, j > 0.6 ? C.shingle : C.shingleDark, 0.35), 0.1, j);
          addBox(house, roofW - 0.08, 0.06, 0.2, 0, yy + 0.095, zz, c, { rx: sz * slopeAng, cast: false, rough: 0.86 });
        }
      }
      addBox(house, roofW + 0.05, 0.1, 0.18, 0, CH + RIDGE + 0.16, 0, C.shingleDark, { rough: 0.85 });
      for (const sz of [-1, 1]) {
        addBox(house, 0.08, 0.12, slopeLen + 0.05, sz * (roofW / 2 - 0.02), CH + RIDGE / 2 + 0.11, CD / 4 + 0.12, '#c9a06a', { rx: 0, cast: false });
      }

      {
        const wg = new THREE.Group();
        wg.position.set(0.0, CH + 0.52, CD / 2 + 0.055);
        house.add(wg);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.045, 6, 14), mat('#7c5634', 0.85));
        wg.add(ring);
        const pane = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 14), glowMat);
        pane.rotation.x = Math.PI / 2;
        wg.add(pane);
        addBox(wg, 0.04, 0.52, 0.04, 0, 0, 0.035, '#7c5634', { cast: false });
        addBox(wg, 0.52, 0.04, 0.04, 0, 0, 0.035, '#7c5634', { cast: false });
      }

      {
        const dz = CD / 2 + 0.05;
        addBox(house, 0.62, 1.06, 0.06, 0.36, 0.53, dz, '#7c5634', { cast: false });
        addBox(house, 0.5, 0.94, 0.07, 0.36, 0.5, dz + 0.02, '#a97747', { cast: false });
        addBox(house, 0.035, 0.94, 0.075, 0.36, 0.5, dz + 0.03, '#8a6238', { cast: false });
        addBox(house, 0.06, 0.06, 0.06, 0.53, 0.52, dz + 0.06, '#3c3c40', { cast: false });
        addBox(house, 0.72, 0.08, 0.16, 0.36, 0.02, dz + 0.04, '#8a6238', { cast: false });
      }
      {
        const wx = CW / 2 + 0.05;
        addBox(house, 0.06, 0.66, 0.6, wx, 0.95, 0.12, '#7c5634', { cast: false });
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.52, 0.46), glowMat);
        pane.position.set(wx + 0.015, 0.95, 0.12);
        house.add(pane);
        addBox(house, 0.08, 0.04, 0.5, wx + 0.03, 0.95, 0.12, '#7c5634', { cast: false });
        addBox(house, 0.08, 0.56, 0.04, wx + 0.03, 0.95, 0.12, '#7c5634', { cast: false });
        addBox(house, 0.14, 0.07, 0.72, wx + 0.02, 0.6, 0.12, '#8a6238', { cast: false });
      }
      {
        const dz = CD / 2 + 0.05;
        addBox(house, 0.44, 0.5, 0.05, -0.5, 0.95, dz, '#7c5634', { cast: false });
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.06), glowMat);
        pane.position.set(-0.5, 0.95, dz + 0.01);
        house.add(pane);
        addBox(house, 0.03, 0.38, 0.06, -0.5, 0.95, dz + 0.035, '#7c5634', { cast: false });
        addBox(house, 0.32, 0.03, 0.06, -0.5, 0.95, dz + 0.035, '#7c5634', { cast: false });
      }

      // balcony
      const deckY = 0.02;
      const addDeckBoards = (x0: number, x1: number, z0: number, z1: number, alongX: boolean) => {
        const posD: number[] = [];
        const colD: number[] = [];
        const span = alongX ? x1 - x0 : z1 - z0;
        const n = Math.max(1, Math.round(span / 0.26));
        for (let i = 0; i < n; i++) {
          const t0 = i / n;
          const t1 = (i + 1) / n;
          const j = hash2D(i * 2.3 + x0, z0 * 1.7);
          const c = varyColor(j > 0.6 ? C.plankLight : j > 0.3 ? C.plankMid : C.plankDark, 0.09, j);
          let A: number[], B: number[], Cc: number[], D: number[];
          if (alongX) {
            A = [x0 + span * t0 + 0.01, deckY, z0];
            B = [x0 + span * t1 - 0.01, deckY, z0];
            Cc = [x0 + span * t1 - 0.01, deckY, z1];
            D = [x0 + span * t0 + 0.01, deckY, z1];
          } else {
            A = [x0, deckY, z0 + span * t0 + 0.01];
            B = [x1, deckY, z0 + span * t0 + 0.01];
            Cc = [x1, deckY, z0 + span * t1 - 0.01];
            D = [x0, deckY, z0 + span * t1 - 0.01];
          }
          pushQuadUp(posD, colD, A, B, Cc, D, c);
        }
        const mesh = new THREE.Mesh(finishGeo(posD, colD), vcMatDS);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        house.add(mesh);
        addBox(house, x1 - x0, 0.08, z1 - z0, (x0 + x1) / 2, deckY - 0.05, (z0 + z1) / 2, '#7c5634', { cast: false });
      };
      const BZ0 = -0.75;
      const BZ1 = CD / 2 + 0.72;
      const BX0 = -CW / 2 - 0.62;
      const BX1 = CW / 2 + 0.52;
      addDeckBoards(BX0, BX1, CD / 2 + 0.02, BZ1, true);
      addDeckBoards(BX0, -CW / 2 - 0.02, BZ0, CD / 2 + 0.02, false);
      addDeckBoards(CW / 2 + 0.02, BX1, BZ0, CD / 2 + 0.02, false);
      for (const jz of [BZ0 + 0.05, 0.1, CD / 2 + 0.35, BZ1 - 0.05]) {
        addBox(house, BX1 - BX0, 0.1, 0.1, (BX0 + BX1) / 2, deckY - 0.16, jz, '#6b4a2e', { cast: false });
      }
      addRod(house, CW / 2 - 0.1, -0.5, -0.2, BX1 - 0.25, deckY - 0.15, BZ0 + 0.3, 0.055, '#6b4a2e');
      addRod(house, -CW / 2 - 0.2, -0.6, 0.2, BX0 + 0.25, deckY - 0.15, 0.1, 0.055, '#6b4a2e');

      const railC = '#a97747';
      const addRail = (ax: number, az: number, bx: number, bz: number) => {
        const len = Math.hypot(bx - ax, bz - az);
        const ry = Math.atan2(bx - ax, bz - az);
        const mx = (ax + bx) / 2;
        const mz = (az + bz) / 2;
        addBox(house, 0.07, 0.06, len, mx, deckY + 0.62, mz, railC, { ry, cast: false });
        addBox(house, 0.05, 0.05, len, mx, deckY + 0.34, mz, '#8a6238', { ry, cast: false });
        const n = Math.max(2, Math.round(len / 0.22));
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const px = ax + (bx - ax) * t;
          const pz = az + (bz - az) * t;
          const corner = i === 0 || i === n;
          addBox(house, corner ? 0.075 : 0.04, corner ? 0.68 : 0.56, corner ? 0.075 : 0.04, px, deckY + (corner ? 0.34 : 0.3), pz, corner ? railC : '#b98a55', { cast: false });
        }
      };
      addRail(BX0 + 0.04, BZ1 - 0.04, BX1 - 0.04, BZ1 - 0.04);
      addRail(BX0 + 0.04, BZ0 + 0.04, BX0 + 0.04, BZ1 - 0.04);
      addRail(BX1 - 0.04, BZ0 + 0.04, BX1 - 0.04, BZ1 - 0.04);
      addRail(BX0 + 0.04, BZ0 + 0.04, -CW / 2 - 0.02, BZ0 + 0.04);
      addRail(CW / 2 + 0.02, BZ0 + 0.04, BX1 - 0.04, BZ0 + 0.04);

      {
        const topX = BX0 + 0.22;
        const topZ = BZ1 - 0.02;
        const botX = topX - 0.35;
        const botZ = topZ + 0.55;
        const topY = deckY + 0.02;
        const botY = terrainH(topX - 0.3, topZ + 0.5) + 0.05;
        for (const s of [-0.19, 0.19]) {
          addRod(house, topX + s, topY, topZ, botX + s, botY, botZ, 0.028, '#d9c9a8', false);
        }
        const rungs = 10;
        for (let i = 1; i <= rungs; i++) {
          const t = i / (rungs + 0.5);
          const rx = topX + (botX - topX) * t;
          const ry = topY + (botY - topY) * t;
          const rz = topZ + (botZ - topZ) * t;
          addBox(house, 0.5, 0.045, 0.085, rx, ry, rz, i % 2 === 0 ? '#b98a55' : '#a97747', { cast: false });
        }
      }

      {
        const lx = -0.12;
        const lz = CD / 2 + 0.16;
        const ly = 1.32;
        addBox(house, 0.03, 0.22, 0.03, lx, ly + 0.16, lz, '#4a4238', { cast: false });
        addBox(house, 0.16, 0.04, 0.16, lx, ly + 0.05, lz, '#4a4238', { cast: false });
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.11), lanternMat);
        glass.position.set(lx, ly - 0.07, lz);
        house.add(glass);
        addBox(house, 0.13, 0.03, 0.13, lx, ly - 0.17, lz, '#4a4238', { cast: false });
        const pl = new THREE.PointLight('#ffb050', 0.6, 5.5, 1.7);
        pl.position.set(lx - 0.5, ly - 0.1, lz + 0.4);
        house.add(pl);
        lanternLights.push(pl);
      }
    }

    // -----------------------------------------------------------------------
    // 7. Hanging lanterns from branches
    // -----------------------------------------------------------------------
    const addHangLantern = (hx: number, hy: number, hz: number, drop: number) => {
      addRod(tree, hx, hy, hz, hx, hy - drop, hz, 0.014, '#4a4238', false);
      const ly = hy - drop - 0.1;
      addBox(tree, 0.22, 0.05, 0.22, hx, ly + 0.15, hz, '#4a4238', { cast: false });
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.16), lanternMat);
      glass.position.set(hx, ly, hz);
      tree.add(glass);
      addBox(tree, 0.18, 0.035, 0.18, hx, ly - 0.15, hz, '#4a4238', { cast: false });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addBox(tree, 0.026, 0.28, 0.026, hx + sx * 0.085, ly, hz + sz * 0.085, '#3c362e', { cast: false });
      }
      const pl = new THREE.PointLight('#ffb050', 0.55, 6, 1.7);
      pl.position.set(hx, ly, hz);
      tree.add(pl);
      lanternLights.push(pl);
      addSprite(hx * TS, ly * TS, hz * TS, 1.15, 0.45);
    };
    addHangLantern(-2.15, 7.45, 0.85, 0.7);
    addHangLantern(2.25, 7.55, 0.75, 0.66);

    // -----------------------------------------------------------------------
    // 8. Swing hanging from the right branch
    // -----------------------------------------------------------------------
    const swing = new THREE.Group();
    swing.position.set(2.18, 5.12, 0.52);
    tree.add(swing);
    {
      const ropeLen = 1.85;
      const seatW = 0.82;
      for (const sx of [-seatW / 2 + 0.04, seatW / 2 - 0.04]) {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, ropeLen, 5), mat('#d9c9a8', 0.85));
        rope.position.set(sx, -ropeLen / 2, 0);
        rope.castShadow = true;
        swing.add(rope);
      }
      addBox(swing, seatW, 0.06, 0.24, 0, -ropeLen, 0, '#b98a55', { rough: 0.88 });
      addBox(swing, seatW - 0.06, 0.035, 0.2, 0, -ropeLen - 0.045, 0, '#a97747', { cast: false });
    }

    // -----------------------------------------------------------------------
    // 9. Ferns, grass tufts, toadstools
    // -----------------------------------------------------------------------
    const addFern = (x: number, z: number, s: number, seed: number) => {
      const y0 = terrainH(x, z);
      const g = new THREE.Group();
      g.position.set(x, y0 + 0.02, z);
      g.rotation.y = seed * 1.9;
      g.scale.setScalar(s);
      root.add(g);
      const fronds = 7;
      const pos: number[] = [];
      const col: number[] = [];
      for (let f = 0; f < fronds; f++) {
        const ang = (f / fronds) * Math.PI * 2 + seed * 0.7;
        const len = 0.62 + 0.2 * hash2D(f * 2.3, seed);
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);
        const px = -dz;
        const pz = dx;
        const segs = 4;
        let prevL: number[] = [0, 0.02, 0];
        let prevR: number[] = [0, 0.02, 0];
        for (let i = 1; i <= segs; i++) {
          const t = i / segs;
          const reach = len * t;
          const lift = 0.34 * Math.sin(t * Math.PI * 0.72) * (1.05 - t * 0.35);
          const halfW = 0.085 * Math.sin(Math.min(1, t * 1.25) * Math.PI) + 0.012;
          const cx = dx * reach;
          const cz = dz * reach;
          const cy = lift;
          const L = [cx + px * halfW, cy, cz + pz * halfW];
          const R = [cx - px * halfW, cy, cz - pz * halfW];
          const c = varyColor(mixC(C.fern, C.fernLight, t * 0.75), 0.09, hash2D(f * 1.7 + i, seed));
          pushTri(pos, col, prevL, prevR, R, c);
          pushTri(pos, col, prevL, R, L, c);
          prevL = L;
          prevR = R;
        }
      }
      const mesh = new THREE.Mesh(finishGeo(pos, col), vcMatDS);
      mesh.castShadow = true;
      g.add(mesh);
    };
    const addGrassTuft = (x: number, z: number, s: number, seed: number) => {
      const y0 = terrainH(x, z);
      const pos: number[] = [];
      const col: number[] = [];
      const blades = 5;
      for (let b = 0; b < blades; b++) {
        const ang = seed * 2.1 + b * 1.35;
        const lean = 0.08 + 0.1 * hash2D(b * 1.7, seed);
        const h = (0.22 + 0.16 * hash2D(b * 2.9, seed + 1)) * s;
        const bx = x + Math.cos(ang) * 0.05;
        const bz = z + Math.sin(ang) * 0.05;
        const tx = x + Math.cos(ang) * (0.1 + lean);
        const tz = z + Math.sin(ang) * (0.1 + lean);
        const px = -Math.sin(ang) * 0.035 * s;
        const pz = Math.cos(ang) * 0.035 * s;
        const c = varyColor(mixC(C.grassDark, C.grassLight, 0.3 + 0.6 * hash2D(b * 1.1, seed)), 0.08, hash2D(b, seed));
        pushTri(pos, col, [bx - px, y0, bz - pz], [bx + px, y0, bz + pz], [tx, y0 + h, tz], c);
      }
      const mesh = new THREE.Mesh(finishGeo(pos, col), vcMatDS);
      root.add(mesh);
    };
    const addToadstool = (x: number, z: number, s: number) => {
      const y0 = terrainH(x, z);
      const g = new THREE.Group();
      g.position.set(x, y0, z);
      g.scale.setScalar(s);
      root.add(g);
      addCyl(g, 0.055, 0.075, 0.26, 6, 0, 0.13, 0, '#efe2c4', { rough: 0.85 });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat('#d93b2e', 0.7));
      cap.position.set(0, 0.24, 0);
      cap.scale.set(1, 0.72, 1);
      cap.castShadow = true;
      g.add(cap);
      const dots: Array<[number, number, number]> = [
        [0.1, 0.3, 0.1], [-0.12, 0.29, 0.06], [0.02, 0.33, -0.11], [-0.05, 0.28, 0.14], [0.14, 0.27, -0.06],
      ];
      for (const [dx, dy, dz] of dots) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.032, 5, 4), mat('#f4efe2', 0.8));
        d.position.set(dx, dy, dz);
        g.add(d);
      }
    };

    const ferns: Array<[number, number, number]> = [
      [-3.35, 1.75, 1.15], [-2.35, 2.75, 0.95], [2.55, 1.45, 1.05], [3.45, 0.55, 1.15],
      [2.95, 2.55, 0.85], [-1.65, 0.1, 0.8], [1.35, 3.0, 0.7], [-0.55, -1.75, 0.95],
      [1.95, -1.45, 0.85], [-3.9, -0.4, 0.9], [0.15, 4.1, 0.65], [-2.9, 3.3, 0.7],
    ];
    for (let i = 0; i < ferns.length; i++) addFern(ferns[i][0], ferns[i][1], ferns[i][2] * 1.18, i + 1);

    const tufts: Array<[number, number, number]> = [
      [-2.9, 2.2, 1.0], [-1.9, 1.55, 0.9], [-1.2, 2.35, 1.0], [-0.2, 0.9, 0.9], [0.45, 0.35, 1.0],
      [1.25, 0.55, 0.9], [2.15, 0.35, 1.05], [3.0, 1.9, 0.9], [2.3, 2.95, 1.0], [1.45, 2.25, 0.85],
      [-0.45, 2.85, 0.95], [-2.15, 0.95, 0.8], [0.75, 3.55, 0.9], [2.05, 3.9, 0.85], [-3.5, 0.9, 0.95],
      [3.6, 1.9, 0.8], [-1.35, -0.9, 0.9], [1.55, -0.75, 0.95], [-2.55, -0.35, 0.85], [2.6, -0.5, 0.9],
      [-3.2, 2.65, 0.8], [1.0, 1.6, 0.8], [-0.7, 3.55, 0.85], [0.1, 1.15, 0.8], [-4.2, 0.35, 0.85],
      [2.9, 0.15, 0.8], [-1.9, 3.5, 0.8], [0.65, -1.35, 0.9], [1.85, -2.05, 0.8], [-1.15, 3.55, 0.8],
    ];
    for (let i = 0; i < tufts.length; i++) addGrassTuft(tufts[i][0], tufts[i][1], tufts[i][2], i * 1.37 + 0.4);

    addToadstool(-3.05, 2.15, 1.4);
    addToadstool(-2.72, 2.42, 0.82);
    addToadstool(2.62, 1.0, 1.25);
    addToadstool(2.95, 0.82, 0.78);
    addToadstool(2.35, 2.72, 0.88);
    addToadstool(-1.85, 2.95, 0.68);

    {
      const sh = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 17),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.8 }),
      );
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(0.2, Y_BOT - 0.08, 0.3);
      root.add(sh);
    }

    // fireflies (night)
    const fireflies: THREE.Sprite[] = [];
    for (let i = 0; i < 12; i++) {
      const sp = addSprite((rng() - 0.5) * 9, 1.2 + rng() * 6.5, (rng() - 0.5) * 8, 0.22, 0);
      (sp.material as THREE.SpriteMaterial).color.set('#d9f27a');
      sp.visible = false;
      fireflies.push(sp);
    }
    const fireflySeed = fireflies.map(() => [rng() * Math.PI * 2, 0.6 + rng() * 0.8, rng() * 3]);

    // -----------------------------------------------------------------------
    // 10. Rain + animation
    // -----------------------------------------------------------------------
    const rainCount = 240;
    const rainPos = new Float32Array(rainCount * 6);
    const rainSeeds = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      rainSeeds[i * 4] = (rng() - 0.5) * 14;
      rainSeeds[i * 4 + 1] = rng() * 12.5;
      rainSeeds[i * 4 + 2] = (rng() - 0.5) * 12;
      rainSeeds[i * 4 + 3] = 7.8 + rng() * 3.2;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: '#b8d7f5', transparent: true, opacity: 0, depthWrite: false });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    scene.add(rainLines);

    const bgTarget = new THREE.Color('#e9edf4');
    const bgCurr = new THREE.Color('#e9edf4');
    let simTime = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      const { playing: isPlaying, speed: curSpeed, skyMode: curSky, weather: curWeather, stageTheme: curStage } = propsRef.current;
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

      bgTarget.set(isDark ? (isNight ? '#060a14' : '#0f172a') : isNight ? '#141e33' : isRain ? '#c4d0dc' : '#e9edf4');
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgCurr);

      sunLight.intensity += ((isNight ? 0.42 : isRain ? 1.0 : 1.78) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.3 : isRain ? 0.55 : 0.66) - hemiLight.intensity) * 0.06;
      glowMat.emissiveIntensity += ((isNight ? 2.3 : isRain ? 1.2 : 0.75) - glowMat.emissiveIntensity) * 0.08;
      lanternMat.emissiveIntensity += ((isNight ? 2.5 : isRain ? 1.3 : 0.9) - lanternMat.emissiveIntensity) * 0.08;
      for (let i = 0; i < lanternLights.length; i++) {
        const flick = 1 + Math.sin(simTime * 7 + i * 2.1) * 0.06;
        lanternLights[i].intensity += ((isNight ? 2.4 : isRain ? 1.0 : 0.55) * flick - lanternLights[i].intensity) * 0.08;
      }

      swing.rotation.x = Math.sin(simTime * 1.15) * 0.13;
      swing.rotation.z = Math.sin(simTime * 0.8 + 1.0) * 0.05;

      const showF = isNight || isDark;
      for (let i = 0; i < fireflies.length; i++) {
        const f = fireflies[i];
        f.visible = showF;
        if (showF) {
          const [ph, sp, rad] = fireflySeed[i];
          const tx = Math.sin(simTime * 0.5 * sp + ph) * rad + (i % 4 - 1.5) * 1.3;
          const ty = 1.6 + ((i * 0.7) % 5.5) + Math.sin(simTime * 0.9 * sp + ph * 2) * 0.4;
          const tz = Math.cos(simTime * 0.4 * sp + ph) * rad * 0.7;
          f.position.set(tx, ty, tz);
          (f.material as THREE.SpriteMaterial).opacity = 0.35 + 0.4 * Math.abs(Math.sin(simTime * 1.7 * sp + ph));
        }
      }

      rainLines.visible = isRain || rainMat.opacity > 0.01;
      rainMat.opacity += ((isRain ? 0.5 : 0) - rainMat.opacity) * 0.08;
      if (rainLines.visible) {
        const rA = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          const rx = rainSeeds[i * 4];
          const by = rainSeeds[i * 4 + 1];
          const rz = rainSeeds[i * 4 + 2];
          const sp = rainSeeds[i * 4 + 3];
          const y = (((by - simTime * sp) % 12.5) + 12.5) % 12.5 - 2.5;
          const idx = i * 6;
          rA.array[idx] = rx;
          rA.array[idx + 1] = y;
          rA.array[idx + 2] = rz;
          rA.array[idx + 3] = rx - 0.14;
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
      shadowTex.dispose();
      glowTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
        if (obj instanceof THREE.Sprite) obj.material.dispose();
      });
      matCache.forEach((m) => m.dispose());
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  if (webglError) {
    return (
      <div className={`flex h-full w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-6 text-center text-sm text-slate-600 ${className}`}>
        <p>{webglError}</p>
      </div>
    );
  }
  return <div ref={containerRef} className={`relative h-full w-full overflow-hidden select-none ${className}`} aria-label="Interactive low-poly Treehouse Forest Hideout diorama" />;
}

export default TreehouseHideout;
