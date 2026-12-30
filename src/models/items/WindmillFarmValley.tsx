import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, addGableHouse, addPine, addPuff, addSquarePlinth,
  hash2D, useDiorama, type DioramaProps, type Kit,
} from './dioramaKit';

export interface WindmillFarmValleyProps extends DioramaProps {}

function buildFarmValley(k: Kit) {
  const H = 6.2;
  addSquarePlinth(k, H, { top: '#82ad50', soil: '#b58a5b', deep: '#8e7052' });
  k.addShadow(0.72, 22);

  // back hill for the wind turbines
  const hill: number[][] = [];
  const hPos: number[] = [];
  const hCol: number[] = [];
  const N = 16;
  for (let iz = 0; iz <= N; iz++) {
    const row: number[] = [];
    for (let ix = 0; ix <= N; ix++) {
      const x = -H + (2 * H * ix) / N;
      const z = -H + (2 * H * iz) / N;
      const d = Math.hypot((x + 0.3) / 3.6, (z + 3.9) / 2.2);
      const y = 0.03 + 1.75 * (1 - Math.min(1, d)) + 0.06 * Math.sin(x * 1.4) * Math.cos(z * 1.2);
      row.push(y);
    }
    hill.push(row);
  }
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const x0 = -H + (2 * H * ix) / N, x1 = -H + (2 * H * (ix + 1)) / N;
      const z0 = -H + (2 * H * iz) / N, z1 = -H + (2 * H * (iz + 1)) / N;
      const y00 = hill[iz][ix], y10 = hill[iz][ix + 1], y11 = hill[iz + 1][ix + 1], y01 = hill[iz + 1][ix];
      const j = hash2D(ix * 1.7, iz * 2.1);
      const c = new THREE.Color(j > 0.6 ? '#8db856' : '#7aa74c');
      k.pushTriUp(hPos, hCol, [x0, y00, z0], [x1, y10, z0], [x1, y11, z1], c);
      k.pushTriUp(hPos, hCol, [x0, y00, z0], [x1, y11, z1], [x0, y01, z1], c);
    }
  }
  k.root.add(new THREE.Mesh(k.finishGeo(hPos, hCol), k.vcMatDS));

  // winding dirt road across the farm
  const roadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.8, 0, 0.6), new THREE.Vector3(-3.8, 0, 1.25), new THREE.Vector3(-1.8, 0, 2.2),
    new THREE.Vector3(-0.1, 0, 2.85), new THREE.Vector3(1.7, 0, 2.4), new THREE.Vector3(3.6, 0, 1.6),
    new THREE.Vector3(5.5, 0, 0.6),
  ]);
  const rPos: number[] = [];
  const rCol: number[] = [];
  const rPts = roadCurve.getPoints(30);
  for (let i = 0; i < rPts.length - 1; i++) {
    const a = rPts[i], b = rPts[i + 1];
    let tx = b.x - a.x, tz = b.z - a.z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l; tz /= l;
    const nx = tz, nz = -tx;
    const c = new THREE.Color(i % 2 ? '#d9be8f' : '#d3b685');
    k.pushQuadUp(rPos, rCol,
      [a.x - nx * 0.52, 0.04, a.z - nz * 0.52], [a.x + nx * 0.52, 0.04, a.z + nz * 0.52],
      [b.x + nx * 0.52, 0.04, b.z + nz * 0.52], [b.x - nx * 0.52, 0.04, b.z - nz * 0.52], c);
  }
  k.root.add(new THREE.Mesh(k.finishGeo(rPos, rCol), k.vcMatDS));

  // winding blue stream with stone bridge + waterwheel
  const streamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.2, 0, -2.2), new THREE.Vector3(0.35, 0, -0.9), new THREE.Vector3(0.05, 0, 0.5),
    new THREE.Vector3(0.65, 0, 1.8), new THREE.Vector3(1.25, 0, 3.2), new THREE.Vector3(1.85, 0, 5.0),
  ]);
  const sPos: number[] = [];
  const sCol: number[] = [];
  const sPts = streamCurve.getPoints(26);
  for (let i = 0; i < sPts.length - 1; i++) {
    const a = sPts[i], b = sPts[i + 1];
    let tx = b.x - a.x, tz = b.z - a.z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l; tz /= l;
    const nx = tz, nz = -tx;
    const c = new THREE.Color(i % 4 === 0 ? '#5ac0d0' : '#46b0c4');
    k.pushQuadUp(sPos, sCol,
      [a.x - nx * 0.62, 0.055, a.z - nz * 0.62], [a.x + nx * 0.62, 0.055, a.z + nz * 0.62],
      [b.x + nx * 0.62, 0.055, b.z + nz * 0.62], [b.x - nx * 0.62, 0.055, b.z - nz * 0.62], c);
  }
  k.root.add(new THREE.Mesh(k.finishGeo(sPos, sCol), k.vcMatDS));
  // arched stone bridge over stream
  const bridge = new THREE.Group();
  bridge.position.set(0.4, 0.08, 1.85);
  bridge.rotation.y = 0.25;
  k.root.add(bridge);
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    k.addBox(bridge, 0.36, 0.24, 1.35, Math.cos(a) * 1.15, Math.sin(a) * 0.65 + 0.05, 0, i % 2 ? '#9fa3a0' : '#8c918e', { rz: a - Math.PI / 2 });
  }
  k.addBox(bridge, 2.7, 0.12, 1.4, 0, 0.82, 0, '#b0b4af');
  // waterwheel by the bridge
  const wheel = new THREE.Group();
  wheel.position.set(1.15, 0.55, 3.35);
  wheel.rotation.y = 0.3;
  k.root.add(wheel);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.addBox(wheel, 0.65, 0.06, 0.1, 0, Math.cos(a) * 0.62, Math.sin(a) * 0.62, '#8a5f37', { rz: -a });
  }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 5, 12), k.mat('#a57442')));
  k.addBox(k.root, 1.1, 0.85, 0.9, 1.15, 0.42, 3.45, '#9b9689');
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.85; });

  // 3 white wind turbines on the back hill
  const rotors: THREE.Group[] = [];
  for (const [x, z, h, s] of [[-2.35, -3.7, 3.5, 1.0], [-0.35, -4.0, 4.15, 1.15], [1.45, -3.75, 3.6, 1.0]] as Array<[number, number, number, number]>) {
    const g = new THREE.Group();
    const baseY = 0.03 + 1.75 * (1 - Math.min(1, Math.hypot((x + 0.3) / 3.6, (z + 3.9) / 2.2)));
    g.position.set(x, baseY, z);
    k.root.add(g);
    k.addCyl(g, 0.055 * s, 0.15 * s, h, 7, 0, h / 2, 0, '#f0f2f0');
    k.addCyl(g, 0.16 * s, 0.18 * s, 0.28 * s, 7, 0, h, 0.04, '#e3e7e6');
    const rotor = new THREE.Group();
    rotor.position.set(0, h, 0.18);
    g.add(rotor);
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Group();
      blade.rotation.z = (i / 3) * Math.PI * 2;
      rotor.add(blade);
      k.addBox(blade, 0.13 * s, 1.3 * s, 0.045, 0, 0.7 * s, 0, '#f5f7f5', { cast: false });
      k.addBox(blade, 0.26 * s, 0.22 * s, 0.045, 0, 0.3 * s, 0, '#e05d43', { cast: false });
    }
    rotors.push(rotor);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < rotors.length; i++) rotors[i].rotation.z = t * (0.85 + i * 0.12);
  });

  // red barn + silo + white farmhouse + dutch windmill on right
  const barn = new THREE.Group();
  barn.position.set(2.75, 0.05, -1.3);
  barn.rotation.y = -0.2;
  k.root.add(barn);
  k.addBox(barn, 2.0, 1.35, 1.6, 0, 0.68, 0, '#c94336');
  const bPos: number[] = [];
  const bCol: number[] = [];
  for (const sz of [-1, 1]) {
    k.pushTri(bPos, bCol, [-1.05, 1.35, sz * 0.85], [1.05, 1.35, sz * 0.85], [0, 2.05, sz * 0.85], new THREE.Color('#c94336'));
  }
  barn.add(new THREE.Mesh(k.finishGeo(bPos, bCol), k.vcMatDS));
  const ang = Math.atan2(0.7, 0.85);
  for (const sz of [-1, 1]) k.addBox(barn, 2.3, 0.1, Math.hypot(0.85, 0.7), 0, 1.72, sz * 0.42, '#5e6470', { rx: sz * ang });
  k.addBox(barn, 0.85, 1.05, 0.06, 0, 0.53, 0.83, '#f0ebe0');
  for (const s of [-1, 1]) k.addBox(barn, 0.07, 1.1, 0.07, s * 0.42, 0.53, 0.86, '#c94336', { rz: s * 0.7 });
  k.addCyl(barn, 0.38, 0.42, 2.15, 9, 1.45, 1.08, -0.2, '#b8b8b2');
  k.addCyl(barn, 0.4, 0.4, 0.35, 9, 1.45, 2.28, -0.2, '#6b7278');
  addGableHouse(k, 4.55, 0.05, -0.35, 1.5, 1.15, 1.25, '#ebe6dc', '#757d86', 0.25);
  k.addBox(k.root, 0.22, 0.65, 0.22, 4.2, 1.55, -0.75, '#9b968e');
  // Dutch windmill
  const wm = new THREE.Group();
  wm.position.set(5.2, 0.05, -2.15);
  wm.rotation.y = -0.4;
  k.root.add(wm);
  k.addCyl(wm, 0.28, 0.55, 1.95, 8, 0, 0.98, 0, '#9c7a55');
  k.addCyl(wm, 0.34, 0.34, 0.3, 8, 0, 2.05, 0, '#6b4c34');
  const sails = new THREE.Group();
  sails.position.set(0, 1.9, 0.42);
  wm.add(sails);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 4) * Math.PI * 2;
    sails.add(arm);
    k.addBox(arm, 0.08, 1.35, 0.06, 0, 0.68, 0, '#7c5634', { cast: false });
    k.addBox(arm, 0.28, 0.95, 0.03, 0.18, 0.8, 0.03, '#e9e2d0', { cast: false });
  }
  k.ticks.push(({ t }) => { sails.rotation.z = -t * 0.6; });

  // crop fields on the left: wheat, corn, sunflowers, vegetables
  const addField = (x0: number, x1: number, z0: number, z1: number, rows: number, cols: number, color: string, height: number, flower = false) => {
    for (let r = 0; r < rows; r++) {
      const z = z0 + ((z1 - z0) * (r + 0.5)) / rows;
      k.addBox(k.root, x1 - x0, 0.05, (z1 - z0) / rows * 0.8, (x0 + x1) / 2, 0.045, z, '#a27b4b', { cast: false });
      for (let c = 0; c < cols; c++) {
        const x = x0 + ((x1 - x0) * (c + 0.5)) / cols;
        k.addCyl(k.root, 0.02, 0.03, height, 4, x, height / 2 + 0.05, z, color, { cast: false });
        if (flower) k.addCyl(k.root, 0.09, 0.09, 0.04, 6, x, height + 0.07, z, '#f2c234', { cast: false });
      }
    }
  };
  addField(-5.2, -2.7, -3.2, -1.65, 5, 9, '#dfb95a', 0.34);
  addField(-5.3, -3.1, -1.1, 0.3, 4, 7, '#5a9c44', 0.5);
  addField(-4.85, -2.65, 0.7, 1.65, 3, 7, '#e8c044', 0.65, true);
  addField(-5.25, -3.15, 2.15, 3.35, 4, 6, '#4e9642', 0.24);
  // little farm shed
  addGableHouse(k, -4.45, 0.05, 3.65, 1.0, 0.75, 0.85, '#b98a5a', '#7b6448', 0.2, false);

  // fenced pasture with cows & sheep
  const fx0 = 2.55, fx1 = 5.55, fz0 = 0.85, fz1 = 3.65;
  for (let i = 0; i <= 10; i++) {
    const x = fx0 + ((fx1 - fx0) * i) / 10;
    for (const z of [fz0, fz1]) k.addBox(k.root, 0.05, 0.4, 0.05, x, 0.22, z, '#a57442', { cast: false });
  }
  for (let i = 0; i <= 9; i++) {
    const z = fz0 + ((fz1 - fz0) * i) / 9;
    for (const x of [fx0, fx1]) k.addBox(k.root, 0.05, 0.4, 0.05, x, 0.22, z, '#a57442', { cast: false });
  }
  for (const [x, z, y1, y2] of [[fx0, fz0, fx1, fz0], [fx0, fz1, fx1, fz1], [fx0, fz0, fx0, fz1], [fx1, fz0, fx1, fz1]] as Array<[number, number, number, number]>) {
    k.addRod(k.root, x, 0.36, z, y1, 0.36, y2, 0.022, '#b88452', false);
  }
  const addCow = (x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.05, z);
    k.root.add(g);
    k.addBox(g, 0.52, 0.36, 0.8, 0, 0.3, 0, '#f2eee4');
    k.addBox(g, 0.28, 0.18, 0.2, 0.14, 0.2, 0.2, '#353535');
    k.addBox(g, 0.32, 0.3, 0.26, 0, 0.42, 0.46, '#f2eee4');
    for (const sx of [-0.18, 0.18]) for (const sz of [-0.28, 0.28]) k.addBox(g, 0.08, 0.2, 0.08, sx, 0.1, sz, '#353535');
  };
  addCow(3.4, 1.55);
  addCow(4.75, 2.75);
  for (const [x, z] of [[3.15, 2.85], [3.6, 3.1], [4.15, 1.35], [4.9, 1.85], [5.05, 3.2]]) {
    addPuff(k, x, 0.28, z, 0.17, '#f4f0e6', x + z, 0.85);
    addPuff(k, x, 0.38, z + 0.22, 0.09, '#3a3a3a', x, 0.85);
  }
  // tractor
  k.addBox(k.root, 0.55, 0.35, 0.85, 3.9, 0.35, -0.2, '#4a8c9c');
  k.addCyl(k.root, 0.26, 0.26, 0.16, 8, 3.9, 0.62, -0.42, '#33383c', { rx: Math.PI / 2 });
  k.addCyl(k.root, 0.22, 0.22, 0.12, 8, 3.62, 0.22, 0.05, '#2f3235', { rz: Math.PI / 2 });
  k.addCyl(k.root, 0.22, 0.22, 0.12, 8, 4.18, 0.22, 0.05, '#2f3235', { rz: Math.PI / 2 });

  // hay bales, wooden cart, utility poles, trees, birds
  for (const [x, z] of [[1.9, 0.55], [2.2, 0.85], [1.65, 2.2], [-1.65, 3.55]]) {
    k.addCyl(k.root, 0.25, 0.25, 0.38, 8, x, 0.24, z, '#e3c15e', { ry: Math.PI / 2 });
  }
  k.addBox(k.root, 0.65, 0.25, 0.95, -1.15, 0.3, 3.05, '#a57442');
  for (const sx of [-0.3, 0.3]) for (const sz of [-0.35, 0.35]) k.addCyl(k.root, 0.16, 0.16, 0.09, 8, -1.15 + sx, 0.14, 3.05 + sz, '#5e4028', { rz: Math.PI / 2 });
  for (const [x, z] of [[-2.0, 2.5], [1.2, -0.3]]) {
    k.addCyl(k.root, 0.045, 0.055, 1.55, 5, x, 0.78, z, '#7c5634');
    k.addBox(k.root, 0.8, 0.06, 0.06, x, 1.45, z, '#7c5634');
  }
  k.addRod(k.root, -2.0, 1.45, 2.5, 1.2, 1.45, -0.3, 0.01, '#4a4238', false);
  for (const [x, z, s] of [
    [-5.4, -4.6, 1.0], [-4.4, -4.9, 0.85], [4.8, -4.8, 0.9], [5.6, -3.9, 0.8],
    [-5.5, 0.0, 0.85], [-5.5, 4.6, 0.9], [5.5, 4.7, 0.85],
  ]) addPine(k, x, 0.05, z, s, false, 1);
  for (const [x, z, s] of [[-3.6, -4.4, 0.45], [3.6, -4.4, 0.42], [-2.75, 4.6, 0.4], [5.4, 0.1, 0.42]]) {
    addPuff(k, x, 0.1 + s, z, s, '#5c9a48', x + z, 0.8);
  }
  const birds: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.2, 0.02, 0.05, -0.06, 0, 0, '#4c4c4c', { cast: false, rz: 0.3 });
    k.addBox(g, 0.2, 0.02, 0.05, 0.06, 0, 0, '#4c4c4c', { cast: false, rz: -0.3 });
    g.position.set(2.5 + i * 0.55, 4.8 + i * 0.25, -2.4);
    k.root.add(g);
    birds.push(g);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < birds.length; i++) birds[i].position.x = 2.2 + i * 0.55 + Math.sin(t * 0.7 + i) * 0.5;
  });
}

export function WindmillFarmValley({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: WindmillFarmValleyProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 22, 30], target: [0, 1.7, 0], fov: 20, bg: '#e8edf2' },
    buildFarmValley,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Windmill Farm Valley diorama" />;
}

export default WindmillFarmValley;
