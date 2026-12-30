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

const SLAB_HALF = 5.5;
const ICE_Y = 0.02;

function getSnowHeight(x: number, z: number): number {
  const backSlope = 1 - smoothstep(0.4, 1.05, Math.hypot((x + 1.8) / 4.2, (z + 2.4) / 3.2));
  const leftDrift = 1 - smoothstep(0.3, 1.0, Math.hypot((x + 3.2) / 2.2, (z - 1.2) / 2.5));
  let h = 0.14 + backSlope * 1.15 + leftDrift * 0.48 + Math.sin(x * 0.65) * 0.07 + Math.cos(z * 0.55) * 0.06;

  // Carve flat frozen ice pond basin in front-right
  const pondDist = Math.hypot((x - 1.95) / 1.95, (z - 1.75) / 1.45);
  const pondMask = 1 - smoothstep(0.65, 1.02, pondDist);
  h = h * (1 - pondMask * 0.92) - pondMask * 0.14;
  return h;
}

const PALETTE = {
  snowLight: new THREE.Color('#f4f7fb'),
  snowShade: new THREE.Color('#d8e4f0'),
  ice: new THREE.Color('#9cd7ee'),
  rockLight: new THREE.Color('#7f8a96'),
  rockDark: new THREE.Color('#414a56'),
  frost: new THREE.Color('#b6cce0'),
  timber: new THREE.Color('#845232'),
  timberDark: new THREE.Color('#53321e'),
  roofDark: new THREE.Color('#343c48'),
  stone: new THREE.Color('#6f7782'),
  spruce: new THREE.Color('#2f5d47'),
  spruceLight: new THREE.Color('#3f785c'),
  skiRed: new THREE.Color('#cf3d32'),
  skiBlue: new THREE.Color('#2f78b8'),
};

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.015, (seed - 0.5) * amount * 0.25, (seed - 0.5) * amount);
  return c;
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
    renderer.toneMappingExposure = 1.04;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#eef1f6');
    scene.fog = new THREE.FogExp2('#eef1f6', 0.015);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const defaultCamPos = new THREE.Vector3(10.8, 7.8, 12.2);
    const defaultTarget = new THREE.Vector3(0.0, 0.85, -0.25);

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
    const hemiLight = new THREE.HemisphereLight('#dceeff', '#7c96b2', 1.05);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff8eb', 2.25);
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

    const rimLight = new THREE.DirectionalLight('#b5d4ff', 0.55);
    rimLight.position.set(-9, 8, -9);
    scene.add(rimLight);

    // Shared materials
    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: PALETTE.snowLight, roughness: 0.78, flatShading: true });
    const timberMat = new THREE.MeshStandardMaterial({ color: PALETTE.timber, roughness: 0.84, flatShading: true });
    const timberDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.timberDark, roughness: 0.88, flatShading: true });
    const stoneMat = new THREE.MeshStandardMaterial({ color: PALETTE.stone, roughness: 0.92, flatShading: true });
    const roofMat = new THREE.MeshStandardMaterial({ color: PALETTE.roofDark, roughness: 0.75, flatShading: true });
    const iceMat = new THREE.MeshStandardMaterial({ color: PALETTE.ice, roughness: 0.14, metalness: 0.18, flatShading: true });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#fff3cc',
      emissive: '#ffaa38',
      emissiveIntensity: 0.55,
      roughness: 0.35,
      flatShading: true,
    });

    const rng = createRng(91234);
    const root = new THREE.Group();
    scene.add(root);

    // -----------------------------------------------------------------------
    // 1. Sculpted snow terrain & cutaway rock-and-frost plinth
    // -----------------------------------------------------------------------
    const segs = 26;
    const terrainRaw = new THREE.PlaneGeometry(SLAB_HALF * 2, SLAB_HALF * 2, segs, segs);
    terrainRaw.rotateX(-Math.PI / 2);
    const tPos = terrainRaw.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tPos.count; i++) {
      tPos.setY(i, getSnowHeight(tPos.getX(i), tPos.getZ(i)));
    }
    tPos.needsUpdate = true;
    const terrainGeo = makeFaceted(terrainRaw, (cx, cy, cz, ny) => {
      const j = hash2D(cx * 2.0, cz * 2.0);
      if (ny < 0.78) return varyColor(PALETTE.snowShade, 0.05, j);
      return varyColor(cy > 0.7 ? PALETTE.snowLight : PALETTE.snowShade, 0.04, j);
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, vcMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    root.add(terrainMesh);

    const baseBot = -1.48;
    const baseWallTop = -0.35;
    const buildWall = (isX: boolean, sign: number) => {
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const u = (i / segs) * SLAB_HALF * 2 - SLAB_HALF;
        const x = isX ? sign * SLAB_HALF : u;
        const z = isX ? u : sign * SLAB_HALF;
        pos.push(x, getSnowHeight(x, z), z);
        pos.push(x, baseWallTop, z);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        if ((isX && sign > 0) || (!isX && sign < 0)) idx.push(a, b, c, c, b, d);
        else idx.push(a, c, b, c, d, b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      const faceted = makeFaceted(g, (cx, cy, cz) => {
        const j = hash2D(cx * 1.4, cz * 1.4);
        return varyColor(cy > 0.05 ? PALETTE.frost : PALETTE.rockLight, 0.06, j);
      });
      const m = new THREE.Mesh(faceted, vcMat);
      m.receiveShadow = true;
      root.add(m);
    };
    buildWall(true, 1);
    buildWall(true, -1);
    buildWall(false, 1);
    buildWall(false, -1);

    const slateBase = new THREE.Mesh(new THREE.BoxGeometry(SLAB_HALF * 2, Math.abs(baseBot - baseWallTop), SLAB_HALF * 2), new THREE.MeshStandardMaterial({ color: PALETTE.rockDark, roughness: 0.9, flatShading: true }));
    slateBase.position.y = (baseBot + baseWallTop) / 2;
    slateBase.receiveShadow = true;
    root.add(slateBase);

    // Frozen ice pond surface
    const icePond = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 1.92, 0.04, 18), iceMat);
    icePond.position.set(1.95, ICE_Y, 1.75);
    icePond.scale.set(1.02, 1, 0.76);
    icePond.receiveShadow = true;
    root.add(icePond);

    // -----------------------------------------------------------------------
    // 2. Cozy A-Frame Ski Cabin with Snow Roof, Chimney & Glowing Windows
    // -----------------------------------------------------------------------
    const cabin = new THREE.Group();
    const cx = -0.75;
    const cz = -1.25;
    cabin.position.set(cx, getSnowHeight(cx, cz) - 0.14, cz);
    cabin.rotation.y = 0.34;
    root.add(cabin);

    // Stone base
    const cabBase = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.55, 3.15), stoneMat);
    cabBase.position.y = 0.18;
    cabBase.castShadow = true;
    cabBase.receiveShadow = true;
    cabin.add(cabBase);

    // Front wooden porch deck
    const porch = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.14, 0.85), timberDarkMat);
    porch.position.set(0, 0.44, 1.55);
    porch.castShadow = true;
    cabin.add(porch);

    // A-frame front/back timber triangle walls
    const triShape = new THREE.Shape();
    triShape.moveTo(-1.35, 0);
    triShape.lineTo(1.35, 0);
    triShape.lineTo(0, 2.35);
    triShape.closePath();
    const aFrameGeo = new THREE.ExtrudeGeometry(triShape, { depth: 2.55, bevelEnabled: false });
    const aFrameBody = new THREE.Mesh(aFrameGeo, timberMat);
    aFrameBody.position.set(0, 0.44, -1.28);
    aFrameBody.castShadow = true;
    aFrameBody.receiveShadow = true;
    cabin.add(aFrameBody);

    // Sloped dark roof panels + thick snow blankets
    for (const side of [-1, 1]) {
      const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.95, 3.05), roofMat);
      roofPanel.position.set(side * 0.78, 1.62, 0.08);
      roofPanel.rotation.z = side * 0.52;
      roofPanel.castShadow = true;
      cabin.add(roofPanel);

      const snowBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 3.0), snowMat);
      snowBlanket.position.set(side * 0.88, 1.68, 0.08);
      snowBlanket.rotation.z = side * 0.52;
      snowBlanket.castShadow = true;
      snowBlanket.receiveShadow = true;
      cabin.add(snowBlanket);
    }

    // Glowing multi-pane cabin windows & wooden door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.96, 0.08), timberDarkMat);
    door.position.set(-0.32, 0.94, 1.29);
    cabin.add(door);

    const bigWin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.08), glowMat);
    bigWin.position.set(0.42, 1.05, 1.29);
    cabin.add(bigWin);

    const loftWin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.08), glowMat);
    loftWin.position.set(0, 1.88, 1.29);
    cabin.add(loftWin);

    // Hanging glowing porch lantern
    const pLantern = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), glowMat);
    pLantern.position.set(-0.92, 1.42, 1.62);
    cabin.add(pLantern);
    const cabinLight = new THREE.PointLight('#ffaa44', 1.4, 7.5, 1.5);
    cabinLight.position.set(0.2, 1.35, 1.95);
    cabin.add(cabinLight);

    // Leaning red & blue skis beside the porch
    const skiMatRed = new THREE.MeshStandardMaterial({ color: PALETTE.skiRed, roughness: 0.45, flatShading: true });
    const skiMatBlue = new THREE.MeshStandardMaterial({ color: PALETTE.skiBlue, roughness: 0.45, flatShading: true });
    for (let i = 0; i < 2; i++) {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.25, 0.04), i === 0 ? skiMatRed : skiMatBlue);
      ski.position.set(1.08 + i * 0.14, 1.02, 1.52);
      ski.rotation.x = -0.22;
      ski.rotation.z = 0.06 * (i === 0 ? -1 : 1);
      ski.castShadow = true;
      cabin.add(ski);
    }

    // Stacked firewood beside cabin
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3 - r; c++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.52, 6), timberDarkMat);
        log.rotation.x = Math.PI / 2;
        log.position.set(-1.58 + c * 0.17 + r * 0.08, 0.45 + r * 0.14, 0.35);
        log.castShadow = true;
        cabin.add(log);
      }
    }

    // Stone chimney + animated smoke puffs
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.35, 0.46), stoneMat);
    chimney.position.set(0.65, 2.38, -0.58);
    chimney.castShadow = true;
    cabin.add(chimney);

    const smokePuffs: Array<{ mesh: THREE.Mesh; phase: number }> = [];
    const smokeBase = new THREE.MeshStandardMaterial({
      color: '#f0f4fa',
      roughness: 1,
      transparent: true,
      opacity: 0.62,
      flatShading: true,
    });
    for (let i = 0; i < 8; i++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), smokeBase.clone());
      cabin.add(puff);
      smokePuffs.push({ mesh: puff, phase: i / 8 });
    }

    // -----------------------------------------------------------------------
    // 3. Snow-Dusted Evergreen Spruce Trees, Fence & Sled
    // -----------------------------------------------------------------------
    const addSpruce = (x: number, z: number, s = 1) => {
      const g = new THREE.Group();
      g.position.set(x, getSnowHeight(x, z) - 0.08, z);
      g.scale.setScalar(s);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.55, 6), timberDarkMat);
      trunk.position.y = 0.25;
      trunk.castShadow = true;
      g.add(trunk);
      for (let t = 0; t < 3; t++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.76 - t * 0.17, 0.85 - t * 0.08, 7),
          new THREE.MeshStandardMaterial({
            color: t % 2 === 0 ? PALETTE.spruce : PALETTE.spruceLight,
            roughness: 0.85,
            flatShading: true,
          }),
        );
        cone.position.y = 0.68 + t * 0.48;
        cone.castShadow = true;
        g.add(cone);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.58 - t * 0.14, 0.34, 7), snowMat);
        cap.position.y = 0.96 + t * 0.48;
        g.add(cap);
      }
      root.add(g);
    };

    addSpruce(-3.55, -2.1, 1.2);
    addSpruce(-3.2, 0.65, 0.95);
    addSpruce(-2.45, -3.55, 1.05);
    addSpruce(2.25, -2.85, 1.12);
    addSpruce(3.45, -1.55, 0.88);
    addSpruce(-1.45, 3.15, 0.82);

    // Little red wooden sled parked on the snow slope
    const sled = new THREE.Group();
    sled.position.set(0.35, getSnowHeight(0.35, 2.35) + 0.06, 2.35);
    sled.rotation.y = 0.65;
    root.add(sled);
    const sledTop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.96), skiMatRed);
    sledTop.position.y = 0.12;
    sledTop.castShadow = true;
    sled.add(sledTop);
    for (const sx of [-0.2, 0.2]) {
      const runner = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 1.08), timberDarkMat);
      runner.position.set(sx, 0.04, 0);
      sled.add(runner);
    }

    // Glowing path lamp post near the pond
    const lx = 0.12;
    const lz = 1.05;
    const ly = getSnowHeight(lx, lz);
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.28, 6), timberDarkMat);
    lPost.position.set(lx, ly + 0.58, lz);
    lPost.castShadow = true;
    root.add(lPost);
    const lBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
    lBulb.position.set(lx, ly + 1.25, lz);
    root.add(lBulb);
    const pathLight = new THREE.PointLight('#ffaa44', 0.9, 5.5, 1.6);
    pathLight.position.set(lx, ly + 1.2, lz);
    root.add(pathLight);

    // -----------------------------------------------------------------------
    // 4. Falling Snowflakes (heavier blizzard on weather="rain")
    // -----------------------------------------------------------------------
    const flakeCount = 260;
    const flakePos = new Float32Array(flakeCount * 3);
    const flakeSeeds = new Float32Array(flakeCount * 4);
    for (let i = 0; i < flakeCount; i++) {
      flakeSeeds[i * 4] = (rng() - 0.5) * 12;
      flakeSeeds[i * 4 + 1] = rng() * 8.5;
      flakeSeeds[i * 4 + 2] = (rng() - 0.5) * 12;
      flakeSeeds[i * 4 + 3] = 0.55 + rng() * 0.65;
    }
    const flakeGeo = new THREE.BufferGeometry();
    flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
    const flakeMat = new THREE.PointsMaterial({
      color: '#ffffff',
      size: 0.12,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const snowflakes = new THREE.Points(flakeGeo, flakeMat);
    scene.add(snowflakes);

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
      else bgTarget.set(isNight ? '#162035' : isStorm ? '#c4d1de' : '#eef1f6');
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgCurr);
        scene.fog.density += ((isStorm ? 0.025 : isNight ? 0.018 : 0.013) - scene.fog.density) * 0.06;
      }

      sunLight.intensity += ((isNight ? 0.58 : isStorm ? 1.15 : 2.25) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.45 : isStorm ? 0.78 : 1.05) - hemiLight.intensity) * 0.06;
      glowMat.emissiveIntensity += ((isNight ? 2.3 : isStorm ? 1.25 : 0.5) - glowMat.emissiveIntensity) * 0.08;
      cabinLight.intensity += ((isNight ? 3.2 : isStorm ? 1.5 : 0.45) - cabinLight.intensity) * 0.08;
      pathLight.intensity += ((isNight ? 2.1 : isStorm ? 0.9 : 0.25) - pathLight.intensity) * 0.08;

      // Smoke rising from chimney
      for (const sp of smokePuffs) {
        const t = (simTime * 0.34 + sp.phase) % 1;
        sp.mesh.position.set(
          0.65 + Math.sin(t * 4.5 + sp.phase * 6) * 0.14 + t * (isStorm ? 0.85 : 0.32),
          3.15 + t * 1.65,
          -0.58 + t * 0.18,
        );
        sp.mesh.scale.setScalar(0.6 + t * 1.75);
        (sp.mesh.material as THREE.MeshStandardMaterial).opacity = Math.sin(t * Math.PI) * 0.55;
      }

      // Snowfall (gentle flurry normally, wind-blown blizzard in storm mode)
      const fA = flakeGeo.attributes.position as THREE.BufferAttribute;
      const spdMult = isStorm ? 3.2 : 1.0;
      const windDrift = isStorm ? 1.65 : 0.35;
      for (let i = 0; i < flakeCount; i++) {
        const bx = flakeSeeds[i * 4];
        const by = flakeSeeds[i * 4 + 1];
        const bz = flakeSeeds[i * 4 + 2];
        const sp = flakeSeeds[i * 4 + 3] * spdMult;
        const y = ((by - simTime * sp) % 8.5 + 8.5) % 8.5 - 0.8;
        const x = bx + Math.sin(simTime * 0.9 + i) * 0.35 + ((simTime * windDrift * 0.4) % 4) - 2;
        fA.setXYZ(i, x, y, bz);
      }
      fA.needsUpdate = true;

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
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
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
      aria-label="Interactive low-poly Snowy Ski Cabin diorama"
    />
  );
}

export default SnowySkiCabin;
