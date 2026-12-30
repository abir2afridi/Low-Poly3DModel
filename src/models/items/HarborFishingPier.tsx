import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface HarborFishingPierProps {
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
  c.offsetHSL((seed - 0.5) * 0.01, (seed - 0.5) * amount * 0.3, (seed - 0.5) * amount);
  return c;
}

function mixC(a: THREE.Color, b: THREE.Color, t: number): THREE.Color {
  return a.clone().lerp(b, clamp01(t));
}

// ---------------------------------------------------------------------------
// World layout
// ---------------------------------------------------------------------------
const SLAB_X0 = -5.55;
const SLAB_X1 = 5.3;
const SLAB_Z0 = -3.5;
const SLAB_Z1 = 3.7;
const CHAMFER = 1.15;
const WATER_Y = 0.0;
const SLAB_BOT = -1.12;
const DECK_Y = 0.62;
const QUAY_Z = 0.22;
const QUAY_X0 = -3.95;
const QUAY_X1 = 3.85;

const C = {
  waterLight: new THREE.Color('#8fd8de'),
  waterMid: new THREE.Color('#46a8ba'),
  waterDeep: new THREE.Color('#227a90'),
  waterEdge: new THREE.Color('#b8ecec'),
  waterSideTop: new THREE.Color('#3f9cb0'),
  waterSideBot: new THREE.Color('#155a6e'),
  seabed: new THREE.Color('#124e60'),
  woodLight: new THREE.Color('#c79a6b'),
  woodMid: new THREE.Color('#b0824f'),
  woodDark: new THREE.Color('#7c5634'),
  woodDeep: new THREE.Color('#5c3f27'),
  stoneLight: new THREE.Color('#b4bac0'),
  stoneMid: new THREE.Color('#98a0a7'),
  stoneDark: new THREE.Color('#7d858d'),
  sand: new THREE.Color('#d8c49c'),
  sandDark: new THREE.Color('#b8a07a'),
  rock: new THREE.Color('#9a9c9e'),
  rockDark: new THREE.Color('#7f8285'),
  trim: new THREE.Color('#f1ede4'),
  glow: new THREE.Color('#ffd98a'),
  fish: new THREE.Color('#5d88b4'),
  net: new THREE.Color('#6d9c8b'),
  brick: new THREE.Color('#a85a44'),
};

function chamferOutline(c: number) {
  // clockwise polygon of the chamfered slab in (x,z)
  return [
    [SLAB_X0 + c, SLAB_Z0],
    [SLAB_X1 - c, SLAB_Z0],
    [SLAB_X1, SLAB_Z0 + c],
    [SLAB_X1, SLAB_Z1 - c],
    [SLAB_X1 - c, SLAB_Z1],
    [SLAB_X0 + c, SLAB_Z1],
    [SLAB_X0, SLAB_Z1 - c],
    [SLAB_X0, SLAB_Z0 + c],
  ];
}

function insideOutline(x: number, z: number, poly: number[][], margin = 0) {
  // convex clockwise polygon test
  for (let i = 0; i < poly.length; i++) {
    const [x0, z0] = poly[i];
    const [x1, z1] = poly[(i + 1) % poly.length];
    // for clockwise in (x,z) with z-down screen convention: inside = right side
    const cr = (x1 - x0) * (z - z0) - (z1 - z0) * (x - x0);
    if (cr > margin) return false;
  }
  return true;
}

function clampToOutline(x: number, z: number, poly: number[][]): [number, number] {
  if (insideOutline(x, z, poly, 0)) return [x, z];
  // binary search scale toward center
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (insideOutline(x * mid, z * mid, poly, 0)) lo = mid;
    else hi = mid;
  }
  return [x * lo, z * lo];
}

function createShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  g.addColorStop(0, 'rgba(40, 56, 74, 0.5)');
  g.addColorStop(0.55, 'rgba(40, 56, 74, 0.25)');
  g.addColorStop(1, 'rgba(40, 56, 74, 0)');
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
  g.addColorStop(0, 'rgba(255, 226, 150, 0.9)');
  g.addColorStop(0.4, 'rgba(255, 170, 70, 0.35)');
  g.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function HarborFishingPier({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: HarborFishingPierProps) {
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
    scene.background = new THREE.Color('#e9edf3');
    scene.fog = new THREE.FogExp2('#e9edf3', 0.0035);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.32;
    roomEnv.dispose();

    const ELEV = (35 * Math.PI) / 180;
    const AZ = Math.PI / 4;
    const DIST = 52;
    const defaultTarget = new THREE.Vector3(0.0, 0.25, 0.25);
    const defaultCamPos = new THREE.Vector3(
      defaultTarget.x + DIST * Math.sin(AZ) * Math.cos(ELEV),
      defaultTarget.y + DIST * Math.sin(ELEV),
      defaultTarget.z + DIST * Math.cos(AZ) * Math.cos(ELEV),
    );
    const camera = new THREE.PerspectiveCamera(16, width / height, 0.5, 260);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 14;
    controls.maxDistance = 120;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const cancelReset = () => {
      resetGoalRef.current = 0;
    };
    controls.addEventListener('start', cancelReset);

    const hemiLight = new THREE.HemisphereLight('#e8f2ff', '#7a94a0', 0.72);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight('#fff1dc', 1.95);
    sunLight.position.set(10, 22, 13);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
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
    fillLight.position.set(-12, 9, -8);
    scene.add(fillLight);

    // -----------------------------------------------------------------------
    // Materials & helpers
    // -----------------------------------------------------------------------
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    const vcMatDS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true, side: THREE.DoubleSide });
    const waterTopMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.16,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
      flatShading: true,
    });
    const waterSideMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.22,
      metalness: 0.05,
      transparent: true,
      opacity: 0.86,
      flatShading: true,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#ffe0a0',
      emissive: '#ffb244',
      emissiveIntensity: 0.55,
      roughness: 0.4,
      flatShading: true,
    });
    const lampMat = new THREE.MeshStandardMaterial({
      color: '#ffd98a',
      emissive: '#ffb244',
      emissiveIntensity: 0.7,
      roughness: 0.4,
      flatShading: true,
    });

    const matCache = new Map<string, THREE.MeshStandardMaterial>();
    const mat = (hex: string, rough = 0.85) => {
      const key = `${hex}|${rough}`;
      let m = matCache.get(key);
      if (!m) {
        m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, flatShading: true });
        matCache.set(key, m);
      }
      return m;
    };

    const rng = createRng(51407);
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
        typeof color === 'string'
          ? mat(color, o.rough ?? 0.85)
          : new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.85, flatShading: true }),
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
          ? mat(color, o.rough ?? 0.85)
          : new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.85, flatShading: true }),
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
    const pushQuad = (pos: number[], col: number[], a: number[], b: number[], c: number[], d: number[], color: THREE.Color) => {
      pushTri(pos, col, a, b, c, color);
      pushTri(pos, col, a, c, d, color);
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

    const shadowTex = createShadowTexture();
    const glowTex = createGlowTexture();
    const addSprite = (x: number, y: number, z: number, scale: number, opacity = 0.5) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: '#ffb050',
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
    // 1. Translucent faceted ocean slab
    // -----------------------------------------------------------------------
    const outline = chamferOutline(CHAMFER);
    {
      // side walls
      const pos: number[] = [];
      const col: number[] = [];
      const rows = [
        { y: WATER_Y, f: 1.0, c: C.waterSideTop },
        { y: -0.38, f: 1.0, c: mixC(C.waterSideTop, C.waterSideBot, 0.45) },
        { y: -0.78, f: 0.985, c: mixC(C.waterSideTop, C.waterSideBot, 0.8) },
        { y: SLAB_BOT, f: 0.94, c: C.waterSideBot },
      ];
      const SEG = 3;
      for (let e = 0; e < outline.length; e++) {
        const [x0, z0] = outline[e];
        const [x1, z1] = outline[(e + 1) % outline.length];
        for (let s = 0; s < SEG; s++) {
          const t0 = s / SEG;
          const t1 = (s + 1) / SEG;
          const ax = x0 + (x1 - x0) * t0;
          const az = z0 + (z1 - z0) * t0;
          const bx = x0 + (x1 - x0) * t1;
          const bz = z0 + (z1 - z0) * t1;
          for (let r = 0; r < rows.length - 1; r++) {
            const r0 = rows[r];
            const r1 = rows[r + 1];
            const j = hash2D(e * 3.1 + s * 1.7, r * 2.3);
            const c0 = varyColor(r0.c, 0.07, j);
            const c1 = varyColor(r1.c, 0.07, hash2D(e * 2.3 + s * 1.1, r * 1.7 + 4));
            const A = [ax * r0.f, r0.y, az * r0.f];
            const B = [bx * r0.f, r0.y, bz * r0.f];
            const Cc = [bx * r1.f, r1.y, bz * r1.f];
            const D = [ax * r1.f, r1.y, az * r1.f];
            pushTri(pos, col, A, B, Cc, c0);
            pushTri(pos, col, A, Cc, D, c1);
          }
        }
      }
      const mesh = new THREE.Mesh(finishGeo(pos, col), waterSideMat);
      root.add(mesh);

      // seabed plate visible through the translucent water
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(SLAB_X1 - SLAB_X0 - 0.6, 0.05, SLAB_Z1 - SLAB_Z0 - 0.6),
        new THREE.MeshStandardMaterial({ color: '#1d6b80', roughness: 0.95, flatShading: true }),
      );
      bed.position.set(0, SLAB_BOT + 0.16, 0);
      root.add(bed);
      // submerged dark patches / rocks
      const subRocks: Array<[number, number, number, number]> = [
        [1.9, 2.5, 0.75, 0.55], [3.6, 2.2, 0.6, 0.9], [0.4, 3.1, 0.55, 0.3],
        [2.9, 1.0, 0.5, 1.4], [4.4, 0.2, 0.55, 0.7], [-1.6, 2.6, 0.5, 0.2],
      ];
      for (const [x, z, r, ry] of subRocks) {
        const m = addRock(root, r, x, SLAB_BOT + 0.42, z, '#1d6a7e', 1.2, 0.5, 1.0, ry);
        m.castShadow = false;
      }
    }

    // animated water top (grid clamped to the chamfer outline)
    const WGX = 26;
    const WGZ = 18;
    const waterPos: number[] = [];
    const waterCol: number[] = [];
    const wGrid: number[][][] = [];
    for (let iz = 0; iz <= WGZ; iz++) {
      const row: number[][] = [];
      for (let ix = 0; ix <= WGX; ix++) {
        const fx = SLAB_X0 + ((SLAB_X1 - SLAB_X0) * ix) / WGX;
        const fz = SLAB_Z0 + ((SLAB_Z1 - SLAB_Z0) * iz) / WGZ;
        const [cx, cz] = clampToOutline(fx, fz, outline);
        row.push([cx, WATER_Y, cz, fx, fz]);
      }
      wGrid.push(row);
    }
    const waterColorAt = (x: number, z: number): THREE.Color => {
      const n1 = hash2D(Math.floor(x * 1.3) + 3.1, Math.floor(z * 1.3) - 1.7);
      const n2 = hash2D(Math.floor(x * 0.62) - 2.2, Math.floor(z * 0.62) + 5.4);
      const deepPatch = smoothstep(0.45, 0.8, n2);
      let c = mixC(C.waterMid, C.waterLight, 0.25 + n1 * 0.5);
      c = mixC(c, C.waterDeep, deepPatch * 0.4);
      // shallow / foamy rim near shore & edges
      const edge =
        Math.max(
          smoothstep(SLAB_X1 - 0.9, SLAB_X1, x),
          smoothstep(SLAB_Z1 - 0.9, SLAB_Z1, z),
          smoothstep(SLAB_Z0 + 0.9, SLAB_Z0, z),
          smoothstep(SLAB_X0 + 1.1, SLAB_X0, x),
        ) * 0.45;
      const shore = (1 - smoothstep(0.25, 1.6, Math.hypot((x + 4.55) / 1.5, (z - 0.3) / 1.1))) * 0.8;
      c = mixC(c, C.waterEdge, clamp01(edge + shore));
      return varyColor(c, 0.06, hash2D(x * 4.7, z * 4.7));
    };
    for (let iz = 0; iz < WGZ; iz++) {
      for (let ix = 0; ix < WGX; ix++) {
        const A = wGrid[iz][ix];
        const B = wGrid[iz][ix + 1];
        const Cc = wGrid[iz + 1][ix + 1];
        const D = wGrid[iz + 1][ix];
        pushQuadUp(waterPos, waterCol, A, B, Cc, D, waterColorAt((A[3] + Cc[3]) / 2, (A[4] + Cc[4]) / 2));
      }
    }
    const waterTopGeo = finishGeo(waterPos, waterCol);
    const waterTop = new THREE.Mesh(waterTopGeo, waterTopMat);
    waterTop.receiveShadow = true;
    root.add(waterTop);
    const wAttr = waterTopGeo.attributes.position as THREE.BufferAttribute;
    const wBase = new Float32Array(wAttr.count);
    for (let i = 0; i < wAttr.count; i++) wBase[i] = wAttr.getY(i);

    // -----------------------------------------------------------------------
    // 2. Sandy/rocky shore at the left corner + stone quay wall + plank deck
    // -----------------------------------------------------------------------
    {
      // sandy shore heightfield patch
      const pos: number[] = [];
      const col: number[] = [];
      const SX = 12;
      const SZ = 10;
      const grid: number[][] = [];
      for (let iz = 0; iz <= SZ; iz++) {
        for (let ix = 0; ix <= SX; ix++) {
          const x = -5.5 + (1.5 * ix) / SX;
          const z = -2.2 + (3.1 * iz) / SZ;
          const [cx, cz] = clampToOutline(x, z, outline);
          // slope down toward the water (front-right)
          const edgeFade = 1 - smoothstep(0.3, 1.25, Math.hypot((cx + 4.75) / 1.0, (cz - 0.25) / 1.45));
          const h = -0.55 + 0.62 * edgeFade + 0.05 * Math.sin(cx * 3.1) * Math.cos(cz * 2.7) * edgeFade;
          grid.push([cx, Math.max(-0.55, h), cz]);
        }
      }
      const idx = (ix: number, iz: number) => grid[iz * (SX + 1) + ix];
      for (let iz = 0; iz < SZ; iz++) {
        for (let ix = 0; ix < SX; ix++) {
          const A = idx(ix, iz);
          const B = idx(ix + 1, iz);
          const Cc = idx(ix + 1, iz + 1);
          const D = idx(ix, iz + 1);
          const j = hash2D(ix * 2.3 + 1.1, iz * 1.9 + 0.4);
          const hAvg = (A[1] + Cc[1]) / 2;
          const sand = mixC(C.sandDark, C.sand, clamp01((hAvg + 0.55) / 0.6));
          const c = varyColor(sand, 0.07, j);
          pushTriUp(pos, col, A, B, Cc, c);
          pushTriUp(pos, col, A, Cc, D, varyColor(sand, 0.07, hash2D(ix * 1.7, iz * 2.9)));
        }
      }
      const mesh = new THREE.Mesh(finishGeo(pos, col), vcMatDS);
      mesh.receiveShadow = true;
      root.add(mesh);
      // shore boulders
      const rocks: Array<[number, number, number, string]> = [
        [-5.0, -1.6, 0.3, '#9c9e9f'], [-4.5, -1.35, 0.24, '#8f9294'], [-4.95, -0.7, 0.26, '#a3a5a6'],
        [-4.8, -1.95, 0.26, '#909394'], [-4.35, -0.5, 0.22, '#a8aaab'], [-4.85, 0.1, 0.24, '#8e9193'],
        [-4.2, 0.35, 0.16, '#a5a7a8'],
      ];
      for (let i = 0; i < rocks.length; i++) {
        const [x, z, r, c] = rocks[i];
        addRock(root, r, x, -0.35 + r * 0.25, z, c, 1.1, 0.8, 1.0, i * 1.3);
      }
    }

    {
      // stone quay wall: front face at z = QUAY_Z, from x QUAY_X0..QUAY_X1
      const pos: number[] = [];
      const col: number[] = [];
      const y0 = -0.75;
      const y1 = DECK_Y - 0.12;
      const courses = 3;
      const blockW = 0.62;
      for (let ci = 0; ci < courses; ci++) {
        const ya = y0 + ((y1 - y0) * ci) / courses;
        const yb = y0 + ((y1 - y0) * (ci + 1)) / courses;
        let x = QUAY_X0 + (ci % 2) * 0.31;
        const xStart = x;
        while (x < QUAY_X1 - 0.05) {
          const w = Math.min(blockW, QUAY_X1 - x);
          const j = hash2D(x * 2.7 + ci * 1.3, ci * 2.1);
          const base = j > 0.72 ? C.stoneLight : j > 0.36 ? C.stoneMid : C.stoneDark;
          const c = varyColor(base, 0.09, hash2D(x * 1.9, ci * 3.7));
          const zf = QUAY_Z + 0.04;
          const xa = x + 0.02;
          const xb = x + w - 0.02;
          const A = [xa, yb, zf];
          const B = [xb, yb, zf];
          const Cc = [xb, ya, zf];
          const D = [xa, ya, zf];
          pushQuad(pos, col, A, B, Cc, D, c);
          // slight top bevel highlight
          pushQuad(pos, col, [xa, yb, zf - 0.02], [xb, yb, zf - 0.02], [xb, yb, zf], [xa, yb, zf], varyColor(mixC(c, C.trim, 0.25), 0.05, j));
          x += w;
          if (x >= QUAY_X1 - 0.05) break;
          // side face of end block at right end
          if (xStart + 0.31 >= QUAY_X1) break;
        }
        // right end cap of wall
        const jc = hash2D(ci * 3.3, 7.1);
        const cEnd = varyColor(C.stoneMid, 0.08, jc);
        pushQuad(pos, col, [QUAY_X1, yb, QUAY_Z + 0.04], [QUAY_X1, yb, QUAY_Z - 1.1], [QUAY_X1, ya, QUAY_Z - 1.1], [QUAY_X1, ya, QUAY_Z + 0.04], cEnd);
      }
      const wall = new THREE.Mesh(finishGeo(pos, col), vcMatDS);
      wall.castShadow = true;
      wall.receiveShadow = true;
      root.add(wall);
      // quay top slab (stone, mostly hidden by deck)
      addBox(root, QUAY_X1 - QUAY_X0, 0.5, 2.6, (QUAY_X0 + QUAY_X1) / 2, DECK_Y - 0.36, QUAY_Z - 1.3, '#8b9299', { rough: 0.92 });
    }

    // plank deck helper: strips of alternating wood with jitter
    const addPlankDeck = (
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      y: number,
      alongX: boolean,
      thick = 0.09,
      castSh = true,
    ) => {
      const pos: number[] = [];
      const col: number[] = [];
      const span = alongX ? x1 - x0 : z1 - z0;
      const plankW = 0.3;
      const n = Math.max(1, Math.round(span / plankW));
      for (let i = 0; i < n; i++) {
        const t0 = i / n;
        const t1 = (i + 1) / n;
        const j = hash2D(i * 3.7 + x0 * 2.1, z0 * 2.3 + 1.7);
        const base = j > 0.66 ? C.woodLight : j > 0.33 ? C.woodMid : mixC(C.woodMid, C.woodDark, 0.4);
        const c = varyColor(base, 0.09, hash2D(i * 1.3, 2.9));
        let A: number[];
        let B: number[];
        let Cc: number[];
        let D: number[];
        if (alongX) {
          const xa = x0 + span * t0 + 0.012;
          const xb = x0 + span * t1 - 0.012;
          A = [xa, y, z0];
          B = [xb, y, z0];
          Cc = [xb, y, z1];
          D = [xa, y, z1];
        } else {
          const za = z0 + span * t0 + 0.012;
          const zb = z0 + span * t1 - 0.012;
          A = [x0, y, za];
          B = [x1, y, za];
          Cc = [x1, y, zb];
          D = [x0, y, zb];
        }
        pushQuadUp(pos, col, A, B, Cc, D, c);
      }
      const geo = finishGeo(pos, col);
      const mesh = new THREE.Mesh(geo, vcMatDS);
      mesh.castShadow = castSh;
      mesh.receiveShadow = true;
      root.add(mesh);
      // under-slab
      const uw = x1 - x0;
      const ud = z1 - z0;
      addBox(root, uw, thick, ud, (x0 + x1) / 2, y - thick / 2 - 0.004, (z0 + z1) / 2, '#6b4a2e', { cast: castSh });
      return mesh;
    };

    // main quay deck (front strip + full platform)
    addPlankDeck(QUAY_X0 - 0.05, QUAY_X1 + 0.12, QUAY_Z - 0.95, QUAY_Z + 0.16, DECK_Y, false);
    addPlankDeck(QUAY_X0 - 0.05, QUAY_X1 + 0.12, -3.35, QUAY_Z - 0.95, DECK_Y, true, 0.09, false);

    // -----------------------------------------------------------------------
    // 3. Three clapboard fisherman shacks (ridge along X, gable ends +-X)
    // -----------------------------------------------------------------------
    const makeShack = (
      cx: number,
      cz: number,
      wallHex: string,
      roofHex: string,
      opts: { w?: number; d?: number; h?: number; doorX?: number; winX?: number; gableWin?: boolean; roofTone?: string },
    ) => {
      const w = opts.w ?? 2.02;
      const d = opts.d ?? 1.82;
      const h = opts.h ?? 1.32;
      const baseY = DECK_Y;
      const g = new THREE.Group();
      g.position.set(cx, baseY, cz);
      root.add(g);
      const wallC = new THREE.Color(wallHex);
      const roofC = new THREE.Color(roofHex);
      const roofDark = new THREE.Color(opts.roofTone ?? '#000000');

      // clapboard walls: front (+Z) and back (-Z) and gables (+-X) as thin stacked boards
      const boards = 7;
      for (let b = 0; b < boards; b++) {
        const y = 0.07 + ((h - 0.14) * b) / boards;
        const bh = (h - 0.14) / boards - 0.02;
        const j = hash2D(b * 1.9, cx * 2.3);
        const c = varyColor(wallC, 0.06, j);
        addBox(g, w + 0.05, bh, d + 0.05, 0, y + bh / 2, 0, c, { cast: b === boards - 1 });
      }
      // corner trims
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(g, 0.09, h, 0.09, sx * (w / 2 + 0.02), h / 2, sz * (d / 2 + 0.02), '#f1ede4', { cast: false });
        }
      }
      // gable triangles on +-X ends
      const ridgeH = 0.72;
      const pos: number[] = [];
      const col: number[] = [];
      for (const sx of [-1, 1]) {
        const xg = sx * (w / 2 + 0.028);
        const A = [xg, h, -d / 2 - 0.025];
        const B = [xg, h, d / 2 + 0.025];
        const T = [xg, h + ridgeH, 0];
        const c = varyColor(wallC, 0.05, sx > 0 ? 0.4 : 0.7);
        pushTri(pos, col, A, B, T, c);
      }
      g.add(new THREE.Mesh(finishGeo(pos, col), vcMatDS));

      // roof slabs (two slopes, overhanging)
      const slopeLen = Math.hypot(d / 2 + 0.24, ridgeH);
      const slopeAng = Math.atan2(ridgeH, d / 2 + 0.24);
      const roofW = w + 0.42;
      for (const sz of [-1, 1]) {
        const slab = addBox(g, roofW, 0.1, slopeLen + 0.08, 0, h + ridgeH / 2 + 0.06, sz * (d / 4 + 0.11), roofC, { rx: sz * slopeAng, rough: 0.8 });
        slab.castShadow = true;
        // tile rows (thin darker strips along slope)
        const rows = 5;
        for (let r = 0; r < rows; r++) {
          const t = (r + 0.5) / rows;
          const zz = sz * (0.08 + (d / 2 + 0.2) * t);
          const yy = h + ridgeH + 0.1 - ridgeH * t * 1.02;
          const strip = addBox(g, roofW - 0.06, 0.028, 0.05, 0, yy + 0.055, zz, varyColor(roofC, 0.09, hash2D(r * 2.1, sz * 1.7)), {
            rx: sz * slopeAng,
            cast: false,
            rough: 0.82,
          });
          strip.receiveShadow = true;
        }
      }
      // ridge cap
      addBox(g, roofW + 0.04, 0.09, 0.16, 0, h + ridgeH + 0.13, 0, varyColor(roofC, 0.05, 0.2), { rough: 0.8 });
      // white bargeboards on gable edges
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(g, 0.07, 0.1, slopeLen + 0.05, sx * (roofW / 2 - 0.02), h + ridgeH / 2 + 0.1, sz * (d / 4 + 0.1), '#f1ede4', {
            rx: sz * slopeAng,
            cast: false,
          });
        }
      }

      // chimney
      const chimX = opts.winX !== undefined && opts.winX > 0 ? -w * 0.24 : w * 0.24;
      addBox(g, 0.3, 0.95, 0.3, chimX, h + ridgeH * 0.78, -d * 0.18, C.brick, { rough: 0.9 });
      addBox(g, 0.38, 0.09, 0.38, chimX, h + ridgeH * 0.78 + 0.5, -d * 0.18, '#8f8f90', { rough: 0.9 });
      addBox(g, 0.2, 0.08, 0.2, chimX, h + ridgeH * 0.78 + 0.58, -d * 0.18, '#5b5b5e', { rough: 0.9, cast: false });

      // door on front (+Z)
      const dx = opts.doorX ?? -w * 0.18;
      const dz = d / 2 + 0.045;
      addBox(g, 0.56, 1.04, 0.06, dx, 0.52, dz, '#f1ede4', { cast: false });
      addBox(g, 0.44, 0.94, 0.06, dx, 0.49, dz + 0.03, mixC(wallC, C.woodDark, 0.35), { cast: false });
      addBox(g, 0.05, 0.05, 0.05, dx + 0.15, 0.52, dz + 0.07, '#3c3c40', { cast: false });

      // window(s) on front (+Z)
      const addWindow = (parent: THREE.Object3D, wx: number, wy: number, wz: number, ww: number, wh: number, faceZ: boolean) => {
        const fr = addBox(parent, faceZ ? ww + 0.1 : 0.06, wh + 0.1, faceZ ? 0.06 : ww + 0.1, wx, wy, wz, '#f1ede4', { cast: false });
        fr.receiveShadow = false;
        const pane = new THREE.Mesh(
          new THREE.BoxGeometry(faceZ ? ww : 0.07, wh, faceZ ? 0.07 : ww),
          glowMat,
        );
        pane.position.set(wx, wy, wz + (faceZ ? 0.015 : 0));
        g.add(pane);
        // mullions
        if (faceZ) {
          addBox(parent, 0.035, wh, 0.035, wx, wy, wz + 0.045, '#f1ede4', { cast: false });
          addBox(parent, ww, 0.035, 0.035, wx, wy, wz + 0.045, '#f1ede4', { cast: false });
          addBox(parent, ww + 0.18, 0.06, 0.09, wx, wy - wh / 2 - 0.08, wz + 0.02, '#e6e0d4', { cast: false });
        } else {
          addBox(parent, 0.035, wh, 0.035, wx + 0.02, wy, wz, '#f1ede4', { cast: false });
          addBox(parent, 0.035, 0.035, ww, wx + 0.02, wy, wz, '#f1ede4', { cast: false });
          addBox(parent, 0.09, 0.06, ww + 0.18, wx + 0.02, wy - wh / 2 - 0.08, wz, '#e6e0d4', { cast: false });
        }
      };
      const winX = opts.winX ?? w * 0.22;
      addWindow(g, winX, 0.88, dz + 0.0, 0.44, 0.5, true);
      if (opts.gableWin !== false) {
        addWindow(g, -(w / 2 + 0.07), 0.86, 0.15, 0.34, 0.4, false);
      }
      // small attic window in gable
      const pane2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.22), glowMat);
      pane2.position.set(-(w / 2 + 0.06), h + ridgeH * 0.42, 0);
      g.add(pane2);
      addBox(g, 0.06, 0.3, 0.3, -(w / 2 + 0.04), h + ridgeH * 0.42, 0, '#f1ede4', { cast: false });
      return g;
    };

    makeShack(-2.62, -0.78, '#6f9fc4', '#c96a45', { doorX: 0.26, winX: -0.46 });
    makeShack(-0.02, -1.36, '#e0b24f', '#8a5a3a', { doorX: -0.32, winX: 0.36, roofTone: '#5e3f2a' });
    makeShack(2.42, -1.92, '#cf5a4c', '#3b4254', { doorX: 0.28, winX: -0.42 });

    // -----------------------------------------------------------------------
    // 4. Deck props: barrels, crates, lobster traps, rope coils
    // -----------------------------------------------------------------------
    const addBarrel = (x: number, z: number, s = 1) => {
      const y = DECK_Y;
      addCyl(root, 0.17 * s, 0.19 * s, 0.42 * s, 8, x, y + 0.21 * s, z, '#9a6f45', { rough: 0.88 });
      addCyl(root, 0.185 * s, 0.185 * s, 0.05 * s, 8, x, y + 0.34 * s, z, '#5c4028', { rough: 0.8, cast: false });
      addCyl(root, 0.19 * s, 0.19 * s, 0.05 * s, 8, x, y + 0.1 * s, z, '#5c4028', { rough: 0.8, cast: false });
    };
    const addCrate = (x: number, z: number, s = 1, ry = 0, baseY = DECK_Y) => {
      const g = new THREE.Group();
      g.position.set(x, baseY, z);
      g.rotation.y = ry;
      root.add(g);
      addBox(g, 0.46 * s, 0.34 * s, 0.42 * s, 0, 0.17 * s, 0, '#b0824f', { rough: 0.88 });
      for (const yy of [0.07, 0.17, 0.27]) {
        addBox(g, 0.48 * s, 0.035 * s, 0.44 * s, 0, yy * s, 0, '#8a6238', { cast: false });
      }
      for (const sx of [-1, 1]) addBox(g, 0.05 * s, 0.36 * s, 0.05 * s, sx * 0.22 * s, 0.17 * s, 0.2 * s, '#7c5634', { cast: false });
    };
    const addTrap = (x: number, z: number, ry = 0, baseY = DECK_Y) => {
      const g = new THREE.Group();
      g.position.set(x, baseY, z);
      g.rotation.y = ry;
      root.add(g);
      // slatted lobster trap
      addBox(g, 0.52, 0.3, 0.36, 0, 0.15, 0, '#a97747', { rough: 0.9 });
      for (const yy of [0.06, 0.15, 0.24]) {
        addBox(g, 0.54, 0.03, 0.38, 0, yy, 0, '#6b4a2e', { cast: false });
      }
      for (const sx of [-1, 1]) {
        addBox(g, 0.04, 0.32, 0.04, sx * 0.26, 0.16, 0.17, '#5c3f27', { cast: false });
        addBox(g, 0.04, 0.32, 0.04, sx * 0.26, 0.16, -0.17, '#5c3f27', { cast: false });
      }
      addBox(g, 0.12, 0.02, 0.14, 0.1, 0.31, 0, '#3c2c1c', { cast: false });
    };
    const addRopeCoil = (x: number, z: number, s = 1, baseY = DECK_Y) => {
      for (let i = 0; i < 2; i++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.15 * s - i * 0.03, 0.045 * s, 5, 10), mat('#c9a87a', 0.9));
        t.rotation.x = Math.PI / 2;
        t.position.set(x, baseY + 0.05 + i * 0.055, z);
        t.castShadow = true;
        root.add(t);
      }
    };

    // left of blue shack: rope coils + traps stack
    addRopeCoil(-4.0, -0.1, 1.1);
    addTrap(-3.55, 0.02, 0.25);
    addTrap(-3.5, -0.34, 0.2);
    addTrap(-3.53, 0.02, 0.25, DECK_Y + 0.3);
    // between blue & yellow: barrel + crate
    addBarrel(-1.18, 0.05, 1.0);
    addBarrel(-0.88, -0.22, 0.92);
    addCrate(-0.82, 0.12, 0.85, 0.3);
    // in front of yellow/red: crate stack + coil
    addCrate(1.42, -0.62, 0.9, -0.2);
    addCrate(1.46, -0.98, 0.8, 0.15);
    addRopeCoil(1.05, 0.02, 1.0);
    // right of red shack: crates near pier head
    addCrate(3.52, -1.15, 0.95, 0.4);
    addCrate(3.55, -1.52, 0.8, -0.25);
    addBarrel(3.4, -0.62, 0.95);
    // ladder leaning near yellow shack
    {
      const g = new THREE.Group();
      g.position.set(-0.35, DECK_Y, 0.28);
      g.rotation.z = 0.32;
      g.rotation.y = 0.1;
      for (const sx of [-0.16, 0.16]) addBox(g, 0.045, 1.25, 0.05, sx, 0.62, 0, '#8a6238', { cast: false });
      for (let i = 0; i < 5; i++) addBox(g, 0.34, 0.035, 0.045, 0, 0.16 + i * 0.24, 0, '#a97747', { cast: false });
      root.add(g);
    }

    // -----------------------------------------------------------------------
    // 5. L-shaped wooden pier on round pilings
    // -----------------------------------------------------------------------
    const addPiling = (x: number, z: number, topY = DECK_Y + 0.06, r = 0.095) => {
      addCyl(root, r, r * 1.08, 1.72, 7, x, topY - 0.86, z, '#7c5634', { rough: 0.9 });
      addCyl(root, r * 1.06, r * 1.06, 0.05, 7, x, topY + 0.02, z, '#c79a6b', { rough: 0.85, cast: false });
      addCyl(root, r * 1.12, r * 1.12, 0.09, 7, x, WATER_Y - 0.05, z, '#2a7f90', { rough: 0.7, cast: false });
    };

    // pier head platform (right side, in front of red shack)
    const HEAD_X0 = 2.55;
    const HEAD_X1 = 4.45;
    const HEAD_Z0 = 0.02;
    const HEAD_Z1 = 1.55;
    addPlankDeck(HEAD_X0, HEAD_X1, HEAD_Z0, HEAD_Z1, DECK_Y, true);
    // connector from deck to pier head
    addPlankDeck(QUAY_X1 - 0.05, HEAD_X0 + 0.02, 0.1, 1.3, DECK_Y, true, 0.09, false);
    // main walkway running +X from deck front extension to pier head
    addPlankDeck(0.62, HEAD_X0 + 0.05, 0.42, 1.14, DECK_Y, true, 0.09, true);
    // deck front extension (join walkway to deck)
    addPlankDeck(-0.05, 0.64, QUAY_Z - 0.05, 1.14, DECK_Y, true, 0.09, true);
    // lower-left branch running +Z from the extension
    addPlankDeck(-0.02, 0.74, 1.14, 2.95, DECK_Y, false, 0.09, true);
    // braces under walkways
    for (const bx of [1.2, 2.2, 2.95]) {
      addBox(root, 0.08, 0.08, 0.86, bx, DECK_Y - 0.16, 0.78, '#5c3f27', { cast: false });
    }
    addBox(root, 0.86, 0.08, 0.08, 0.36, DECK_Y - 0.16, 1.9, '#5c3f27', { cast: false });
    // pilings
    const pilings: Array<[number, number]> = [
      [0.95, 0.55], [0.95, 1.1], [1.9, 0.5], [1.9, 1.1], [2.9, 0.5], [2.9, 1.1],
      [HEAD_X0 + 0.1, HEAD_Z0 + 0.12], [HEAD_X1 - 0.12, HEAD_Z0 + 0.12], [HEAD_X0 + 0.1, HEAD_Z1 - 0.12], [HEAD_X1 - 0.12, HEAD_Z1 - 0.12],
      [HEAD_X0 + 0.1, 0.82], [HEAD_X1 - 0.12, 0.82],
      [-0.02, 1.5], [0.72, 1.5], [-0.02, 2.3], [0.72, 2.3], [0.0, 2.93], [0.72, 2.93],
      [0.36, 1.5], [0.36, 2.9],
    ];
    for (const [px, pz] of pilings) addPiling(px, pz);
    // cross braces on the front-left branch pilings
    for (const [xa, za, xb, zb] of [
      [0.0, 2.3, 0.72, 2.3], [0.0, 2.93, 0.72, 2.93],
    ] as Array<[number, number, number, number]>) {
      addBox(root, Math.hypot(xb - xa, zb - za), 0.06, 0.06, (xa + xb) / 2, 0.18, (za + zb) / 2, '#6b4a2e', { ry: Math.atan2(zb - za, xb - xa), cast: false });
    }
    // diagonal braces from pilings to walkway underside
    const addBrace = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t = 0.055) => {
      const a = new THREE.Vector3(x0, y0, z0);
      const b = new THREE.Vector3(x1, y1, z1);
      const d = b.clone().sub(a);
      const len = d.length();
      const m = new THREE.Mesh(new THREE.BoxGeometry(t, t, len), mat('#5c3f27', 0.9));
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
      m.castShadow = false;
      root.add(m);
    };
    addBrace(0.95, 0.25, 0.55, 0.72, DECK_Y - 0.12, 1.14);
    addBrace(1.9, 0.25, 1.1, 1.4, DECK_Y - 0.12, 0.78);
    addBrace(2.9, 0.25, 0.5, 2.4, DECK_Y - 0.12, 0.78);
    addBrace(0.72, 0.25, 2.3, 0.4, DECK_Y - 0.12, 1.9);
    addBrace(0.0, 0.25, 2.3, 0.4, DECK_Y - 0.12, 1.9);
    addBrace(HEAD_X1 - 0.12, 0.2, HEAD_Z1 - 0.12, HEAD_X1 - 0.5, DECK_Y - 0.12, 1.2);

    // -----------------------------------------------------------------------
    // 6. Pier head props: fish rack, crane, net, crates, rope
    // -----------------------------------------------------------------------
    {
      // fish drying rack
      const rx = 2.98;
      const rz = 1.28;
      addBox(root, 0.08, 1.12, 0.08, rx - 0.42, DECK_Y + 0.56, rz, '#7c5634');
      addBox(root, 0.08, 1.12, 0.08, rx + 0.42, DECK_Y + 0.56, rz, '#7c5634');
      addBox(root, 1.0, 0.07, 0.07, rx, DECK_Y + 1.06, rz, '#a97747');
      addBox(root, 0.95, 0.05, 0.05, rx, DECK_Y + 0.72, rz, '#a97747', { cast: false });
      for (let i = 0; i < 6; i++) {
        const fx = rx - 0.38 + i * 0.152;
        const fish = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), mat('#5d88b4', 0.6));
        fish.position.set(fx, DECK_Y + 0.9, rz + 0.04);
        fish.scale.set(0.62, 1.5, 0.42);
        fish.castShadow = true;
        root.add(fish);
        addBox(root, 0.012, 0.12, 0.012, fx, DECK_Y + 1.0, rz + 0.04, '#e8e2d4', { cast: false });
      }
      // fish crates on pier head
      addCrate(3.42, 0.42, 0.82, 0.15);
      addCrate(3.85, 0.5, 0.72, -0.3);
      addCrate(3.82, 0.48, 0.66, 0.1, DECK_Y + 0.35);
      addRopeCoil(3.08, 0.5, 0.9);
    }
    {
      // dockside crane
      const cx = 4.08;
      const cz = 1.14;
      const cy = DECK_Y;
      addBox(root, 0.5, 0.12, 0.5, cx, cy + 0.06, cz, '#5c3f27', { rough: 0.85 });
      addBox(root, 0.14, 1.75, 0.14, cx, cy + 0.95, cz, '#8a6238', { rough: 0.85 });
      // jib arm angled up-left toward the boats
      const jibLen = 1.25;
      const jib = new THREE.Group();
      jib.position.set(cx, cy + 1.78, cz);
      jib.rotation.y = 0.55;
      jib.rotation.z = -0.98;
      root.add(jib);
      addBox(jib, 0.11, jibLen, 0.11, 0, jibLen / 2, 0, '#8a6238', { rough: 0.85 });
      addBox(jib, 0.07, 0.85, 0.07, 0, jibLen * 0.52, 0.22, '#a97747', { rz: 0.42, cast: false });
      // pulley wheel at jib tip
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 10), mat('#4a4a50', 0.6));
      wheel.position.set(0, jibLen + 0.02, 0);
      wheel.rotation.y = Math.PI / 2;
      wheel.castShadow = true;
      jib.add(wheel);
      addBox(jib, 0.045, 0.045, 0.045, 0, jibLen + 0.02, 0, '#4a4a50', { cast: false });
      // rope + hook hanging from jib tip
      const tipX = cx + Math.sin(0.55) * jibLen * 0.83;
      const tipZ = cz + Math.cos(0.55) * jibLen * 0.83;
      const tipY = cy + 1.78 + jibLen * 0.55;
      addCyl(root, 0.014, 0.014, 0.62, 4, tipX, tipY - 0.33, tipZ, '#d8c9a8', { cast: false });
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 5, 8, Math.PI * 1.4), mat('#4a4a50', 0.6));
      hook.position.set(tipX, tipY - 0.68, tipZ);
      hook.rotation.y = 0.6;
      root.add(hook);
      addCyl(root, 0.03, 0.03, 0.1, 5, cx, cy + 1.86, cz, '#4a4a50', { cast: false });
    }
    {
      // green fishing net draped over the pier head edge into the water
      const pos: number[] = [];
      const col: number[] = [];
      const NX = 6;
      const NZ = 6;
      const x0 = 3.58;
      const x1 = 4.4;
      const zStart = 1.5;
      const grid: number[][] = [];
      for (let iz = 0; iz <= NZ; iz++) {
        for (let ix = 0; ix <= NX; ix++) {
          const x = x0 + ((x1 - x0) * ix) / NX;
          const t = iz / NZ;
          let y: number;
          let z: number;
          if (t < 0.35) {
            y = DECK_Y + 0.03 + 0.06 * Math.sin(ix * 1.9);
            z = zStart + 0.1 * (t / 0.35);
          } else {
            const tt = (t - 0.35) / 0.65;
            y = DECK_Y + 0.03 - tt * (DECK_Y + 0.28);
            z = zStart + 0.1 + tt * 0.55 + 0.05 * Math.sin(ix * 2.1);
          }
          grid.push([x + 0.04 * Math.sin(iz * 1.7 + ix), y, z]);
        }
      }
      const idx = (ix: number, iz: number) => grid[iz * (NX + 1) + ix];
      for (let iz = 0; iz < NZ; iz++) {
        for (let ix = 0; ix < NX; ix++) {
          const A = idx(ix, iz);
          const B = idx(ix + 1, iz);
          const Cc = idx(ix + 1, iz + 1);
          const D = idx(ix, iz + 1);
          const j = hash2D(ix * 2.7 + 0.3, iz * 1.9 + 1.1);
          const c = varyColor(j > 0.5 ? C.net : mixC(C.net, C.waterDeep, 0.5), 0.08, j);
          pushQuad(pos, col, A, B, Cc, D, c);
        }
      }
      const net = new THREE.Mesh(
        finishGeo(pos, col),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
      );
      net.castShadow = true;
      root.add(net);
    }

    // -----------------------------------------------------------------------
    // 7. Two moored fishing boats
    // -----------------------------------------------------------------------
    const makeBoat = (hullHex: string, trimHex: string, innerHex: string, hasCabin: boolean) => {
      const g = new THREE.Group();
      const L = 1.95;
      const W = 0.86;
      const pos: number[] = [];
      const col: number[] = [];
      const hullC = new THREE.Color(hullHex);
      const trimC = new THREE.Color(trimHex);
      const innerC = new THREE.Color(innerHex);
      const N = 8;
      const sect = (t: number) => {
        // t: 0 stern .. 1 bow
        const z = -L / 2 + L * t;
        const bowT = smoothstep(0.55, 1, t);
        const halfW = (W / 2) * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.max(0, (t - 0.35) / 0.65), 2) * 0.92)) * (0.82 + 0.18 * smoothstep(0, 0.25, t));
        const sheer = 0.2 + 0.16 * bowT + 0.05 * smoothstep(0.2, 0, t);
        const keel = -0.26 + 0.18 * bowT;
        return { z, halfW, sheer, keel };
      };
      const pts: Array<{ z: number; halfW: number; sheer: number; keel: number }> = [];
      for (let i = 0; i <= N; i++) pts.push(sect(i / N));
      for (let i = 0; i < N; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const jFloor = hash2D(i * 1.9 + 0.7, 4.4);
        for (const sx of [-1, 1]) {
          const j = hash2D(i * 1.7, sx * 2.3 + 3);
          const cSide = varyColor(hullC, 0.07, j);
          // outer hull side (2 strips for chine look)
          const midA = [sx * a.halfW * 0.82, (a.sheer + a.keel) / 2, a.z];
          const midB = [sx * b.halfW * 0.82, (b.sheer + b.keel) / 2, b.z];
          pushQuad(pos, col, [sx * a.halfW, a.sheer, a.z], [sx * b.halfW, b.sheer, b.z], midB, midA, cSide);
          pushQuad(pos, col, midA, midB, [sx * b.halfW * 0.5, b.keel, b.z], [sx * a.halfW * 0.5, a.keel, a.z], varyColor(hullC, 0.06, j + 0.3));
          // inner wall
          pushQuad(
            pos,
            col,
            [sx * a.halfW * 0.9, a.sheer, a.z],
            [sx * a.halfW * 0.9, -0.04, a.z],
            [sx * b.halfW * 0.9, -0.04, b.z],
            [sx * b.halfW * 0.9, b.sheer, b.z],
            varyColor(innerC, 0.06, j + 0.5),
          );
          // gunwale trim
          pushQuad(
            pos,
            col,
            [sx * a.halfW, a.sheer, a.z],
            [sx * a.halfW * 0.9, a.sheer, a.z],
            [sx * b.halfW * 0.9, b.sheer, b.z],
            [sx * b.halfW, b.sheer, b.z],
            trimC,
          );
        }
        // floor
        pushQuad(
          pos,
          col,
          [-a.halfW * 0.9, -0.04, a.z],
          [a.halfW * 0.9, -0.04, a.z],
          [b.halfW * 0.9, -0.04, b.z],
          [-b.halfW * 0.9, -0.04, b.z],
          varyColor(innerC, 0.05, jFloor),
        );
      }
      // transom
      const s0 = pts[0];
      pushQuad(
        pos,
        col,
        [-s0.halfW, s0.sheer, s0.z],
        [s0.halfW, s0.sheer, s0.z],
        [s0.halfW * 0.82, (s0.sheer + s0.keel) / 2, s0.z],
        [-s0.halfW * 0.82, (s0.sheer + s0.keel) / 2, s0.z],
        hullC,
      );
      const hull = new THREE.Mesh(finishGeo(pos, col), vcMatDS);
      hull.castShadow = true;
      hull.receiveShadow = true;
      g.add(hull);
      // thwarts
      addBox(g, W * 0.82, 0.045, 0.16, 0, 0.1, -0.25, trimHex, { cast: false });
      addBox(g, W * 0.7, 0.045, 0.16, 0, 0.14, 0.35, trimHex, { cast: false });
      if (hasCabin) {
        addBox(g, 0.5, 0.34, 0.56, 0, 0.32, -0.3, '#efe8d8', { rough: 0.8 });
        addBox(g, 0.56, 0.05, 0.62, 0, 0.5, -0.3, '#c96a45', { rough: 0.8, cast: false });
        addBox(g, 0.14, 0.16, 0.02, 0, 0.34, -0.005, '#4a5a68', { cast: false });
      }
      // mast + boom + rigging
      const mastH = 1.35;
      addCyl(g, 0.028, 0.038, mastH, 6, 0, 0.12 + mastH / 2, 0.18, '#7c5634', { rough: 0.85 });
      addBox(g, 0.04, 0.04, 0.9, 0, 0.78, 0.55, '#7c5634', { rz: 0.0, rx: -0.12, cast: false });
      const rigPts: Array<[number, number, number, number, number, number]> = [
        [0, 0.12 + mastH, 0.18, 0, 0.22, 0.92],
        [0, 0.12 + mastH, 0.18, 0, 0.24, -0.86],
        [0, 0.12 + mastH, 0.18, 0.38, 0.16, 0.0],
      ];
      for (const [ax, ay, az, bx, by, bz] of rigPts) {
        const a = new THREE.Vector3(ax, ay, az);
        const b = new THREE.Vector3(bx, by, bz);
        const d = b.clone().sub(a);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, d.length(), 4), mat('#d8c9a8', 0.8));
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        g.add(m);
      }
      // oars
      addBox(g, 0.03, 0.03, 1.1, 0.24, 0.2, 0.05, '#c79a6b', { rz: 0.25, cast: false });
      return g;
    };

    const boats: Array<{ group: THREE.Group; phase: number }> = [];
    {
      const b1 = makeBoat('#efe6d2', '#4a6a84', '#d9c9a8', true);
      b1.position.set(1.95, 0.02, 2.6);
      b1.rotation.y = -0.5;
      b1.scale.setScalar(1.16);
      root.add(b1);
      boats.push({ group: b1, phase: 0.4 });
      const b2 = makeBoat('#8a5f3e', '#e8e0cc', '#c9a878', false);
      b2.position.set(3.62, 0.02, 2.42);
      b2.rotation.y = -0.72;
      b2.scale.setScalar(1.16);
      root.add(b2);
      boats.push({ group: b2, phase: 2.1 });
      // mooring lines
      const moor = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
        const a = new THREE.Vector3(ax, ay, az);
        const b = new THREE.Vector3(bx, by, bz);
        const d = b.clone().sub(a);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, d.length(), 4), mat('#d8c9a8', 0.8));
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        root.add(m);
      };
      moor(1.95, DECK_Y + 0.02, 1.55, 2.35, 0.3, 2.15);
      moor(3.85, DECK_Y + 0.02, 1.55, 3.95, 0.3, 1.95);
    }

    // -----------------------------------------------------------------------
    // 8. Harbor lamp posts (left end of quay + right of red shack)
    // -----------------------------------------------------------------------
    const lampLights: THREE.PointLight[] = [];
    const addLamp = (x: number, z: number, armDir: number) => {
      const y = DECK_Y;
      addBox(root, 0.1, 2.25, 0.1, x, y + 1.12, z, '#7c5634', { rough: 0.88 });
      addBox(root, 0.16, 0.1, 0.16, x, y + 0.05, z, '#5c3f27', { cast: false });
      // arm
      addBox(root, 0.62, 0.07, 0.07, x + armDir * 0.28, y + 2.16, z, '#7c5634', { rz: armDir * 0.12 });
      addBox(root, 0.07, 0.28, 0.07, x + armDir * 0.56, y + 2.02, z, '#7c5634', { cast: false });
      // lantern
      const lx = x + armDir * 0.56;
      const ly = y + 1.78;
      addBox(root, 0.2, 0.05, 0.2, lx, ly + 0.14, z, '#5a5148', { cast: false });
      addBox(root, 0.14, 0.26, 0.14, lx, ly, z, '#ffd98a', { cast: false, rough: 0.4 }).material = lampMat;
      addBox(root, 0.16, 0.04, 0.16, lx, ly - 0.15, z, '#5a5148', { cast: false });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addBox(root, 0.025, 0.28, 0.025, lx + sx * 0.075, ly, z + sz * 0.075, '#4a4238', { cast: false });
      }
      addBox(root, 0.04, 0.1, 0.04, lx, ly + 0.2, z, '#4a4238', { cast: false });
      const pl = new THREE.PointLight('#ffb050', 0.5, 5.5, 1.7);
      pl.position.set(lx, ly, z);
      root.add(pl);
      lampLights.push(pl);
      const sp = addSprite(lx, ly, z, 0.85, 0.35);
      return sp;
    };
    addLamp(-4.02, -1.45, 1);
    addLamp(3.42, -0.36, 1);

    // -----------------------------------------------------------------------
    // 9. Seagulls
    // -----------------------------------------------------------------------
    const makeGull = (x: number, y: number, z: number, ry: number, s = 1) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      g.scale.setScalar(s);
      root.add(g);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 5), mat('#f4f4f0', 0.8));
      body.scale.set(0.85, 0.8, 1.5);
      body.castShadow = true;
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), mat('#f4f4f0', 0.8));
      head.position.set(0, 0.085, 0.12);
      g.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 5), mat('#e8a03a', 0.6));
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.075, 0.19);
      g.add(beak);
      for (const sx of [-1, 1]) {
        const wing = addBox(g, 0.02, 0.07, 0.18, sx * 0.085, 0.02, -0.02, '#cfd3d6', { cast: false, rough: 0.8 });
        wing.rotation.z = sx * -0.3;
      }
      addBox(g, 0.07, 0.025, 0.1, 0, 0.03, -0.17, '#dfe3e6', { cast: false });
      return g;
    };
    makeGull(2.75, DECK_Y + 2.28, -1.98, -0.9, 0.95); // red shack ridge
    makeGull(0.08, DECK_Y + 2.26, -1.38, -0.6, 0.95); // yellow shack ridge
    makeGull(0.36, DECK_Y + 0.13, 2.9, 2.2, 0.9); // pier branch end
    makeGull(0.66, DECK_Y + 0.13, 1.55, -0.4, 0.85); // pier post area
    makeGull(3.55, DECK_Y + 0.1, 1.58, 1.4, 0.85); // pier head
    makeGull(0.95, DECK_Y + 0.6, 0.6, 0.6, 0.85); // on piling top
    makeGull(-3.3, DECK_Y + 0.12, 0.05, 0.9, 0.85); // near traps

    // ground shadow plane
    {
      const sh = new THREE.Mesh(
        new THREE.PlaneGeometry(17.5, 15.5),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75 }),
      );
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(0.2, SLAB_BOT - 0.06, 0.3);
      root.add(sh);
    }

    // -----------------------------------------------------------------------
    // 10. Rain + animation
    // -----------------------------------------------------------------------
    const rainCount = 240;
    const rainPos = new Float32Array(rainCount * 6);
    const rainSeeds = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      rainSeeds[i * 4] = (rng() - 0.5) * 14;
      rainSeeds[i * 4 + 1] = rng() * 9.5;
      rainSeeds[i * 4 + 2] = (rng() - 0.5) * 11;
      rainSeeds[i * 4 + 3] = 7.8 + rng() * 3.2;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: '#b8d7f5', transparent: true, opacity: 0, depthWrite: false });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    scene.add(rainLines);

    const bgTarget = new THREE.Color('#e9edf3');
    const bgCurr = new THREE.Color('#e9edf3');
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

      bgTarget.set(isDark ? (isNight ? '#060a14' : '#0f172a') : isNight ? '#162035' : isRain ? '#c4d0dc' : '#e9edf3');
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgCurr);

      sunLight.intensity += ((isNight ? 0.5 : isRain ? 1.05 : 1.95) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.34 : isRain ? 0.62 : 0.72) - hemiLight.intensity) * 0.06;
      glowMat.emissiveIntensity += ((isNight ? 2.1 : isRain ? 1.1 : 0.55) - glowMat.emissiveIntensity) * 0.08;
      lampMat.emissiveIntensity += ((isNight ? 2.4 : isRain ? 1.2 : 0.7) - lampMat.emissiveIntensity) * 0.08;
      for (const pl of lampLights) pl.intensity += ((isNight ? 2.6 : isRain ? 1.1 : 0.5) - pl.intensity) * 0.08;

      // water waves (amplitude fades near the slab rim)
      const amp = isRain ? 0.055 : 0.03;
      const t = simTime;
      for (let i = 0; i < wAttr.count; i++) {
        const x = wAttr.getX(i);
        const z = wAttr.getZ(i);
        const rim = Math.min(
          smoothstep(SLAB_X0 + 0.1, SLAB_X0 + 1.2, x),
          smoothstep(SLAB_X1 - 0.1, SLAB_X1 - 1.2, x),
          smoothstep(SLAB_Z0 + 0.1, SLAB_Z0 + 1.2, z),
          smoothstep(SLAB_Z1 - 0.1, SLAB_Z1 - 1.2, z),
        );
        const wave = (Math.sin(x * 1.5 + t * 1.7) * Math.cos(z * 1.3 - t * 1.3) * 0.6 + Math.sin((x + z) * 2.1 + t * 2.3) * 0.4) * amp * rim;
        wAttr.setY(i, wBase[i] + wave);
      }
      wAttr.needsUpdate = true;

      for (const b of boats) {
        b.group.position.y = 0.02 + Math.sin(t * 1.8 + b.phase) * 0.045;
        b.group.rotation.z = Math.sin(t * 1.4 + b.phase) * 0.05;
        b.group.rotation.x = Math.sin(t * 1.1 + b.phase + 1.2) * 0.03;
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
          const y = ((by - simTime * sp) % 9.5 + 9.5) % 9.5 - 1.2;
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
  return <div ref={containerRef} className={`relative h-full w-full overflow-hidden select-none ${className}`} aria-label="Interactive low-poly Harbor Fishing Pier diorama" />;
}

export default HarborFishingPier;
