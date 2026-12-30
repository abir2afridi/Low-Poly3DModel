import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface LighthouseCoveProps {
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

function displaceWatertight(geo: THREE.BufferGeometry, amount: number, scale = 1): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.x += (hash3D(v.x * scale, v.y * scale, v.z * scale) - 0.5) * amount;
    v.y += (hash3D(v.x * scale + 9.2, v.y * scale - 4.7, v.z * scale + 2.1) - 0.5) * amount * 0.72;
    v.z += (hash3D(v.x * scale - 3.8, v.y * scale + 7.4, v.z * scale - 5.5) - 0.5) * amount;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// World constants & terrain heightfield
// ---------------------------------------------------------------------------
const SLAB_HALF = 5.6;
const WATER_Y = -0.1;

function getLandHeight(x: number, z: number): number {
  // Main rocky cliff headland at back-left
  const cliffD = Math.hypot((x + 1.85) / 3.45, (z + 1.7) / 3.25);
  const cliff = 1 - smoothstep(0.45, 0.96, cliffD);

  // Lower cottage terrace curving right from the cliff
  const cottageD = Math.hypot((x - 0.95) / 2.65, (z + 2.15) / 2.35);
  const cottage = 1 - smoothstep(0.5, 1.0, cottageD);

  // Small sandy spit sloping down to the pier on the right-middle
  const beachD = Math.hypot((x - 1.5) / 2.25, (z + 0.1) / 1.95);
  const beach = 1 - smoothstep(0.35, 0.98, beachD);

  // Foreground sea-stack islet
  const stackD = Math.hypot((x + 3.2) / 1.15, (z - 2.65) / 1.15);
  const stack = 1 - smoothstep(0.28, 0.95, stackD);

  const seaFloor = -1.05 + Math.sin(x * 0.8 + z * 0.7) * 0.06;
  const hCliff = seaFloor + cliff * 2.75;
  const hCottage = seaFloor + cottage * 2.02;
  const hBeach = seaFloor + beach * 1.18;
  const hStack = seaFloor + stack * 1.65;

  return Math.max(seaFloor, hCliff, hCottage, hBeach, hStack);
}

const PALETTE = {
  grassLight: new THREE.Color('#70aa52'),
  grassMid: new THREE.Color('#578e41'),
  sand: new THREE.Color('#dfd0a5'),
  sandWet: new THREE.Color('#bda97c'),
  rockLight: new THREE.Color('#8e949c'),
  rockMid: new THREE.Color('#69717a'),
  rockDark: new THREE.Color('#474f59'),
  seaBed: new THREE.Color('#1f5a6e'),
  redStripe: new THREE.Color('#cc3b31'),
  whiteWall: new THREE.Color('#f1eee8'),
  slateDark: new THREE.Color('#2c3440'),
  terracotta: new THREE.Color('#c65f3e'),
  wood: new THREE.Color('#8b5e3c'),
  woodDark: new THREE.Color('#593b25'),
  pineLight: new THREE.Color('#44784a'),
  pineDark: new THREE.Color('#2f5936'),
  water: new THREE.Color('#2ca3ba'),
  waterEdge: new THREE.Color('#1d728a'),
  foam: new THREE.Color('#edfaff'),
  boatCream: new THREE.Color('#f3ebd8'),
  boatRed: new THREE.Color('#c93b2f'),
};

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.02, (seed - 0.5) * amount * 0.35, (seed - 0.5) * amount);
  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function LighthouseCove({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: LighthouseCoveProps) {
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

    const defaultCamPos = new THREE.Vector3(11.4, 8.2, 12.6);
    const defaultTarget = new THREE.Vector3(0.1, 0.85, -0.2);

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
    const hemiLight = new THREE.HemisphereLight('#d6ecff', '#4b6550', 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2d4', 2.4);
    sunLight.position.set(11, 15, 9);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    const ext = 8.8;
    sunLight.shadow.camera.left = -ext;
    sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext;
    sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#9bc5ff', 0.55);
    rimLight.position.set(-10, 8, -9);
    scene.add(rimLight);

    const lightningLight = new THREE.PointLight('#dceeff', 0, 50, 1.4);
    lightningLight.position.set(-3, 14, 3);
    scene.add(lightningLight);

    // Materials
    const vcMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.03,
      flatShading: true,
    });
    const redMat = new THREE.MeshStandardMaterial({ color: PALETTE.redStripe, roughness: 0.58, flatShading: true });
    const whiteMat = new THREE.MeshStandardMaterial({ color: PALETTE.whiteWall, roughness: 0.72, flatShading: true });
    const slateMat = new THREE.MeshStandardMaterial({ color: PALETTE.slateDark, roughness: 0.55, metalness: 0.28, flatShading: true });
    const terraMat = new THREE.MeshStandardMaterial({ color: PALETTE.terracotta, roughness: 0.78, flatShading: true });
    const woodMat = new THREE.MeshStandardMaterial({ color: PALETTE.wood, roughness: 0.84, flatShading: true });
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.woodDark, roughness: 0.88, flatShading: true });
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: '#fff2cc',
      emissive: '#ffaa38',
      emissiveIntensity: 0.35,
      roughness: 0.4,
      flatShading: true,
    });
    const beaconGlowMat = new THREE.MeshStandardMaterial({
      color: '#fff8db',
      emissive: '#ffcf54',
      emissiveIntensity: 1.2,
      roughness: 0.2,
      flatShading: true,
    });
    const waterTopMat = new THREE.MeshStandardMaterial({
      color: PALETTE.water,
      roughness: 0.2,
      metalness: 0.14,
      transparent: true,
      opacity: 0.82,
      flatShading: true,
    });
    const waterSideMat = new THREE.MeshStandardMaterial({
      color: PALETTE.waterEdge,
      roughness: 0.28,
      metalness: 0.1,
      transparent: true,
      opacity: 0.68,
      flatShading: true,
    });
    const foamMat = new THREE.MeshStandardMaterial({
      color: PALETTE.foam,
      emissive: '#d6f5ff',
      emissiveIntensity: 0.1,
      roughness: 0.4,
      transparent: true,
      opacity: 0.86,
      flatShading: true,
    });

    const rng = createRng(48219);
    const root = new THREE.Group();
    scene.add(root);

    // -----------------------------------------------------------------------
    // 1. Sculpted terrain grid + cutaway base plinth
    // -----------------------------------------------------------------------
    const segs = 28;
    const terrainRaw = new THREE.PlaneGeometry(SLAB_HALF * 2, SLAB_HALF * 2, segs, segs);
    terrainRaw.rotateX(-Math.PI / 2);
    const tPos = terrainRaw.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i);
      const z = tPos.getZ(i);
      tPos.setY(i, getLandHeight(x, z));
    }
    tPos.needsUpdate = true;

    const terrainGeo = makeFaceted(terrainRaw, (cx, cy, cz, ny) => {
      const j = hash2D(cx * 2.1, cz * 2.1);
      if (cy < WATER_Y - 0.18) return varyColor(PALETTE.seaBed, 0.08, j);
      if (cy < WATER_Y + 0.16) return varyColor(PALETTE.sandWet, 0.07, j);
      if (cy < WATER_Y + 0.36 && ny > 0.72) return varyColor(PALETTE.sand, 0.06, j);
      if (ny < 0.74) return varyColor(cy > 0.9 ? PALETTE.rockLight : PALETTE.rockMid, 0.12, j);
      return varyColor(cy > 1.2 ? PALETTE.grassLight : PALETTE.grassMid, 0.09, j);
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, vcMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    root.add(terrainMesh);

    // Cutaway slate plinth skirt under the entire square slab
    const plinthBottom = -1.62;
    const skirtRaw = new THREE.BoxGeometry(SLAB_HALF * 2, 1.0, SLAB_HALF * 2);
    const skirtGeo = makeFaceted(skirtRaw, (cx, cy, cz) => {
      const j = hash2D(cx * 1.5, cz * 1.5);
      return varyColor(cy > -0.2 ? PALETTE.rockMid : PALETTE.rockDark, 0.07, j);
    });
    const skirtMesh = new THREE.Mesh(skirtGeo, vcMat);
    skirtMesh.scale.set(1, 0.62, 1);
    skirtMesh.position.y = plinthBottom + 0.31;
    skirtMesh.receiveShadow = true;
    root.add(skirtMesh);

    // Solid side rock walls under the cliffs so the terrain edges never show hollow gaps
    const buildEdgeWall = (isX: boolean, sign: number) => {
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const u = (i / segs) * SLAB_HALF * 2 - SLAB_HALF;
        const x = isX ? sign * SLAB_HALF : u;
        const z = isX ? u : sign * SLAB_HALF;
        const topY = getLandHeight(x, z);
        positions.push(x, topY, z);
        positions.push(x, plinthBottom + 0.62, z);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        if ((isX && sign > 0) || (!isX && sign < 0)) {
          indices.push(a, b, c, c, b, d);
        } else {
          indices.push(a, c, b, c, d, b);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setIndex(indices);
      const faceted = makeFaceted(g, (cx, cy, cz) => {
        const j = hash2D(cx * 1.7, cz * 1.7);
        return varyColor(cy > 0.25 ? PALETTE.rockMid : PALETTE.rockDark, 0.09, j);
      });
      const m = new THREE.Mesh(faceted, vcMat);
      m.receiveShadow = true;
      root.add(m);
    };
    buildEdgeWall(true, 1);
    buildEdgeWall(true, -1);
    buildEdgeWall(false, 1);
    buildEdgeWall(false, -1);

    // -----------------------------------------------------------------------
    // 2. Translucent animated ocean slab cutaway
    // -----------------------------------------------------------------------
    const waterDepth = WATER_Y - (plinthBottom + 0.62);
    const waterTopGeo = new THREE.PlaneGeometry(SLAB_HALF * 1.995, SLAB_HALF * 1.995, 22, 22);
    waterTopGeo.rotateX(-Math.PI / 2);
    const wAttrBase = waterTopGeo.attributes.position as THREE.BufferAttribute;
    const wBaseY = new Float32Array(wAttrBase.count);
    for (let i = 0; i < wAttrBase.count; i++) wBaseY[i] = wAttrBase.getY(i);
    const waterTop = new THREE.Mesh(waterTopGeo, waterTopMat);
    waterTop.position.y = WATER_Y;
    waterTop.receiveShadow = true;
    root.add(waterTop);

    const waterBlock = new THREE.Mesh(
      new THREE.BoxGeometry(SLAB_HALF * 1.994, waterDepth - 0.02, SLAB_HALF * 1.994),
      waterSideMat,
    );
    waterBlock.position.y = WATER_Y - waterDepth / 2 - 0.01;
    root.add(waterBlock);

    // Shoreline foam puffs near sea-stack & cliff base
    const foamPuffs: Array<{ mesh: THREE.Mesh; phase: number; baseScale: number }> = [];
    const foamCoords: Array<[number, number]> = [
      [-3.15, 1.55],
      [-2.35, 2.55],
      [-3.85, 2.95],
      [-1.1, 1.15],
      [0.25, 0.78],
      [-0.45, 0.95],
      [2.15, 1.25],
      [-2.8, 0.45],
    ];
    for (const [fx, fz] of foamCoords) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.04, 7), foamMat);
      m.position.set(fx, WATER_Y + 0.02, fz);
      root.add(m);
      foamPuffs.push({ mesh: m, phase: rng() * Math.PI * 2, baseScale: 0.75 + rng() * 0.55 });
    }

    // -----------------------------------------------------------------------
    // 3. Red & White Striped Lighthouse on the Cliff Headland
    // -----------------------------------------------------------------------
    const lhGroup = new THREE.Group();
    const lhX = -2.0;
    const lhZ = -1.75;
    lhGroup.position.set(lhX, getLandHeight(lhX, lhZ) - 0.16, lhZ);
    root.add(lhGroup);

    // Octagonal stone base plinth
    const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.22, 0.58, 8), slateMat);
    lhBase.position.y = 0.24;
    lhBase.castShadow = true;
    lhBase.receiveShadow = true;
    lhGroup.add(lhBase);

    // Tapered alternating white & red tower stripes
    const stripeCount = 5;
    const stripeH = 0.74;
    for (let i = 0; i < stripeCount; i++) {
      const rBot = 0.88 - i * 0.068;
      const rTop = 0.88 - (i + 1) * 0.068;
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, stripeH, 8),
        i % 2 === 0 ? whiteMat : redMat,
      );
      seg.position.y = 0.53 + i * stripeH + stripeH / 2;
      seg.castShadow = true;
      seg.receiveShadow = true;
      lhGroup.add(seg);
    }

    // Tower doorway & tiny recessed glowing windows
    const lhDoor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.62, 0.12), woodDarkMat);
    lhDoor.position.set(0.78, 0.86, 0.28);
    lhDoor.rotation.y = Math.atan2(0.78, 0.28);
    lhGroup.add(lhDoor);

    for (let w = 0; w < 2; w++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.1), windowGlowMat);
      const wy = 1.68 + w * 1.48;
      win.position.set(0.66 - w * 0.12, wy, 0.25);
      win.rotation.y = Math.atan2(0.66, 0.25);
      lhGroup.add(win);
    }

    const galleryY = 0.53 + stripeCount * stripeH;
    // Gallery deck + railing posts
    const galleryDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.62, 0.18, 8), slateMat);
    galleryDeck.position.y = galleryY + 0.08;
    galleryDeck.castShadow = true;
    lhGroup.add(galleryDeck);

    for (let p = 0; p < 8; p++) {
      const ang = (p / 8) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 5), slateMat);
      post.position.set(Math.cos(ang) * 0.74, galleryY + 0.32, Math.sin(ang) * 0.74);
      lhGroup.add(post);
    }
    const railingRing = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.028, 5, 8), slateMat);
    railingRing.rotation.x = Math.PI / 2;
    railingRing.position.y = galleryY + 0.46;
    lhGroup.add(railingRing);

    // Lantern glass room
    const lanternCore = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.68, 8), beaconGlowMat);
    lanternCore.position.y = galleryY + 0.5;
    lhGroup.add(lanternCore);

    // Dark domed cupola roof + spire
    const cupola = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.56, 8), redMat);
    cupola.position.y = galleryY + 1.08;
    cupola.castShadow = true;
    lhGroup.add(cupola);
    const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), slateMat);
    finialBall.position.y = galleryY + 1.38;
    lhGroup.add(finialBall);

    // Rotating volumetric light beam cones
    const beamPivot = new THREE.Group();
    beamPivot.position.y = galleryY + 0.52;
    lhGroup.add(beamPivot);

    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffe48a',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    for (const side of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.45, 7.6, 10, 1, true), beamMat);
      cone.rotation.z = side * (Math.PI / 2);
      cone.position.x = side * 3.9;
      beamPivot.add(cone);
    }

    const beaconLight = new THREE.PointLight('#ffd269', 1.8, 12, 1.5);
    beaconLight.position.y = galleryY + 0.55;
    lhGroup.add(beaconLight);

    // -----------------------------------------------------------------------
    // 4. Cozy Keeper's Cottage with glowing windows & chimney smoke
    // -----------------------------------------------------------------------
    const cottage = new THREE.Group();
    const cotX = 0.85;
    const cotZ = -2.2;
    cottage.position.set(cotX, getLandHeight(cotX, cotZ) - 0.12, cotZ);
    cottage.rotation.y = 0.28;
    root.add(cottage);

    const cotBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 1.65), slateMat);
    cotBase.position.y = 0.12;
    cotBase.castShadow = true;
    cotBase.receiveShadow = true;
    cottage.add(cotBase);

    const cotWalls = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.12, 1.48), whiteMat);
    cotWalls.position.y = 0.88;
    cotWalls.castShadow = true;
    cotWalls.receiveShadow = true;
    cottage.add(cotWalls);

    // Pitched terracotta roof
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.92, 0);
    roofShape.lineTo(0.92, 0);
    roofShape.lineTo(0, 0.72);
    roofShape.closePath();
    const cotRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 2.22, bevelEnabled: false });
    cotRoofGeo.rotateY(Math.PI / 2);
    const cotRoof = new THREE.Mesh(cotRoofGeo, terraMat);
    cotRoof.position.set(-1.11, 1.42, 0);
    cotRoof.castShadow = true;
    cotRoof.receiveShadow = true;
    cottage.add(cotRoof);

    // Front door & glowing windows
    const cDoor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.68, 0.08), redMat);
    cDoor.position.set(-0.32, 0.68, 0.75);
    cottage.add(cDoor);

    const cWin1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.08), windowGlowMat);
    cWin1.position.set(0.45, 0.92, 0.75);
    cottage.add(cWin1);
    const cWin2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.42), windowGlowMat);
    cWin2.position.set(0.97, 0.92, 0.0);
    cottage.add(cWin2);

    // Chimney + smoke puffs
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.82, 0.32), slateMat);
    chimney.position.set(-0.62, 1.98, -0.35);
    chimney.castShadow = true;
    cottage.add(chimney);

    const smokePuffs: Array<{ mesh: THREE.Mesh; phase: number }> = [];
    const smokeBaseMat = new THREE.MeshStandardMaterial({
      color: '#f2f4f8',
      roughness: 1,
      transparent: true,
      opacity: 0.65,
      flatShading: true,
    });
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), smokeBaseMat.clone());
      cottage.add(m);
      smokePuffs.push({ mesh: m, phase: i / 7 });
    }

    const cotPointLight = new THREE.PointLight('#ffaa44', 0.9, 6.0, 1.6);
    cotPointLight.position.set(0.5, 1.0, 1.25);
    cottage.add(cotPointLight);

    // -----------------------------------------------------------------------
    // 5. Timber Harbor Pier, Lantern, Crates & Bobbing Fishing Boat
    // -----------------------------------------------------------------------
    const pier = new THREE.Group();
    pier.position.set(2.1, WATER_Y + 0.32, 0.65);
    pier.rotation.y = -0.18;
    root.add(pier);

    // Deck planks
    for (let i = 0; i < 12; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.28), i % 2 === 0 ? woodMat : woodDarkMat);
      plank.position.set(0, 0, i * 0.31 - 0.6);
      plank.castShadow = true;
      plank.receiveShadow = true;
      pier.add(plank);
    }

    // Pilings extending into sea floor
    for (let i = 0; i < 4; i++) {
      for (const sx of [-0.42, 0.42]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.75, 6), woodDarkMat);
        piling.position.set(sx, -0.68, i * 0.95 - 0.35);
        piling.castShadow = true;
        pier.add(piling);
      }
    }

    // Pier lamp post
    const pPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.35, 6), slateMat);
    pPost.position.set(-0.36, 0.72, 2.55);
    pPost.castShadow = true;
    pier.add(pPost);
    const pBulb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), windowGlowMat);
    pBulb.position.set(-0.36, 1.44, 2.55);
    pier.add(pBulb);
    const pierLight = new THREE.PointLight('#ffaa44', 0.9, 5.5, 1.6);
    pierLight.position.set(-0.36, 1.4, 2.55);
    pier.add(pierLight);

    // Wooden crates on pier
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), woodMat);
    crate1.position.set(0.24, 0.18, 1.55);
    crate1.rotation.y = 0.25;
    crate1.castShadow = true;
    pier.add(crate1);
    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), woodDarkMat);
    crate2.position.set(0.22, 0.42, 1.52);
    crate2.rotation.y = -0.3;
    crate2.castShadow = true;
    pier.add(crate2);

    // Bobbing Fishing Boat moored beside the pier
    const boat = new THREE.Group();
    boat.position.set(3.45, WATER_Y + 0.04, 2.45);
    boat.rotation.y = -0.32;
    root.add(boat);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.32, 1.85), new THREE.MeshStandardMaterial({ color: PALETTE.boatCream, roughness: 0.65, flatShading: true }));
    hull.position.y = 0.08;
    hull.castShadow = true;
    boat.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 1.9), new THREE.MeshStandardMaterial({ color: PALETTE.boatRed, roughness: 0.6, flatShading: true }));
    stripe.position.y = 0.16;
    boat.add(stripe);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.72, 4), new THREE.MeshStandardMaterial({ color: PALETTE.boatCream, roughness: 0.65, flatShading: true }));
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1, 1, 0.52);
    bow.position.set(0, 0.08, 1.24);
    boat.add(bow);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.48, 0.66), whiteMat);
    cabin.position.set(0, 0.44, -0.22);
    cabin.castShadow = true;
    boat.add(cabin);
    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.76), redMat);
    cabRoof.position.set(0, 0.72, -0.22);
    boat.add(cabRoof);
    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.68), windowGlowMat);
    cabWin.position.set(0, 0.5, -0.22);
    boat.add(cabWin);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.35, 5), woodDarkMat);
    mast.position.set(0, 0.85, 0.35);
    boat.add(mast);

    // -----------------------------------------------------------------------
    // 6. Coastal Pine Trees & Faceted Boulders
    // -----------------------------------------------------------------------
    const addPine = (x: number, z: number, s = 1) => {
      const g = new THREE.Group();
      g.position.set(x, getLandHeight(x, z) - 0.08, z);
      g.scale.setScalar(s);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.62, 6), woodDarkMat);
      trunk.position.y = 0.28;
      trunk.castShadow = true;
      g.add(trunk);
      for (let t = 0; t < 3; t++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.62 - t * 0.14, 0.72 - t * 0.06, 6),
          new THREE.MeshStandardMaterial({
            color: t % 2 === 0 ? PALETTE.pineDark : PALETTE.pineLight,
            roughness: 0.85,
            flatShading: true,
          }),
        );
        cone.position.y = 0.68 + t * 0.42;
        cone.rotation.y = t * 0.6;
        cone.castShadow = true;
        g.add(cone);
      }
      root.add(g);
    };

    addPine(-3.85, -1.85, 1.15);
    addPine(-3.45, -3.15, 0.92);
    addPine(-1.35, -3.75, 1.05);
    addPine(2.65, -3.15, 0.98);
    addPine(3.15, -2.15, 0.82);

    const addBoulder = (x: number, z: number, sx: number, sy: number, sz: number) => {
      const raw = displaceWatertight(new THREE.DodecahedronGeometry(0.55, 0), 0.16, 2.0);
      const geo = makeFaceted(raw, (cx, cy, cz) => {
        const j = hash3D(cx + x, cy, cz + z);
        return varyColor(j > 0.5 ? PALETTE.rockLight : PALETTE.rockMid, 0.1, j);
      });
      const m = new THREE.Mesh(geo, vcMat);
      m.position.set(x, getLandHeight(x, z) + sy * 0.18, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rng() * 0.5, rng() * Math.PI, rng() * 0.4);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
    };
    addBoulder(-3.2, 2.65, 0.85, 0.65, 0.85);
    addBoulder(-0.65, -0.55, 0.68, 0.46, 0.6);
    addBoulder(1.45, -0.82, 0.55, 0.36, 0.5);
    addBoulder(-3.45, -0.25, 0.78, 0.55, 0.72);

    // -----------------------------------------------------------------------
    // 7. Circling Seagulls
    // -----------------------------------------------------------------------
    interface Bird {
      group: THREE.Group;
      lWing: THREE.Mesh;
      rWing: THREE.Mesh;
      radius: number;
      height: number;
      speed: number;
      phase: number;
    }
    const birds: Bird[] = [];
    const birdMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const bBody = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.28), birdMat);
      g.add(bBody);
      const wingGeo = new THREE.BoxGeometry(0.32, 0.025, 0.14);
      const lWing = new THREE.Mesh(wingGeo, birdMat);
      lWing.position.set(-0.18, 0.02, 0);
      const rWing = new THREE.Mesh(wingGeo, birdMat);
      rWing.position.set(0.18, 0.02, 0);
      g.add(lWing, rWing);
      root.add(g);
      birds.push({
        group: g,
        lWing,
        rWing,
        radius: 3.1 + i * 0.65,
        height: 4.8 + (i % 2) * 0.9,
        speed: 0.42 + rng() * 0.16,
        phase: (i * Math.PI) / 2,
      });
    }

    // -----------------------------------------------------------------------
    // 8. Rain streaks
    // -----------------------------------------------------------------------
    const rainCount = 300;
    const rainPos = new Float32Array(rainCount * 6);
    const rainSeeds = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      rainSeeds[i * 4] = (rng() - 0.5) * 14;
      rainSeeds[i * 4 + 1] = rng() * 10;
      rainSeeds[i * 4 + 2] = (rng() - 0.5) * 14;
      rainSeeds[i * 4 + 3] = 8.0 + rng() * 3.5;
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
    const bgTarget = new THREE.Color('#eef1f6');
    const bgCurr = new THREE.Color('#eef1f6');
    let simTime = 0;
    let lastTs = performance.now();
    let lightningTimer = 4.0;
    let lightningFlash = 0;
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

      // Stage & atmosphere
      if (isDark) {
        bgTarget.set(isNight ? '#060a14' : isRain ? '#111827' : '#0f172a');
      } else {
        bgTarget.set(isNight ? '#162033' : isRain ? '#c5d1dc' : '#eef1f6');
      }
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgCurr);
        scene.fog.density += ((isRain ? 0.025 : isNight ? 0.018 : 0.013) - scene.fog.density) * 0.06;
      }

      sunLight.intensity += ((isNight ? 0.55 : isRain ? 1.1 : 2.4) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.42 : isRain ? 0.72 : 0.95) - hemiLight.intensity) * 0.06;
      windowGlowMat.emissiveIntensity += ((isNight ? 1.85 : isRain ? 0.85 : 0.25) - windowGlowMat.emissiveIntensity) * 0.08;
      beaconGlowMat.emissiveIntensity += ((isNight ? 3.2 : isRain ? 2.0 : 1.0) - beaconGlowMat.emissiveIntensity) * 0.08;
      beamMat.opacity += ((isNight ? 0.24 : isRain ? 0.14 : 0.04) - beamMat.opacity) * 0.06;
      beaconLight.intensity += ((isNight ? 3.8 : isRain ? 1.9 : 0.6) - beaconLight.intensity) * 0.08;
      cotPointLight.intensity += ((isNight ? 2.2 : isRain ? 1.0 : 0.25) - cotPointLight.intensity) * 0.08;
      pierLight.intensity += ((isNight ? 2.1 : isRain ? 0.9 : 0.2) - pierLight.intensity) * 0.08;

      // Rotating lighthouse beam
      beamPivot.rotation.y = simTime * 1.15;

      // Ocean waves
      const wA = waterTopGeo.attributes.position as THREE.BufferAttribute;
      const amp = isRain ? 0.055 : 0.028;
      for (let i = 0; i < wA.count; i++) {
        const wx = wA.getX(i);
        const wz = wA.getZ(i);
        wA.setY(i, wBaseY[i] + Math.sin(wx * 1.5 + simTime * 2.1) * Math.cos(wz * 1.4 - simTime * 1.6) * amp);
      }
      wA.needsUpdate = true;

      // Shoreline foam breathing
      for (const f of foamPuffs) {
        const s = f.baseScale * (0.88 + Math.sin(simTime * 2.2 + f.phase) * 0.18);
        f.mesh.scale.set(s, 1, s);
      }

      // Bobbing fishing boat
      const bobMult = isRain ? 1.8 : 1.0;
      boat.position.y = WATER_Y + 0.04 + Math.sin(simTime * 2.0) * 0.045 * bobMult;
      boat.rotation.z = Math.sin(simTime * 1.6) * 0.055 * bobMult;
      boat.rotation.x = Math.cos(simTime * 1.3) * 0.035 * bobMult;

      // Chimney smoke puffs
      for (const sp of smokePuffs) {
        const t = (simTime * 0.36 + sp.phase) % 1;
        sp.mesh.position.set(
          -0.62 + Math.sin(t * 4.5 + sp.phase * 6) * 0.15 + t * 0.45,
          2.48 + t * 1.65,
          -0.35 + t * 0.18,
        );
        sp.mesh.scale.setScalar(0.55 + t * 1.75);
        (sp.mesh.material as THREE.MeshStandardMaterial).opacity = Math.sin(t * Math.PI) * 0.58;
      }

      // Circling seagulls
      for (const b of birds) {
        const a = simTime * b.speed + b.phase;
        const x = Math.cos(a) * b.radius - 0.5;
        const z = Math.sin(a) * b.radius - 0.5;
        const nx = Math.cos(a + 0.05) * b.radius - 0.5;
        const nz = Math.sin(a + 0.05) * b.radius - 0.5;
        b.group.position.set(x, b.height + Math.sin(simTime * 2.5 + b.phase) * 0.25, z);
        b.group.rotation.y = Math.atan2(nx - x, nz - z);
        const flap = Math.sin(simTime * 8.5 + b.phase * 2) * 0.45;
        b.lWing.rotation.z = flap;
        b.rWing.rotation.z = -flap;
      }

      // Rain & lightning
      rainLines.visible = isRain || rainMat.opacity > 0.01;
      rainMat.opacity += ((isRain ? 0.5 : 0) - rainMat.opacity) * 0.08;
      if (rainLines.visible) {
        const rA = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          const rx = rainSeeds[i * 4];
          const baseY = rainSeeds[i * 4 + 1];
          const rz = rainSeeds[i * 4 + 2];
          const spd = rainSeeds[i * 4 + 3];
          const y = ((baseY - simTime * spd) % 10 + 10) % 10 - 1.5;
          const idx = i * 6;
          rA.array[idx] = rx;
          rA.array[idx + 1] = y;
          rA.array[idx + 2] = rz;
          rA.array[idx + 3] = rx - 0.14;
          rA.array[idx + 4] = y + 0.6;
          rA.array[idx + 5] = rz + 0.06;
        }
        rA.needsUpdate = true;
      }
      if (isRain && isPlaying) {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningFlash = 4.2 + rng() * 3.5;
          lightningTimer = 4.5 + rng() * 5.0;
        }
      }
      lightningFlash *= 0.88;
      lightningLight.intensity = lightningFlash;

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
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.LineSegments) {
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
      aria-label="Interactive low-poly Coastal Lighthouse Cove diorama"
    />
  );
}

export default LighthouseCove;
