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
    const defaultTarget = new THREE.Vector3(0.0, 0.65, -0.2);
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

    const hemiLight = new THREE.HemisphereLight('#d6ecff', '#3a6672', 0.95);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight('#fff2d4', 2.4);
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

    const rng = createRng(40119);
    const root = new THREE.Group();
    scene.add(root);

    const woodMat = new THREE.MeshStandardMaterial({ color: '#9c714c', roughness: 0.85, flatShading: true });
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: '#5d4029', roughness: 0.88, flatShading: true });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#8d949c', roughness: 0.9, flatShading: true });
    const glowMat = new THREE.MeshStandardMaterial({ color: '#fff3cc', emissive: '#ffaa38', emissiveIntensity: 0.55, flatShading: true });
    const waterTopMat = new THREE.MeshStandardMaterial({ color: '#2b9cb5', roughness: 0.2, metalness: 0.14, transparent: true, opacity: 0.82, flatShading: true });
    const waterSideMat = new THREE.MeshStandardMaterial({ color: '#1b6d85', roughness: 0.28, transparent: true, opacity: 0.7, flatShading: true });

    // Translucent water cutaway slab
    const waterTopGeo = new THREE.PlaneGeometry(10.6, 10.6, 20, 20);
    waterTopGeo.rotateX(-Math.PI / 2);
    const wAttr = waterTopGeo.attributes.position as THREE.BufferAttribute;
    const wBase = new Float32Array(wAttr.count);
    for (let i = 0; i < wAttr.count; i++) wBase[i] = wAttr.getY(i);
    const waterTop = new THREE.Mesh(waterTopGeo, waterTopMat);
    waterTop.position.y = -0.1;
    waterTop.receiveShadow = true;
    root.add(waterTop);

    const waterBlock = new THREE.Mesh(new THREE.BoxGeometry(10.58, 1.15, 10.58), waterSideMat);
    waterBlock.position.y = -0.68;
    root.add(waterBlock);

    // Stone seawall platform supporting the 3 colorful fisherman shacks
    const seawall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.25, 3.85), stoneMat);
    seawall.position.set(-0.35, -0.05, -2.55);
    seawall.castShadow = true;
    seawall.receiveShadow = true;
    root.add(seawall);

    // Wooden pier deck along the seawall + L-shaped jetty
    const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.14, 1.85), woodMat);
    mainDeck.position.set(-0.35, 0.62, -0.65);
    mainDeck.castShadow = true;
    mainDeck.receiveShadow = true;
    root.add(mainDeck);

    const leftJetty = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 4.45), woodMat);
    leftJetty.position.set(-2.35, 0.62, 1.85);
    leftJetty.castShadow = true;
    leftJetty.receiveShadow = true;
    root.add(leftJetty);

    const rightJetty = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 3.4), woodMat);
    rightJetty.position.set(2.85, 0.62, 1.35);
    rightJetty.castShadow = true;
    rightJetty.receiveShadow = true;
    root.add(rightJetty);

    // Pilings
    for (const [px, pz] of [
      [-3.0, 3.8],
      [-1.7, 3.8],
      [-3.0, 1.8],
      [-1.7, 1.8],
      [2.2, 2.8],
      [3.5, 2.8],
      [2.2, 1.1],
      [3.5, 1.1],
    ]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.05, 6), woodDarkMat);
      piling.position.set(px, -0.2, pz);
      piling.castShadow = true;
      root.add(piling);
    }

    // Three colorful clapboard fisherman shacks
    const shackSpecs: Array<{ x: number; wall: string; roof: string }> = [
      { x: -3.05, wall: '#78a8c8', roof: '#c45e3d' },
      { x: -0.5, wall: '#e6b84e', roof: '#7c5234' },
      { x: 2.05, wall: '#c94c42', roof: '#363f4e' },
    ];
    for (const s of shackSpecs) {
      const g = new THREE.Group();
      g.position.set(s.x, 0.68, -2.55);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.65, 2.05), new THREE.MeshStandardMaterial({ color: s.wall, roughness: 0.78, flatShading: true }));
      wall.position.y = 0.82;
      wall.castShadow = true;
      wall.receiveShadow = true;
      g.add(wall);

      const roofShape = new THREE.Shape();
      roofShape.moveTo(-1.18, 0);
      roofShape.lineTo(1.18, 0);
      roofShape.lineTo(0, 0.95);
      roofShape.closePath();
      const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 2.28, bevelEnabled: false });
      const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: s.roof, roughness: 0.72, flatShading: true }));
      roof.position.set(0, 1.62, -1.14);
      roof.castShadow = true;
      g.add(roof);

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.86, 0.08), woodDarkMat);
      door.position.set(-0.35, 0.44, 1.04);
      g.add(door);

      const win = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.08), glowMat);
      win.position.set(0.45, 0.95, 1.04);
      g.add(win);

      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.75, 0.32), stoneMat);
      chimney.position.set(-0.55, 2.32, -0.45);
      g.add(chimney);

      root.add(g);
    }

    // Glowing brass harbor lamps
    const lampLights: THREE.PointLight[] = [];
    for (const [lx, lz] of [
      [-4.2, -0.8],
      [3.9, -0.8],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.65, 6), woodDarkMat);
      post.position.set(lx, 1.48, lz);
      post.castShadow = true;
      root.add(post);
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), glowMat);
      bulb.position.set(lx, 2.35, lz);
      root.add(bulb);
      const pl = new THREE.PointLight('#ffaa44', 1.0, 6.0, 1.6);
      pl.position.set(lx, 2.3, lz);
      root.add(pl);
      lampLights.push(pl);
    }

    // Dockside wooden crane
    const crane = new THREE.Group();
    crane.position.set(2.85, 0.7, 2.35);
    root.add(crane);
    const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.35, 6), woodDarkMat);
    cBase.position.y = 0.16;
    crane.add(cBase);
    const cMast = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 0.16), woodMat);
    cMast.position.y = 1.02;
    crane.add(cMast);
    const cArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), woodMat);
    cArm.position.set(0.35, 1.85, 0);
    cArm.rotation.z = -0.68;
    crane.add(cArm);

    // Two bobbing wooden fishing boats
    const boats: Array<{ group: THREE.Group; phase: number }> = [];
    for (const [bx, bz, ry] of [
      [0.15, 2.25, -0.35],
      [2.1, 4.1, -0.85],
    ]) {
      const boat = new THREE.Group();
      boat.position.set(bx, -0.04, bz);
      boat.rotation.y = ry;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 1.95), woodMat);
      hull.position.y = 0.08;
      hull.castShadow = true;
      boat.add(hull);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.62), new THREE.MeshStandardMaterial({ color: '#f3efe6', flatShading: true }));
      cabin.position.set(0, 0.42, -0.25);
      boat.add(cabin);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.35, 5), woodDarkMat);
      mast.position.set(0, 0.85, 0.38);
      boat.add(mast);
      root.add(boat);
      boats.push({ group: boat, phase: rng() * Math.PI * 2 });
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

      sunLight.intensity += ((isNight ? 0.55 : isRain ? 1.1 : 2.4) - sunLight.intensity) * 0.06;
      hemiLight.intensity += ((isNight ? 0.42 : 0.95) - hemiLight.intensity) * 0.06;
      glowMat.emissiveIntensity += ((isNight ? 2.2 : isRain ? 1.15 : 0.5) - glowMat.emissiveIntensity) * 0.08;
      for (const pl of lampLights) pl.intensity = isNight ? 2.4 : isRain ? 1.0 : 0.25;

      const amp = isRain ? 0.05 : 0.025;
      for (let i = 0; i < wAttr.count; i++) {
        wAttr.setY(i, wBase[i] + Math.sin(wAttr.getX(i) * 1.4 + simTime * 2) * Math.cos(wAttr.getZ(i) * 1.4 - simTime * 1.6) * amp);
      }
      wAttr.needsUpdate = true;

      for (const b of boats) {
        b.group.position.y = -0.04 + Math.sin(simTime * 1.9 + b.phase) * 0.045;
        b.group.rotation.z = Math.sin(simTime * 1.5 + b.phase) * 0.05;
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
  return <div ref={containerRef} className={`relative h-full w-full overflow-hidden select-none ${className}`} aria-label="Interactive low-poly Harbor Fishing Pier diorama" />;
}

export default HarborFishingPier;
