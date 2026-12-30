import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface VolcanoObservatoryProps {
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

const ISLAND_RADIUS = 5.8;

function getHeight(x: number, z: number): number {
  // Volcano cone on back-left
  const vDist = Math.hypot(x + 2.05, z + 0.95);
  const cone = (1 - smoothstep(0.55, 2.9, vDist)) * 2.75;
  const crater = (1 - smoothstep(0.15, 0.72, vDist)) * 0.65;
  // Observatory ridge on back-right
  const oDist = Math.hypot((x - 2.15) / 2.2, (z + 1.15) / 2.2);
  const ridge = (1 - smoothstep(0.35, 1.0, oDist)) * 1.95;
  // Foreground lava pool dip
  const poolDist = Math.hypot(x - 0.15, z - 2.2);
  const pool = (1 - smoothstep(0.45, 1.15, poolDist)) * 0.35;
  return 0.18 + cone - crater + ridge - pool;
}

const PALETTE = {
  basalt: new THREE.Color('#3b3d42'),
  basaltLight: new THREE.Color('#555860'),
  basaltDark: new THREE.Color('#27292e'),
  domeWhite: new THREE.Color('#eef2f6'),
  steel: new THREE.Color('#7f8b99'),
};

function varyColor(base: THREE.Color, amount: number, seed: number): THREE.Color {
  const c = base.clone();
  c.offsetHSL(0, 0, (seed - 0.5) * amount);
  return c;
}

export function VolcanoObservatory({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: VolcanoObservatoryProps) {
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

    const defaultCamPos = new THREE.Vector3(10.8, 7.8, 12.2);
    const defaultTarget = new THREE.Vector3(0.0, 0.95, -0.2);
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

    const hemiLight = new THREE.HemisphereLight('#d6e6ff', '#452b22', 0.9);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight('#fff0d6', 2.25);
    sunLight.position.set(11, 15, 9);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    const ext = 8.6;
    sunLight.shadow.camera.left = -ext;
    sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext;
    sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);

    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    const lavaMat = new THREE.MeshStandardMaterial({
      color: '#ff6f1c',
      emissive: '#ff5210',
      emissiveIntensity: 1.85,
      roughness: 0.35,
      flatShading: true,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: PALETTE.domeWhite, roughness: 0.52, metalness: 0.14, flatShading: true });
    const steelMat = new THREE.MeshStandardMaterial({ color: PALETTE.steel, roughness: 0.48, metalness: 0.55, flatShading: true });
    const winGlowMat = new THREE.MeshStandardMaterial({ color: '#fff2c4', emissive: '#ffae38', emissiveIntensity: 0.8, flatShading: true });
    const beaconMat = new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff2b20', emissiveIntensity: 2.2, flatShading: true });

    const rng = createRng(88421);
    const root = new THREE.Group();
    scene.add(root);

    // Octagonal volcanic terrain
    const rSegs = 24;
    const aSegs = 24;
    const pos: number[] = [0, getHeight(0, 0), 0];
    const idx: number[] = [];
    for (let r = 1; r <= rSegs; r++) {
      const rr = (r / rSegs) * ISLAND_RADIUS;
      for (let a = 0; a < aSegs; a++) {
        const th = (a / aSegs) * Math.PI * 2;
        const x = Math.cos(th) * rr;
        const z = Math.sin(th) * rr;
        pos.push(x, getHeight(x, z), z);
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
    const topMesh = new THREE.Mesh(
      makeFaceted(rawTop, (cx, cy, cz) => varyColor(cy > 1.3 ? PALETTE.basaltLight : PALETTE.basalt, 0.12, hash2D(cx * 2, cz * 2))),
      vcMat,
    );
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    root.add(topMesh);

    // Cutaway dark basalt plinth
    const skPos: number[] = [];
    const skIdx: number[] = [];
    const botY = -1.55;
    const outerStart = 1 + (rSegs - 1) * aSegs;
    for (let a = 0; a < aSegs; a++) {
      const k = outerStart + a;
      const x = pos[k * 3];
      const y = pos[k * 3 + 1];
      const z = pos[k * 3 + 2];
      skPos.push(x, y, z, x * 0.94, botY, z * 0.94);
    }
    const botCenter = aSegs * 2;
    skPos.push(0, botY, 0);
    for (let a = 0; a < aSegs; a++) {
      const n = (a + 1) % aSegs;
      skIdx.push(a * 2, n * 2, a * 2 + 1, n * 2, n * 2 + 1, a * 2 + 1, a * 2 + 1, n * 2 + 1, botCenter);
    }
    const rawSk = new THREE.BufferGeometry();
    rawSk.setAttribute('position', new THREE.Float32BufferAttribute(skPos, 3));
    rawSk.setIndex(skIdx);
    const skMesh = new THREE.Mesh(makeFaceted(rawSk, () => PALETTE.basaltDark.clone()), vcMat);
    skMesh.receiveShadow = true;
    root.add(skMesh);

    // Glowing crater pool & lava stream
    const craterPool = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.55, 0.16, 10), lavaMat);
    craterPool.position.set(-2.05, 2.32, -0.95);
    root.add(craterPool);

    const lavaStreamPts = [
      new THREE.Vector3(-1.35, 1.9, -0.4),
      new THREE.Vector3(-0.7, 0.95, 0.35),
      new THREE.Vector3(-0.2, 0.35, 1.2),
      new THREE.Vector3(0.15, 0.02, 2.2),
    ];
    const lavaStream = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lavaStreamPts), 14, 0.34, 5, false), lavaMat);
    lavaStream.scale.set(1, 0.35, 1);
    root.add(lavaStream);

    const frontLavaPool = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.9, 0.14, 12), lavaMat);
    frontLavaPool.position.set(0.15, -0.02, 2.2);
    root.add(frontLavaPool);

    const lavaLight = new THREE.PointLight('#ff6a18', 2.4, 9.5, 1.5);
    lavaLight.position.set(-1.0, 2.5, 0.0);
    root.add(lavaLight);

    // White Domed Observatory on the Right Ridge
    const obs = new THREE.Group();
    const ox = 2.15;
    const oz = -1.15;
    obs.position.set(ox, getHeight(ox, oz) - 0.12, oz);
    obs.rotation.y = -0.55;
    root.add(obs);

    const obsBase = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.3, 0.85, 10), whiteMat);
    obsBase.position.y = 0.42;
    obsBase.castShadow = true;
    obs.add(obsBase);

    const obsWin = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.28, 10), winGlowMat);
    obsWin.position.y = 0.45;
    obs.add(obsWin);

    const domePivot = new THREE.Group();
    domePivot.position.y = 0.82;
    obs.add(domePivot);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), whiteMat);
    dome.castShadow = true;
    domePivot.add(dome);

    const telescope = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.25, 8), steelMat);
    telescope.rotation.x = Math.PI / 3;
    telescope.position.set(0, 0.65, 0.65);
    telescope.castShadow = true;
    domePivot.add(telescope);

    // Steel antenna tower with blinking red beacon
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1.45, 5), steelMat);
    ant.position.set(1.25, 0.9, -0.55);
    obs.add(ant);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), beaconMat);
    beacon.position.set(1.25, 1.66, -0.55);
    obs.add(beacon);

    // Steel catwalk connecting observatory ridge to viewing deck
    const catwalk = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.1, 0.48), steelMat);
    catwalk.position.set(0.35, 1.72, -0.65);
    catwalk.rotation.z = 0.24;
    catwalk.castShadow = true;
    root.add(catwalk);

    // Rising volcano ash & ember particles
    const emberCount = 42;
    const emberPos = new Float32Array(emberCount * 3);
    const emberSeeds = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberSeeds[i * 3] = rng();
      emberSeeds[i * 3 + 1] = (rng() - 0.5) * 0.9;
      emberSeeds[i * 3 + 2] = (rng() - 0.5) * 0.9;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({ color: '#ffae42', size: 0.16, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const embers = new THREE.Points(emberGeo, emberMat);
    root.add(embers);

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

      bgTarget.set(isDark ? (isNight ? '#060a14' : '#0f172a') : isNight ? '#171c2d' : isRain ? '#c4cbd4' : '#eef1f6');
      bgCurr.lerp(bgTarget, 0.06);
      scene.background = bgCurr;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgCurr);

      sunLight.intensity += ((isNight ? 0.55 : isRain ? 1.1 : 2.25) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.42 : 0.9) - hemiLight.intensity) * 0.06;
      lavaMat.emissiveIntensity = (isNight ? 2.6 : 1.75) + Math.sin(simTime * 3.5) * 0.25;
      lavaLight.intensity = (isNight ? 3.8 : 2.2) + Math.sin(simTime * 4.2) * 0.4;
      winGlowMat.emissiveIntensity += ((isNight ? 2.2 : 0.7) - winGlowMat.emissiveIntensity) * 0.08;
      beaconMat.emissiveIntensity = Math.sin(simTime * 5.0) > 0.2 ? 3.0 : 0.3;

      domePivot.rotation.y = Math.sin(simTime * 0.35) * 0.55;

      const eA = emberGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        const t = (simTime * 0.32 + emberSeeds[i * 3]) % 1;
        eA.setXYZ(
          i,
          -2.05 + emberSeeds[i * 3 + 1] * (0.6 + t * 1.4) + Math.sin(simTime * 2 + i) * 0.14,
          2.35 + t * 3.2,
          -0.95 + emberSeeds[i * 3 + 2] * (0.6 + t * 1.4),
        );
      }
      eA.needsUpdate = true;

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
  return <div ref={containerRef} className={`relative h-full w-full overflow-hidden select-none ${className}`} aria-label="Interactive low-poly Volcano Observatory diorama" />;
}

export default VolcanoObservatory;
