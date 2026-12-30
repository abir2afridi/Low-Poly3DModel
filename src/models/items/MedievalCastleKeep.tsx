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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const SLAB_HALF = 5.4;
const WATER_Y = -0.35;

function getHeight(x: number, z: number): number {
  // Raised back-center castle hilltop with moat ring
  const distKeep = Math.hypot(x, z + 0.95);
  const plateau = 1 - smoothstep(1.9, 2.35, distKeep);
  const moatDip = smoothstep(1.9, 2.25, distKeep) * (1 - smoothstep(2.55, 3.15, distKeep));
  // Lower front river edge
  const frontWater = smoothstep(1.85, 3.0, z);
  return 0.45 + plateau * 0.65 - moatDip * 0.95 - frontWater * 1.1 + Math.sin(x * 0.7) * 0.04;
}

const PALETTE = {
  grassLight: new THREE.Color('#76b355'),
  grassMid: new THREE.Color('#5a9442'),
  soil: new THREE.Color('#7e5a3e'),
  slate: new THREE.Color('#47505c'),
  stone: new THREE.Color('#a4acb5'),
  stoneDark: new THREE.Color('#78808a'),
  roofIndigo: new THREE.Color('#39435e'),
  bannerRed: new THREE.Color('#c83b32'),
  wood: new THREE.Color('#7d5235'),
  woodDark: new THREE.Color('#4c301e'),
  pine: new THREE.Color('#366b41'),
  water: new THREE.Color('#37a8c2'),
  cobble: new THREE.Color('#b6b0a2'),
};

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL((seed - 0.5) * 0.02, (seed - 0.5) * amount * 0.3, (seed - 0.5) * amount);
  return c;
}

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

    const defaultCamPos = new THREE.Vector3(10.8, 8.2, 12.2);
    const defaultTarget = new THREE.Vector3(0.0, 1.15, -0.35);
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

    const hemiLight = new THREE.HemisphereLight('#d6ecff', '#526e45', 0.95);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight('#fff2d4', 2.4);
    sunLight.position.set(11, 16, 9);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    const ext = 8.8;
    sunLight.shadow.camera.left = -ext;
    sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext;
    sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);

    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, flatShading: true });
    const stoneMat = new THREE.MeshStandardMaterial({ color: PALETTE.stone, roughness: 0.86, flatShading: true });
    const stoneDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.stoneDark, roughness: 0.9, flatShading: true });
    const roofMat = new THREE.MeshStandardMaterial({ color: PALETTE.roofIndigo, roughness: 0.68, flatShading: true });
    const bannerMat = new THREE.MeshStandardMaterial({ color: PALETTE.bannerRed, roughness: 0.72, flatShading: true, side: THREE.DoubleSide });
    const woodMat = new THREE.MeshStandardMaterial({ color: PALETTE.wood, roughness: 0.84, flatShading: true });
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: PALETTE.woodDark, roughness: 0.88, flatShading: true });
    const pineMat = new THREE.MeshStandardMaterial({ color: PALETTE.pine, roughness: 0.84, flatShading: true });
    const waterMat = new THREE.MeshStandardMaterial({ color: PALETTE.water, roughness: 0.16, metalness: 0.14, transparent: true, opacity: 0.8, flatShading: true });
    const glowMat = new THREE.MeshStandardMaterial({ color: '#fff2cc', emissive: '#ff9d36', emissiveIntensity: 0.85, roughness: 0.35, flatShading: true });

    const rng = createRng(55211);
    const root = new THREE.Group();
    scene.add(root);

    // Terrain & cutaway strata slab
    const segs = 26;
    const raw = new THREE.PlaneGeometry(SLAB_HALF * 2, SLAB_HALF * 2, segs, segs);
    raw.rotateX(-Math.PI / 2);
    const tp = raw.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tp.count; i++) tp.setY(i, getHeight(tp.getX(i), tp.getZ(i)));
    tp.needsUpdate = true;
    const terrainMesh = new THREE.Mesh(
      makeFaceted(raw, (cx, cy, cz, ny) => {
        const j = hash2D(cx * 2, cz * 2);
        if (cy < WATER_Y + 0.05) return varyColor(PALETTE.stoneDark, 0.08, j);
        if (ny < 0.75) return varyColor(PALETTE.soil, 0.08, j);
        return varyColor(cy > 0.75 ? PALETTE.grassLight : PALETTE.grassMid, 0.08, j);
      }),
      vcMat,
    );
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    root.add(terrainMesh);

    // Solid soil + slate base slab
    const baseBox = new THREE.Mesh(new THREE.BoxGeometry(SLAB_HALF * 2, 1.05, SLAB_HALF * 2), new THREE.MeshStandardMaterial({ color: PALETTE.soil, roughness: 0.9, flatShading: true }));
    baseBox.position.y = -0.82;
    baseBox.receiveShadow = true;
    root.add(baseBox);

    const slateBox = new THREE.Mesh(new THREE.BoxGeometry(SLAB_HALF * 2, 0.52, SLAB_HALF * 2), stoneDarkMat);
    slateBox.position.y = -1.58;
    slateBox.receiveShadow = true;
    root.add(slateBox);

    // Sparkling moat & river water plane
    const waterGeo = new THREE.PlaneGeometry(SLAB_HALF * 1.98, SLAB_HALF * 1.98, 16, 16);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = WATER_Y;
    waterMesh.receiveShadow = true;
    root.add(waterMesh);

    // Castle Keep Structure
    const castle = new THREE.Group();
    castle.position.set(0, 1.02, -0.95);
    root.add(castle);

    // Outer curtain walls
    const wallBox = new THREE.Mesh(new THREE.BoxGeometry(3.35, 1.55, 2.95), stoneMat);
    wallBox.position.y = 0.72;
    wallBox.castShadow = true;
    wallBox.receiveShadow = true;
    castle.add(wallBox);

    // Corner watchtowers with indigo conical roofs & fluttering crimson pennants
    const flags: Array<{ mesh: THREE.Mesh; phase: number }> = [];
    const corners: Array<[number, number]> = [
      [-1.65, -1.45],
      [1.65, -1.45],
      [-1.65, 1.45],
      [1.65, 1.45],
    ];
    for (let i = 0; i < corners.length; i++) {
      const [tx, tz] = corners[i];
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 2.35, 8), stoneMat);
      tower.position.set(tx, 1.15, tz);
      tower.castShadow = true;
      castle.add(tower);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.5, 0.25, 8), stoneDarkMat);
      collar.position.set(tx, 2.3, tz);
      castle.add(collar);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.05, 8), roofMat);
      cone.position.set(tx, 2.92, tz);
      cone.castShadow = true;
      castle.add(cone);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 4), woodDarkMat);
      pole.position.set(tx, 3.65, tz);
      castle.add(pole);

      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.03), bannerMat);
      flag.position.set(tx + 0.24, 3.82, tz);
      castle.add(flag);
      flags.push({ mesh: flag, phase: i * 1.1 });
    }

    // Central raised keep tower
    const keep = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.2, 1.45), stoneMat);
    keep.position.set(0, 1.95, -0.15);
    keep.castShadow = true;
    castle.add(keep);
    const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(1.18, 1.1, 4), roofMat);
    keepRoof.position.set(0, 3.55, -0.15);
    keepRoof.rotation.y = Math.PI / 4;
    keepRoof.castShadow = true;
    castle.add(keepRoof);

    // Tall central pennant
    const cPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 4), woodDarkMat);
    cPole.position.set(0, 4.35, -0.15);
    castle.add(cPole);
    const cFlag = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 0.03), bannerMat);
    cFlag.position.set(0.3, 4.55, -0.15);
    castle.add(cFlag);
    flags.push({ mesh: cFlag, phase: 0.4 });

    // Glowing arched windows & wooden gate + drawbridge
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.14), woodDarkMat);
    gate.position.set(0, 0.48, 1.5);
    castle.add(gate);

    const kWin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.12), glowMat);
    kWin.position.set(-0.32, 2.32, 0.6);
    castle.add(kWin);
    const kWin2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.12), glowMat);
    kWin2.position.set(0.32, 2.32, 0.6);
    castle.add(kWin2);

    // Torch sconces beside the gate
    const torchLights: THREE.PointLight[] = [];
    for (const sx of [-0.68, 0.68]) {
      const torch = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat);
      torch.position.set(sx, 1.05, 1.62);
      castle.add(torch);
      const tl = new THREE.PointLight('#ff9a38', 1.1, 5.2, 1.6);
      tl.position.set(sx, 1.05, 1.85);
      castle.add(tl);
      torchLights.push(tl);
    }

    // Wooden drawbridge spanning the front moat
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.1, 2.05), woodMat);
    bridge.position.set(0, -0.02, 2.35);
    bridge.rotation.x = 0.08;
    bridge.castShadow = true;
    castle.add(bridge);

    // Pine trees & wooden market cart
    const addPine = (x: number, z: number, s = 1) => {
      const g = new THREE.Group();
      g.position.set(x, getHeight(x, z) - 0.04, z);
      g.scale.setScalar(s);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.45, 5), woodDarkMat);
      tr.position.y = 0.22;
      g.add(tr);
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.85, 6), pineMat);
      c1.position.y = 0.72;
      c1.castShadow = true;
      g.add(c1);
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.68, 6), pineMat);
      c2.position.y = 1.18;
      c2.castShadow = true;
      g.add(c2);
      root.add(g);
    };
    addPine(-3.8, -1.6, 1.0);
    addPine(-3.2, 1.2, 0.88);
    addPine(3.6, -1.5, 1.08);
    addPine(3.8, 1.4, 0.92);

    const cart = new THREE.Group();
    cart.position.set(1.9, getHeight(1.9, 1.75) + 0.12, 1.75);
    cart.rotation.y = -0.5;
    root.add(cart);
    const cBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.82), woodMat);
    cBox.position.y = 0.24;
    cBox.castShadow = true;
    cart.add(cBox);
    for (const wx of [-0.32, 0.32]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 8), woodDarkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.14, 0);
      cart.add(wheel);
    }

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

    const bgTarget = new THREE.Color('#eef1f6');
    const bgCurr = new THREE.Color('#eef1f6');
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

      bgTarget.set(isDark ? (isNight ? '#060a14' : '#0f172a') : isNight ? '#162035' : isRain ? '#c4d0dc' : '#eef1f6');
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgCurr);

      sunLight.intensity += ((isNight ? 0.55 : isRain ? 1.15 : 2.4) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.42 : isRain ? 0.72 : 0.95) - hemiLight.intensity) * 0.06;
      glowMat.emissiveIntensity += ((isNight ? 2.4 : isRain ? 1.25 : 0.55) - glowMat.emissiveIntensity) * 0.08;

      const flicker = 1 + Math.sin(simTime * 8) * 0.12;
      for (const tl of torchLights) tl.intensity = (isNight ? 2.8 : 0.8) * flicker;

      for (const f of flags) {
        f.mesh.rotation.y = Math.sin(simTime * (isRain ? 6.5 : 3.2) + f.phase) * 0.22;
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
  return <div ref={containerRef} className={`relative h-full w-full overflow-hidden select-none ${className}`} aria-label="Interactive low-poly Medieval Castle Keep diorama" />;
}

export default MedievalCastleKeep;
