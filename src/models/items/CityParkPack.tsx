import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface CityParkPackProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(Math.round(x * 1000) * 12.9898 + Math.round(y * 1000) * 78.233 + Math.round(z * 1000) * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function createCar(colorHex: number): {
  group: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.28, 1.32),
    new THREE.MeshStandardMaterial({ color: colorHex, flatShading: true, roughness: 0.4 }),
  );
  body.position.y = 0.24;
  body.castShadow = true;

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.24, 0.7),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, flatShading: true, roughness: 0.16, metalness: 0.25 }),
  );
  cabin.position.set(0, 0.48, -0.05);

  const wGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.1, 8);
  wGeo.rotateZ(Math.PI / 2);
  const wMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, flatShading: true, roughness: 0.85 });
  for (const [wx, wz] of [
    [-0.36, 0.4],
    [0.36, 0.4],
    [-0.36, -0.4],
    [0.36, -0.4],
  ]) {
    const w = new THREE.Mesh(wGeo, wMat);
    w.position.set(wx, 0.14, wz);
    group.add(w);
  }

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.1,
    flatShading: true,
  });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), headlightMat);
  hlL.position.set(-0.2, 0.26, 0.67);
  const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), headlightMat);
  hlR.position.set(0.2, 0.26, 0.67);

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    emissive: 0xef4444,
    emissiveIntensity: 0.1,
    flatShading: true,
  });
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.04), taillightMat);
  tlL.position.set(-0.2, 0.25, -0.67);
  const tlR = tlL.clone();
  tlR.position.x = 0.2;

  group.add(body, cabin, hlL, hlR, tlL, tlR);
  return { group, headlightMat, taillightMat };
}

function createStreetLamp(): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial; haloMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, flatShading: true, roughness: 0.45, metalness: 0.5 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 6), poleMat);
  base.position.y = 0.09;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.85, 6), poleMat);
  pole.position.y = 0.925;
  group.add(base, pole);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.15,
    flatShading: true,
    roughness: 0.25,
  });
  const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), bulbMat);
  bulb.position.y = 1.92;
  group.add(bulb);

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), haloMat);
  halo.position.y = 1.92;
  group.add(halo);

  return { group, bulbMat, haloMat };
}

function createBench(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x92400e, flatShading: true, roughness: 0.85 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1e293b, flatShading: true, roughness: 0.55 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.34), wood);
  seat.position.y = 0.28;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.06), wood);
  back.position.set(0, 0.46, -0.14);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.28), iron);
  legL.position.set(-0.38, 0.14, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.28), iron);
  legR.position.set(0.38, 0.14, 0);
  g.add(seat, back, legL, legR);
  return g;
}

function createParkTree(scale = 1, tint = 0x22c55e): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.11, 0.85, 6),
    new THREE.MeshStandardMaterial({ color: 0x78350f, flatShading: true, roughness: 0.92 }),
  );
  trunk.position.y = 0.425;
  const crown = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.55, 1),
    new THREE.MeshStandardMaterial({ color: tint, flatShading: true, roughness: 0.78 }),
  );
  crown.position.y = 1.18;
  crown.castShadow = true;
  g.add(trunk, crown);
  g.scale.setScalar(scale);
  return g;
}

export function CityParkPack({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: CityParkPackProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const propsRef = useRef({ playing, speed, skyMode, weather, stageTheme });
  const resetCallbackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    propsRef.current = { playing, speed, skyMode, weather, stageTheme };
  }, [playing, speed, skyMode, weather, stageTheme]);

  useEffect(() => {
    if (resetSignal > 0 && resetCallbackRef.current) resetCallbackRef.current();
  }, [resetSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    } catch {
      setWebglError('WebGL is unavailable in this browser.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xf1f5f9);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xf1f5f9, 0.015);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, (container.clientWidth || 800) / (container.clientHeight || 500), 0.1, 100);
    const defaultCamPos = new THREE.Vector3(12.2, 10.6, 12.8);
    const defaultTarget = new THREE.Vector3(0, 0.2, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.copy(defaultTarget);
    controls.minDistance = 7;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x3b4252, 0.46);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff4d6, 1.85);
    sun.position.set(10, 14, 8);
    sun.castShadow = !isSoftwareGl;
    scene.add(sun);

    // Concrete plinth
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.7, 11.6),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, flatShading: true, roughness: 0.9 }),
    );
    base.position.y = -0.35;
    base.receiveShadow = true;
    scene.add(base);

    // Circular road loop
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      flatShading: true,
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
    const roadRing = new THREE.Mesh(new THREE.RingGeometry(3.25, 5.15, 36), roadMat);
    roadRing.rotation.x = -Math.PI / 2;
    roadRing.position.y = 0.02;
    scene.add(roadRing);

    // Dashed lane divider
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, flatShading: true });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 0.08), dashMat);
      dash.position.set(Math.cos(a) * 4.2, 0.03, Math.sin(a) * 4.2);
      dash.rotation.y = -a + Math.PI / 2;
      scene.add(dash);
    }

    // Zebra crosswalk stripes on north & south sides
    for (const sideAngle of [0, Math.PI]) {
      for (let s = -2; s <= 2; s++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.14), dashMat);
        const r = 4.2 + s * 0.28;
        stripe.position.set(Math.cos(sideAngle) * r, 0.031, Math.sin(sideAngle) * r);
        stripe.rotation.y = -sideAngle + Math.PI / 2;
        scene.add(stripe);
      }
    }

    // Raised concrete curb ring surrounding the park
    const curb = new THREE.Mesh(
      new THREE.TorusGeometry(3.18, 0.11, 6, 36),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, flatShading: true, roughness: 0.78 }),
    );
    curb.rotation.x = Math.PI / 2;
    curb.position.y = 0.1;
    scene.add(curb);

    // Inner park lawn
    const lawn = new THREE.Mesh(
      new THREE.CylinderGeometry(3.14, 3.18, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: 0x4ade80, flatShading: true, roughness: 0.84 }),
    );
    lawn.position.y = 0.08;
    lawn.receiveShadow = true;
    scene.add(lawn);

    // Central paved plaza + radiating stone walkways
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, flatShading: true, roughness: 0.82 });
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.42, 0.04, 16), stoneMat);
    plaza.position.y = 0.175;
    scene.add(plaza);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const walk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.035, 0.56), stoneMat);
      walk.position.set(Math.cos(a) * 2.15, 0.175, Math.sin(a) * 2.15);
      walk.rotation.y = -a;
      scene.add(walk);
    }

    // Central tiered park fountain with animated water droplets
    const fountainBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.25, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, flatShading: true, roughness: 0.72 }),
    );
    fountainBase.position.y = 0.28;
    const fountainWater = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, flatShading: true, roughness: 0.14 }),
    );
    fountainWater.position.y = 0.31;
    const spout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.22, 0.7, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, flatShading: true, roughness: 0.6 }),
    );
    spout.position.y = 0.62;
    const topBowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.16, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, flatShading: true, roughness: 0.7 }),
    );
    topBowl.position.y = 0.94;
    scene.add(fountainBase, fountainWater, spout, topBowl);

    const droplets: Array<{ mesh: THREE.Mesh; angle: number; phase: number }> = [];
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    for (let i = 0; i < 8; i++) {
      const d = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), dropMat);
      scene.add(d);
      droplets.push({ mesh: d, angle: (i / 8) * Math.PI * 2, phase: i / 8 });
    }

    // Park trees (varied greens)
    const treeCoords: Array<[number, number, number, number]> = [
      [-1.75, -1.55, 1.05, 0x22c55e],
      [1.82, -1.45, 0.92, 0x16a34a],
      [-1.6, 1.65, 0.88, 0x15803d],
      [1.62, 1.72, 1.0, 0x22c55e],
    ];
    for (const [x, z, s, tint] of treeCoords) {
      const t = createParkTree(s, tint);
      t.position.set(x, 0.16, z);
      scene.add(t);
    }

    // Low flowerbeds flanking the walkways
    const bedColors = [0xf43f5e, 0xfacc15, 0xa855f7, 0xf97316];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.12, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x15803d, flatShading: true, roughness: 0.9 }),
      );
      bed.position.set(Math.cos(a) * 1.48, 0.22, Math.sin(a) * 1.48);
      bed.rotation.y = -a + Math.PI / 2;
      scene.add(bed);
      for (let f = -1; f <= 1; f++) {
        const blossom = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.08, 0),
          new THREE.MeshStandardMaterial({ color: bedColors[(i + f + 3) % bedColors.length], flatShading: true }),
        );
        blossom.position.set(f * 0.19, 0.1, 0);
        bed.add(blossom);
      }
    }

    // Park benches facing fountain
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const b = createBench();
      b.position.set(Math.cos(a) * 2.1, 0.16, Math.sin(a) * 2.1);
      b.rotation.y = -a - Math.PI / 2;
      scene.add(b);
    }

    // Street lamps that glow warmly at night with soft halo
    const lamps: Array<{ bulbMat: THREE.MeshStandardMaterial; haloMat: THREE.MeshBasicMaterial }> = [];
    const lampLights: THREE.PointLight[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.35;
      const lamp = createStreetLamp();
      lamp.group.position.set(Math.cos(a) * 2.9, 0.16, Math.sin(a) * 2.9);
      scene.add(lamp.group);
      lamps.push(lamp);

      const pt = new THREE.PointLight(0xfbbf24, 0, 7);
      pt.position.set(Math.cos(a) * 2.9, 2.0, Math.sin(a) * 2.9);
      scene.add(pt);
      lampLights.push(pt);
    }

    // Traffic cars driving around the loop
    const cars = [
      { ...createCar(0xef4444), radius: 3.72, angle: 0.4, speed: 0.68 },
      { ...createCar(0x3b82f6), radius: 4.65, angle: 2.3, speed: -0.52 },
      { ...createCar(0xfacc15), radius: 3.72, angle: 4.1, speed: 0.68 },
    ];
    for (const c of cars) {
      scene.add(c.group);
    }

    // Rain particles
    const rainCount = 220;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (hash3(i, 1, 2) - 0.5) * 12;
      rainPos[i * 3 + 1] = hash3(i, 3, 4) * 8;
      rainPos[i * 3 + 2] = (hash3(i, 5, 6) - 0.5) * 12;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.13, transparent: true, opacity: 0.85 }),
    );
    rain.visible = false;
    scene.add(rain);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    const targetBg = new THREE.Color();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
          else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const { playing: isPlaying, speed: spd, skyMode: sky, weather: wx, stageTheme: stage } = propsRef.current;
      const isNight = sky === 'night';
      const isRain = wx === 'rain';
      if (isPlaying) elapsed += dt * spd;

      targetBg.setHex(
        isNight ? 0x0b1120 : isRain ? 0x94a3b8 : stage === 'dark' ? 0x111827 : 0xf1f5f9,
      );
      bgColor.copy(targetBg);
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgColor);

      sun.intensity = THREE.MathUtils.lerp(sun.intensity, isNight ? 0.3 : isRain ? 1.0 : 1.85, Math.min(1, dt * 10));
      hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isNight ? 0.2 : 0.46, Math.min(1, dt * 10));
      roadMat.roughness = isRain ? 0.32 : 0.88;

      for (let i = 0; i < lamps.length; i++) {
        lamps[i].bulbMat.emissiveIntensity = isNight ? 3.2 : 0.15;
        lamps[i].haloMat.opacity = isNight ? 0.28 : 0;
        lampLights[i].intensity = isNight ? 3.8 : 0;
      }

      // Animated fountain droplets
      for (const d of droplets) {
        const p = (d.phase + elapsed * 1.15) % 1;
        const r = p * 0.56;
        const y = 1.04 + Math.sin(p * Math.PI) * 0.45 - p * 0.58;
        d.mesh.position.set(Math.cos(d.angle) * r, y, Math.sin(d.angle) * r);
      }

      for (const c of cars) {
        const a = c.angle + elapsed * c.speed;
        c.group.position.set(Math.cos(a) * c.radius, 0.02, Math.sin(a) * c.radius);
        c.group.rotation.y = c.speed > 0 ? -a : -a + Math.PI;
        c.headlightMat.emissiveIntensity = isNight ? 3.0 : 0.1;
        c.taillightMat.emissiveIntensity = isNight ? 2.4 : 0.1;
      }

      rain.visible = isRain;
      if (isRain) {
        const attr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let ry = attr.getY(i) - (isPlaying ? dt * spd * 9.0 : 0);
          if (ry < 0) ry = 8;
          attr.setY(i, ry);
        }
        attr.needsUpdate = true;
      }

      if (resetActive) {
        camera.position.lerp(defaultCamPos, Math.min(1, dt * 7));
        controls.target.lerp(defaultTarget, Math.min(1, dt * 7));
        if (camera.position.distanceTo(defaultCamPos) < 0.05) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultTarget);
          resetActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resetCallbackRef.current = null;
      resizeObserver.disconnect();
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  if (webglError) {
    return (
      <div className={`flex h-full w-full items-center justify-center bg-slate-100 dark:bg-slate-900 p-6 text-center ${className}`}>
        <div className="max-w-sm">
          <p className="font-semibold text-slate-900 dark:text-slate-100">3D preview unavailable</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="canvas-city-park"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default CityParkPack;
