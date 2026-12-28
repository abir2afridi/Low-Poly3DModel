import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface MountainRiverCampProps {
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

function colorizeNonIndexed(
  geometry: THREE.BufferGeometry,
  colorFn: (cx: number, cy: number, cz: number, ny: number, idx: number) => THREE.Color,
): THREE.BufferGeometry {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  nonIndexed.computeVertexNormals();
  const pos = nonIndexed.attributes.position;
  const norm = nonIndexed.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const c = colorFn(cx, cy, cz, ny, i / 3);
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIndexed;
}

function createPine(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 0.72, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4423, flatShading: true, roughness: 0.92 }),
  );
  trunk.position.y = 0.36;
  trunk.castShadow = true;
  g.add(trunk);

  const colors = [0x14532d, 0x166534, 0x15803d];
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.66 - i * 0.16, 0.94 - i * 0.12, 7),
      new THREE.MeshStandardMaterial({ color: colors[i], flatShading: true, roughness: 0.8 }),
    );
    cone.position.y = 0.84 + i * 0.5;
    cone.rotation.y = i * 0.45;
    cone.castShadow = true;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  return g;
}

function createCamper(shirtHex: number, hatHex: number): { group: THREE.Group; arm: THREE.Mesh } {
  const group = new THREE.Group();
  const legs = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.34, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x334155, flatShading: true, roughness: 0.85 }),
  );
  legs.position.y = 0.17;
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.36, 0.2),
    new THREE.MeshStandardMaterial({ color: shirtHex, flatShading: true, roughness: 0.76 }),
  );
  torso.position.y = 0.52;
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.28, 0.11),
    new THREE.MeshStandardMaterial({ color: 0x92400e, flatShading: true, roughness: 0.85 }),
  );
  pack.position.set(0, 0.53, -0.14);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.22, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xfed7aa, flatShading: true, roughness: 0.72 }),
  );
  head.position.y = 0.82;
  const hat = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.08, 0.28),
    new THREE.MeshStandardMaterial({ color: hatHex, flatShading: true, roughness: 0.7 }),
  );
  hat.position.set(0, 0.95, 0.02);

  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.26, 0.08),
    new THREE.MeshStandardMaterial({ color: shirtHex, flatShading: true, roughness: 0.76 }),
  );
  arm.position.set(0.18, 0.55, 0.14);
  arm.rotation.x = -0.8;

  const can = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.08, 0.14, 6),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, flatShading: true, roughness: 0.35, metalness: 0.4 }),
  );
  can.position.set(0, -0.14, 0.08);
  arm.add(can);

  group.add(legs, torso, pack, head, hat, arm);
  return { group, arm };
}

function createCanoe(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, flatShading: true, roughness: 0.5 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, flatShading: true, roughness: 0.75 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 1.38), hullMat);
  hull.position.y = 0.08;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.scale.set(1.2, 1, 0.5);
  bow.position.set(0, 0.1, 0.86);
  const stern = bow.clone();
  stern.rotation.x = -Math.PI / 2;
  stern.position.set(0, 0.1, -0.86);
  const inner = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x78350f, flatShading: true, roughness: 0.88 }),
  );
  inner.position.y = 0.14;
  const seat1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.14), trimMat);
  seat1.position.set(0, 0.19, 0.25);
  const seat2 = seat1.clone();
  seat2.position.set(0, 0.19, -0.25);
  g.add(hull, bow, stern, inner, seat1, seat2);
  return g;
}

export function MountainRiverCamp({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: MountainRiverCampProps) {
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
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xf1f5f9);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xf1f5f9, 0.017);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, (container.clientWidth || 800) / (container.clientHeight || 500), 0.1, 120);
    const defaultCamPos = new THREE.Vector3(12.2, 8.8, 13.4);
    const defaultTarget = new THREE.Vector3(0, 0.9, 0);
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

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3b4252, 0.45);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sun.position.set(10, 14, 9);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -9;
    sun.shadow.camera.right = 9;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    scene.add(sun);

    // Base plinth
    const baseGeo = colorizeNonIndexed(new THREE.BoxGeometry(10.8, 0.9, 10.8), (_cx, cy, _cz, ny) => {
      if (ny > 0.6) return new THREE.Color(0x6ab04c);
      if (cy > 0.12) return new THREE.Color(0xa68a64);
      return new THREE.Color(0x7c6348);
    });
    const base = new THREE.Mesh(
      baseGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }),
    );
    base.position.y = -0.45;
    base.receiveShadow = true;
    scene.add(base);

    // Layered snow-capped mountains framing the back
    const peaks: Array<[number, number, number, number, number]> = [
      [-3.5, -3.3, 2.3, 4.7, 0x475569],
      [-0.5, -3.7, 2.7, 5.5, 0x334155],
      [2.7, -3.3, 2.3, 4.5, 0x475569],
      [-4.0, -0.5, 1.9, 3.2, 0x4b7f52],
      [3.9, -0.9, 1.8, 3.0, 0x3f6e49],
    ];
    for (const [px, pz, r, h, hex] of peaks) {
      const geo = colorizeNonIndexed(new THREE.ConeGeometry(r, h, 7, 3), (_cx, cy, _cz, _ny, idx) => {
        if (cy > h * 0.2) return new THREE.Color(idx % 2 === 0 ? 0xf8fafc : 0xe2e8f0);
        if (cy > -h * 0.14) return new THREE.Color(hex);
        return new THREE.Color(0x528f4d);
      });
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88 }),
      );
      m.position.set(px, h / 2 - 0.1, pz);
      m.castShadow = true;
      scene.add(m);
    }

    // Winding turquoise river
    const riverMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.16,
      flatShading: true,
      roughness: 0.16,
      transparent: true,
      opacity: 0.9,
    });
    const riverPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.4, 0.03, -4.8),
      new THREE.Vector3(-0.3, 0.03, -1.8),
      new THREE.Vector3(0.8, 0.03, 0.9),
      new THREE.Vector3(1.6, 0.03, 5.0),
    ]);
    const riverTube = new THREE.Mesh(new THREE.TubeGeometry(riverPath, 26, 1.0, 6, false), riverMat);
    riverTube.scale.y = 0.08;
    riverTube.position.y = 0.05;
    scene.add(riverTube);

    // Subtle animated river ripple streaks
    const ripples: Array<{ mesh: THREE.Mesh; t: number; offset: number }> = [];
    const rippleMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 });
    for (let i = 0; i < 6; i++) {
      const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.42), rippleMat);
      scene.add(rMesh);
      ripples.push({ mesh: rMesh, t: i / 6, offset: ((i % 2) - 0.5) * 0.42 });
    }

    // Rocky boulders lining the riverbanks
    const boulderMat = new THREE.MeshStandardMaterial({ color: 0x64748b, flatShading: true, roughness: 0.92 });
    const bankRocks: Array<[number, number, number]> = [
      [-1.1, -0.7, 0.24],
      [1.05, -1.3, 0.28],
      [-0.15, 0.65, 0.22],
      [1.8, 0.3, 0.26],
      [0.45, 2.25, 0.2],
      [2.25, 2.85, 0.32],
      [0.85, 3.85, 0.24],
      [2.5, 4.1, 0.22],
    ];
    for (const [rx, rz, rs] of bankRocks) {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), boulderMat);
      b.scale.set(1.2, 0.72, 1.0);
      b.position.set(rx, rs * 0.32, rz);
      b.rotation.set(rx, rz, 0);
      scene.add(b);
    }

    // Wooden footbridge over the river
    const bridge = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, flatShading: true, roughness: 0.9 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x78350f, flatShading: true, roughness: 0.9 });
    for (let i = -3; i <= 3; i++) {
      const py = 0.16 + Math.cos(i * 0.35) * 0.08;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 1.05), woodMat);
      plank.position.set(i * 0.34, py, 0);
      bridge.add(plank);
      if (i === -3 || i === 0 || i === 3) {
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), railMat);
        postL.position.set(i * 0.34, py + 0.2, 0.48);
        const postR = postL.clone();
        postR.position.z = -0.48;
        bridge.add(postL, postR);
      }
    }
    const railL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.06), railMat);
    railL.position.set(0, 0.56, 0.48);
    const railR = railL.clone();
    railR.position.z = -0.48;
    bridge.add(railL, railR);
    bridge.position.set(0.35, 0, -0.35);
    bridge.rotation.y = -0.35;
    scene.add(bridge);

    // Small wooden fishing dock + resting red canoe
    const dock = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.22), woodMat);
      p.position.set(i * 0.25, 0.16, 0);
      p.rotation.y = Math.PI / 2;
      dock.add(p);
    }
    for (const [px, pz] of [
      [-0.08, -0.3],
      [-0.08, 0.3],
      [0.65, -0.3],
      [0.65, 0.3],
    ]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.42, 6), railMat);
      piling.position.set(px, 0.04, pz);
      dock.add(piling);
    }
    dock.position.set(2.15, 0, 1.55);
    dock.rotation.y = Math.PI * 0.92;
    scene.add(dock);

    const canoe = createCanoe();
    canoe.position.set(1.42, 0.06, 2.35);
    canoe.rotation.y = 0.22;
    scene.add(canoe);

    // Orange A-frame tent with ground pad & dark doorway flap
    const tentGroup = new THREE.Group();
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.05, 2.3),
      new THREE.MeshStandardMaterial({ color: 0x334155, flatShading: true, roughness: 0.95 }),
    );
    pad.position.y = 0.025;
    const tentGeoRaw = new THREE.CylinderGeometry(0.95, 0.95, 2.1, 3);
    tentGeoRaw.rotateX(-Math.PI / 2); // ridge points +Y, flat bottom at -0.475
    tentGeoRaw.scale(1.05, 0.92, 1.0);
    tentGeoRaw.translate(0, 0.44, 0);
    const tentGeo = colorizeNonIndexed(tentGeoRaw, (_cx, _cy, _cz, _ny, idx) =>
      new THREE.Color(idx % 2 === 0 ? 0xf97316 : 0xea580c),
    );
    tentGeoRaw.dispose();
    const tentMesh = new THREE.Mesh(
      tentGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72 }),
    );
    tentMesh.position.y = 0.04;
    tentMesh.castShadow = true;

    const doorwayMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.05,
      flatShading: true,
    });
    const doorway = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.88, 3), doorwayMat);
    doorway.scale.set(0.95, 1, 0.14);
    doorway.position.set(0, 0.46, 1.05);

    const flap = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.72, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xc2410c, flatShading: true, roughness: 0.78 }),
    );
    flap.position.set(0.36, 0.4, 1.09);
    flap.rotation.z = -0.35;

    tentGroup.add(pad, tentMesh, doorway, flap);
    tentGroup.position.set(-2.55, 0, 1.35);
    tentGroup.rotation.y = 0.52;
    scene.add(tentGroup);

    // Campfire ring + crossed logs + warm flickering flame
    const ring = new THREE.Group();
    ring.position.set(-1.15, 0.06, 2.55);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, flatShading: true, roughness: 0.92 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), rockMat);
      r.position.set(Math.cos(a) * 0.44, 0.06, Math.sin(a) * 0.44);
      ring.add(r);
    }
    const logMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, flatShading: true, roughness: 0.92 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.62, 6), logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i / 3) * Math.PI;
      log.position.y = 0.06;
      ring.add(log);
    }
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf97316,
      emissiveIntensity: 1.45,
      flatShading: true,
      roughness: 0.3,
    });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.56, 5), flameMat);
    flame.position.y = 0.3;
    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.34, 5),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    innerFlame.position.y = 0.24;
    ring.add(flame, innerFlame);
    scene.add(ring);

    const fireLight = new THREE.PointLight(0xf97316, 1.8, 9);
    fireLight.position.set(-1.15, 0.9, 2.55);
    scene.add(fireLight);

    // Rising translucent campfire smoke puffs
    const smokePuffs: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
    for (let i = 0; i < 5; i++) {
      const sMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 });
      const sMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), sMat);
      sMesh.position.set(-1.15, 0.8 + i * 0.4, 2.55);
      scene.add(sMesh);
      smokePuffs.push({ mesh: sMesh, mat: sMat, phase: i / 5 });
    }

    // Firewood log pile & sitting log bench
    const logBench = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.25, 7), logMat);
    logBench.rotation.z = Math.PI / 2;
    logBench.rotation.y = 0.72;
    logBench.position.set(-2.15, 0.15, 3.1);
    scene.add(logBench);

    const stackGroup = new THREE.Group();
    const stackCoords: Array<[number, number, number]> = [
      [0, 0.08, -0.14],
      [0, 0.08, 0.02],
      [0, 0.08, 0.18],
      [0, 0.22, -0.06],
      [0, 0.22, 0.1],
    ];
    for (const [lx, ly, lz] of stackCoords) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.52, 6), logMat);
      l.rotation.z = Math.PI / 2;
      l.position.set(lx, ly, lz);
      stackGroup.add(l);
    }
    stackGroup.position.set(-3.3, 0, 2.75);
    stackGroup.rotation.y = -0.3;
    scene.add(stackGroup);

    // Pines around camp
    const pineCoords: Array<[number, number, number]> = [
      [-4.2, 2.8, 1.0],
      [-3.8, 0.35, 0.88],
      [3.1, 1.9, 1.08],
      [3.9, 0.35, 0.92],
      [2.2, -1.6, 1.05],
      [-2.1, -1.5, 0.92],
      [3.3, 3.7, 0.82],
    ];
    for (const [x, z, s] of pineCoords) {
      const p = createPine(s);
      p.position.set(x, 0, z);
      scene.add(p);
    }

    // Animated campers watering flowers & exploring
    const camper1 = createCamper(0x2563eb, 0xef4444);
    camper1.group.position.set(-0.2, 0, 2.15);
    camper1.group.rotation.y = 0.45;
    scene.add(camper1.group);

    const camper2 = createCamper(0xfacc15, 0x059669);
    camper2.group.position.set(0.32, 0, 3.55);
    camper2.group.rotation.y = -2.15;
    scene.add(camper2.group);

    // Flowers patch
    const flowerColors = [0xec4899, 0xfacc15, 0x3b82f6, 0xf97316];
    for (let i = 0; i < 8; i++) {
      const stem = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.22, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, flatShading: true }),
      );
      const blossom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.09, 0),
        new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], flatShading: true }),
      );
      const fx = -0.35 + (i % 4) * 0.24;
      const fz = 3.15 + Math.floor(i / 4) * 0.28;
      stem.position.set(fx, 0.11, fz);
      blossom.position.set(fx, 0.25, fz);
      scene.add(stem, blossom);
    }

    // Rain particles
    const rainCount = 240;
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
    const tmpPt = new THREE.Vector3();
    const tmpTan = new THREE.Vector3();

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
        isNight ? (stage === 'dark' ? 0x0b1224 : 0x16223c) : isRain ? 0x9fb4c8 : stage === 'dark' ? 0x111827 : 0xf1f5f9,
      );
      bgColor.copy(targetBg);
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgColor);

      sun.intensity = THREE.MathUtils.lerp(sun.intensity, isNight ? 0.3 : isRain ? 1.0 : 1.85, Math.min(1, dt * 10));
      hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isNight ? 0.2 : 0.45, Math.min(1, dt * 10));

      // Flickering campfire + cozy tent glow at night
      const flicker = 1 + Math.sin(elapsed * 14) * 0.14;
      flame.scale.set(1, flicker, 1);
      fireLight.intensity = (isNight ? 4.4 : 1.4) * flicker;
      doorwayMat.emissiveIntensity = isNight ? 1.15 : 0.04;

      // Rising smoke puffs
      for (const s of smokePuffs) {
        const p = (s.phase + elapsed * 0.32) % 1;
        s.mesh.position.set(
          -1.15 + Math.sin(elapsed * 1.4 + s.phase * 6) * 0.16 * p,
          0.75 + p * 2.1,
          2.55 + Math.cos(elapsed * 1.1 + s.phase * 5) * 0.12 * p,
        );
        s.mesh.scale.setScalar(0.6 + p * 1.2);
        s.mat.opacity = (1 - p) * (isRain ? 0.18 : 0.42);
      }

      // Gently flowing river ripples & bobbing canoe
      for (const r of ripples) {
        const u = (r.t + elapsed * 0.14) % 1;
        riverPath.getPointAt(u, tmpPt);
        riverPath.getTangentAt(u, tmpTan);
        r.mesh.position.set(tmpPt.x + r.offset, 0.14, tmpPt.z);
        r.mesh.rotation.y = Math.atan2(tmpTan.x, tmpTan.z);
      }
      canoe.position.y = 0.06 + Math.sin(elapsed * 2.2) * 0.015;
      canoe.rotation.z = Math.sin(elapsed * 1.6) * 0.03;

      // Campers gently watering flowers/sapling
      camper1.arm.rotation.x = -0.75 + Math.sin(elapsed * 3.0) * 0.25;
      camper2.arm.rotation.x = -0.75 + Math.cos(elapsed * 2.6) * 0.25;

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
      data-testid="canvas-mountain-river-camp"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default MountainRiverCamp;
