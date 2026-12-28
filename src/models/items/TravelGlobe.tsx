import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface TravelGlobeProps {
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

function continentNoise(nx: number, ny: number, nz: number): number {
  return (
    Math.sin(nx * 2.7 + 0.6) * Math.cos(nz * 2.2 - 0.3) * 0.55 +
    Math.sin(ny * 3.1 + nx * 1.4) * 0.35 +
    Math.cos(nz * 3.8 - ny * 1.9) * 0.25
  );
}

function createAirplane(): { group: THREE.Group; prop: THREE.Mesh } {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, flatShading: true, roughness: 0.45 });
  const red = new THREE.MeshStandardMaterial({ color: 0xef4444, flatShading: true, roughness: 0.42 });
  const slate = new THREE.MeshStandardMaterial({ color: 0x334155, flatShading: true, roughness: 0.5 });

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.17, 0.72), white);
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.18), new THREE.MeshStandardMaterial({ color: 0x38bdf8, flatShading: true, roughness: 0.2 }));
  cockpit.position.set(0, 0.1, 0.14);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.12), red);
  nose.position.z = 0.4;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.045, 0.24), red);
  wing.position.set(0, 0.03, 0.04);
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.14), white);
  tailWing.position.set(0, 0.04, -0.3);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.16), red);
  fin.position.set(0, 0.13, -0.3);

  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.03), slate);
  prop.position.set(0, 0, 0.48);

  g.add(fuselage, cockpit, nose, wing, tailWing, fin, prop);
  return { group: g, prop };
}

function createShip(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, flatShading: true, roughness: 0.52 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, flatShading: true, roughness: 0.48 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, flatShading: true, roughness: 0.6 });

  // Hull sits flat with keel at y = 0, bow pointing along +Z
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.56), hullMat);
  hull.position.set(0, 0.08, -0.04);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.28, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.scale.set(1.02, 1, 0.6);
  bow.position.set(0, 0.08, 0.36);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.56), whiteMat);
  stripe.position.set(0, 0.14, -0.04);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.32), whiteMat);
  deck.position.set(0, 0.24, -0.06);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.14), new THREE.MeshStandardMaterial({ color: 0x38bdf8, flatShading: true, roughness: 0.2 }));
  bridge.position.set(0, 0.29, 0.04);

  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.18, 6), darkMat);
  stack.position.set(0, 0.39, -0.1);

  const stackBand = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 6), hullMat);
  stackBand.position.set(0, 0.42, -0.1);

  // Subtle V-wake trailing stern (-Z)
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 });
  const wakeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.42), wakeMat);
  wakeL.position.set(-0.14, 0.02, -0.5);
  wakeL.rotation.y = 0.28;
  const wakeR = wakeL.clone();
  wakeR.position.x = 0.14;
  wakeR.rotation.y = -0.28;

  g.add(hull, bow, stripe, deck, bridge, stack, stackBand, wakeL, wakeR);
  return g;
}

function createCloud(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.92 });
  const a = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), mat);
  const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), mat);
  b.position.set(-0.22, -0.05, 0);
  const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 0), mat);
  c.position.set(0.22, -0.05, 0);
  g.add(a, b, c);
  return g;
}

export function TravelGlobe({
  className = '',
  playing = true,
  speed = 1,
  skyMode = 'day',
  weather = 'clear',
  stageTheme = 'light',
  resetSignal = 0,
}: TravelGlobeProps) {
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
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xe0f2fe);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0xe0f2fe, 0.015);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, (container.clientWidth || 800) / (container.clientHeight || 500), 0.1, 100);
    const defaultCamPos = new THREE.Vector3(0.4, 2.2, 10.6);
    const defaultTarget = new THREE.Vector3(0, 0, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.copy(defaultTarget);
    controls.minDistance = 5.5;
    controls.maxDistance = 19;
    controls.update();

    let resetActive = false;
    controls.addEventListener('start', () => {
      resetActive = false;
    });
    resetCallbackRef.current = () => {
      resetActive = true;
    };

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.48);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.9);
    keyLight.position.set(8, 10, 9);
    scene.add(keyLight);

    // Watertight displaced non-indexed globe (IcosahedronGeometry is already non-indexed in Three.js)
    const raw = new THREE.IcosahedronGeometry(2.7, 3);
    const pos = raw.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const dir = new THREE.Vector3();

    for (let i = 0; i < pos.count; i += 3) {
      let avgNoise = 0;
      let avgLat = 0;
      for (let k = 0; k < 3; k++) {
        const idx = i + k;
        dir.set(pos.getX(idx), pos.getY(idx), pos.getZ(idx)).normalize();
        const n = continentNoise(dir.x, dir.y, dir.z);
        const absLat = Math.abs(dir.y);
        avgNoise += n;
        avgLat += absLat;
        const elev = n > 0.12 ? 0.16 + Math.max(0, n - 0.35) * 0.45 : 0;
        const r = 2.7 + elev;
        pos.setXYZ(idx, dir.x * r, dir.y * r, dir.z * r);
      }
      avgNoise /= 3;
      avgLat /= 3;

      let c: THREE.Color;
      if (avgLat > 0.85) {
        c = new THREE.Color(0xf8fafc);
      } else if (avgNoise > 0.56) {
        c = new THREE.Color(0xe2e8f0);
      } else if (avgNoise > 0.38) {
        c = new THREE.Color(0xd6c79c);
      } else if (avgNoise > 0.12) {
        c = new THREE.Color(i % 2 === 0 ? 0x22c55e : 0x15803d);
      } else {
        c = new THREE.Color(avgNoise < -0.35 ? 0x1d4ed8 : 0x0284c7);
      }

      for (let k = 0; k < 3; k++) {
        colors[(i + k) * 3] = c.r;
        colors[(i + k) * 3 + 1] = c.g;
        colors[(i + k) * 3 + 2] = c.b;
      }
    }
    raw.computeVertexNormals();
    raw.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const globe = new THREE.Mesh(
      raw,
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72 }),
    );
    globeGroup.add(globe);

    // Subtle translucent atmospheric halo
    const atmoMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.12,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const atmo = new THREE.Mesh(new THREE.IcosahedronGeometry(3.15, 2), atmoMat);
    scene.add(atmo);

    // Subtle orbit ring path tilted with airplane orbit
    const planeTilt = new THREE.Group();
    planeTilt.rotation.z = 0.34;
    planeTilt.rotation.x = 0.14;
    scene.add(planeTilt);

    const ringGeo = new THREE.TorusGeometry(3.85, 0.022, 6, 64);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.42 });
    const orbitRing = new THREE.Mesh(ringGeo, ringMat);
    planeTilt.add(orbitRing);

    // Orbiting airplane oriented nose-first along -Z tangent with spinning propeller & contrail arc
    const planePivot = new THREE.Group();
    const { group: plane, prop: planeProp } = createAirplane();
    plane.position.set(3.85, 0, 0);
    plane.rotation.y = Math.PI;
    plane.rotation.z = 0.12;
    planePivot.add(plane);

    const contrailGeo = new THREE.TorusGeometry(3.85, 0.032, 4, 24, 0.85);
    contrailGeo.rotateX(Math.PI / 2);
    const contrail = new THREE.Mesh(
      contrailGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }),
    );
    contrail.rotation.y = -0.88;
    planePivot.add(contrail);

    planeTilt.add(planePivot);

    // Sailing ship hugging ocean equator flat & pointing forward along its orbit tangent
    const shipPivot = new THREE.Group();
    const shipMount = new THREE.Group();
    shipMount.position.set(0, 0, 2.71);
    shipMount.rotation.x = Math.PI / 2; // ship local +Y points radially outward (+Z)
    const ship = createShip();
    ship.rotation.y = -Math.PI / 2; // bow (+Z in ship space) points along -X (direction of travel)
    shipMount.add(ship);
    shipPivot.add(shipMount);
    scene.add(shipPivot);

    // Puffy clouds orbiting globe
    const cloudMatList: THREE.MeshStandardMaterial[] = [];
    const clouds: Array<{ mesh: THREE.Group; radius: number; angle: number; y: number; speed: number }> = [];
    for (let i = 0; i < 6; i++) {
      const c = createCloud();
      c.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
          cloudMatList.push(child.material);
        }
      });
      c.scale.setScalar(0.82 + (i % 3) * 0.22);
      scene.add(c);
      clouds.push({
        mesh: c,
        radius: 3.45 + (i % 2) * 0.26,
        angle: (i / 6) * Math.PI * 2,
        y: (hash3(i, 1, 2) - 0.5) * 2.6,
        speed: 0.16 + (i % 3) * 0.04,
      });
    }

    // Night starfield
    const starPositions = new Float32Array(200 * 3);
    for (let i = 0; i < 200; i++) {
      const theta = hash3(i, 2, 3) * Math.PI * 2;
      const phi = Math.acos(2 * hash3(i, 4, 5) - 1);
      const r = 16 + hash3(i, 6, 7) * 10;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.16, transparent: true, opacity: 0 });
    scene.add(new THREE.Points(starGeo, starMat));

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
        isNight ? 0x090f1f : isRain ? 0x94a3b8 : stage === 'dark' ? 0x111827 : 0xe0f2fe,
      );
      bgColor.copy(targetBg);
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(bgColor);

      starMat.opacity = isNight || stage === 'dark' ? 0.9 : 0;
      atmoMat.color.setHex(isNight ? 0x1d4ed8 : isRain ? 0x64748b : 0x38bdf8);
      atmoMat.opacity = isNight ? 0.16 : 0.11;
      for (const m of cloudMatList) {
        m.color.setHex(isRain ? 0xcbd5e1 : isNight ? 0x94a3b8 : 0xffffff);
      }
      keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, isNight ? 0.78 : isRain ? 1.15 : 1.9, Math.min(1, dt * 10));

      globeGroup.rotation.y = elapsed * 0.22;
      planePivot.rotation.y = elapsed * 0.72;
      planeProp.rotation.z = elapsed * 24;
      shipPivot.rotation.y = -elapsed * 0.36;

      for (const c of clouds) {
        const a = c.angle + elapsed * c.speed;
        c.mesh.position.set(Math.cos(a) * c.radius, c.y, Math.sin(a) * c.radius);
        c.mesh.lookAt(0, c.y, 0);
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
      data-testid="canvas-travel-globe"
      className={`h-full w-full overflow-hidden ${className}`}
    />
  );
}

export default TravelGlobe;
