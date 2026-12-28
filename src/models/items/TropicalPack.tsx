import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface TropicalPackProps {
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

function buildArchedLeaf(
  length: number,
  width: number,
  archDrop: number,
  colorHex: number,
  stemColorHex = 0x4d7c0f,
): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(width, length, 2, 7);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i) + length / 2;
    const t = THREE.MathUtils.clamp(y / length, 0, 1);
    const taper = Math.sin(t * Math.PI * 0.92 + 0.12);
    const fold = Math.abs(x) * 0.22;
    const nx = x * taper;
    const ny = Math.sin(t * Math.PI * 0.72) * length * 0.44 - t * t * archDrop - fold;
    const nz = t * length * 0.92;
    pos.setXYZ(i, nx, ny, nz);
  }
  const nonIndexed = geo.toNonIndexed();
  nonIndexed.computeVertexNormals();
  geo.dispose();
  const colors = new Float32Array(nonIndexed.attributes.position.count * 3);
  const base = new THREE.Color(colorHex);
  for (let i = 0; i < nonIndexed.attributes.position.count; i += 3) {
    const c = base.clone().offsetHSL(0, 0, ((i / 3) % 3 - 1) * 0.035);
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const blade = new THREE.Mesh(
    nonIndexed,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.68,
      side: THREE.DoubleSide,
    }),
  );
  blade.castShadow = true;
  group.add(blade);

  // Subtle curved midrib stem
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    pts.push(new THREE.Vector3(0, Math.sin(t * Math.PI * 0.72) * length * 0.44 - t * t * archDrop + 0.01, t * length * 0.92));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const rib = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 6, 0.025, 4, false),
    new THREE.MeshStandardMaterial({ color: stemColorHex, flatShading: true, roughness: 0.8 }),
  );
  group.add(rib);

  return group;
}

function createBananaTree(): { group: THREE.Group; crown: THREE.Group } {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, flatShading: true, roughness: 0.88 });
  const sheathMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, flatShading: true, roughness: 0.85 });
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 - i * 0.018, 0.28 - i * 0.018, 0.56, 7),
      i % 2 === 0 ? trunkMat : sheathMat,
    );
    seg.position.y = 0.28 + i * 0.5;
    seg.castShadow = true;
    group.add(seg);
  }

  const crown = new THREE.Group();
  crown.position.y = 3.05;
  group.add(crown);

  // Lush arched banana leaves in upper & lower whorls
  for (let i = 0; i < 8; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 8) * Math.PI * 2 + (i % 2) * 0.14;
    const leaf = buildArchedLeaf(2.38 - (i % 2) * 0.35, 0.86, 0.98 + (i % 2) * 0.32, i % 2 === 0 ? 0x22c55e : 0x16a34a);
    pivot.add(leaf);
    crown.add(pivot);
  }

  // Tiered yellow banana bunch (4 hands) + hanging purple flower bud
  const bunch = new THREE.Group();
  bunch.position.set(0.36, -0.14, 0.24);
  const stalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.045, 1.55, 5),
    new THREE.MeshStandardMaterial({ color: 0x65a30d, flatShading: true }),
  );
  stalk.position.y = -0.6;
  bunch.add(stalk);

  const bananaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, flatShading: true, roughness: 0.42 });
  for (let tier = 0; tier < 4; tier++) {
    const count = 6 - Math.floor(tier * 0.7);
    const y = -0.22 - tier * 0.24;
    for (let j = 0; j < count; j++) {
      const a = (j / count) * Math.PI * 1.45 - 0.72;
      const fruit = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.24, 0.085), bananaMat);
      fruit.position.set(Math.sin(a) * 0.17, y, Math.cos(a) * 0.17);
      fruit.rotation.z = Math.sin(a) * 0.36;
      fruit.rotation.x = 0.2;
      bunch.add(fruit);
    }
  }
  const bud = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.36, 6),
    new THREE.MeshStandardMaterial({ color: 0x9333ea, flatShading: true, roughness: 0.58 }),
  );
  bud.position.y = -1.42;
  bud.rotation.x = Math.PI;
  bunch.add(bud);
  crown.add(bunch);

  return { group, crown };
}

function createCoconutPalm(): { group: THREE.Group; crown: THREE.Group } {
  const group = new THREE.Group();
  const barkMatA = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, flatShading: true, roughness: 0.92 });
  const barkMatB = new THREE.MeshStandardMaterial({ color: 0x714722, flatShading: true, roughness: 0.94 });
  let x = 0;
  let y = 0;
  for (let i = 0; i < 9; i++) {
    const h = 0.54;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17 - i * 0.009, 0.215 - i * 0.009, h, 7),
      i % 2 === 0 ? barkMatA : barkMatB,
    );
    const tilt = i * 0.05;
    seg.position.set(x, y + h / 2, 0);
    seg.rotation.z = -tilt;
    seg.castShadow = true;
    group.add(seg);
    x += Math.sin(tilt) * h * 0.88;
    y += Math.cos(tilt) * h * 0.94;
  }

  const crown = new THREE.Group();
  crown.position.set(x, y, 0);
  group.add(crown);

  for (let i = 0; i < 9; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 9) * Math.PI * 2 + (i % 2) * 0.12;
    const frond = buildArchedLeaf(
      i < 5 ? 2.5 : 1.95,
      0.54,
      i < 5 ? 1.4 : 0.8,
      i % 2 === 0 ? 0x15803d : 0x16a34a,
      0x65a30d,
    );
    pivot.add(frond);
    crown.add(pivot);
  }

  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, flatShading: true, roughness: 0.86 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), coconutMat);
    nut.position.set(Math.cos(a) * 0.22, -0.18 - (i % 2) * 0.06, Math.sin(a) * 0.22);
    crown.add(nut);
  }

  return { group, crown };
}

function createFern(scale = 1): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Group();
    p.rotation.y = (i / 6) * Math.PI * 2;
    const leaf = buildArchedLeaf(0.92, 0.26, 0.35, i % 2 === 0 ? 0x16a34a : 0x4ade80, 0x15803d);
    p.add(leaf);
    g.add(p);
  }
  g.scale.setScalar(scale);
  return g;
}

export function TropicalPack({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: TropicalPackProps) {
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
    renderer.toneMappingExposure = 0.95;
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
    const defaultCamPos = new THREE.Vector3(8.9, 5.7, 10.6);
    const defaultTarget = new THREE.Vector3(0, 1.9, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.copy(defaultTarget);
    controls.minDistance = 5;
    controls.maxDistance = 20;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    const hemi = new THREE.HemisphereLight(0xfef9c3, 0x3b4252, 0.48);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff4d6, 1.9);
    sun.position.set(8, 12, 8);
    sun.castShadow = !isSoftwareGl;
    scene.add(sun);

    // Sandy tropical mound pedestal with stone rim
    const stoneRim = new THREE.Mesh(
      new THREE.CylinderGeometry(4.45, 4.6, 0.34, 24),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, flatShading: true, roughness: 0.9 }),
    );
    stoneRim.position.y = -0.34;
    scene.add(stoneRim);

    const sandBase = new THREE.Mesh(
      new THREE.CylinderGeometry(4.15, 4.3, 0.24, 20),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, flatShading: true, roughness: 0.88 }),
    );
    sandBase.position.y = -0.12;
    sandBase.receiveShadow = true;
    scene.add(sandBase);

    const grassPatch = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.95, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x65a30d, flatShading: true, roughness: 0.88 }),
    );
    grassPatch.position.set(-1.1, 0.04, 0.25);
    scene.add(grassPatch);

    const banana = createBananaTree();
    banana.group.position.set(-1.6, 0.08, 0.25);
    scene.add(banana.group);

    const palm = createCoconutPalm();
    palm.group.position.set(1.25, 0, -0.35);
    scene.add(palm.group);

    // Ferns & mossy boulders
    const fern1 = createFern(0.95);
    fern1.position.set(-2.65, 0.08, 1.45);
    const fern2 = createFern(0.75);
    fern2.position.set(0.15, 0.02, 1.65);
    scene.add(fern1, fern2);

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, flatShading: true, roughness: 0.92 });
    for (const [rx, rz, rs] of [
      [-2.35, -1.35, 0.42],
      [-1.85, -1.65, 0.26],
      [2.55, 1.15, 0.34],
    ]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), rockMat);
      rock.scale.set(1.2, 0.72, 1.0);
      rock.position.set(rx, rs * 0.3, rz);
      scene.add(rock);
    }

    // Bird-of-paradise flower cluster
    const flowerStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.04, 0.9, 5),
      new THREE.MeshStandardMaterial({ color: 0x15803d, flatShading: true }),
    );
    flowerStem.position.set(-0.35, 0.45, 1.3);
    const petalOrange = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.36, 4),
      new THREE.MeshStandardMaterial({ color: 0xf97316, flatShading: true, roughness: 0.5 }),
    );
    petalOrange.position.set(-0.35, 0.92, 1.35);
    petalOrange.rotation.z = -0.65;
    const petalBlue = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.28, 4),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, flatShading: true, roughness: 0.48 }),
    );
    petalBlue.position.set(-0.24, 0.94, 1.36);
    petalBlue.rotation.z = -0.2;
    scene.add(flowerStem, petalOrange, petalBlue);

    // Fallen coconuts
    const nutMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, flatShading: true, roughness: 0.9 });
    for (const [nx, nz] of [
      [1.05, 0.65],
      [1.42, 0.92],
      [-0.78, 1.15],
    ]) {
      const n = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), nutMat);
      n.position.set(nx, 0.14, nz);
      scene.add(n);
    }

    // Rain particles
    const rainCount = 200;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (hash3(i, 1, 2) - 0.5) * 10;
      rainPos[i * 3 + 1] = hash3(i, 3, 4) * 8;
      rainPos[i * 3 + 2] = (hash3(i, 5, 6) - 0.5) * 10;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.13, transparent: true, opacity: 0.82 }),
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
        isNight ? 0x0f172a : isRain ? 0x94a3b8 : stage === 'dark' ? 0x111827 : 0xf1f5f9,
      );
      bgColor.copy(targetBg);
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgColor);

      sun.intensity = THREE.MathUtils.lerp(sun.intensity, isNight ? 0.45 : isRain ? 1.05 : 1.9, Math.min(1, dt * 10));

      const wind = isRain ? 0.14 : 0.048;
      banana.crown.rotation.z = Math.sin(elapsed * 1.8) * wind;
      palm.crown.rotation.z = Math.cos(elapsed * 1.5) * wind * 1.3;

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
      data-testid="canvas-tropical-pack"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default TropicalPack;
