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

const ISLAND_RADIUS = 5.85;
const WATER_Y = -0.14;

function canalDist(x: number, z: number): number {
  const curveX = Math.sin(z * 0.42) * 0.68 - 0.15;
  return Math.abs(x - curveX);
}

function getGroundY(x: number, z: number): number {
  const cd = canalDist(x, z);
  const inCanal = Math.max(0, 1 - Math.max(0, cd - 0.55) / 0.52);
  const base = 0.08 + Math.sin(x * 0.55) * 0.03 + Math.cos(z * 0.5) * 0.03;
  return base - inCanal * 0.52;
}

const PALETTE = {
  grassLight: new THREE.Color('#75b352'),
  grassMid: new THREE.Color('#5c9b43'),
  soil: new THREE.Color('#79563c'),
  slate: new THREE.Color('#39414d'),
  canalBed: new THREE.Color('#2a6c7a'),
  water: new THREE.Color('#38b6cc'),
  cream: new THREE.Color('#f1e6d0'),
  terra: new THREE.Color('#c4563d'),
  wood: new THREE.Color('#805536'),
  woodDark: new THREE.Color('#4e3322'),
  stone: new THREE.Color('#8a9199'),
  sailCream: new THREE.Color('#f6efe2'),
  foliageLight: new THREE.Color('#72b04d'),
  foliageDark: new THREE.Color('#498236'),
  tulips: ['#d93c36', '#f2bf38', '#ed7ea5', '#9355c4'],
};

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.02, (seed - 0.5) * amount * 0.3, (seed - 0.5) * amount);
  return c;
}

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
    renderer.toneMappingExposure = 1.05;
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
    const defaultTarget = new THREE.Vector3(0.0, 1.05, -0.2);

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
    const hemiLight = new THREE.HemisphereLight('#d8eeff', '#587c49', 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2d4', 2.45);
    sunLight.position.set(11, 15, 9);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    const ext = 8.6;
    sunLight.shadow.camera.left = -ext;
    sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext;
    sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#9dc8ff', 0.5);
    rimLight.position.set(-10, 7, -9);
    scene.add(rimLight);

    // Shared materials
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, flatShading: true });
    const creamMat = new THREE.MeshStandardMaterial({ color: PALETTE.cream, roughness: 0.78, flatShading: true });
    const terraMat = new THREE.MeshStandardMaterial({ color: PALETTE.terra, roughness: 0.74, flatShading: true });
    const woodMat = new THREE.MeshStandardMaterial({ color: PALETTE.wood, roughness: 0.84, flatShading: true });
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.woodDark, roughness: 0.88, flatShading: true });
    const stoneMat = new THREE.MeshStandardMaterial({ color: PALETTE.stone, roughness: 0.9, flatShading: true });
    const sailMat = new THREE.MeshStandardMaterial({ color: PALETTE.sailCream, roughness: 0.75, flatShading: true });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f7f5f0', roughness: 0.75, flatShading: true });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#fff2cc',
      emissive: '#ffaa38',
      emissiveIntensity: 0.45,
      roughness: 0.35,
      flatShading: true,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: PALETTE.water,
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.82,
      flatShading: true,
    });

    const rng = createRng(60281);
    const root = new THREE.Group();
    scene.add(root);

    // -----------------------------------------------------------------------
    // 1. Octagonal meadow plinth with carved blue canal
    // -----------------------------------------------------------------------
    const rSegs = 22;
    const aSegs = 24;
    const pos: number[] = [];
    const idx: number[] = [];
    pos.push(0, getGroundY(0, 0), 0);
    for (let r = 1; r <= rSegs; r++) {
      const rr = (r / rSegs) * ISLAND_RADIUS;
      for (let a = 0; a < aSegs; a++) {
        const th = (a / aSegs) * Math.PI * 2;
        const x = Math.cos(th) * rr;
        const z = Math.sin(th) * rr;
        pos.push(x, getGroundY(x, z), z);
      }
    }
    for (let a = 0; a < aSegs; a++) idx.push(0, 1 + ((a + 1) % aSegs), 1 + a);
    for (let r = 1; r < rSegs; r++) {
      const s0 = 1 + (r - 1) * aSegs;
      const s1 = 1 + r * aSegs;
      for (let a = 0; a < aSegs; a++) {
        const n = (a + 1) % aSegs;
        idx.push(s0 + a, s0 + n, s1 + a, s0 + n, s1 + n, s1 + a);
      }
    }
    const rawTop = new THREE.BufferGeometry();
    rawTop.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rawTop.setIndex(idx);
    const topGeo = makeFaceted(rawTop, (cx, cy, cz) => {
      const j = hash2D(cx * 2.0, cz * 2.0);
      if (cy < WATER_Y) return varyColor(PALETTE.canalBed, 0.08, j);
      return varyColor(j > 0.5 ? PALETTE.grassLight : PALETTE.grassMid, 0.08, j);
    });
    const topMesh = new THREE.Mesh(topGeo, vcMat);
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    root.add(topMesh);

    // Cutaway soil & slate plinth skirt
    const skPos: number[] = [];
    const skIdx: number[] = [];
    const midY = -0.78;
    const botY = -1.55;
    const outerStart = 1 + (rSegs - 1) * aSegs;
    for (let a = 0; a < aSegs; a++) {
      const k = outerStart + a;
      const x = pos[k * 3];
      const y = pos[k * 3 + 1];
      const z = pos[k * 3 + 2];
      skPos.push(x, y, z, x * 0.985, midY, z * 0.985, x * 0.92, botY, z * 0.92);
    }
    const botCenter = aSegs * 3;
    skPos.push(0, botY, 0);
    for (let a = 0; a < aSegs; a++) {
      const n = (a + 1) % aSegs;
      const t0 = a * 3;
      const t1 = n * 3;
      skIdx.push(t0, t1, t0 + 1, t1, t1 + 1, t0 + 1);
      skIdx.push(t0 + 1, t1 + 1, t0 + 2, t1 + 1, t1 + 2, t0 + 2);
      skIdx.push(t0 + 2, t1 + 2, botCenter);
    }
    const rawSk = new THREE.BufferGeometry();
    rawSk.setAttribute('position', new THREE.Float32BufferAttribute(skPos, 3));
    rawSk.setIndex(skIdx);
    const skGeo = makeFaceted(rawSk, (cx, cy, cz, ny) => {
      const j = hash2D(cx * 1.4, cz * 1.4);
      if (ny < -0.8) return PALETTE.slate.clone();
      return varyColor(cy > midY ? PALETTE.soil : PALETTE.slate, 0.08, j);
    });
    const skMesh = new THREE.Mesh(skGeo, vcMat);
    skMesh.receiveShadow = true;
    root.add(skMesh);

    // Canal water ribbon plane
    const waterGeo = new THREE.CircleGeometry(ISLAND_RADIUS * 0.97, 24);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = WATER_Y;
    waterMesh.receiveShadow = true;
    root.add(waterMesh);

    // -----------------------------------------------------------------------
    // 2. Classic Dutch Windmill with Rotating Sail Blades
    // -----------------------------------------------------------------------
    const mill = new THREE.Group();
    const mx = -2.25;
    const mz = -1.25;
    mill.position.set(mx, getGroundY(mx, mz) - 0.08, mz);
    mill.rotation.y = 0.58;
    root.add(mill);

    const millBase = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.38, 0.92, 8), stoneMat);
    millBase.position.y = 0.42;
    millBase.castShadow = true;
    millBase.receiveShadow = true;
    mill.add(millBase);

    const millTower = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 1.18, 2.85, 8), creamMat);
    millTower.position.y = 2.25;
    millTower.castShadow = true;
    millTower.receiveShadow = true;
    mill.add(millTower);

    const millBand = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.09, 0.2, 8), terraMat);
    millBand.position.y = 1.9;
    mill.add(millBand);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.95, 8), terraMat);
    cap.position.y = 4.12;
    cap.castShadow = true;
    mill.add(cap);

    // Door & glowing windows
    const mDoor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.12), woodDarkMat);
    mDoor.position.set(0, 0.48, 1.26);
    mill.add(mDoor);
    const mWin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.12), glowMat);
    mWin.position.set(0, 2.55, 0.96);
    mill.add(mWin);
    const millLight = new THREE.PointLight('#ffaa44', 1.1, 6.5, 1.6);
    millLight.position.set(0, 2.55, 1.45);
    mill.add(millLight);

    // Rotating sail hub + 4 wooden lattice blades
    const hubPivot = new THREE.Group();
    hubPivot.position.set(0, 3.62, 1.06);
    mill.add(hubPivot);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.36, 6), woodDarkMat);
    hub.rotation.x = Math.PI / 2;
    hubPivot.add(hub);

    for (let i = 0; i < 4; i++) {
      const armPivot = new THREE.Group();
      armPivot.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.75, 0.08), woodDarkMat);
      spar.position.y = 1.38;
      spar.castShadow = true;
      armPivot.add(spar);

      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.54, 2.05, 0.03), sailMat);
      sail.position.set(0.28, 1.55, 0.02);
      sail.rotation.y = 0.12;
      sail.castShadow = true;
      armPivot.add(sail);

      hubPivot.add(armPivot);
    }

    // -----------------------------------------------------------------------
    // 3. Arched Wooden Footbridge across the Canal
    // -----------------------------------------------------------------------
    const bridge = new THREE.Group();
    bridge.position.set(0.18, 0.06, 0.72);
    bridge.rotation.y = -0.2;
    root.add(bridge);

    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9;
      const x = (t - 0.5) * 2.15;
      const y = Math.sin(t * Math.PI) * 0.32;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.92), i % 2 === 0 ? woodMat : woodDarkMat);
      plank.position.set(x, y, 0);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bridge.add(plank);
    }
    for (const sz of [-0.42, 0.42]) {
      for (const px of [-0.95, 0, 0.95]) {
        const py = px === 0 ? 0.32 : 0.05;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), woodDarkMat);
        post.position.set(px, py + 0.2, sz);
        bridge.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.06, 0.06), woodMat);
      rail.position.set(0, 0.52, sz);
      bridge.add(rail);
    }

    // -----------------------------------------------------------------------
    // 4. Striped Tulip Flower Fields on the Right Bank
    // -----------------------------------------------------------------------
    const tulipGroup = new THREE.Group();
    root.add(tulipGroup);
    const stemMat = new THREE.MeshStandardMaterial({ color: '#4c8e3e', roughness: 0.85, flatShading: true });
    const rowStartX = 1.65;
    for (let r = 0; r < 4; r++) {
      const colorHex = PALETTE.tulips[r];
      const petalMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.65, flatShading: true });
      const rowX = rowStartX + r * 0.72;
      for (let c = 0; c < 7; c++) {
        const rz = -1.65 + c * 0.54;
        if (Math.hypot(rowX, rz) > ISLAND_RADIUS - 0.7) continue;
        const gy = getGroundY(rowX, rz);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.24, 4), stemMat);
        stem.position.set(rowX, gy + 0.11, rz);
        tulipGroup.add(stem);

        const bulb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), petalMat);
        bulb.position.set(rowX, gy + 0.26, rz);
        bulb.scale.set(0.85, 1.15, 0.85);
        bulb.castShadow = true;
        tulipGroup.add(bulb);
      }
    }

    // White picket fence bordering the tulip patch
    for (let i = 0; i < 6; i++) {
      const fx = 1.55 + i * 0.52;
      const fz = 2.08;
      const gy = getGroundY(fx, fz);
      const picket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.04), whiteMat);
      picket.position.set(fx, gy + 0.2, fz);
      picket.castShadow = true;
      root.add(picket);
    }
    const fRail = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.06, 0.04), whiteMat);
    fRail.position.set(2.85, getGroundY(2.85, 2.08) + 0.24, 2.08);
    root.add(fRail);

    // Leafy rounded trees
    const addTree = (x: number, z: number, s = 1) => {
      const g = new THREE.Group();
      g.position.set(x, getGroundY(x, z) - 0.06, z);
      g.scale.setScalar(s);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.95, 6), woodDarkMat);
      trunk.position.y = 0.45;
      trunk.castShadow = true;
      g.add(trunk);
      const crown = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.68, 1),
        new THREE.MeshStandardMaterial({ color: rng() > 0.5 ? PALETTE.foliageLight : PALETTE.foliageDark, roughness: 0.85, flatShading: true }),
      );
      crown.position.y = 1.32;
      crown.scale.set(1.08, 0.92, 1.05);
      crown.castShadow = true;
      g.add(crown);
      root.add(g);
    };
    addTree(-3.45, 1.65, 1.05);
    addTree(-1.85, 3.15, 0.88);
    addTree(1.85, -3.15, 1.12);
    addTree(3.95, -1.65, 0.92);

    // Garden lamp beside the bridge
    const lx = -1.1;
    const lz = 0.25;
    const ly = getGroundY(lx, lz);
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 1.25, 6), woodDarkMat);
    lPost.position.set(lx, ly + 0.6, lz);
    lPost.castShadow = true;
    root.add(lPost);
    const lBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
    lBulb.position.set(lx, ly + 1.26, lz);
    root.add(lBulb);
    const lampLight = new THREE.PointLight('#ffaa44', 0.9, 5.5, 1.6);
    lampLight.position.set(lx, ly + 1.22, lz);
    root.add(lampLight);

    // Rain streaks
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

    // Animation loop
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

      if (isDark) bgTarget.set(isNight ? '#060a14' : isRain ? '#111827' : '#0f172a');
      else bgTarget.set(isNight ? '#162035' : isRain ? '#c5d1dc' : '#eef1f6');
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgCurr);
        scene.fog.density += ((isRain ? 0.024 : isNight ? 0.018 : 0.013) - scene.fog.density) * 0.06;
      }

      sunLight.intensity += ((isNight ? 0.55 : isRain ? 1.1 : 2.45) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.42 : isRain ? 0.72 : 0.95) - hemiLight.intensity) * 0.06;
      glowMat.emissiveIntensity += ((isNight ? 2.3 : isRain ? 1.2 : 0.42) - glowMat.emissiveIntensity) * 0.08;
      millLight.intensity += ((isNight ? 2.8 : isRain ? 1.2 : 0.3) - millLight.intensity) * 0.08;
      lampLight.intensity += ((isNight ? 2.2 : isRain ? 0.9 : 0.2) - lampLight.intensity) * 0.08;

      // Smoothly spinning Dutch windmill sails (faster in rain/wind)
      hubPivot.rotation.z = -simTime * (isRain ? 1.35 : 0.65);

      rainLines.visible = isRain || rainMat.opacity > 0.01;
      rainMat.opacity += ((isRain ? 0.5 : 0) - rainMat.opacity) * 0.08;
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
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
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
      aria-label="Interactive low-poly Windmill Tulip Valley diorama"
    />
  );
}

export default WindmillTulipValley;
