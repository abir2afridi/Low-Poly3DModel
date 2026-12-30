import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface DioramaProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

export interface TickEnv {
  t: number;
  dt: number;
  isNight: boolean;
  isRain: boolean;
  isDark: boolean;
}

export interface Opts {
  rx?: number;
  ry?: number;
  rz?: number;
  cast?: boolean;
  recv?: boolean;
  rough?: number;
  emissive?: number;
}

export interface Kit {
  root: THREE.Group;
  rng: () => number;
  vcMat: THREE.MeshStandardMaterial;
  vcMatDS: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  mat: (hex: string | number, rough?: number, emissive?: number) => THREE.MeshStandardMaterial;
  addBox: (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, color: string | number | THREE.Color | THREE.Material, o?: Opts) => THREE.Mesh;
  addCyl: (parent: THREE.Object3D, rTop: number, rBot: number, h: number, seg: number, x: number, y: number, z: number, color: string | number | THREE.Color | THREE.Material, o?: Opts) => THREE.Mesh;
  addRock: (parent: THREE.Object3D, r: number, x: number, y: number, z: number, color: string | number | THREE.Color | THREE.Material, sx?: number, sy?: number, sz?: number, ry?: number) => THREE.Mesh;
  addRod: (parent: THREE.Object3D, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, color: string | number, cast?: boolean) => THREE.Mesh;
  addGlow: (x: number, y: number, z: number, scale: number, opacity?: number, color?: string) => THREE.Sprite;
  addShadow: (opacity?: number, size?: number) => void;
  pushTri: (pos: number[], col: number[], a: number[], b: number[], c: number[], color: THREE.Color) => void;
  pushTriUp: (pos: number[], col: number[], a: number[], b: number[], c: number[], color: THREE.Color) => void;
  pushQuadUp: (pos: number[], col: number[], a: number[], b: number[], c: number[], d: number[], color: THREE.Color) => void;
  finishGeo: (pos: number[], col: number[]) => THREE.BufferGeometry;
  ticks: Array<(env: TickEnv) => void>;
}

export function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2D(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

export function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.012, (seed - 0.5) * amount * 0.3, (seed - 0.5) * amount);
  return c;
}

export function mixC(a: THREE.Color, b: THREE.Color, t: number): THREE.Color {
  return a.clone().lerp(b, clamp01(t));
}

function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  g.addColorStop(0, 'rgba(44, 54, 70, 0.46)');
  g.addColorStop(0.55, 'rgba(44, 54, 70, 0.22)');
  g.addColorStop(1, 'rgba(44, 54, 70, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 230, 160, 0.95)');
  g.addColorStop(0.4, 'rgba(255, 175, 75, 0.38)');
  g.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface CameraConfig {
  pos: [number, number, number];
  target: [number, number, number];
  fov?: number;
  bg?: string;
}

export function useDiorama(
  props: { playing: boolean; speed: number; skyMode: 'day' | 'night'; weather: 'clear' | 'rain'; stageTheme: 'light' | 'dark'; resetSignal: number },
  cameraCfg: CameraConfig,
  build: (kit: Kit) => void,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const propsRef = useRef(props);
  const resetGoalRef = useRef(0);
  const prevResetRef = useRef(props.resetSignal);

  useEffect(() => {
    propsRef.current = props;
  }, [props.playing, props.speed, props.skyMode, props.weather, props.stageTheme]);

  useEffect(() => {
    if (props.resetSignal !== prevResetRef.current) {
      prevResetRef.current = props.resetSignal;
      resetGoalRef.current = 1;
    }
  }, [props.resetSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setError('WebGL is not available in this browser or device.');
      return;
    }
    setError(null);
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

    const bgDay = cameraCfg.bg ?? '#e9edf2';
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bgDay);
    scene.fog = new THREE.FogExp2(bgDay, 0.0035);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.3;
    roomEnv.dispose();

    const defaultTarget = new THREE.Vector3(...cameraCfg.target);
    const defaultCamPos = new THREE.Vector3(...cameraCfg.pos);
    const camera = new THREE.PerspectiveCamera(cameraCfg.fov ?? 20, width / height, 0.5, 260);
    camera.position.copy(defaultCamPos);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 12;
    controls.maxDistance = 140;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();
    const cancelReset = () => { resetGoalRef.current = 0; };
    controls.addEventListener('start', cancelReset);

    const hemi = new THREE.HemisphereLight('#e8f2ff', '#68735c', 0.68);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff1dc', 1.95);
    sun.position.set(-11, 24, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 110;
    const ext = 12;
    sun.shadow.camera.left = -ext;
    sun.shadow.camera.right = ext;
    sun.shadow.camera.top = ext;
    sun.shadow.camera.bottom = -ext;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.04;
    scene.add(sun);
    const fill = new THREE.DirectionalLight('#dbe8ff', 0.35);
    fill.position.set(12, 10, 10);
    scene.add(fill);

    const root = new THREE.Group();
    scene.add(root);
    const rng = createRng(424242);
    const matCache = new Map<string, THREE.MeshStandardMaterial>();
    const mat = (hex: string | number, rough = 0.86, emissive = 0) => {
      const key = `${hex}|${rough}|${emissive}`;
      let m = matCache.get(key);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          color: hex,
          roughness: rough,
          flatShading: true,
          emissive: emissive > 0 ? new THREE.Color(hex) : new THREE.Color(0x000000),
          emissiveIntensity: emissive,
        });
        matCache.set(key, m);
      }
      return m;
    };
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    const vcMatDS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, flatShading: true, side: THREE.DoubleSide });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#ffe0a0', emissive: '#ffb53c', emissiveIntensity: 0.7, roughness: 0.35, flatShading: true });
    const shadowTex = makeShadowTexture();
    const glowTex = makeGlowTexture();
    const shadowMaterials: THREE.MeshBasicMaterial[] = [];
    const sprites: THREE.Sprite[] = [];

    const resolveMat = (color: string | number | THREE.Color | THREE.Material, rough: number, emissive: number): THREE.Material => {
      if (color instanceof THREE.Material) return color;
      if (color instanceof THREE.Color) return new THREE.MeshStandardMaterial({ color, roughness: rough, flatShading: true });
      return mat(color, rough, emissive);
    };
    const addBox: Kit['addBox'] = (parent, w, h, d, x, y, z, color, o = {}) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), resolveMat(color, o.rough ?? 0.86, o.emissive ?? 0));
      m.position.set(x, y, z);
      if (o.rx) m.rotation.x = o.rx;
      if (o.ry) m.rotation.y = o.ry;
      if (o.rz) m.rotation.z = o.rz;
      m.castShadow = o.cast ?? true;
      m.receiveShadow = o.recv ?? true;
      parent.add(m);
      return m;
    };
    const addCyl: Kit['addCyl'] = (parent, rTop, rBot, h, seg, x, y, z, color, o = {}) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), resolveMat(color, o.rough ?? 0.86, o.emissive ?? 0));
      m.position.set(x, y, z);
      if (o.rx) m.rotation.x = o.rx;
      if (o.ry) m.rotation.y = o.ry;
      if (o.rz) m.rotation.z = o.rz;
      m.castShadow = o.cast ?? true;
      m.receiveShadow = o.recv ?? true;
      parent.add(m);
      return m;
    };
    const addRock: Kit['addRock'] = (parent, r, x, y, z, color, sx = 1, sy = 0.8, sz = 1, ry = 0) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), resolveMat(color, 0.92, 0));
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(0.2 * (ry % 1), ry, 0.15 * ((ry * 1.7) % 1));
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    const addRod: Kit['addRod'] = (parent, ax, ay, az, bx, by, bz, r, color, cast = true) => {
      const a = new THREE.Vector3(ax, ay, az);
      const b = new THREE.Vector3(bx, by, bz);
      const d = b.clone().sub(a);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, d.length(), 5), mat(color, 0.85));
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      m.castShadow = cast;
      parent.add(m);
      return m;
    };
    const addGlow: Kit['addGlow'] = (x, y, z, scale, opacity = 0.4, color = '#ffb050') => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color, transparent: true, opacity,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      s.position.set(x, y, z);
      s.scale.setScalar(scale);
      root.add(s);
      sprites.push(s);
      return s;
    };
    const addShadow: Kit['addShadow'] = (opacity = 0.75, size = 20) => {
      const material = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity });
      shadowMaterials.push(material);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(0.3, -1.32, 0.4);
      root.add(sh);
    };
    const pushTri: Kit['pushTri'] = (pos, col, a, b, c, color) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (let k = 0; k < 3; k++) col.push(color.r, color.g, color.b);
    };
    const pushTriUp: Kit['pushTriUp'] = (pos, col, a, b, c, color) => {
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      if (up >= 0) pushTri(pos, col, a, b, c, color);
      else pushTri(pos, col, a, c, b, color);
    };
    const pushQuadUp: Kit['pushQuadUp'] = (pos, col, a, b, c, d, color) => {
      pushTriUp(pos, col, a, b, c, color);
      pushTriUp(pos, col, a, c, d, color);
    };
    const finishGeo: Kit['finishGeo'] = (pos, col) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
      geo.computeVertexNormals();
      return geo;
    };

    const kit: Kit = {
      root, rng, vcMat, vcMatDS, glassMat, mat, addBox, addCyl, addRock, addRod, addGlow, addShadow,
      pushTri, pushTriUp, pushQuadUp, finishGeo, ticks: [],
    };
    build(kit);

    // rain
    const rainCount = 220;
    const rainPos = new Float32Array(rainCount * 6);
    const rainSeeds = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      rainSeeds[i * 4] = (rng() - 0.5) * 16;
      rainSeeds[i * 4 + 1] = rng() * 14;
      rainSeeds[i * 4 + 2] = (rng() - 0.5) * 16;
      rainSeeds[i * 4 + 3] = 7.5 + rng() * 3.5;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: '#b8d7f5', transparent: true, opacity: 0, depthWrite: false });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    scene.add(rainLines);

    const bgTarget = new THREE.Color(bgDay);
    const bgCurr = new THREE.Color(bgDay);
    let simTime = 0;
    let lastTs = performance.now();
    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      const p = propsRef.current;
      const env: TickEnv = { t: simTime, dt, isNight: p.skyMode === 'night', isRain: p.weather === 'rain', isDark: p.stageTheme === 'dark' };
      if (p.playing) simTime += dt * p.speed;
      env.t = simTime;
      if (resetGoalRef.current > 0) {
        camera.position.lerp(defaultCamPos, 0.08);
        controls.target.lerp(defaultTarget, 0.08);
        if (camera.position.distanceTo(defaultCamPos) < 0.04) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultTarget);
          resetGoalRef.current = 0;
        }
      }
      controls.update();
      bgTarget.set(env.isDark ? (env.isNight ? '#060a14' : '#0f172a') : env.isNight ? '#162035' : env.isRain ? '#c4d0dc' : bgDay);
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgCurr);
      sun.intensity += ((env.isNight ? 0.42 : env.isRain ? 1.05 : 1.95) - sun.intensity) * 0.06;
      hemi.intensity += ((env.isNight ? 0.32 : env.isRain ? 0.56 : 0.68) - hemi.intensity) * 0.06;
      glassMat.emissiveIntensity += ((env.isNight ? 2.0 : env.isRain ? 1.1 : 0.7) - glassMat.emissiveIntensity) * 0.08;
      for (const sm of shadowMaterials) sm.opacity += ((env.isNight ? 0.4 : 0.75) - sm.opacity) * 0.06;
      for (const sp of sprites) {
        const m = sp.material as THREE.SpriteMaterial;
        m.opacity += ((env.isNight ? Math.min(0.85, m.opacity * 1.4 + 0.35) : 0.4) - m.opacity) * 0.04;
      }
      for (const fn of kit.ticks) fn(env);
      rainLines.visible = env.isRain || rainMat.opacity > 0.01;
      rainMat.opacity += ((env.isRain ? 0.5 : 0) - rainMat.opacity) * 0.08;
      if (rainLines.visible) {
        const rA = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          const rx = rainSeeds[i * 4];
          const by = rainSeeds[i * 4 + 1];
          const rz = rainSeeds[i * 4 + 2];
          const sp = rainSeeds[i * 4 + 3];
          const y = (((by - simTime * sp) % 14) + 14) % 14 - 2.5;
          const idx = i * 6;
          rA.array[idx] = rx; rA.array[idx + 1] = y; rA.array[idx + 2] = rz;
          rA.array[idx + 3] = rx - 0.14; rA.array[idx + 4] = y + 0.56; rA.array[idx + 5] = rz + 0.06;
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
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
        if (obj instanceof THREE.Sprite) obj.material.dispose();
      });
      matCache.forEach((m) => m.dispose());
      shadowTex.dispose();
      glowTex.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  return { containerRef, error };
}

export function DioramaShell({ containerRef, error, className, label }: { containerRef: React.RefObject<HTMLDivElement | null>; error: string | null; className: string; label: string }) {
  if (error) {
    return (
      <div className={`flex h-full w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-6 text-center text-sm text-slate-600 ${className}`}>
        <p>{error}</p>
      </div>
    );
  }
  return <div ref={containerRef} className={`relative h-full w-full overflow-hidden select-none ${className}`} aria-label={label} />;
}

// Shared low-poly helpers used by multiple dioramas
export function addPine(kit: Kit, x: number, y: number, z: number, scale = 1, snow = false, tone = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  kit.root.add(g);
  kit.addCyl(g, 0.06, 0.085, 0.45, 6, 0, 0.22, 0, '#6b4423');
  const greens = snow
    ? [0x275c48, 0x316b52, 0x3d7a5c]
    : tone === 1
      ? [0x2c6b40, 0x397c45, 0x478b4a]
      : [0x1f5941, 0x28694b, 0x327a52];
  for (let i = 0; i < 4; i++) {
    const r = 0.54 - i * 0.1;
    const h = 0.62 - i * 0.05;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), kit.mat(greens[i % greens.length], 0.9));
    cone.position.y = 0.48 + i * 0.34;
    cone.rotation.y = i * 0.45;
    cone.castShadow = true;
    g.add(cone);
    if (snow) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.62, h * 0.42, 7), kit.mat('#eaf2f6', 0.85));
      cap.position.y = 0.48 + i * 0.34 + h * 0.29;
      cap.rotation.y = i * 0.45;
      g.add(cap);
    }
  }
  return g;
}

export function addPalm(kit: Kit, x: number, y: number, z: number, scale = 1, lean = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  g.rotation.z = lean;
  kit.root.add(g);
  for (let i = 0; i < 5; i++) {
    kit.addCyl(g, 0.075 - i * 0.008, 0.095 - i * 0.008, 0.5, 6, Math.sin(i * 0.4) * 0.05, 0.25 + i * 0.46, 0, i % 2 ? '#9a6c40' : '#8a5f37');
  }
  const topY = 2.45;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const frond = new THREE.Group();
    frond.position.set(0, topY, 0);
    frond.rotation.y = a;
    g.add(frond);
    const pos: number[] = [];
    const col: number[] = [];
    const c = new THREE.Color(i % 2 ? '#4e9a44' : '#5eae49');
    const mid = [0, 0.16, 0.55];
    const tip = [0, -0.22, 1.32];
    for (const s of [-1, 1]) {
      kit.pushTri(pos, col, [0, 0, 0], [s * 0.16, 0.06, 0.5], mid, c);
      kit.pushTri(pos, col, [s * 0.16, 0.06, 0.5], [s * 0.11, -0.06, 1.05], tip, c);
    }
    frond.add(new THREE.Mesh(kit.finishGeo(pos, col), kit.vcMatDS));
  }
  for (let i = 0; i < 3; i++) {
    const nut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), kit.mat('#8b5a2b', 0.85));
    nut.position.set(Math.cos(i * 2.1) * 0.13, topY - 0.12, Math.sin(i * 2.1) * 0.13);
    g.add(nut);
  }
  return g;
}

export function addGableHouse(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  wall: string,
  roof: string,
  ry = 0,
  glow = true,
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  kit.root.add(g);
  kit.addBox(g, w, h, d, 0, h / 2, 0, wall, { rough: 0.85 });
  const ridge = Math.min(0.85, w * 0.42);
  const p: number[] = [];
  const c: number[] = [];
  for (const sz of [-1, 1]) {
    kit.pushTri(p, c, [-w / 2, h, sz * (d / 2)], [w / 2, h, sz * (d / 2)], [0, h + ridge, sz * (d / 2)], new THREE.Color(wall));
  }
  g.add(new THREE.Mesh(kit.finishGeo(p, c), kit.vcMatDS));
  const slopeLen = Math.hypot(d / 2 + 0.16, ridge);
  const slopeAng = Math.atan2(ridge, d / 2 + 0.16);
  for (const sz of [-1, 1]) {
    kit.addBox(g, w + 0.3, 0.09, slopeLen, 0, h + ridge / 2 + 0.05, sz * (d / 4 + 0.07), roof, { rx: sz * slopeAng, rough: 0.84 });
  }
  kit.addBox(g, w + 0.34, 0.08, 0.14, 0, h + ridge + 0.06, 0, roof, { rough: 0.84 });
  // door + windows
  kit.addBox(g, 0.36, Math.min(0.8, h * 0.62), 0.06, -w * 0.2, Math.min(0.8, h * 0.62) / 2, d / 2 + 0.03, '#6b4426');
  for (const wx of [w * 0.2]) {
    if (glow) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.07), kit.glassMat);
      pane.position.set(wx, h * 0.58, d / 2 + 0.03);
      g.add(pane);
    } else {
      kit.addBox(g, 0.32, 0.32, 0.06, wx, h * 0.58, d / 2 + 0.03, '#a9d4dc');
    }
    kit.addBox(g, 0.38, 0.04, 0.08, wx, h * 0.58, d / 2 + 0.04, '#f1ece0', { cast: false });
  }
  return g;
}

export function addPuff(kit: Kit, x: number, y: number, z: number, r: number, base: string | number, seed = 1, sy = 0.85) {
  const geo = new THREE.IcosahedronGeometry(r, 1);
  const posA = geo.attributes.position as THREE.BufferAttribute;
  const baseC = new THREE.Color(base);
  const colors = new Float32Array(posA.count * 3);
  for (let i = 0; i < posA.count; i += 3) {
    const ax = posA.getX(i), ay = posA.getY(i), az = posA.getZ(i);
    const bx = posA.getX(i + 1), by = posA.getY(i + 1), bz = posA.getZ(i + 1);
    const cx = posA.getX(i + 2), cy = posA.getY(i + 2), cz = posA.getZ(i + 2);
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nyN = ny / (Math.hypot(nx, ny, nz) || 1);
    const h = hash2D(seed * 3.7 + i * 0.31, nyN * 2.3 + 1.1);
    let c = varyColor(baseC, 0.1, h);
    if (nyN > 0.3) c = mixC(c, new THREE.Color('#ffffff'), 0.12);
    else if (nyN < -0.25) c = mixC(c, new THREE.Color('#2a332a'), 0.18);
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, kit.vcMat);
  mesh.position.set(x, y, z);
  mesh.scale.y = sy;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  kit.root.add(mesh);
  return mesh;
}

export function addSquarePlinth(kit: Kit, half: number, colors: { top: string | number; soil: string | number; deep: string | number }, yTop = 0) {
  // chamfered square slab with faceted side bands
  const c = Math.min(0.9, half * 0.16);
  const poly: Array<[number, number]> = [
    [-half + c, -half], [half - c, -half], [half, -half + c], [half, half - c],
    [half - c, half], [-half + c, half], [-half, half - c], [-half, -half + c],
  ];
  const rows: Array<[number, number, string | number]> = [
    [yTop, 1.0, colors.top],
    [yTop - 0.28, 1.012, colors.top],
    [yTop - 0.85, 1.018, colors.soil],
    [-1.18, 0.96, colors.deep],
  ];
  const pos: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const [ya, fa, ca] = rows[i];
    const [yb, fb, cb] = rows[i + 1];
    for (let e = 0; e < poly.length; e++) {
      const p0 = poly[e];
      const p1 = poly[(e + 1) % poly.length];
      const A = [p0[0] * fa, ya, p0[1] * fa];
      const B = [p1[0] * fa, ya, p1[1] * fa];
      const Cc = [p1[0] * fb, yb, p1[1] * fb];
      const D = [p0[0] * fb, yb, p0[1] * fb];
      const j = hash2D(e * 2.7 + i * 1.3, i * 3.1);
      const cc = varyColor(new THREE.Color(i === 1 ? cb : ca), 0.08, j);
      kit.pushTri(pos, col, A, B, Cc, cc);
      kit.pushTri(pos, col, A, Cc, D, varyColor(cc, 0.06, j + 0.3));
    }
  }
  // bottom cap
  for (let e = 0; e < poly.length; e++) {
    const p0 = poly[e];
    const p1 = poly[(e + 1) % poly.length];
    kit.pushTri(pos, col, [p0[0] * 0.96, -1.18, p0[1] * 0.96], [0, -1.24, 0], [p1[0] * 0.96, -1.18, p1[1] * 0.96], new THREE.Color(colors.deep));
  }
  const side = new THREE.Mesh(kit.finishGeo(pos, col), kit.vcMat);
  side.castShadow = true;
  side.receiveShadow = true;
  kit.root.add(side);
  // top surface (flat square with subtle faceted color)
  const tPos: number[] = [];
  const tCol: number[] = [];
  const N = 12;
  const grid: number[][] = [];
  for (let iz = 0; iz <= N; iz++) {
    for (let ix = 0; ix <= N; ix++) {
      const x = -half + (2 * half * ix) / N;
      const z = -half + (2 * half * iz) / N;
      grid.push([x, yTop, z]);
    }
  }
  const gIdx = (ix: number, iz: number) => grid[iz * (N + 1) + ix];
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const A = gIdx(ix, iz), B = gIdx(ix + 1, iz), Cc = gIdx(ix + 1, iz + 1), D = gIdx(ix, iz + 1);
      const j = hash2D(ix * 1.9 + 0.4, iz * 1.7 + 2.1);
      const cc = varyColor(new THREE.Color(colors.top), 0.06, j);
      kit.pushQuadUp(tPos, tCol, A, B, Cc, D, cc);
    }
  }
  const top = new THREE.Mesh(kit.finishGeo(tPos, tCol), kit.vcMat);
  top.receiveShadow = true;
  kit.root.add(top);
  return { poly, half };
}
