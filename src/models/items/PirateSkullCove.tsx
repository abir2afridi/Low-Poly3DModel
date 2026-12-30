import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, addGableHouse, addPalm, addPuff, addSquarePlinth,
  hash2D, useDiorama, type DioramaProps, type Kit,
} from './dioramaKit';

export interface PirateSkullCoveProps extends DioramaProps {}

function buildPirateCove(k: Kit) {
  const H = 6.2;
  addSquarePlinth(k, H, { top: '#e0c492', soil: '#a9865f', deep: '#7d6450' });
  k.addShadow(0.72, 22);

  // translucent turquoise lagoon filling the left/front half
  const wPos: number[] = [];
  const wCol: number[] = [];
  for (let iz = 0; iz < 20; iz++) {
    for (let ix = 0; ix < 20; ix++) {
      const x0 = -H + (2 * H * ix) / 20, x1 = -H + (2 * H * (ix + 1)) / 20;
      const z0 = -H + (2 * H * iz) / 20, z1 = -H + (2 * H * (iz + 1)) / 20;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      // lagoon shape: left/front bay
      const inBay = cx < 0.8 && cz > -1.6 && Math.hypot((cx + 1.6) / 4.4, (cz - 1.8) / 4.6) < 1.05;
      if (!inBay) continue;
      const j = hash2D(ix * 1.9, iz * 2.3);
      const c = j > 0.96 ? new THREE.Color('#b8e6eb') : j > 0.5 ? new THREE.Color('#45b9c4') : new THREE.Color('#3ba7b8');
      k.pushQuadUp(wPos, wCol, [x0, 0.08, z0], [x1, 0.08, z0], [x1, 0.08, z1], [x0, 0.08, z1], c);
    }
  }
  const lagoon = new THREE.Mesh(
    k.finishGeo(wPos, wCol),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, transparent: true, opacity: 0.88, flatShading: true }),
  );
  lagoon.receiveShadow = true;
  k.root.add(lagoon);
  // underwater rocks & coral
  for (const [x, z, r, c] of [
    [-4.2, 0.4, 0.3, '#6e8b8d'], [-2.8, 3.7, 0.28, '#5d7f84'], [-0.5, 4.3, 0.35, '#6a8689'],
    [-3.3, 2.0, 0.22, '#c4728a'], [-1.2, 2.8, 0.2, '#d68d5a'], [0.4, 1.3, 0.24, '#7a9b96'],
  ] as Array<[number, number, number, string]>) {
    const m = k.addRock(k.root, r, x, -0.22, z, c, 1.2, 0.6, 1.0, x);
    m.castShadow = false;
  }
  // golden cave openings in the front cliff edge
  for (const [x, z] of [[3.1, 6.05], [4.6, 5.6]]) {
    k.addCyl(k.root, 0.42, 0.42, 0.3, 7, x, -0.75, z, '#3a2a1e', { rx: Math.PI / 2 });
    k.addGlow(x, -0.7, z - 0.1, 0.85, 0.45, '#ffb838');
    k.addBox(k.root, 0.5, 0.08, 0.08, x, -0.62, z - 0.15, '#e8b53e', { cast: false });
  }

  // giant low-poly skull rock on back-left cliff
  k.addCyl(k.root, 3.0, 3.7, 2.5, 8, -2.4, 1.2, -3.1, '#89867c', { rough: 0.95 });
  const skull = new THREE.Group();
  skull.position.set(-2.25, 3.55, -3.25);
  skull.rotation.y = 0.35;
  k.root.add(skull);
  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(1.85, 1), k.mat('#e2d9c6', 0.92));
  cranium.scale.set(1.05, 1.1, 0.95);
  cranium.castShadow = true;
  skull.add(cranium);
  k.addBox(skull, 1.6, 0.85, 1.25, 0, -1.35, 0.5, '#dfd5c0', { rough: 0.92 });
  for (const sx of [-0.68, 0.68]) {
    k.addCyl(skull, 0.42, 0.42, 0.35, 8, sx, -0.05, 1.52, '#332d29', { rx: Math.PI / 2 });
    k.addCyl(skull, 0.5, 0.5, 0.08, 8, sx, -0.05, 1.62, '#c7bca6', { rx: Math.PI / 2 });
  }
  k.addCyl(skull, 0.2, 0.28, 0.25, 3, 0, -0.78, 1.58, '#332d29', { rx: Math.PI / 2, rz: Math.PI });
  for (let i = -2; i <= 2; i++) {
    k.addBox(skull, 0.2, 0.36, 0.2, i * 0.3, -1.5, 1.1, '#efe6d4');
  }
  // pirate flag atop the skull
  k.addCyl(skull, 0.035, 0.04, 0.9, 5, 0.9, 2.05, -0.2, '#4a3526');
  k.addBox(skull, 0.62, 0.36, 0.03, 1.22, 2.3, -0.2, '#2c2b30', { cast: false });

  // waterfall from right cliff into lagoon
  const wf: number[] = [];
  const wc: number[] = [];
  for (let i = 0; i < 7; i++) {
    const ya = 2.4 - i * 0.32;
    const yb = ya - 0.32;
    k.pushQuadUp(wf, wc, [1.25, ya, -0.95], [2.1, ya, -0.95], [2.1, yb, -0.7], [1.25, yb, -0.7], i % 2 ? new THREE.Color('#e1f6f6') : new THREE.Color('#58c3d2'));
  }
  k.root.add(new THREE.Mesh(k.finishGeo(wf, wc), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.88, side: THREE.DoubleSide })));

  // pirate ship in the lagoon (lofted hull + sails)
  const ship = new THREE.Group();
  ship.position.set(-2.75, 0.08, 1.35);
  ship.rotation.y = -0.42;
  k.root.add(ship);
  const hPos: number[] = [];
  const hCol: number[] = [];
  const sections: Array<[number, number, number]> = [
    [-1.65, 0.52, 0.3], [-1.0, 0.7, 0.22], [0.0, 0.76, 0.18], [1.0, 0.68, 0.24], [1.75, 0.32, 0.42],
  ];
  for (let i = 0; i < sections.length - 1; i++) {
    const [z0, w0, y0] = sections[i];
    const [z1, w1, y1] = sections[i + 1];
    for (const s of [-1, 1]) {
      k.pushQuadUp(hPos, hCol, [s * w0, y0, z0], [s * w1, y1, z1], [s * w1 * 0.6, -0.25, z1], [s * w0 * 0.6, -0.25, z0], new THREE.Color(i % 2 ? '#8a5a34' : '#9b6639'));
      k.pushQuadUp(hPos, hCol, [s * w0, y0, z0], [s * w1, y1, z1], [s * w1 * 0.86, y1 + 0.08, z1], [s * w0 * 0.86, y0 + 0.08, z0], new THREE.Color('#c39158'));
    }
    k.pushQuadUp(hPos, hCol, [-w0 * 0.6, -0.25, z0], [w0 * 0.6, -0.25, z0], [w1 * 0.6, -0.25, z1], [-w1 * 0.6, -0.25, z1], new THREE.Color('#6b4527'));
  }
  ship.add(new THREE.Mesh(k.finishGeo(hPos, hCol), k.vcMatDS));
  k.addBox(ship, 1.2, 0.1, 1.8, 0, 0.38, -0.6, '#b5834e');
  k.addBox(ship, 1.1, 0.5, 0.6, 0, 0.68, -1.05, '#8a5a34');
  for (const [mz, mh] of [[-0.65, 2.7], [0.65, 2.1]]) {
    k.addCyl(ship, 0.045, 0.06, mh, 6, 0, mh / 2 + 0.35, mz, '#6b4729');
    k.addBox(ship, 0.9, 0.06, 0.06, 0, mh * 0.72, mz, '#6b4729');
    // sail panel
    const sp: number[] = [];
    const sc: number[] = [];
    const sw = 0.9;
    const sy = mh * 0.72;
    k.pushQuadUp(sp, sc, [-sw, sy - 0.05, mz + 0.02], [sw, sy - 0.05, mz + 0.02], [sw * 0.85, 0.55, mz + 0.15], [-sw * 0.85, 0.55, mz + 0.15], new THREE.Color('#f3e9d4'));
    ship.add(new THREE.Mesh(k.finishGeo(sp, sc), k.vcMatDS));
    k.addRod(ship, 0, mh + 0.35, mz, -sw, 0.5, mz + 0.3, 0.012, '#d8c9a8', false);
    k.addRod(ship, 0, mh + 0.35, mz, sw, 0.5, mz + 0.3, 0.012, '#d8c9a8', false);
  }
  k.addBox(ship, 0.5, 0.28, 0.03, 0.25, 3.15, -0.65, '#2c2b30', { cast: false });
  k.ticks.push(({ t }) => {
    ship.position.y = 0.08 + Math.sin(t * 1.4) * 0.04;
    ship.rotation.z = Math.sin(t * 1.1) * 0.035;
  });

  // stilt huts on right with stairs
  addGableHouse(k, 4.55, 1.35, -1.55, 1.45, 1.05, 1.2, '#a97748', '#c99754', -0.25);
  for (const [px, pz] of [[3.95, -1.9], [5.1, -1.9], [3.95, -1.15], [5.1, -1.15]]) {
    k.addBox(k.root, 0.1, 1.4, 0.1, px, 0.7, pz, '#6b4729');
  }
  addGableHouse(k, 3.35, 0.45, 1.55, 1.25, 0.95, 1.05, '#9c6b3f', '#b9894c', 0.35);
  for (let i = 0; i < 7; i++) k.addBox(k.root, 0.85, 0.1, 0.26, 4.0 + i * 0.14, 0.1 + i * 0.17, -1.0 + i * 0.15, '#a57442');
  // rope bridge to tree watchtower
  const tower = new THREE.Group();
  tower.position.set(1.45, 1.85, -3.25);
  k.root.add(tower);
  k.addCyl(tower, 0.22, 0.3, 2.6, 7, 0, 1.3, 0, '#6b4a2e');
  addPuff(k, 1.45, 4.6, -3.25, 1.05, '#5a9c48', 2, 0.8);
  addPuff(k, 0.9, 5.1, -3.5, 0.65, '#6da950', 3, 0.8);
  k.addBox(tower, 1.15, 0.1, 1.15, 0, 2.1, 0, '#a57442');
  k.addBox(tower, 1.2, 0.65, 1.2, 0, 2.45, 0, '#a57442');
  k.addCyl(tower, 0.03, 0.03, 0.8, 5, 0, 3.05, 0, '#4a3526');
  k.addBox(tower, 0.52, 0.3, 0.03, 0.26, 3.28, 0, '#2c2b30', { cast: false });
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    k.addBox(k.root, 0.24, 0.05, 0.65, 1.45 - t * 2.1, 3.1 - Math.sin(t * Math.PI) * 0.35 - t * 0.55, -3.1 + t * 0.5, '#9c6b3f');
  }
  // docks, rowboat, treasure chest, campfire, barrels, palms
  const pier = new THREE.Group();
  pier.position.set(0.55, 0, 1.85);
  pier.rotation.y = -0.3;
  k.root.add(pier);
  for (let i = 0; i < 8; i++) k.addBox(pier, 0.2, 0.06, 1.1, -0.8 + i * 0.22, 0.16, 0, i % 2 ? '#b5834e' : '#a57442');
  for (const px of [-0.75, 0.75]) for (const pz of [-0.45, 0.45]) k.addCyl(pier, 0.05, 0.06, 0.65, 6, px, -0.15, pz, '#6b4729');
  k.addBox(k.root, 0.75, 0.2, 0.36, 0.35, 0.18, 3.1, '#b87642');
  k.addBox(k.root, 0.62, 0.1, 0.32, 0.35, 0.32, 3.1, '#8a5a34');
  // treasure chest with gold
  k.addBox(k.root, 0.55, 0.35, 0.4, 4.9, 0.25, 2.75, '#8a5a34');
  k.addBox(k.root, 0.58, 0.16, 0.42, 4.9, 0.48, 2.75, '#a57442');
  k.addBox(k.root, 0.45, 0.08, 0.3, 4.9, 0.34, 2.68, '#ecc34a', { cast: false });
  k.addGlow(4.9, 0.42, 2.75, 0.7, 0.3, '#ffcf55');
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    k.addRock(k.root, 0.1, 3.6 + Math.cos(a) * 0.35, 0.08, 3.9 + Math.sin(a) * 0.35, '#9c8f7e');
  }
  k.addCyl(k.root, 0.02, 0.18, 0.38, 6, 3.6, 0.26, 3.9, '#ff9b2c', { emissive: 0.45 });
  k.addGlow(3.6, 0.4, 3.9, 0.9, 0.35);
  for (const [x, z] of [[3.8, 0.3], [4.3, 0.55], [0.4, 2.6]]) {
    k.addCyl(k.root, 0.14, 0.16, 0.32, 7, x, 0.2, z, '#8a5a34');
    k.addCyl(k.root, 0.15, 0.15, 0.04, 7, x, 0.37, z, '#5e3d23');
  }
  for (const [x, z, s, lean] of [
    [-4.85, -1.9, 0.9, 0.12], [-4.2, -3.7, 0.8, -0.1], [1.35, -1.1, 0.75, 0.08],
    [3.85, -3.6, 0.85, -0.08], [5.35, -0.3, 0.8, 0.1], [-5.1, 4.1, 0.75, -0.06],
  ]) addPalm(k, x, 0.1, z, s, lean);
  for (const [x, z, r] of [[-5.2, 0.5, 0.35], [-4.4, 2.7, 0.3], [1.1, 4.4, 0.28]]) {
    k.addRock(k.root, r, x, 0.15, z, '#8d8b82', 1.2, 0.9, 1.0, x);
  }
  // circling seagulls
  const gulls: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.28, 0.02, 0.07, -0.08, 0, 0, '#f5f6f2', { cast: false, rz: 0.25 });
    k.addBox(g, 0.28, 0.02, 0.07, 0.08, 0, 0, '#f5f6f2', { cast: false, rz: -0.25 });
    k.root.add(g);
    gulls.push(g);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < gulls.length; i++) {
      const a = t * 0.5 + i * 1.6;
      gulls[i].position.set(Math.cos(a) * 3.8, 5.4 + Math.sin(a * 2) * 0.4, -1.5 + Math.sin(a) * 2.5);
      gulls[i].rotation.y = -a;
    }
  });
}

export function PirateSkullCove({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: PirateSkullCoveProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 22, 30], target: [0, 1.9, 0], fov: 20, bg: '#e8edf1' },
    buildPirateCove,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Pirate Skull Cove diorama" />;
}

export default PirateSkullCove;
