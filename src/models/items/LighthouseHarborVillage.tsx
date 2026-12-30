import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth,
  hash2D, useDiorama, type DioramaProps, type Kit,
} from './dioramaKit';

export interface LighthouseHarborVillageProps extends DioramaProps {}

function buildHarborVillage(k: Kit) {
  const H = 6.2;
  addSquarePlinth(k, H, { top: '#87a95a', soil: '#b98a5e', deep: '#86694f' });
  k.addShadow(0.72, 22);

  // sandy beach rim and rocky central cliff
  const pos: number[] = [];
  const col: number[] = [];
  const sand = new THREE.Color('#e3c79a');
  const rock = new THREE.Color('#8f8270');
  const rockDark = new THREE.Color('#736a5e');
  for (let iz = 0; iz < 24; iz++) {
    for (let ix = 0; ix < 24; ix++) {
      const x0 = -H + (2 * H * ix) / 24;
      const x1 = -H + (2 * H * (ix + 1)) / 24;
      const z0 = -H + (2 * H * iz) / 24;
      const z1 = -H + (2 * H * (iz + 1)) / 24;
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      // central bay carve: water occupies middle & front
      const bay = 1 - Math.min(1, Math.hypot((cx + 0.2) / 4.3, (cz - 1.35) / 3.35));
      const cliff = 1 - Math.min(1, Math.hypot((cx - 0.1) / 2.9, (cz + 2.7) / 2.2));
      const y = Math.max(0.02, cliff * 2.3 + bay * -0.05);
      if (y <= 0.03) continue;
      const j = hash2D(ix * 1.7, iz * 2.1);
      const c = cliff > 0.32 ? (j > 0.55 ? rock : rockDark) : (j > 0.6 ? sand : new THREE.Color('#d6b98c'));
      k.pushQuadUp(pos, col, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], c.clone().multiplyScalar(0.92 + j * 0.14));
    }
  }
  k.root.add(new THREE.Mesh(k.finishGeo(pos, col), k.vcMatDS));

  // cliff buttress boulders under the lighthouse
  for (const [x, z, r, sy] of [
    [-1.9, -1.5, 0.85, 1.3], [-0.9, -1.9, 1.0, 1.45], [0.3, -1.7, 1.05, 1.4],
    [1.55, -1.6, 0.9, 1.25], [2.3, -2.3, 0.7, 1.1], [-2.4, -2.5, 0.75, 1.1],
    [-1.4, -3.0, 0.8, 1.3], [0.9, -3.1, 0.85, 1.3],
  ]) {
    k.addRock(k.root, r, x, 0.55, z, '#8c806f', 1.1, sy, 1.0, x * 1.3);
  }
  // massive rocky cliff beneath the lighthouse plateau
  k.addCyl(k.root, 2.2, 3.4, 1.75, 8, 0.05, 1.45, -2.65, '#8c806f', { rough: 0.94 });
  k.addCyl(k.root, 1.85, 2.3, 0.5, 8, 0.05, 2.35, -2.65, '#7f8b56', { rough: 0.9 });

  // red-and-white striped lighthouse
  const lh = new THREE.Group();
  lh.position.set(0.05, 2.58, -2.65);
  k.root.add(lh);
  for (let i = 0; i < 9; i++) {
    const t = i / 9;
    const rBot = 0.72 - t * 0.28;
    const rTop = 0.72 - ((i + 1) / 9) * 0.28;
    k.addCyl(lh, rTop, rBot, 0.42, 10, 0, 0.21 + i * 0.42, 0, i % 2 === 0 ? '#d94b3d' : '#f2ece1', { rough: 0.78 });
  }
  const topY = 9 * 0.42;
  k.addCyl(lh, 0.68, 0.62, 0.18, 10, 0, topY + 0.08, 0, '#4a5158', { rough: 0.7 });
  // gallery railing
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.addBox(lh, 0.05, 0.42, 0.05, Math.cos(a) * 0.62, topY + 0.36, Math.sin(a) * 0.62, '#4a5158', { cast: false });
  }
  k.addCyl(lh, 0.66, 0.66, 0.05, 10, 0, topY + 0.58, 0, '#4a5158', { cast: false });
  // lantern room
  k.addCyl(lh, 0.42, 0.42, 0.65, 8, 0, topY + 0.9, 0, k.glassMat, { rough: 0.3 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.addBox(lh, 0.05, 0.68, 0.05, Math.cos(a) * 0.43, topY + 0.9, Math.sin(a) * 0.43, '#3c4249', { cast: false });
  }
  k.addCyl(lh, 0.12, 0.56, 0.55, 8, 0, topY + 1.5, 0, '#d94b3d', { rough: 0.76 });
  k.addCyl(lh, 0.03, 0.03, 0.28, 5, 0, topY + 1.9, 0, '#3c4249');
  k.addGlow(0.05, 2.58 + topY + 0.9, -2.65, 1.9, 0.45);

  // keeper cottage beside lighthouse
  addGableHouse(k, -1.75, 2.55, -2.35, 1.15, 0.95, 1.0, '#efe6d3', '#c95d3c', 0.25);
  k.addBox(k.root, 0.22, 0.6, 0.22, -2.0, 3.6, -2.65, '#a05a3d');
  const smoke: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    smoke.push(k.addRock(k.root, 0.12 + i * 0.05, -2.0, 3.95 + i * 0.32, -2.65, '#e3e6e8', 1, 0.8, 1, i));
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < smoke.length; i++) {
      smoke[i].position.y = 3.95 + i * 0.34 + ((t * 0.25 + i * 0.28) % 0.75);
      (smoke[i].material as THREE.Material).opacity = 0.5;
    }
  });

  // stone steps climbing the cliff
  for (let i = 0; i < 10; i++) {
    k.addBox(k.root, 0.85, 0.12, 0.32, -0.2 + i * 0.13, 0.2 + i * 0.22, -1.15 - i * 0.13, i % 2 ? '#a79b88' : '#978b78', { rough: 0.95 });
  }
  // village cottages on left & right terraces
  addGableHouse(k, -4.15, 0.12, -0.7, 1.4, 1.05, 1.2, '#8ba9bd', '#4f6a82', 0.3);
  addGableHouse(k, -3.7, 0.12, 1.2, 1.15, 0.9, 1.05, '#e0b45d', '#b65c3a', -0.35);
  addGableHouse(k, 2.95, 0.95, -1.85, 1.25, 0.95, 1.1, '#d8b98c', '#b85d3d', -0.2);
  addGableHouse(k, 4.05, 0.2, -0.55, 1.1, 0.85, 1.0, '#c95d3c', '#556b7a', 0.4);
  addGableHouse(k, 3.95, 0.12, 2.15, 1.1, 0.85, 0.95, '#c96845', '#4f6673', -0.4);
  addGableHouse(k, 1.7, 1.45, -1.5, 1.1, 0.85, 0.95, '#9ab3c4', '#b55c3b', 0.25);

  // wooden piers & boats
  const addPier = (x: number, z: number, len: number, ry: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    k.root.add(g);
    for (let i = 0; i < Math.round(len / 0.22); i++) {
      k.addBox(g, 0.19, 0.06, 1.05, -len / 2 + i * 0.22 + 0.1, 0.18, 0, i % 2 ? '#b5834e' : '#a57442');
    }
    for (const px of [-len / 2 + 0.15, len / 2 - 0.15]) {
      for (const pz of [-0.42, 0.42]) {
        k.addCyl(g, 0.055, 0.065, 0.7, 6, px, -0.15, pz, '#6b4729');
      }
    }
    return g;
  };
  addPier(-2.2, 1.55, 2.4, 0.35);
  addPier(0.5, 2.4, 2.2, -0.25);
  addPier(3.4, 1.5, 2.0, 0.6);

  const boats: Array<{ g: THREE.Group; ph: number }> = [];
  const addBoat = (x: number, z: number, ry: number, cream: boolean, sail: boolean) => {
    const g = new THREE.Group();
    g.position.set(x, 0.1, z);
    g.rotation.y = ry;
    k.root.add(g);
    k.addBox(g, 0.62, 0.24, 1.45, 0, 0.02, 0, cream ? '#efe6d3' : '#b87642', { rough: 0.8 });
    k.addBox(g, 0.58, 0.08, 1.35, 0, 0.15, 0, cream ? '#c9543e' : '#8a5532');
    k.addBox(g, 0.44, 0.04, 0.5, 0, 0.08, 0.1, '#8a6238');
    if (sail) {
      k.addCyl(g, 0.025, 0.03, 1.3, 5, 0, 0.75, 0.05, '#7c5634');
      const p: number[] = [];
      const c: number[] = [];
      k.pushTri(p, c, [0, 1.32, 0.05], [0, 0.35, 0.05], [0, 0.45, 0.72], new THREE.Color('#f3ead8'));
      g.add(new THREE.Mesh(k.finishGeo(p, c), k.vcMatDS));
    }
    boats.push({ g, ph: k.rng() * Math.PI * 2 });
  };
  addBoat(-2.6, 0.6, -0.5, false, true);
  addBoat(1.25, 1.2, 0.35, true, false);
  addBoat(-0.2, 3.15, -0.3, true, true);
  addBoat(3.2, 2.2, 0.7, false, false);
  k.ticks.push(({ t }) => {
    for (const b of boats) {
      b.g.position.y = 0.1 + Math.sin(t * 1.6 + b.ph) * 0.035;
      b.g.rotation.z = Math.sin(t * 1.3 + b.ph) * 0.045;
    }
  });

  // stone arch bridge on right cliff
  const arch = new THREE.Group();
  arch.position.set(4.3, 0.2, -2.6);
  arch.rotation.y = -0.45;
  k.root.add(arch);
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    k.addBox(arch, 0.42, 0.24, 0.9, Math.cos(a) * 1.1, Math.sin(a) * 0.85 + 0.06, 0, i % 2 ? '#b5aa96' : '#a39783', { rz: a - Math.PI / 2 });
  }
  k.addBox(arch, 2.6, 0.14, 0.95, 0, 1.02, 0, '#c4b9a4');

  // lagoon water + animated shimmer
  const wPos: number[] = [];
  const wCol: number[] = [];
  const waterC = new THREE.Color('#43aeb8');
  const deepC = new THREE.Color('#3aa3b3');
  const foam = new THREE.Color('#d8f3ef');
  for (let iz = 0; iz < 18; iz++) {
    for (let ix = 0; ix < 18; ix++) {
      const x0 = -4.6 + (9.2 * ix) / 18;
      const x1 = -4.6 + (9.2 * (ix + 1)) / 18;
      const z0 = -1.3 + (6.3 * iz) / 18;
      const z1 = -1.3 + (6.3 * (iz + 1)) / 18;
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      const d = Math.hypot((cx + 0.2) / 4.2, (cz - 1.65) / 2.9);
      if (d > 1.0 || cz < -0.4) continue;
      const j = hash2D(ix * 1.7, iz * 2.3);
      const c = j > 0.96 ? foam : j > 0.55 ? waterC : deepC;
      k.pushQuadUp(wPos, wCol, [x0, 0.055, z0], [x1, 0.055, z0], [x1, 0.055, z1], [x0, 0.055, z1], c);
    }
  }
  const lagoon = new THREE.Mesh(
    k.finishGeo(wPos, wCol),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, transparent: true, opacity: 0.84, flatShading: true }),
  );
  lagoon.receiveShadow = true;
  k.root.add(lagoon);

  // two waterfalls spilling over the front edges
  const addWaterfall = (x: number, z: number, w: number, ry: number) => {
    const p: number[] = [];
    const c: number[] = [];
    for (let i = 0; i < 6; i++) {
      const y0 = 0.08 - i * 0.22;
      const y1 = y0 - 0.22;
      const j = hash2D(i * 1.7, x);
      const cc = j > 0.7 ? new THREE.Color('#e4f7f8') : new THREE.Color('#67c3d4');
      k.pushQuadUp(p, c, [x - w / 2, y0, z], [x + w / 2, y0, z], [x + w / 2, y1, z + 0.13], [x - w / 2, y1, z + 0.13], cc);
    }
    const m = new THREE.Mesh(k.finishGeo(p, c), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.85, side: THREE.DoubleSide, roughness: 0.2 }));
    m.rotation.y = ry;
    k.root.add(m);
  };
  addWaterfall(-4.8, 2.4, 0.85, -0.65);
  addWaterfall(4.8, 2.2, 0.9, 0.65);

  // trees, fences, crates, gulls
  for (const [x, z, s] of [
    [-4.75, -2.0, 0.9], [-5.2, -0.6, 0.75], [4.3, -3.6, 0.85], [5.15, -2.2, 0.95], [5.2, -0.9, 0.75],
  ]) addPine(k, x, 0.12, z, s, false, 1);
  for (const [x, z, s] of [
    [-3.6, -2.4, 0.6], [3.8, -3.5, 0.55], [4.9, 0.6, 0.5], [-4.8, 0.85, 0.5],
  ]) addPuff(k, x, 0.12 + s * 0.9, z, s, '#5b9c4a', x + z, 0.85);
  for (let i = 0; i < 5; i++) {
    const x = -4.8 + i * 0.45;
    k.addBox(k.root, 0.06, 0.45, 0.06, x, 0.32, -1.65, '#8a6238');
  }
  k.addBox(k.root, 1.85, 0.05, 0.05, -3.95, 0.48, -1.65, '#a57442');
  for (const [x, z] of [[-1.3, 1.0], [1.9, 1.8], [3.1, 0.5]]) {
    k.addBox(k.root, 0.36, 0.3, 0.34, x, 0.32, z, '#b5834e');
  }
  const gulls: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.3, 0.025, 0.08, -0.08, 0, 0, '#f3f4f0', { cast: false, rz: 0.25 });
    k.addBox(g, 0.3, 0.025, 0.08, 0.08, 0, 0, '#f3f4f0', { cast: false, rz: -0.25 });
    k.root.add(g);
    gulls.push(g);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < gulls.length; i++) {
      const a = t * 0.45 + (i / gulls.length) * Math.PI * 2;
      gulls[i].position.set(Math.cos(a) * 2.8, 4.6 + Math.sin(a * 2) * 0.35, -2.2 + Math.sin(a) * 1.6);
      gulls[i].rotation.y = -a;
    }
  });
}

export function LighthouseHarborVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: LighthouseHarborVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [26, 22, 30], target: [0, 2.0, 0], fov: 20, bg: '#e7ecf1' },
    buildHarborVillage,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Lighthouse Harbor Village diorama" />;
}

export default LighthouseHarborVillage;
