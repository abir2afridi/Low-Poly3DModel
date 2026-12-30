import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, addGableHouse, addPine, addSquarePlinth,
  hash2D, useDiorama, type DioramaProps, type Kit,
} from './dioramaKit';

export interface AlpineSkiResortProps extends DioramaProps {}

function buildSkiResort(k: Kit) {
  const H = 6.2;
  addSquarePlinth(k, H, { top: '#e7eff4', soil: '#9c805e', deep: '#6e5947' });
  k.addShadow(0.72, 22);

  // snow hill rising toward the back
  const pos: number[] = [];
  const col: number[] = [];
  const N = 24;
  const grid: number[][] = [];
  for (let iz = 0; iz <= N; iz++) {
    for (let ix = 0; ix <= N; ix++) {
      const x = -H + (2 * H * ix) / N;
      const z = -H + (2 * H * iz) / N;
      const back = Math.max(0, (-z - 0.4) / (H - 0.4));
      const hill = Math.pow(back, 1.45) * 3.6 * (1 - 0.25 * Math.abs(x) / H);
      const y = 0.03 + hill + 0.07 * Math.sin(x * 1.1) * Math.cos(z * 0.9);
      grid.push([x, y, z]);
    }
  }
  const gIdx = (ix: number, iz: number) => grid[iz * (N + 1) + ix];
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const A = gIdx(ix, iz), B = gIdx(ix + 1, iz), Cc = gIdx(ix + 1, iz + 1), D = gIdx(ix, iz + 1);
      const j = hash2D(ix * 1.9, iz * 2.1);
      const c = new THREE.Color(j > 0.75 ? '#f4f8fb' : j > 0.35 ? '#e6eef4' : '#d5e2ec');
      k.pushQuadUp(pos, col, A, B, Cc, D, c);
    }
  }
  k.root.add(new THREE.Mesh(k.finishGeo(pos, col), k.vcMatDS));

  // rocky snow-capped summit with tunnel
  const mountain = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.6, 7), k.mat('#7c8a96', 0.93));
  mountain.position.set(0.25, 4.3, -4.3);
  mountain.castShadow = true;
  k.root.add(mountain);
  const snowcap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.7, 7), k.mat('#f0f6fa', 0.86));
  snowcap.position.set(0.25, 5.25, -4.3);
  k.root.add(snowcap);
  // tunnel arch at mountain base
  k.addBox(k.root, 1.5, 1.1, 1.2, 1.15, 2.25, -3.75, '#5b6068');
  k.addCyl(k.root, 0.55, 0.55, 1.25, 8, 1.15, 2.25, -3.1, '#232a34', { rx: Math.PI / 2 });
  k.addCyl(k.root, 0.68, 0.68, 0.18, 8, 1.15, 2.25, -3.55, '#8b939b', { rx: Math.PI / 2 });

  // mountain cable car tower + cable + animated gondolas
  k.addBox(k.root, 0.14, 1.1, 0.14, 0.25, 6.55, -4.3, '#5e6770');
  k.addBox(k.root, 1.5, 0.1, 0.1, 0.25, 7.02, -4.3, '#5e6770');
  k.addBox(k.root, 0.14, 1.1, 0.14, -3.6, 3.45, 0.6, '#5e6770');
  k.addBox(k.root, 1.3, 0.1, 0.1, -3.6, 3.92, 0.6, '#5e6770');
  k.addRod(k.root, -3.6, 3.92, 0.6, 0.25, 7.02, -4.3, 0.018, '#3e464e', false);
  k.addRod(k.root, -3.6, 3.92, 0.8, 0.25, 7.02, -4.1, 0.018, '#3e464e', false);
  const gondolas: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.04, 0.32, 0.04, 0, -0.16, 0, '#5e6770', { cast: false });
    k.addBox(g, 0.42, 0.38, 0.38, 0, -0.48, 0, i === 1 ? '#d95845' : '#e3b24b', { rough: 0.7 });
    k.addBox(g, 0.36, 0.16, 0.32, 0, -0.44, 0, '#6ba9c4', { cast: false });
    k.root.add(g);
    gondolas.push(g);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < gondolas.length; i++) {
      const u = (t * 0.055 + i / gondolas.length) % 1;
      gondolas[i].position.set(-3.6 + 3.85 * u, 3.92 + 3.1 * u, 0.7 - 5.0 * u);
    }
  });

  // big timber lodge in the center
  k.addBox(k.root, 3.1, 0.22, 2.7, -0.15, 0.18, -0.35, '#9a7652');
  const lodge = addGableHouse(k, -0.15, 0.28, -0.35, 2.6, 1.75, 2.1, '#a9774b', '#eef4f8', 0.08);
  for (let i = 0; i < 5; i++) {
    k.addBox(lodge, 0.34 + i * 0.12, 0.1, 0.32 + i * 0.12, -0.6, 1.9 + i * 0.18, -0.75, '#f2f7fa', { ry: i * 0.2 });
  }
  k.addBox(lodge, 0.26, 0.7, 0.26, -0.65, 2.2, -0.45, '#8c8b8a');
  k.addBox(lodge, 0.36, 0.12, 0.36, -0.65, 2.58, -0.45, '#f2f7fa');
  // glowing extra windows on lodge side
  for (const wz of [-0.5, 0.35]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.42), k.glassMat);
    pane.position.set(1.32, 1.1, wz);
    lodge.add(pane);
  }
  // balcony + railing
  k.addBox(lodge, 2.7, 0.1, 0.5, 0, 0.1, 1.3, '#8a6238');
  for (let i = 0; i < 8; i++) k.addBox(lodge, 0.06, 0.42, 0.06, -1.25 + i * 0.36, 0.35, 1.5, '#a57442');
  k.addBox(lodge, 2.7, 0.06, 0.06, 0, 0.55, 1.5, '#b58250');

  // ski lift on left slope: towers, cable, chairs
  const liftA = new THREE.Vector3(-4.5, 0.35, 2.4);
  const liftB = new THREE.Vector3(-2.3, 3.0, -3.3);
  for (let i = 0; i < 3; i++) {
    const t = i / 2;
    const x = liftA.x + (liftB.x - liftA.x) * t;
    const z = liftA.z + (liftB.z - liftA.z) * t;
    const y = liftA.y + (liftB.y - liftA.y) * t;
    k.addBox(k.root, 0.09, 1.25, 0.09, x, y + 0.62, z, '#606a72');
    k.addBox(k.root, 0.72, 0.07, 0.07, x, y + 1.24, z, '#606a72');
  }
  k.addRod(k.root, liftA.x, liftA.y + 1.24, liftA.z, liftB.x, liftB.y + 1.24, liftB.z, 0.015, '#3e464e', false);
  const chairs: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.04, 0.5, 0.04, 0, -0.25, 0, '#5e6770', { cast: false });
    k.addBox(g, 0.5, 0.06, 0.32, 0, -0.52, 0, '#c95a45');
    k.addBox(g, 0.5, 0.32, 0.05, 0, -0.36, -0.14, '#c95a45');
    k.root.add(g);
    chairs.push(g);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < chairs.length; i++) {
      const u = (t * 0.045 + i / chairs.length) % 1;
      chairs[i].position.set(liftA.x + (liftB.x - liftA.x) * u, liftA.y + 1.24 + (liftB.y - liftA.y) * u, liftA.z + (liftB.z - liftA.z) * u);
    }
  });

  // curved railway loop + animated red train
  const railPts: THREE.Vector3[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    railPts.push(new THREE.Vector3(2.0 + Math.cos(a) * 3.4, 0.12 + Math.max(0, -Math.sin(a)) * 0.8, -1.4 + Math.sin(a) * 2.5));
  }
  for (let i = 0; i < railPts.length; i++) {
    const a = railPts[i];
    const b = railPts[(i + 1) % railPts.length];
    k.addRod(k.root, a.x, a.y, a.z, b.x, b.y, b.z, 0.035, '#6b543e', false);
    if (i % 2 === 0) k.addBox(k.root, 0.55, 0.05, 0.09, a.x, a.y - 0.05, a.z, '#8a6238', { ry: Math.atan2(b.x - a.x, b.z - a.z), cast: false });
  }
  const train = new THREE.Group();
  k.root.add(train);
  k.addBox(train, 0.5, 0.48, 1.05, 0, 0.36, 0, '#cc4434');
  k.addBox(train, 0.54, 0.14, 0.5, 0, 0.68, -0.22, '#303840');
  k.addCyl(train, 0.09, 0.09, 0.28, 6, 0, 0.82, -0.4, '#303840');
  k.addBox(train, 0.46, 0.42, 0.85, 0, 0.32, 1.02, '#d8a646');
  k.addGlow(0, 0.45, -0.55, 0.5, 0.28);
  k.ticks.push(({ t }) => {
    const u = (t * 0.045) % 1;
    const idx = Math.floor(u * railPts.length) % railPts.length;
    const p0 = railPts[idx];
    const p1 = railPts[(idx + 1) % railPts.length];
    train.position.set(p0.x, p0.y, p0.z);
    train.rotation.y = Math.atan2(p1.x - p0.x, p1.z - p0.z);
  });

  // clock tower + front chalet + snowmen + fences
  k.addBox(k.root, 1.1, 1.55, 1.0, 2.45, 0.9, 2.45, '#e8e2d6');
  k.addCyl(k.root, 0.32, 0.32, 0.08, 10, 2.45, 1.85, 2.98, '#f6f2e8', { rx: Math.PI / 2 });
  k.addCyl(k.root, 0.22, 0.22, 0.09, 10, 2.45, 1.85, 3.02, '#d8a646', { rx: Math.PI / 2 });
  k.addBox(k.root, 0.06, 0.22, 0.06, 2.45, 1.94, 3.02, '#3b4149', { cast: false, rz: 0.4 });
  k.addBox(k.root, 0.06, 0.16, 0.06, 2.55, 1.87, 3.02, '#3b4149', { cast: false, rz: -0.7 });
  k.addCyl(k.root, 0.05, 0.78, 0.9, 4, 2.45, 2.62, 2.45, '#6a7884', { ry: Math.PI / 4 });
  addGableHouse(k, -3.7, 0.12, 3.1, 1.35, 1.0, 1.15, '#a9774b', '#edf4f8', -0.25);
  for (const [x, z, s] of [[0.2, 3.7, 0.8], [4.75, 2.2, 0.7], [-0.9, 2.9, 0.65]]) {
    k.addCyl(k.root, 0.16 * s, 0.2 * s, 0.36 * s, 7, x, 0.18 * s, z, '#f2f7fa');
    k.addCyl(k.root, 0.12 * s, 0.12 * s, 0.28 * s, 7, x, 0.48 * s, z, '#f2f7fa');
    k.addBox(k.root, 0.05, 0.05, 0.22, x + 0.16 * s, 0.48 * s, z, '#7c5634', { cast: false });
    k.addBox(k.root, 0.06, 0.06, 0.06, x, 0.68 * s, z, '#d94b3d');
  }
  for (let i = 0; i < 6; i++) k.addBox(k.root, 0.06, 0.42, 0.06, -1.4 + i * 0.55, 0.25, 4.35, '#9a734c');
  k.addBox(k.root, 3.1, 0.06, 0.06, 0.0, 0.4, 4.35, '#b08254');

  // turquoise hot spring + steam on right
  k.addCyl(k.root, 1.3, 1.3, 0.08, 14, 4.55, 0.1, -2.25, '#5ec2cb', { rough: 0.2 });
  k.addCyl(k.root, 1.45, 1.45, 0.04, 14, 4.55, 0.07, -2.25, '#c6d3d6');
  const steam: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    steam.push(k.addRock(k.root, 0.16 + i * 0.05, 4.55 + Math.sin(i) * 0.3, 0.4 + i * 0.35, -2.25, '#eef3f6', 1, 0.7, 1, i));
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < steam.length; i++) {
      steam[i].position.y = 0.35 + ((t * 0.25 + i * 0.35) % 1.4);
    }
  });

  // snowy pines
  for (const [x, z, s] of [
    [-5.2, -1.0, 1.0], [-4.6, -3.1, 0.9], [-2.9, -4.5, 0.85], [3.9, -4.4, 0.95],
    [5.1, -3.7, 1.0], [5.3, 0.2, 1.1], [4.9, 1.2, 0.85], [-5.3, 1.8, 0.8],
    [-2.4, 1.0, 0.75], [5.2, 3.5, 0.8], [-4.8, 4.6, 0.75], [0.0, -5.3, 0.65],
  ]) {
    const y = Math.max(0.03, Math.pow(Math.max(0, (-z - 0.4) / 5.8), 1.45) * 3.6 * (1 - 0.25 * Math.abs(x) / 6.2));
    addPine(k, x, y, z, s, true);
  }
  // campfire in front of lodge
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    k.addRock(k.root, 0.12, 0.4 + Math.cos(a) * 0.42, 0.1, 1.9 + Math.sin(a) * 0.42, '#8b8f92');
  }
  k.addCyl(k.root, 0.02, 0.2, 0.42, 6, 0.4, 0.3, 1.9, '#ff9b2c', { emissive: 0.4 });
  k.addGlow(0.4, 0.42, 1.9, 1.0, 0.35);
}

export function AlpineSkiResort({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: AlpineSkiResortProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 22, 30], target: [0, 2.2, 0], fov: 20, bg: '#e8edf4' },
    buildSkiResort,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Alpine Ski Resort diorama" />;
}

export default AlpineSkiResort;
