import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface SakuraShrineDioramaProps {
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

function hash3D(x: number, y: number, z: number): number {
  const qx = Math.round(x * 100);
  const qy = Math.round(y * 100);
  const qz = Math.round(z * 100);
  let n = Math.imul(qx, 374761393) + Math.imul(qy, 668265263) + Math.imul(qz, 2147483647);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Low-poly geometry helpers (watertight displacement + crisp face colors)
// ---------------------------------------------------------------------------
function makeFaceted(
  source: THREE.BufferGeometry,
  colorFn: (cx: number, cy: number, cz: number, ny: number, idx: number) => THREE.Color,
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
    const c = colorFn(cx, cy, cz, ny, i / 3);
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

function displaceWatertight(
  geo: THREE.BufferGeometry,
  amount: number,
  scale = 1,
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = hash3D(v.x * scale, v.y * scale, v.z * scale) - 0.5;
    const n2 = hash3D(v.x * scale + 13.7, v.y * scale - 7.1, v.z * scale + 3.3) - 0.5;
    const n3 = hash3D(v.x * scale - 5.3, v.y * scale + 11.9, v.z * scale - 9.7) - 0.5;
    v.x += n1 * amount;
    v.y += n2 * amount * 0.78;
    v.z += n3 * amount;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// World layout & terrain heightfield
// ---------------------------------------------------------------------------
const ISLAND_RADIUS = 6.2;
const WATER_Y = -0.16;

function pondMask(x: number, z: number): number {
  // Organic kidney-shaped pond sweeping across the center of the diorama
  const dx = x - 0.05;
  const dz = z - 0.25 - Math.sin(x * 0.55) * 0.38;
  const dist = Math.sqrt((dx / 2.75) ** 2 + (dz / 1.92) ** 2);
  return 1 - smoothstep(0.62, 1.06, dist);
}

function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const edgeDrop = smoothstep(ISLAND_RADIUS - 0.9, ISLAND_RADIUS + 0.15, r) * 0.22;

  // Base meadow gentle undulation
  let h = 0.06 + Math.sin(x * 0.65) * 0.04 + Math.cos(z * 0.7) * 0.04;

  // Shrine plateau in back-right
  const shrineDist = Math.hypot((x - 2.35) / 2.55, (z + 2.35) / 2.35);
  const shrinePlateau = 1 - smoothstep(0.66, 1.18, shrineDist);
  h = Math.max(h, 0.06 + shrinePlateau * 0.86);

  // Waterfall cliff in back-left
  const cliffDist = Math.hypot((x + 2.75) / 2.05, (z + 2.5) / 1.85);
  const cliffMound = 1 - smoothstep(0.45, 1.18, cliffDist);
  const secondaryCliff = 1 - smoothstep(0.3, 1.05, Math.hypot((x + 1.45) / 1.4, (z + 3.25) / 1.25));
  h = Math.max(h, 0.06 + cliffMound * 1.95, 0.06 + secondaryCliff * 1.42);

  // Small mossy knoll near front-right behind the tea bench
  const knollDist = Math.hypot((x - 3.9) / 1.55, (z - 1.55) / 1.45);
  const knoll = 1 - smoothstep(0.3, 1.05, knollDist);
  h += knoll * 0.26;

  // Slight depression carved under the pond
  const pond = pondMask(x, z);
  const floorDepth = 0.62 + Math.sin(x * 1.2 + z) * 0.06;
  h = h * (1 - pond * 0.95) - pond * floorDepth;

  return h - edgeDrop;
}

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------
const PALETTE = {
  grassLight: new THREE.Color('#78b45c'),
  grassMid: new THREE.Color('#5e9b4a'),
  grassDeep: new THREE.Color('#477c3b'),
  moss: new THREE.Color('#6ca84e'),
  sand: new THREE.Color('#d7c299'),
  pebble: new THREE.Color('#b6a78b'),
  pondBed: new THREE.Color('#2c6b6e'),
  pondBedDeep: new THREE.Color('#1d4b52'),
  rockLight: new THREE.Color('#8e959c'),
  rockMid: new THREE.Color('#6d757e'),
  rockDark: new THREE.Color('#4d555e'),
  soilTop: new THREE.Color('#7c5a40'),
  soilMid: new THREE.Color('#5c412f'),
  plinthBase: new THREE.Color('#353c47'),
  vermilion: new THREE.Color('#d13f32'),
  vermilionDark: new THREE.Color('#9f2920'),
  creamWall: new THREE.Color('#efe4cd'),
  woodDark: new THREE.Color('#4d3324'),
  woodMid: new THREE.Color('#7d5238'),
  woodDeck: new THREE.Color('#a06c47'),
  roofIndigo: new THREE.Color('#2c3548'),
  roofEdge: new THREE.Color('#3d4961'),
  gold: new THREE.Color('#e6b84c'),
  stoneLantern: new THREE.Color('#9ea2a6'),
  stoneDark: new THREE.Color('#757b82'),
  sakuraLight: new THREE.Color('#ffd6e4'),
  sakuraMid: new THREE.Color('#f7a9c4'),
  sakuraDeep: new THREE.Color('#e87ea5'),
  trunk: new THREE.Color('#4e3629'),
  bamboo: new THREE.Color('#6ca34f'),
  bambooDark: new THREE.Color('#4e7d3a'),
  lotusPad: new THREE.Color('#4f9451'),
  lotusFlower: new THREE.Color('#f9b4cb'),
  water: new THREE.Color('#42b8c2'),
  foam: new THREE.Color('#e9fbff'),
  parasolRed: new THREE.Color('#c9392f'),
};

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.02, (seed - 0.5) * amount * 0.4, (seed - 0.5) * amount);
  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function SakuraShrineDiorama({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: SakuraShrineDioramaProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const propsRef = useRef({
    playing,
    speed,
    skyMode,
    weather,
    stageTheme,
  });

  const resetGoalRef = useRef(0);
  const prevResetSignalRef = useRef(resetSignal);

  useEffect(() => {
    propsRef.current = { playing, speed, skyMode, weather, stageTheme };
  }, [playing, speed, skyMode, weather, stageTheme]);

  useEffect(() => {
    if (resetSignal !== prevResetSignalRef.current) {
      prevResetSignalRef.current = resetSignal;
      resetGoalRef.current = 1;
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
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
    scene.fog = new THREE.FogExp2('#eef1f6', 0.015);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Camera framed generously around the entire diorama
    const defaultCamPos = new THREE.Vector3(10.8, 7.6, 12.6);
    const defaultTarget = new THREE.Vector3(0.15, 0.65, -0.15);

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

    // -----------------------------------------------------------------------
    // Lights
    // -----------------------------------------------------------------------
    const hemiLight = new THREE.HemisphereLight('#d6ebff', '#5d7a52', 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2d6', 2.45);
    sunLight.position.set(11, 15, 8);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    const shadowExtent = 9.2;
    sunLight.shadow.camera.left = -shadowExtent;
    sunLight.shadow.camera.right = shadowExtent;
    sunLight.shadow.camera.top = shadowExtent;
    sunLight.shadow.camera.bottom = -shadowExtent;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#9dc8ff', 0.55);
    rimLight.position.set(-10, 7, -9);
    scene.add(rimLight);

    const lightningLight = new THREE.PointLight('#dceeff', 0, 50, 1.5);
    lightningLight.position.set(-4, 14, -4);
    scene.add(lightningLight);

    // -----------------------------------------------------------------------
    // Shared materials
    // -----------------------------------------------------------------------
    const vertexColorMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.03,
      flatShading: true,
    });

    const woodMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodMid,
      roughness: 0.82,
      metalness: 0.02,
      flatShading: true,
    });

    const woodDarkMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodDark,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true,
    });

    const deckMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodDeck,
      roughness: 0.78,
      metalness: 0.02,
      flatShading: true,
    });

    const vermilionMat = new THREE.MeshStandardMaterial({
      color: PALETTE.vermilion,
      roughness: 0.52,
      metalness: 0.06,
      flatShading: true,
    });

    const roofMat = new THREE.MeshStandardMaterial({
      color: PALETTE.roofIndigo,
      roughness: 0.62,
      metalness: 0.14,
      flatShading: true,
    });

    const creamMat = new THREE.MeshStandardMaterial({
      color: PALETTE.creamWall,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    });

    const goldMat = new THREE.MeshStandardMaterial({
      color: PALETTE.gold,
      roughness: 0.34,
      metalness: 0.72,
      flatShading: true,
    });

    const stoneMat = new THREE.MeshStandardMaterial({
      color: PALETTE.stoneLantern,
      roughness: 0.9,
      metalness: 0.03,
      flatShading: true,
    });

    const stoneDarkMat = new THREE.MeshStandardMaterial({
      color: PALETTE.stoneDark,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });

    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: '#fff1cc',
      emissive: '#ffaa44',
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.0,
      flatShading: true,
    });

    const shojiGlowMat = new THREE.MeshStandardMaterial({
      color: '#fff4d9',
      emissive: '#ff9d3b',
      emissiveIntensity: 0.28,
      roughness: 0.5,
      metalness: 0.0,
      flatShading: true,
    });

    const waterMat = new THREE.MeshStandardMaterial({
      color: PALETTE.water,
      roughness: 0.18,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
      flatShading: true,
    });

    const foamMat = new THREE.MeshStandardMaterial({
      color: PALETTE.foam,
      emissive: '#d8f6ff',
      emissiveIntensity: 0.12,
      roughness: 0.35,
      metalness: 0.0,
      transparent: true,
      opacity: 0.86,
      flatShading: true,
    });

    const rng = createRng(20260409);
    const root = new THREE.Group();
    scene.add(root);

    // -----------------------------------------------------------------------
    // 1. Sculpted terrain surface & cutaway diorama plinth
    // -----------------------------------------------------------------------
    const terrainGroup = new THREE.Group();
    root.add(terrainGroup);

    // Radial polar disc mesh so the silhouette is smoothly octagonal/circular
    const radialSegs = 28;
    const angularSegs = 36;
    const terrainPositions: number[] = [];
    const terrainIndices: number[] = [];

    // Center vertex
    terrainPositions.push(0, getTerrainHeight(0, 0), 0);
    for (let rIdx = 1; rIdx <= radialSegs; rIdx++) {
      const rr = (rIdx / radialSegs) * ISLAND_RADIUS;
      for (let aIdx = 0; aIdx < angularSegs; aIdx++) {
        const theta = (aIdx / angularSegs) * Math.PI * 2;
        const x = Math.cos(theta) * rr;
        const z = Math.sin(theta) * rr;
        const y = getTerrainHeight(x, z);
        terrainPositions.push(x, y, z);
      }
    }

    // Center fan
    for (let aIdx = 0; aIdx < angularSegs; aIdx++) {
      const next = (aIdx + 1) % angularSegs;
      terrainIndices.push(0, 1 + next, 1 + aIdx);
    }
    // Rings
    for (let rIdx = 1; rIdx < radialSegs; rIdx++) {
      const ringStart = 1 + (rIdx - 1) * angularSegs;
      const nextStart = 1 + rIdx * angularSegs;
      for (let aIdx = 0; aIdx < angularSegs; aIdx++) {
        const next = (aIdx + 1) % angularSegs;
        terrainIndices.push(ringStart + aIdx, ringStart + next, nextStart + aIdx);
        terrainIndices.push(ringStart + next, nextStart + next, nextStart + aIdx);
      }
    }

    const rawTerrain = new THREE.BufferGeometry();
    rawTerrain.setAttribute('position', new THREE.Float32BufferAttribute(terrainPositions, 3));
    rawTerrain.setIndex(terrainIndices);

    const terrainGeo = makeFaceted(rawTerrain, (cx, cy, cz, ny) => {
      const jitter = hash2D(cx * 2.1, cz * 2.1);
      if (cy < WATER_Y - 0.14) {
        return varyColor(cy < WATER_Y - 0.36 ? PALETTE.pondBedDeep : PALETTE.pondBed, 0.08, jitter);
      }
      if (cy < WATER_Y + 0.12 && pondMask(cx, cz) > 0.05) {
        return varyColor(jitter > 0.55 ? PALETTE.sand : PALETTE.pebble, 0.06, jitter);
      }
      if (ny < 0.72) {
        return varyColor(cy > 0.9 ? PALETTE.rockLight : PALETTE.rockMid, 0.1, jitter);
      }
      const grassBase = cy > 0.75 ? PALETTE.grassLight : cy > 0.2 ? PALETTE.grassMid : PALETTE.moss;
      return varyColor(grassBase, 0.08, jitter);
    });

    const terrainMesh = new THREE.Mesh(terrainGeo, vertexColorMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    terrainGroup.add(terrainMesh);

    // Cutaway plinth skirt (soil layer + dark slate base band)
    const plinthSoilBottom = -0.82;
    const plinthBaseBottom = -1.65;
    const skirtPositions: number[] = [];
    const skirtIndices: number[] = [];

    const outerStart = 1 + (radialSegs - 1) * angularSegs;
    for (let aIdx = 0; aIdx < angularSegs; aIdx++) {
      const idx = outerStart + aIdx;
      const x = terrainPositions[idx * 3];
      const y = terrainPositions[idx * 3 + 1];
      const z = terrainPositions[idx * 3 + 2];
      // 3 rings: top edge, soil bottom, chamfered slate bottom
      skirtPositions.push(x, y, z);
      skirtPositions.push(x * 0.985, plinthSoilBottom, z * 0.985);
      skirtPositions.push(x * 0.91, plinthBaseBottom, z * 0.91);
    }
    // Bottom center vertex
    const botCenterIdx = angularSegs * 3;
    skirtPositions.push(0, plinthBaseBottom, 0);

    for (let aIdx = 0; aIdx < angularSegs; aIdx++) {
      const next = (aIdx + 1) % angularSegs;
      const t0 = aIdx * 3;
      const t1 = next * 3;
      // Soil wall
      skirtIndices.push(t0, t1, t0 + 1);
      skirtIndices.push(t1, t1 + 1, t0 + 1);
      // Slate wall
      skirtIndices.push(t0 + 1, t1 + 1, t0 + 2);
      skirtIndices.push(t1 + 1, t1 + 2, t0 + 2);
      // Underside cap
      skirtIndices.push(t0 + 2, t1 + 2, botCenterIdx);
    }

    const rawSkirt = new THREE.BufferGeometry();
    rawSkirt.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
    rawSkirt.setIndex(skirtIndices);
    const skirtGeo = makeFaceted(rawSkirt, (cx, cy, cz, ny) => {
      const j = hash2D(cx * 1.4, cz * 1.4);
      if (ny < -0.8) return PALETTE.plinthBase.clone();
      if (cy > plinthSoilBottom - 0.08) {
        return varyColor(cy > -0.35 ? PALETTE.soilTop : PALETTE.soilMid, 0.07, j);
      }
      return varyColor(PALETTE.plinthBase, 0.06, j);
    });
    const skirtMesh = new THREE.Mesh(skirtGeo, vertexColorMat);
    skirtMesh.receiveShadow = true;
    skirtMesh.castShadow = true;
    terrainGroup.add(skirtMesh);

    // Subtle rim bevel ring on the plinth bottom for gallery polish
    const baseRimGeo = new THREE.CylinderGeometry(
      ISLAND_RADIUS * 0.915,
      ISLAND_RADIUS * 0.895,
      0.14,
      angularSegs,
    );
    const baseRim = new THREE.Mesh(baseRimGeo, stoneDarkMat);
    baseRim.position.y = plinthBaseBottom - 0.06;
    baseRim.receiveShadow = true;
    terrainGroup.add(baseRim);

    // -----------------------------------------------------------------------
    // 2. Pond water plane (animated subtle low-poly ripples)
    // -----------------------------------------------------------------------
    const waterGeo = new THREE.CircleGeometry(3.45, 24);
    waterGeo.rotateX(-Math.PI / 2);
    const waterPosAttr = waterGeo.attributes.position as THREE.BufferAttribute;
    const waterBaseY = new Float32Array(waterPosAttr.count);
    for (let i = 0; i < waterPosAttr.count; i++) {
      waterBaseY[i] = waterPosAttr.getY(i);
    }
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.set(0.05, WATER_Y, 0.25);
    waterMesh.scale.set(0.95, 1, 0.72);
    waterMesh.receiveShadow = true;
    root.add(waterMesh);

    // -----------------------------------------------------------------------
    // 3. Waterfall cliff rocks, cascading water ribbons, & ripple rings
    // -----------------------------------------------------------------------
    const addRock = (
      x: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      yOffset = -0.1,
      tone: 'light' | 'mid' | 'dark' = 'mid',
    ) => {
      const baseGeo = displaceWatertight(new THREE.DodecahedronGeometry(0.55, 0), 0.16, 2.2);
      const geo = makeFaceted(baseGeo, (cx, cy, cz, ny) => {
        const j = hash3D(cx + x, cy, cz + z);
        if (ny > 0.65 && yOffset > -0.25) return varyColor(PALETTE.moss, 0.08, j);
        const col =
          tone === 'light'
            ? PALETTE.rockLight
            : tone === 'dark'
              ? PALETTE.rockDark
              : PALETTE.rockMid;
        return varyColor(col, 0.12, j);
      });
      const mesh = new THREE.Mesh(geo, vertexColorMat);
      const gy = getTerrainHeight(x, z);
      mesh.position.set(x, gy + yOffset + sy * 0.26, z);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    };

    // Frame the cliff & waterfall ledge
    addRock(-2.8, -2.55, 1.55, 1.35, 1.25, 0.0, 'dark');
    addRock(-2.15, -2.1, 1.2, 0.95, 1.1, -0.05, 'mid');
    addRock(-1.45, -1.75, 0.9, 0.65, 0.85, -0.12, 'mid');
    addRock(-2.9, -1.4, 1.05, 0.72, 0.95, -0.08, 'light');
    addRock(-1.1, -2.95, 1.15, 0.9, 1.0, -0.05, 'dark');
    addRock(-2.2, -3.55, 1.35, 1.15, 1.15, 0.0, 'mid');

    // Pondside & garden boulders
    addRock(-2.45, 0.45, 0.72, 0.44, 0.68, -0.08, 'light');
    addRock(-2.1, 0.92, 0.46, 0.34, 0.48, -0.06, 'mid');
    addRock(2.25, 0.85, 0.82, 0.46, 0.62, -0.1, 'mid');
    addRock(2.75, 0.42, 0.52, 0.35, 0.5, -0.08, 'light');
    addRock(0.45, 2.25, 0.65, 0.38, 0.55, -0.1, 'mid');
    addRock(-0.2, 2.45, 0.42, 0.28, 0.42, -0.08, 'light');
    addRock(4.2, -1.2, 0.88, 0.52, 0.75, -0.08, 'mid');
    addRock(4.55, -0.55, 0.55, 0.36, 0.52, -0.06, 'dark');
    addRock(-4.2, 1.1, 0.7, 0.42, 0.62, -0.08, 'mid');

    // Cascading waterfall stream strips
    const waterfallGroup = new THREE.Group();
    root.add(waterfallGroup);
    const fallMat = new THREE.MeshStandardMaterial({
      color: '#7edbe4',
      emissive: '#4aaeb8',
      emissiveIntensity: 0.14,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    });

    const fallDrops: Array<{ mesh: THREE.Mesh; phase: number; basePos: THREE.Vector3 }> = [];
    const fallCurvePts = [
      new THREE.Vector3(-2.35, 1.85, -2.1),
      new THREE.Vector3(-1.95, 1.52, -1.72),
      new THREE.Vector3(-1.62, 0.78, -1.35),
      new THREE.Vector3(-1.42, WATER_Y + 0.02, -1.08),
    ];
    const fallCurve = new THREE.CatmullRomCurve3(fallCurvePts);
    const fallTube = new THREE.Mesh(
      new THREE.TubeGeometry(fallCurve, 12, 0.28, 5, false),
      fallMat,
    );
    fallTube.scale.set(1.2, 0.75, 0.85);
    fallTube.position.set(0.18, 0.1, 0.08);
    waterfallGroup.add(fallTube);

    // Animated foam beads riding down the waterfall
    for (let i = 0; i < 16; i++) {
      const s = 0.08 + rng() * 0.11;
      const bead = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), foamMat);
      const phase = rng();
      const basePos = new THREE.Vector3((rng() - 0.5) * 0.34, 0, (rng() - 0.5) * 0.22);
      waterfallGroup.add(bead);
      fallDrops.push({ mesh: bead, phase, basePos });
    }

    // Expanding pond ripple rings at splash zone
    const rippleRings: Array<{ mesh: THREE.Mesh; phase: number }> = [];
    for (let i = 0; i < 3; i++) {
      const ringGeo = new THREE.RingGeometry(0.16, 0.24, 18);
      ringGeo.rotateX(-Math.PI / 2);
      const rMat = foamMat.clone();
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.set(-1.35, WATER_Y + 0.025, -0.95);
      root.add(ring);
      rippleRings.push({ mesh: ring, phase: i / 3 });
    }

    // -----------------------------------------------------------------------
    // 4. Hero Structure: Shinto Shrine & Stone Foundation on Upper Terrace
    // -----------------------------------------------------------------------
    const shrineGroup = new THREE.Group();
    const shrineX = 2.35;
    const shrineZ = -2.35;
    const terraceY = 0.92;
    shrineGroup.position.set(shrineX, terraceY, shrineZ);
    shrineGroup.rotation.y = -0.34;
    root.add(shrineGroup);

    // Ishigaki stone foundation skirt embedded deeply into the hillside
    const foundationGeo = new THREE.BoxGeometry(3.2, 0.85, 2.55);
    const foundation = new THREE.Mesh(foundationGeo, stoneDarkMat);
    foundation.position.y = -0.22;
    foundation.castShadow = true;
    foundation.receiveShadow = true;
    shrineGroup.add(foundation);

    // Coping rim around top of stone foundation
    const coping = new THREE.Mesh(new THREE.BoxGeometry(3.34, 0.14, 2.68), stoneMat);
    coping.position.y = 0.24;
    coping.castShadow = true;
    coping.receiveShadow = true;
    shrineGroup.add(coping);

    // Wooden veranda platform
    const veranda = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.16, 2.15), deckMat);
    veranda.position.y = 0.39;
    veranda.castShadow = true;
    veranda.receiveShadow = true;
    shrineGroup.add(veranda);

    // Veranda vermilion railings
    const addRailSegment = (x1: number, z1: number, x2: number, z2: number, y: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ang = Math.atan2(x2 - x1, z2 - z1);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), vermilionMat);
      bar.position.set((x1 + x2) / 2, y + 0.32, (z1 + z2) / 2);
      bar.rotation.y = ang;
      bar.castShadow = true;
      shrineGroup.add(bar);

      const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, len), vermilionMat);
      midBar.position.set((x1 + x2) / 2, y + 0.18, (z1 + z2) / 2);
      midBar.rotation.y = ang;
      shrineGroup.add(midBar);
    };
    const addRailPost = (x: number, z: number, y: number) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.11), vermilionMat);
      post.position.set(x, y + 0.21, z);
      post.castShadow = true;
      shrineGroup.add(post);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), goldMat);
      cap.position.set(x, y + 0.44, z);
      shrineGroup.add(cap);
    };
    const ry = 0.47;
    addRailSegment(-1.35, -1.0, 1.35, -1.0, ry);
    addRailSegment(-1.35, -1.0, -1.35, 1.0, ry);
    addRailSegment(1.35, -1.0, 1.35, 1.0, ry);
    addRailSegment(-1.35, 1.0, -0.48, 1.0, ry);
    addRailSegment(0.48, 1.0, 1.35, 1.0, ry);
    addRailPost(-1.35, -1.0, ry);
    addRailPost(1.35, -1.0, ry);
    addRailPost(-1.35, 1.0, ry);
    addRailPost(1.35, 1.0, ry);
    addRailPost(-0.48, 1.0, ry);
    addRailPost(0.48, 1.0, ry);

    // Main shrine cream plaster walls
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 1.48), creamMat);
    body.position.set(0, 1.09, -0.06);
    body.castShadow = true;
    body.receiveShadow = true;
    shrineGroup.add(body);

    // Timber corner & intermediate vermilion pillars
    const pillarCoords: Array<[number, number]> = [
      [-1.06, -0.8],
      [1.06, -0.8],
      [-1.06, 0.68],
      [1.06, 0.68],
      [-0.46, 0.68],
      [0.46, 0.68],
      [-0.46, 0.98],
      [0.46, 0.98],
    ];
    for (const [px, pz] of pillarCoords) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 1.32, 8), vermilionMat);
      p.position.set(px, 1.12, pz);
      p.castShadow = true;
      shrineGroup.add(p);
    }

    // Glowing shoji paper sliding doorway & side windows
    const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.96, 0.06), shojiGlowMat);
    doorGlow.position.set(0, 0.98, 0.69);
    shrineGroup.add(doorGlow);

    // Lattice frame across shoji door
    for (let i = -1; i <= 1; i++) {
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.98, 0.08), woodDarkMat);
      vBar.position.set(i * 0.26, 0.98, 0.7);
      shrineGroup.add(vBar);
    }
    for (let j = 0; j <= 3; j++) {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.03, 0.08), woodDarkMat);
      hBar.position.set(0, 0.56 + j * 0.26, 0.7);
      shrineGroup.add(hBar);
    }

    // Side glowing shoji windows
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.56), shojiGlowMat);
      win.position.set(side * 1.06, 1.12, -0.06);
      shrineGroup.add(win);
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.05), woodDarkMat);
      winFrame.position.set(side * 1.07, 1.12, -0.06);
      shrineGroup.add(winFrame);
    }

    // Curved layered dark-indigo gable roof (irimoya inspired)
    const buildShrineRoof = () => {
      const roofGroup = new THREE.Group();
      roofGroup.position.set(0, 1.76, -0.02);

      // Lower flared eaves skirt
      const lowerRoof = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.14, 2.72), roofMat);
      lowerRoof.position.y = 0.0;
      lowerRoof.castShadow = true;
      lowerRoof.receiveShadow = true;
      roofGroup.add(lowerRoof);

      // Vermilion underside fascia beam
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.12, 1.98), vermilionMat);
      fascia.position.y = -0.1;
      roofGroup.add(fascia);

      // Sloped roof planes built with pitched boxes + upturned ridge finials
      for (const side of [-1, 1]) {
        const slope = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 1.52), roofMat);
        slope.position.set(0, 0.42, side * 0.58);
        slope.rotation.x = side * 0.46;
        slope.castShadow = true;
        slope.receiveShadow = true;
        roofGroup.add(slope);

        // Tile rib accents
        for (let i = -3; i <= 3; i++) {
          const rib = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, 0.19, 1.56),
            new THREE.MeshStandardMaterial({
              color: PALETTE.roofEdge,
              roughness: 0.65,
              metalness: 0.16,
              flatShading: true,
            }),
          );
          rib.position.set(i * 0.46, 0.44, side * 0.58);
          rib.rotation.x = side * 0.46;
          roofGroup.add(rib);
        }
      }

      // Main triangular gable ends filling the slope interior
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-1.18, 0);
      gableShape.lineTo(1.18, 0);
      gableShape.lineTo(0, 0.72);
      gableShape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 2.38, bevelEnabled: false });
      gableGeo.rotateY(Math.PI / 2);
      const gableMesh = new THREE.Mesh(gableGeo, creamMat);
      gableMesh.position.set(-1.19, 0.08, 0);
      gableMesh.castShadow = true;
      roofGroup.add(gableMesh);

      // Heavy ridge beam with golden end caps
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.22, 0.28), roofMat);
      ridge.position.y = 0.82;
      ridge.castShadow = true;
      roofGroup.add(ridge);

      for (const side of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.34), goldMat);
        cap.position.set(side * 1.72, 0.85, 0);
        roofGroup.add(cap);

        // Chigi-style decorative crossed finial horn
        const chigi = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), goldMat);
        chigi.position.set(side * 1.32, 1.0, 0);
        chigi.rotation.x = side * 0.3;
        roofGroup.add(chigi);
      }

      // Front entrance canopy overhang (chidori-hafu style porch roof)
      const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.12, 0.92), roofMat);
      porchRoof.position.set(0, -0.08, 1.24);
      porchRoof.rotation.x = 0.24;
      porchRoof.castShadow = true;
      roofGroup.add(porchRoof);

      const porchBeam = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 0.12), vermilionMat);
      porchBeam.position.set(0, -0.22, 1.0);
      roofGroup.add(porchBeam);

      return roofGroup;
    };
    shrineGroup.add(buildShrineRoof());

    // Offering box (saisen-bako)
    const offeringBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.38), woodDarkMat);
    offeringBox.position.set(0, 0.61, 0.98);
    offeringBox.castShadow = true;
    shrineGroup.add(offeringBox);

    const offeringSlats = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.3), goldMat);
    offeringSlats.position.set(0, 0.76, 0.98);
    shrineGroup.add(offeringSlats);

    // Braided sacred rope (shimenawa) with white shide streamers
    const ropePts = [
      new THREE.Vector3(-0.46, 1.56, 0.99),
      new THREE.Vector3(0, 1.46, 1.02),
      new THREE.Vector3(0.46, 1.56, 0.99),
    ];
    const ropeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePts), 10, 0.048, 6, false);
    const ropeMesh = new THREE.Mesh(ropeGeo, new THREE.MeshStandardMaterial({ color: '#d7be7c', roughness: 0.9, flatShading: true }));
    shrineGroup.add(ropeMesh);
    for (const sx of [-0.26, 0, 0.26]) {
      const shide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.02), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }));
      shide.position.set(sx, 1.38 + Math.abs(sx) * 0.14, 1.02);
      shide.rotation.z = sx * 0.4;
      shrineGroup.add(shide);
    }

    // Swinging hanging chōchin lanterns under the porch eaves
    const swingingLanterns: Array<{ pivot: THREE.Group; phase: number }> = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.56, 1.62, 1.18);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 5), woodDarkMat);
      cord.position.y = -0.1;
      pivot.add(cord);

      const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 8), lanternGlowMat);
      lanternBody.position.y = -0.32;
      pivot.add(lanternBody);

      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.05, 8), woodDarkMat);
      capTop.position.y = -0.19;
      pivot.add(capTop);
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.05, 8), woodDarkMat);
      capBot.position.y = -0.45;
      pivot.add(capBot);

      shrineGroup.add(pivot);
      swingingLanterns.push({ pivot, phase: side * 0.9 });
    }

    // Warm shrine point light for night glow
    const shrineLight = new THREE.PointLight('#ffaa44', 1.4, 7.5, 1.6);
    shrineLight.position.set(0, 1.3, 1.5);
    shrineGroup.add(shrineLight);

    // Stone steps descending from the shrine front toward the bridge
    const stepCount = 5;
    for (let i = 0; i < stepCount; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 0.34), stoneMat);
      step.position.set(0, 0.32 - i * 0.18, 1.35 + i * 0.28);
      step.castShadow = true;
      step.receiveShadow = true;
      shrineGroup.add(step);
    }

    // Ema wishing plaque rack beside the shrine
    const emaGroup = new THREE.Group();
    emaGroup.position.set(1.88, 0.0, 0.35);
    emaGroup.rotation.y = 0.25;
    shrineGroup.add(emaGroup);
    for (const sx of [-0.42, 0.42]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.05, 0.09), woodDarkMat);
      post.position.set(sx, 0.45, 0);
      post.castShadow = true;
      emaGroup.add(post);
    }
    const emaRoof = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 0.42), roofMat);
    emaRoof.position.set(0, 0.98, 0);
    emaRoof.rotation.x = 0.15;
    emaRoof.castShadow = true;
    emaGroup.add(emaRoof);
    for (const rowY of [0.72, 0.5]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 0.04), woodMat);
      bar.position.set(0, rowY, 0);
      emaGroup.add(bar);
      for (let k = -2; k <= 2; k++) {
        const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.02), creamMat);
        plaque.position.set(k * 0.155, rowY - 0.1, 0.03);
        plaque.rotation.z = (rng() - 0.5) * 0.16;
        emaGroup.add(plaque);
      }
    }

    // Incense burner (kōro) with rising smoke wisps
    const incensePos = new THREE.Vector3(0.95, 0.05, 2.05);
    const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.18, 8), stoneDarkMat);
    burnerBase.position.copy(incensePos);
    burnerBase.castShadow = true;
    shrineGroup.add(burnerBase);
    const burnerBowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.15, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: '#4c5e56', roughness: 0.4, metalness: 0.6, flatShading: true }),
    );
    burnerBowl.position.set(incensePos.x, incensePos.y + 0.18, incensePos.z);
    burnerBowl.castShadow = true;
    shrineGroup.add(burnerBowl);

    const smokePuffs: Array<{ mesh: THREE.Mesh; phase: number; driftX: number; driftZ: number }> = [];
    const smokeBaseMat = new THREE.MeshStandardMaterial({
      color: '#e8ecf2',
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.55,
      flatShading: true,
    });
    for (let i = 0; i < 8; i++) {
      const m = smokeBaseMat.clone();
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), m);
      shrineGroup.add(puff);
      smokePuffs.push({
        mesh: puff,
        phase: i / 8,
        driftX: (rng() - 0.5) * 0.22,
        driftZ: (rng() - 0.5) * 0.22,
      });
    }

    // -----------------------------------------------------------------------
    // 5. Arched Vermilion Drum Bridge (Taiko-Bashi) across the Koi Pond
    // -----------------------------------------------------------------------
    const bridgeGroup = new THREE.Group();
    const bridgeCenterX = 0.05;
    const bridgeCenterZ = 0.35;
    const bridgeAngle = 0.68; // aligns nicely from Torii bank (-x, +z) toward Shrine steps (+x, -z)
    bridgeGroup.position.set(bridgeCenterX, 0.0, bridgeCenterZ);
    bridgeGroup.rotation.y = bridgeAngle;
    root.add(bridgeGroup);

    const bridgeLen = 3.85;
    const bridgeWidth = 1.05;
    const archHeight = 0.68;

    const bridgeArchY = (t: number) => 0.02 + Math.sin(t * Math.PI) * archHeight;

    // Solid stone abutment piers embedded deep into both pond banks
    for (const side of [-1, 1]) {
      const abutment = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, bridgeWidth + 0.26), stoneDarkMat);
      abutment.position.set(side * (bridgeLen / 2 - 0.08), -0.26, 0);
      abutment.castShadow = true;
      abutment.receiveShadow = true;
      bridgeGroup.add(abutment);
    }

    // Arched side girders
    for (const side of [-1, 1]) {
      const girderPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const x = (t - 0.5) * bridgeLen;
        girderPts.push(new THREE.Vector3(x, bridgeArchY(t) - 0.04, side * (bridgeWidth / 2 - 0.06)));
      }
      const girderGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(girderPts), 16, 0.075, 6, false);
      const girder = new THREE.Mesh(girderGeo, vermilionMat);
      girder.castShadow = true;
      bridgeGroup.add(girder);
    }

    // Wooden deck planks stepping smoothly along the arch
    const plankCount = 19;
    for (let i = 0; i < plankCount; i++) {
      const t = (i + 0.5) / plankCount;
      const x = (t - 0.5) * (bridgeLen - 0.14);
      const y = bridgeArchY(t);
      const slope = Math.cos(t * Math.PI) * (archHeight * Math.PI) / bridgeLen;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, bridgeWidth), deckMat);
      plank.position.set(x, y, 0);
      plank.rotation.z = Math.atan(slope);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bridgeGroup.add(plank);
    }

    // Curved vermilion railings & gold giboshi post finials
    for (const side of [-1, 1]) {
      const zPos = side * (bridgeWidth / 2 - 0.02);
      const railPts: THREE.Vector3[] = [];
      const midRailPts: THREE.Vector3[] = [];
      const postCount = 6;
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const x = (t - 0.5) * bridgeLen;
        railPts.push(new THREE.Vector3(x, bridgeArchY(t) + 0.44, zPos));
        midRailPts.push(new THREE.Vector3(x, bridgeArchY(t) + 0.24, zPos));
      }
      const topRail = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 18, 0.048, 6, false),
        vermilionMat,
      );
      topRail.castShadow = true;
      bridgeGroup.add(topRail);

      const midRail = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midRailPts), 18, 0.032, 6, false),
        vermilionMat,
      );
      bridgeGroup.add(midRail);

      for (let p = 0; p < postCount; p++) {
        const t = p / (postCount - 1);
        const x = (t - 0.5) * (bridgeLen - 0.12);
        const y = bridgeArchY(t);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.52, 0.095), vermilionMat);
        post.position.set(x, y + 0.25, zPos);
        post.castShadow = true;
        bridgeGroup.add(post);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 6), goldMat);
        cap.position.set(x, y + 0.54, zPos);
        bridgeGroup.add(cap);
      }
    }

    // -----------------------------------------------------------------------
    // 6. Vermilion Torii Gate framing the front-left entrance path
    // -----------------------------------------------------------------------
    const toriiGroup = new THREE.Group();
    const toriiX = -2.45;
    const toriiZ = 2.65;
    toriiGroup.position.set(toriiX, getTerrainHeight(toriiX, toriiZ) - 0.04, toriiZ);
    toriiGroup.rotation.y = 0.72;
    root.add(toriiGroup);

    for (const side of [-1, 1]) {
      // Stone base collar
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.34, 8), stoneDarkMat);
      base.position.set(side * 0.88, 0.12, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      toriiGroup.add(base);

      // Pillar
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.14, 2.25, 8), vermilionMat);
      pillar.position.set(side * 0.88, 1.24, 0);
      pillar.castShadow = true;
      toriiGroup.add(pillar);
    }

    // Lower tie beam (nuki)
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.14, 0.12), vermilionMat);
    nuki.position.set(0, 1.92, 0);
    nuki.castShadow = true;
    toriiGroup.add(nuki);

    // Upper beam (shimaki)
    const shimaki = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.16, 0.22), vermilionMat);
    shimaki.position.set(0, 2.34, 0);
    shimaki.castShadow = true;
    toriiGroup.add(shimaki);

    // Top dark curved cap lintel (kasagi)
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.12, 0.3), roofMat);
    kasagi.position.set(0, 2.47, 0);
    kasagi.castShadow = true;
    toriiGroup.add(kasagi);

    // Center golden tablet (gakuzuka)
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.12), woodDarkMat);
    tablet.position.set(0, 2.13, 0);
    toriiGroup.add(tablet);
    const tabletTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.14), goldMat);
    tabletTrim.position.set(0, 2.13, 0);
    toriiGroup.add(tabletTrim);

    // Stepping stones (tobi-ishi) winding from Torii to Bridge entrance
    const pathStones: Array<[number, number, number]> = [
      [-2.95, 3.35, 0.42],
      [-2.62, 2.9, 0.38],
      [-2.18, 2.42, 0.42],
      [-1.78, 1.92, 0.36],
      [-1.45, 1.56, 0.38],
      // Connecting back side of bridge toward shrine steps
      [1.72, -0.56, 0.4],
      [1.92, -0.95, 0.38],
    ];
    for (const [sx, sz, rad] of pathStones) {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.08, 0.11, 7), stoneMat);
      stone.position.set(sx, getTerrainHeight(sx, sz) + 0.01, sz);
      stone.rotation.y = rng() * Math.PI;
      stone.scale.set(1.15, 1, 0.85);
      stone.receiveShadow = true;
      root.add(stone);
    }

    // -----------------------------------------------------------------------
    // 7. Stone Lanterns (Tōrō) with Cozy Night Glow
    // -----------------------------------------------------------------------
    const lanternPointLights: THREE.PointLight[] = [];
    const addStoneLantern = (x: number, z: number, scale = 1, rotY = 0) => {
      const g = new THREE.Group();
      g.position.set(x, getTerrainHeight(x, z) - 0.04, z);
      g.scale.setScalar(scale);
      g.rotation.y = rotY;

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.18, 6), stoneDarkMat);
      base.position.y = 0.09;
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 6), stoneMat);
      post.position.y = 0.38;
      post.castShadow = true;
      g.add(post);

      const platform = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.16, 0.1, 6), stoneDarkMat);
      platform.position.y = 0.65;
      platform.castShadow = true;
      g.add(platform);

      const firebox = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 6), lanternGlowMat);
      firebox.position.y = 0.83;
      g.add(firebox);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.26, 6), stoneDarkMat);
      roof.position.y = 1.07;
      roof.castShadow = true;
      g.add(roof);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), stoneMat);
      finial.position.y = 1.22;
      g.add(finial);

      const pLight = new THREE.PointLight('#ffaa44', 0.9, 5.2, 1.8);
      pLight.position.y = 0.84;
      g.add(pLight);
      lanternPointLights.push(pLight);

      root.add(g);
    };

    addStoneLantern(-1.32, 2.75, 0.95, 0.4);
    addStoneLantern(1.95, 1.35, 0.88, -0.3);
    addStoneLantern(0.62, -1.62, 0.92, 0.2);
    addStoneLantern(3.85, -0.95, 0.86, 0.8);

    // -----------------------------------------------------------------------
    // 8. Cherry Blossom (Sakura) Trees, Bamboo Groves & Mossy Shrubs
    // -----------------------------------------------------------------------
    const swayingCanopies: Array<{ obj: THREE.Object3D; phase: number; amp: number }> = [];

    const addSakuraTree = (
      x: number,
      z: number,
      scale = 1,
      leanX = 0.14,
      leanZ = 0.08,
      rotY = 0,
    ) => {
      const tree = new THREE.Group();
      tree.position.set(x, getTerrainHeight(x, z) - 0.12, z);
      tree.scale.setScalar(scale);
      tree.rotation.y = rotY;
      root.add(tree);

      // Gnarled curving trunk
      const trunkPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(leanX * 0.4, 0.85, leanZ * 0.35),
        new THREE.Vector3(leanX * 1.15, 1.72, leanZ * 0.85),
        new THREE.Vector3(leanX * 1.5, 2.42, leanZ * 1.1),
      ];
      const trunkGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trunkPts), 10, 0.18, 6, false);
      const trunkMesh = new THREE.Mesh(trunkGeo, woodDarkMat);
      trunkMesh.castShadow = true;
      trunkMesh.receiveShadow = true;
      tree.add(trunkMesh);

      // Side branch
      const brPts = [
        new THREE.Vector3(leanX * 0.9, 1.48, leanZ * 0.7),
        new THREE.Vector3(leanX * 0.9 - 0.52, 1.92, leanZ * 0.7 + 0.34),
        new THREE.Vector3(leanX * 0.9 - 0.82, 2.28, leanZ * 0.7 + 0.42),
      ];
      const brMesh = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(brPts), 6, 0.085, 5, false),
        woodDarkMat,
      );
      brMesh.castShadow = true;
      tree.add(brMesh);

      // Layered low-poly sakura blossom canopy puffs
      const canopyGroup = new THREE.Group();
      canopyGroup.position.set(leanX * 1.25, 2.38, leanZ * 0.95);
      tree.add(canopyGroup);

      const puffSpecs: Array<[number, number, number, number, number, number]> = [
        [0, 0.25, 0, 1.18, 0.72, 1.05],
        [-0.78, 0.05, 0.32, 0.92, 0.62, 0.88],
        [0.72, 0.12, -0.25, 0.88, 0.58, 0.82],
        [0.18, 0.58, 0.28, 0.78, 0.52, 0.75],
        [-0.25, 0.48, -0.45, 0.72, 0.48, 0.7],
        [0.45, -0.08, 0.55, 0.66, 0.44, 0.64],
      ];

      for (const [px, py, pz, sx, sy, sz] of puffSpecs) {
        const raw = displaceWatertight(new THREE.IcosahedronGeometry(0.76, 1), 0.14, 1.6);
        const geo = makeFaceted(raw, (cx, cy, cz, ny) => {
          const j = hash3D(cx + px, cy + py, cz + pz);
          const col =
            ny > 0.35
              ? PALETTE.sakuraLight
              : ny > -0.15
                ? PALETTE.sakuraMid
                : PALETTE.sakuraDeep;
          return varyColor(col, 0.06, j);
        });
        const puff = new THREE.Mesh(geo, vertexColorMat);
        puff.position.set(px, py, pz);
        puff.scale.set(sx, sy, sz);
        puff.castShadow = true;
        puff.receiveShadow = true;
        canopyGroup.add(puff);
      }

      swayingCanopies.push({ obj: canopyGroup, phase: rng() * Math.PI * 2, amp: 0.028 });
    };

    addSakuraTree(-3.45, -0.45, 1.08, 0.38, 0.18, 0.4);
    addSakuraTree(4.15, -2.15, 1.15, -0.28, 0.22, -0.5);
    addSakuraTree(3.55, 2.55, 0.86, -0.24, -0.2, 1.2);
    addSakuraTree(-0.85, -3.75, 0.92, 0.25, 0.32, 0.1);

    // Bamboo cluster beside the waterfall & cliff
    const addBambooStalk = (x: number, z: number, height: number) => {
      const stalkGroup = new THREE.Group();
      stalkGroup.position.set(x, getTerrainHeight(x, z) - 0.05, z);
      const segs = 4;
      for (let i = 0; i < segs; i++) {
        const segH = height / segs;
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055 - i * 0.008, 0.06 - i * 0.008, segH - 0.02, 6),
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? PALETTE.bamboo : PALETTE.bambooDark,
            roughness: 0.65,
            flatShading: true,
          }),
        );
        seg.position.y = i * segH + segH / 2;
        seg.castShadow = true;
        stalkGroup.add(seg);
      }
      // Small leafy crown tufts
      for (let l = 0; l < 3; l++) {
        const leaf = new THREE.Mesh(
          new THREE.ConeGeometry(0.18, 0.42, 4),
          new THREE.MeshStandardMaterial({ color: PALETTE.grassLight, roughness: 0.78, flatShading: true }),
        );
        leaf.position.set((l - 1) * 0.12, height - 0.12, (rng() - 0.5) * 0.15);
        leaf.rotation.z = (l - 1) * 0.75;
        leaf.rotation.y = rng() * Math.PI;
        stalkGroup.add(leaf);
      }
      root.add(stalkGroup);
      swayingCanopies.push({ obj: stalkGroup, phase: rng() * Math.PI * 2, amp: 0.036 });
    };

    addBambooStalk(-4.05, -2.05, 2.65);
    addBambooStalk(-3.75, -2.42, 2.25);
    addBambooStalk(-4.32, -2.55, 1.95);
    addBambooStalk(4.8, -0.1, 2.2);
    addBambooStalk(4.62, 0.35, 1.85);

    // Sculpted mossy garden shrubs
    const addShrub = (x: number, z: number, s = 1) => {
      const raw = displaceWatertight(new THREE.IcosahedronGeometry(0.36, 1), 0.09, 2.1);
      const geo = makeFaceted(raw, (cx, cy, cz, ny) => {
        const j = hash3D(cx + x, cy, cz + z);
        return varyColor(ny > 0.3 ? PALETTE.grassLight : PALETTE.grassDeep, 0.1, j);
      });
      const m = new THREE.Mesh(geo, vertexColorMat);
      m.position.set(x, getTerrainHeight(x, z) + 0.14 * s, z);
      m.scale.set(s * 1.2, s * 0.78, s * 1.1);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
    };

    addShrub(-3.75, 1.8, 0.95);
    addShrub(-1.5, 3.65, 0.85);
    addShrub(0.95, 2.75, 0.9);
    addShrub(2.85, 2.95, 1.1);
    addShrub(4.1, 0.9, 0.82);
    addShrub(1.05, -3.55, 1.05);
    addShrub(-2.95, -0.9, 0.8);

    // -----------------------------------------------------------------------
    // 9. Cozy Tea Bench & Red Parasol (Nodate-gasa) beside the Pond
    // -----------------------------------------------------------------------
    const teaGroup = new THREE.Group();
    const tx = 3.15;
    const tz = 1.45;
    teaGroup.position.set(tx, getTerrainHeight(tx, tz) - 0.02, tz);
    teaGroup.rotation.y = -0.82;
    root.add(teaGroup);

    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.56), woodMat);
    benchTop.position.y = 0.34;
    benchTop.castShadow = true;
    benchTop.receiveShadow = true;
    teaGroup.add(benchTop);

    // Red cloth runner on the bench
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.095, 0.5),
      new THREE.MeshStandardMaterial({ color: PALETTE.parasolRed, roughness: 0.9, flatShading: true }),
    );
    runner.position.y = 0.35;
    teaGroup.add(runner);

    for (const lx of [-0.42, 0.42]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.46), woodDarkMat);
      leg.position.set(lx, 0.16, 0);
      leg.castShadow = true;
      teaGroup.add(leg);
    }

    // Miniature ceramic teapot & cups
    const teapot = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 7, 5),
      new THREE.MeshStandardMaterial({ color: '#3b4a52', roughness: 0.35, metalness: 0.2, flatShading: true }),
    );
    teapot.position.set(-0.18, 0.45, 0);
    teapot.scale.set(1, 0.82, 1);
    teaGroup.add(teapot);

    for (const cx of [0.12, 0.28]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.075, 6), creamMat);
      cup.position.set(cx, 0.43, cx > 0.2 ? -0.06 : 0.07);
      teaGroup.add(cup);
    }

    // Traditional red parasol umbrella
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.85, 6), woodDarkMat);
    pole.position.set(-0.62, 0.92, -0.35);
    pole.rotation.z = -0.14;
    pole.castShadow = true;
    teaGroup.add(pole);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 0.38, 12),
      new THREE.MeshStandardMaterial({ color: PALETTE.parasolRed, roughness: 0.72, flatShading: true }),
    );
    canopy.position.set(-0.48, 1.82, -0.35);
    canopy.rotation.z = -0.14;
    canopy.castShadow = true;
    teaGroup.add(canopy);

    // -----------------------------------------------------------------------
    // 10. Floating Lotus Pads & Pink Blossoms on the Pond
    // -----------------------------------------------------------------------
    const lotusGroup = new THREE.Group();
    root.add(lotusGroup);
    const padCoords: Array<[number, number, number, boolean]> = [
      [-1.08, 0.35, 0.26, true],
      [-0.78, 0.72, 0.22, false],
      [1.15, 0.92, 0.28, true],
      [1.48, 0.62, 0.2, false],
      [0.62, -0.68, 0.24, true],
      [-0.38, -0.58, 0.19, false],
    ];
    for (const [px, pz, rad, hasFlower] of padCoords) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad, 0.025, 9),
        new THREE.MeshStandardMaterial({ color: PALETTE.lotusPad, roughness: 0.7, flatShading: true }),
      );
      pad.position.set(px, WATER_Y + 0.02, pz);
      lotusGroup.add(pad);

      if (hasFlower) {
        const flower = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.085, 0),
          new THREE.MeshStandardMaterial({ color: PALETTE.lotusFlower, roughness: 0.6, flatShading: true }),
        );
        flower.position.set(px, WATER_Y + 0.075, pz);
        flower.scale.set(1.15, 0.65, 1.15);
        lotusGroup.add(flower);
      }
    }

    // -----------------------------------------------------------------------
    // 11. Animated Koi Fish swimming gracefully beneath the pond surface
    // -----------------------------------------------------------------------
    interface KoiActor {
      group: THREE.Group;
      tail: THREE.Mesh;
      rx: number;
      rz: number;
      cx: number;
      cz: number;
      speed: number;
      phase: number;
      dir: number;
    }
    const koiList: KoiActor[] = [];
    const koiColors = ['#f06c34', '#f7f5f0', '#e84830', '#f5b13b'];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const bodyGeo = new THREE.ConeGeometry(0.075, 0.3, 6);
      bodyGeo.rotateX(Math.PI / 2);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: koiColors[i],
        roughness: 0.42,
        flatShading: true,
      });
      const koiBody = new THREE.Mesh(bodyGeo, bodyMat);
      koiBody.scale.set(0.75, 0.65, 1.25);
      g.add(koiBody);

      const tailGeo = new THREE.ConeGeometry(0.065, 0.16, 4);
      tailGeo.rotateX(-Math.PI / 2);
      const tail = new THREE.Mesh(tailGeo, bodyMat);
      tail.position.z = -0.22;
      tail.scale.set(0.35, 0.85, 1);
      g.add(tail);

      g.position.y = WATER_Y - 0.12 - (i % 2) * 0.05;
      root.add(g);
      koiList.push({
        group: g,
        tail,
        rx: 1.05 + i * 0.28,
        rz: 0.68 + (i % 2) * 0.34,
        cx: i < 2 ? -0.35 : 0.45,
        cz: i < 2 ? 0.18 : 0.42,
        speed: 0.28 + rng() * 0.14,
        phase: (i * Math.PI) / 2,
        dir: i % 2 === 0 ? 1 : -1,
      });
    }

    // -----------------------------------------------------------------------
    // 12. Falling Sakura Petals (day/clear ambient magic)
    // -----------------------------------------------------------------------
    const petalCount = 48;
    const petalData: Array<{
      x: number;
      y: number;
      z: number;
      fallSpeed: number;
      driftPhase: number;
      rotSpeed: number;
    }> = [];
    const petalGeo = new THREE.BoxGeometry(0.095, 0.015, 0.065);
    const petalMat = new THREE.MeshStandardMaterial({
      color: '#ffbfd5',
      emissive: '#ff96bc',
      emissiveIntensity: 0.1,
      roughness: 0.65,
      flatShading: true,
    });
    const petals = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
    root.add(petals);

    for (let i = 0; i < petalCount; i++) {
      petalData.push({
        x: (rng() - 0.5) * 9.5,
        y: rng() * 5.2,
        z: (rng() - 0.5) * 9.5,
        fallSpeed: 0.42 + rng() * 0.35,
        driftPhase: rng() * Math.PI * 2,
        rotSpeed: 1.2 + rng() * 2.2,
      });
    }

    // -----------------------------------------------------------------------
    // 13. Fireflies (gentle glowing specks visible at night)
    // -----------------------------------------------------------------------
    const fireflyCount = 22;
    const fireflyPositions = new Float32Array(fireflyCount * 3);
    const fireflyBase: Array<{ x: number; y: number; z: number; phase: number }> = [];
    for (let i = 0; i < fireflyCount; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 0.6 + rng() * 4.2;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      const y = Math.max(WATER_Y + 0.35, getTerrainHeight(x, z) + 0.45) + rng() * 1.4;
      fireflyBase.push({ x, y, z, phase: rng() * Math.PI * 2 });
      fireflyPositions[i * 3] = x;
      fireflyPositions[i * 3 + 1] = y;
      fireflyPositions[i * 3 + 2] = z;
    }
    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
    const fireflyMat = new THREE.PointsMaterial({
      color: '#ffe57a',
      size: 0.16,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
    root.add(fireflies);

    // -----------------------------------------------------------------------
    // 14. Rain streaks for weather="rain"
    // -----------------------------------------------------------------------
    const rainCount = 320;
    const rainPos = new Float32Array(rainCount * 6);
    const rainSeeds = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      rainSeeds[i * 4] = (rng() - 0.5) * 14;
      rainSeeds[i * 4 + 1] = rng() * 9.5;
      rainSeeds[i * 4 + 2] = (rng() - 0.5) * 14;
      rainSeeds[i * 4 + 3] = 7.5 + rng() * 3.5;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: '#b8d7f5',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    scene.add(rainLines);

    // -----------------------------------------------------------------------
    // 15. Animation loop & smooth atmosphere interpolation
    // -----------------------------------------------------------------------
    const dummy = new THREE.Object3D();
    const bgTargetColor = new THREE.Color('#eef1f6');
    const bgCurrentColor = new THREE.Color('#eef1f6');
    const sunColorDay = new THREE.Color('#fff2d6');
    const sunColorNight = new THREE.Color('#8cb4ff');
    const sunColorRain = new THREE.Color('#c2d0de');
    const hemiSkyDay = new THREE.Color('#d6ebff');
    const hemiSkyNight = new THREE.Color('#243866');
    const hemiGroundDay = new THREE.Color('#5d7a52');
    const hemiGroundNight = new THREE.Color('#13222b');

    let simTime = 0;
    let lastTs = performance.now();
    let lightningTimer = 3.5;
    let lightningFlash = 0;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const rawDt = Math.min((now - lastTs) / 1000, 0.05);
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

      if (isPlaying) {
        simTime += rawDt * curSpeed;
      }

      // Smooth camera reset glide
      if (resetGoalRef.current > 0) {
        camera.position.lerp(defaultCamPos, 0.08);
        controls.target.lerp(defaultTarget, 0.08);
        if (
          camera.position.distanceTo(defaultCamPos) < 0.03 &&
          controls.target.distanceTo(defaultTarget) < 0.03
        ) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultTarget);
          resetGoalRef.current = 0;
        }
      }
      controls.update();

      // Background & fog sync with stageTheme + skyMode + weather
      if (isDark) {
        bgTargetColor.set(isNight ? '#070b16' : isRain ? '#111827' : '#0f172a');
      } else {
        bgTargetColor.set(isNight ? '#1b2438' : isRain ? '#c6d1dc' : '#eef1f6');
      }
      bgCurrentColor.lerp(bgTargetColor, 0.06);
      scene.background = bgCurrentColor;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgCurrentColor);
        const targetFog = isRain ? 0.025 : isNight ? 0.02 : 0.013;
        scene.fog.density += (targetFog - scene.fog.density) * 0.06;
      }

      // Lighting transitions
      const targetSunColor = isNight ? sunColorNight : isRain ? sunColorRain : sunColorDay;
      sunLight.color.lerp(targetSunColor, 0.06);
      const targetSunInt = isNight ? 0.68 : isRain ? 1.15 : 2.45;
      sunLight.intensity += (targetSunInt - sunLight.intensity) * 0.06;

      hemiLight.color.lerp(isNight ? hemiSkyNight : hemiSkyDay, 0.06);
      hemiLight.groundColor.lerp(isNight ? hemiGroundNight : hemiGroundDay, 0.06);
      const targetHemiInt = isNight ? 0.45 : isRain ? 0.72 : 0.95;
      hemiLight.intensity += (targetHemiInt - hemiLight.intensity) * 0.06;

      const targetExposure = isNight ? 1.08 : isRain ? 0.98 : 1.05;
      renderer.toneMappingExposure += (targetExposure - renderer.toneMappingExposure) * 0.06;

      // Cozy lantern & shoji glow ramp-up at night
      const targetLanternGlow = isNight ? 2.4 : isRain ? 1.15 : 0.55;
      lanternGlowMat.emissiveIntensity += (targetLanternGlow - lanternGlowMat.emissiveIntensity) * 0.08;
      const targetShojiGlow = isNight ? 1.55 : isRain ? 0.65 : 0.22;
      shojiGlowMat.emissiveIntensity += (targetShojiGlow - shojiGlowMat.emissiveIntensity) * 0.08;

      const flicker = 1 + Math.sin(simTime * 5.2) * 0.07 + Math.sin(simTime * 9.7) * 0.04;
      const targetShrinePL = (isNight ? 3.2 : isRain ? 1.4 : 0.4) * flicker;
      shrineLight.intensity += (targetShrinePL - shrineLight.intensity) * 0.08;

      for (let i = 0; i < lanternPointLights.length; i++) {
        const pl = lanternPointLights[i];
        const lFlicker = 1 + Math.sin(simTime * 4.5 + i * 1.9) * 0.08;
        const target = (isNight ? 2.1 : isRain ? 0.85 : 0.18) * lFlicker;
        pl.intensity += (target - pl.intensity) * 0.08;
      }

      // Subtle pond surface waves
      const wAttr = waterGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < wAttr.count; i++) {
        const wx = wAttr.getX(i);
        const wz = wAttr.getZ(i);
        const waveAmp = isRain ? 0.022 : 0.011;
        const dy = Math.sin(wx * 2.4 + simTime * 2.2) * Math.cos(wz * 2.1 - simTime * 1.7) * waveAmp;
        wAttr.setY(i, waterBaseY[i] + dy);
      }
      wAttr.needsUpdate = true;

      // Waterfall foam beads sliding along the curve
      for (const d of fallDrops) {
        const t = (simTime * 0.85 + d.phase) % 1;
        const pt = fallCurve.getPoint(t);
        d.mesh.position.copy(pt).add(d.basePos);
        d.mesh.position.x += 0.18;
        d.mesh.position.y += 0.08;
        const s = 0.65 + Math.sin(t * Math.PI) * 0.7;
        d.mesh.scale.setScalar(s);
      }

      // Expanding pond ripples
      const rippleSpeed = isRain ? 0.95 : 0.55;
      for (const r of rippleRings) {
        const t = (simTime * rippleSpeed + r.phase) % 1;
        const sc = 0.5 + t * 2.6;
        r.mesh.scale.set(sc, sc, 1);
        (r.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - t) * 0.68;
      }

      // Koi swimming loops
      for (const koi of koiList) {
        const a = simTime * koi.speed * koi.dir + koi.phase;
        const x = koi.cx + Math.cos(a) * koi.rx;
        const z = koi.cz + Math.sin(a) * koi.rz;
        const nx = koi.cx + Math.cos(a + 0.06 * koi.dir) * koi.rx;
        const nz = koi.cz + Math.sin(a + 0.06 * koi.dir) * koi.rz;
        koi.group.position.x = x;
        koi.group.position.z = z;
        koi.group.rotation.y = Math.atan2(nx - x, nz - z);
        koi.tail.rotation.y = Math.sin(simTime * 9.5 + koi.phase) * 0.42;
      }

      // Swaying sakura canopies & bamboo stalks
      const breezeMult = isRain ? 1.85 : 1.0;
      for (const sw of swayingCanopies) {
        sw.obj.rotation.z = Math.sin(simTime * 1.15 + sw.phase) * sw.amp * breezeMult;
        sw.obj.rotation.x = Math.cos(simTime * 0.85 + sw.phase * 1.3) * sw.amp * 0.65 * breezeMult;
      }

      // Swinging porch lanterns
      for (const l of swingingLanterns) {
        l.pivot.rotation.z = Math.sin(simTime * 1.8 + l.phase) * 0.09 * breezeMult;
        l.pivot.rotation.x = Math.cos(simTime * 1.3 + l.phase) * 0.05 * breezeMult;
      }

      // Incense smoke wisps
      for (const sp of smokePuffs) {
        const t = (simTime * 0.34 + sp.phase) % 1;
        sp.mesh.position.set(
          incensePos.x + Math.sin(t * 5 + sp.phase * 6) * 0.08 + sp.driftX * t,
          incensePos.y + 0.35 + t * 1.45,
          incensePos.z + sp.driftZ * t,
        );
        const s = 0.65 + t * 1.65;
        sp.mesh.scale.setScalar(s);
        (sp.mesh.material as THREE.MeshStandardMaterial).opacity =
          Math.sin(t * Math.PI) * (isRain ? 0.25 : 0.48);
      }

      // Falling sakura petals
      for (let i = 0; i < petalCount; i++) {
        const p = petalData[i];
        const cycleY = ((p.y - simTime * p.fallSpeed) % 5.2 + 5.2) % 5.2;
        const px = p.x + Math.sin(simTime * 0.9 + p.driftPhase) * 0.55;
        const pz = p.z + Math.cos(simTime * 0.75 + p.driftPhase) * 0.45;
        dummy.position.set(px, cycleY - 0.1, pz);
        dummy.rotation.set(
          simTime * p.rotSpeed + p.driftPhase,
          simTime * p.rotSpeed * 0.8,
          Math.sin(simTime * 1.4 + p.driftPhase) * 0.6,
        );
        const sc = isRain ? 0.5 : 1.0;
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        petals.setMatrixAt(i, dummy.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;

      // Fireflies at night
      const targetFFOpacity = isNight ? 0.92 : 0;
      fireflyMat.opacity += (targetFFOpacity - fireflyMat.opacity) * 0.06;
      if (fireflyMat.opacity > 0.01) {
        const ffAttr = fireflyGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < fireflyCount; i++) {
          const b = fireflyBase[i];
          ffAttr.setXYZ(
            i,
            b.x + Math.sin(simTime * 0.9 + b.phase) * 0.28,
            b.y + Math.sin(simTime * 1.6 + b.phase * 1.4) * 0.18,
            b.z + Math.cos(simTime * 0.8 + b.phase) * 0.28,
          );
        }
        ffAttr.needsUpdate = true;
      }

      // Rain & occasional lightning flashes
      rainLines.visible = isRain || rainMat.opacity > 0.01;
      rainMat.opacity += ((isRain ? 0.52 : 0) - rainMat.opacity) * 0.08;
      if (rainLines.visible) {
        const rAttr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          const rx = rainSeeds[i * 4];
          const baseRy = rainSeeds[i * 4 + 1];
          const rz = rainSeeds[i * 4 + 2];
          const spd = rainSeeds[i * 4 + 3];
          const y = ((baseRy - simTime * spd) % 9.5 + 9.5) % 9.5 - 1.2;
          const idx = i * 6;
          rAttr.array[idx] = rx;
          rAttr.array[idx + 1] = y;
          rAttr.array[idx + 2] = rz;
          rAttr.array[idx + 3] = rx - 0.14;
          rAttr.array[idx + 4] = y + 0.58;
          rAttr.array[idx + 5] = rz + 0.06;
        }
        rAttr.needsUpdate = true;
      }

      if (isRain && isPlaying) {
        lightningTimer -= rawDt;
        if (lightningTimer <= 0) {
          lightningFlash = 4.5 + rng() * 3.5;
          lightningTimer = 4.2 + rng() * 5.8;
        }
      }
      lightningFlash *= 0.88;
      lightningLight.intensity = lightningFlash;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    // Responsive resize observer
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

    // Clean disposal
    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelReset);
      controls.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      envTarget.dispose();
      pmremGenerator.dispose();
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
      aria-label="Interactive low-poly Cherry Blossom Shrine & Koi Pond diorama"
    />
  );
}

export default SakuraShrineDiorama;
