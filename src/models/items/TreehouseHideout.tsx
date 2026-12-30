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

    const defaultCamPos = new THREE.Vector3(10.8, 7.6, 12.6);
    const defaultTarget = new THREE.Vector3(0.0, 2.25, 0.0);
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

    const hemiLight = new THREE.HemisphereLight('#d6ecff', '#527042', 0.95);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight('#fff2d4', 2.4);
    sunLight.position.set(11, 16, 9);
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

    const rng = createRng(99317);
    const root = new THREE.Group();
    scene.add(root);

    const barkMat = new THREE.MeshStandardMaterial({ color: '#6b4931', roughness: 0.92, flatShading: true });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#9c6e45', roughness: 0.84, flatShading: true });
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.88, flatShading: true });
    const grassMat = new THREE.MeshStandardMaterial({ color: '#6fae4f', roughness: 0.86, flatShading: true });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#785438', roughness: 0.92, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: '#7a7e82', roughness: 0.92, flatShading: true });
    const greenLeafMat = new THREE.MeshStandardMaterial({ color: '#659e48', roughness: 0.8, flatShading: true });
    const goldLeafMat = new THREE.MeshStandardMaterial({ color: '#d4a644', roughness: 0.8, flatShading: true });
    const glowMat = new THREE.MeshStandardMaterial({ color: '#fff3cc', emissive: '#ffaa38', emissiveIntensity: 0.8, flatShading: true });
    const brookMat = new THREE.MeshStandardMaterial({ color: '#39b2cc', roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.82, flatShading: true });

    // Layered octagonal woodland plinth
    const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.35, 8), grassMat);
    topDisc.position.y = 0.0;
    topDisc.receiveShadow = true;
    root.add(topDisc);

    const soilLayer = new THREE.Mesh(new THREE.CylinderGeometry(5.18, 5.1, 0.65, 8), soilMat);
    soilLayer.position.y = -0.48;
    root.add(soilLayer);

    const rockLayer = new THREE.Mesh(new THREE.CylinderGeometry(5.08, 4.95, 0.65, 8), rockMat);
    rockLayer.position.y = -1.12;
    root.add(rockLayer);

    const botLayer = new THREE.Mesh(new THREE.CylinderGeometry(4.94, 4.75, 0.48, 8), soilMat);
    botLayer.position.y = -1.68;
    root.add(botLayer);

    // Babbling brook cutting diagonally across front meadow
    const brook = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.12, 9.8), brookMat);
    brook.position.set(0.35, 0.14, 1.45);
    brook.rotation.y = 0.72;
    root.add(brook);

    // Giant gnarled oak trunk + roots + branches
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.32, 4.15, 8), barkMat);
    trunk.position.set(-0.35, 2.05, -0.45);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    root.add(trunk);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.35;
      const rootFin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 1.45), barkMat);
      rootFin.position.set(-0.35 + Math.cos(a) * 1.1, 0.45, -0.45 + Math.sin(a) * 1.1);
      rootFin.rotation.y = -a + Math.PI / 2;
      rootFin.rotation.x = 0.45;
      root.add(rootFin);
    }

    // Wooden treehouse platform + cozy cabin
    const house = new THREE.Group();
    house.position.set(-0.35, 2.85, 0.05);
    root.add(house);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.16, 2.65), woodDarkMat);
    deck.castShadow = true;
    deck.receiveShadow = true;
    house.add(deck);

    // Balcony railing
    for (const [rx, rz, rw, rd] of [
      [0, 1.26, 2.9, 0.08],
      [-1.42, 0, 0.08, 2.55],
      [1.42, 0, 0.08, 2.55],
    ]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.08, rd), woodMat);
      rail.position.set(rx, 0.56, rz);
      house.add(rail);
    }

    // Cabin walls & shingled gable roof
    const walls = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.48, 1.72), woodMat);
    walls.position.set(0, 0.82, -0.15);
    walls.castShadow = true;
    house.add(walls);

    const rShape = new THREE.Shape();
    rShape.moveTo(-1.18, 0);
    rShape.lineTo(1.18, 0);
    rShape.lineTo(0, 1.05);
    rShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: 2.05, bevelEnabled: false });
    const roof = new THREE.Mesh(rGeo, woodDarkMat);
    roof.position.set(0, 1.54, -1.16);
    roof.castShadow = true;
    house.add(roof);

    // Glowing round attic window & side window
    const roundWin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10), glowMat);
    roundWin.rotation.x = Math.PI / 2;
    roundWin.position.set(0, 1.92, 0.72);
    house.add(roundWin);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.88, 0.08), woodDarkMat);
    door.position.set(-0.28, 0.52, 0.72);
    house.add(door);

    const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.42), glowMat);
    sWin.position.set(0.97, 0.92, -0.12);
    house.add(sWin);

    // Hanging glowing lanterns
    const lanternLights: THREE.PointLight[] = [];
    for (const [lx, ly, lz] of [
      [-1.75, 0.65, 0.2],
      [1.85, 0.72, -0.25],
    ]) {
      const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
      l.position.set(lx, ly, lz);
      house.add(l);
      const pl = new THREE.PointLight('#ffaa44', 1.1, 5.5, 1.6);
      pl.position.set(lx, ly, lz);
      house.add(pl);
      lanternLights.push(pl);
    }

    // Wooden rope ladder down from balcony
    for (let r = 0; r < 7; r++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.06), woodMat);
      rung.position.set(-0.35, 0.45 + r * 0.36, 1.32);
      root.add(rung);
    }

    // Branch + swinging wooden swing
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 2.25, 6), barkMat);
    branch.rotation.z = Math.PI / 2;
    branch.position.set(1.55, 2.65, -0.35);
    root.add(branch);

    const swingPivot = new THREE.Group();
    swingPivot.position.set(2.15, 2.6, -0.35);
    root.add(swingPivot);
    for (const sx of [-0.24, 0.24]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.85, 4), woodMat);
      rope.position.set(sx, -0.92, 0);
      swingPivot.add(rope);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.28), woodDarkMat);
    seat.position.set(0, -1.85, 0);
    seat.castShadow = true;
    swingPivot.add(seat);

    // Lush green & golden autumn canopy puffs
    const canopyGroup = new THREE.Group();
    root.add(canopyGroup);
    const puffCoords: Array<[number, number, number, number, boolean]> = [
      [0, 5.8, -0.4, 1.45, false],
      [-1.6, 5.1, -0.1, 1.15, false],
      [1.45, 5.2, -0.4, 1.25, false],
      [-2.35, 4.35, 0.55, 0.88, true],
      [2.15, 4.4, 0.45, 0.92, true],
      [0.45, 6.25, 0.35, 1.05, false],
      [-0.85, 6.0, -1.15, 1.08, false],
    ];
    for (const [px, py, pz, r, isGold] of puffCoords) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), isGold ? goldLeafMat : greenLeafMat);
      puff.position.set(px, py, pz);
      puff.scale.set(1.12, 0.82, 1.08);
      puff.castShadow = true;
      puff.receiveShadow = true;
      canopyGroup.add(puff);
    }

    // Red-and-white toadstool mushrooms
    const capMat = new THREE.MeshStandardMaterial({ color: '#c83e36', roughness: 0.65, flatShading: true });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#f3ebd8', roughness: 0.8, flatShading: true });
    for (const [mx, mz, ms] of [
      [2.35, 1.1, 1.0],
      [-2.45, 1.85, 0.85],
      [1.65, 2.95, 0.9],
    ]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * ms, 0.1 * ms, 0.28 * ms, 6), stemMat);
      stem.position.set(mx, 0.26, mz);
      root.add(stem);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24 * ms, 0.22 * ms, 7), capMat);
      cap.position.set(mx, 0.44, mz);
      root.add(cap);
    }

    // Fireflies visible at night
    const ffCount = 24;
    const ffPos = new Float32Array(ffCount * 3);
    const ffBase: Array<{ x: number; y: number; z: number; p: number }> = [];
    for (let i = 0; i < ffCount; i++) {
      const x = (rng() - 0.5) * 7.5;
      const z = (rng() - 0.5) * 7.5;
      const y = 0.8 + rng() * 4.5;
      ffBase.push({ x, y, z, p: rng() * Math.PI * 2 });
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    const ffMat = new THREE.PointsMaterial({ color: '#ffe57a', size: 0.15, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const fireflies = new THREE.Points(ffGeo, ffMat);
    root.add(fireflies);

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

      sunLight.intensity += ((isNight ? 0.52 : isRain ? 1.15 : 2.4) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.42 : 0.95) - hemiLight.intensity) * 0.06;
      glowMat.emissiveIntensity += ((isNight ? 2.4 : isRain ? 1.25 : 0.65) - glowMat.emissiveIntensity) * 0.08;
      for (const pl of lanternLights) pl.intensity = isNight ? 2.6 : 0.4;

      // Gentle swing & canopy sway
      swingPivot.rotation.x = Math.sin(simTime * 1.45) * 0.16;
      canopyGroup.rotation.z = Math.sin(simTime * 0.85) * 0.015;

      ffMat.opacity += ((isNight ? 0.9 : 0) - ffMat.opacity) * 0.06;
      if (ffMat.opacity > 0.01) {
        const fA = ffGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < ffCount; i++) {
          const b = ffBase[i];
          fA.setXYZ(i, b.x + Math.sin(simTime + b.p) * 0.3, b.y + Math.cos(simTime * 1.3 + b.p) * 0.2, b.z + Math.cos(simTime * 0.8 + b.p) * 0.3);
        }
        fA.needsUpdate = true;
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
  return <div ref={containerRef} className={`relative h-full w-full overflow-hidden select-none ${className}`} aria-label="Interactive low-poly Treehouse Forest Hideout diorama" />;
}

export default TreehouseHideout;
