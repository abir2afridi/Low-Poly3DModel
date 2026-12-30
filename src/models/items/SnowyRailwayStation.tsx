import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SnowyRailwayStationProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#e8f1f6', soil: '#9d9186', rock: '#6e7278', deep: '#555b64', snow: true, waterfalls: [[-2.4, 5.6, 0.9, 2.3], [2.9, 5.5, 0.8, 2.1]] });
  // snowy mountain & cable car
  const mt = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.1, 7), k.mat('#858e98', 0.93));
  mt.position.set(-0.3, 1.55, -3.5);
  mt.castShadow = true;
  k.root.add(mt);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.5, 7), k.mat('#eff6fa', 0.85));
  cap.position.set(-0.3, 2.85, -3.5);
  k.root.add(cap);
  k.addBox(k.root, 0.1, 1.2, 0.1, -0.3, 3.9, -3.5, '#5b646e');
  k.addRod(k.root, -0.3, 4.4, -3.5, 4.1, 2.0, 1.1, 0.018, '#3f4852', false);
  const cars: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.04, 0.35, 0.04, 0, -0.18, 0, '#5b646e', { cast: false });
    k.addBox(g, 0.42, 0.36, 0.36, 0, -0.48, 0, '#c95a45');
    k.root.add(g); cars.push(g);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < cars.length; i++) {
      const u = (t * 0.05 + i / cars.length) % 1;
      cars[i].position.set(-0.3 + 4.4 * u, 4.4 - 2.4 * u, -3.5 + 4.6 * u);
    }
  });
  // station building with clock tower
  k.addBox(k.root, 3.2, 0.2, 2.3, 0.2, 0.12, -0.4, '#9a734e');
  addGableHouse(k, 0.2, 0.22, -0.4, 2.6, 1.55, 1.8, '#a87b4f', '#eef5fa', 0);
  k.addBox(k.root, 0.95, 2.3, 0.95, 1.35, 1.18, -0.95, '#c8a878');
  k.addCyl(k.root, 0.28, 0.28, 0.08, 10, 1.35, 2.05, -0.46, '#f6f2e6', { rx: Math.PI / 2 });
  k.addCyl(k.root, 0.2, 0.2, 0.09, 10, 1.35, 2.05, -0.41, '#d8a646', { rx: Math.PI / 2 });
  k.addCyl(k.root, 0.06, 0.7, 0.75, 4, 1.35, 2.72, -0.95, '#6b7480', { ry: Math.PI / 4 });
  addGableHouse(k, -3.55, 0.1, -2.4, 1.25, 1.0, 1.05, '#a87b4f', '#eef5fa', 0.3);
  addGableHouse(k, 3.8, 0.1, -1.9, 1.15, 0.9, 1.0, '#a87b4f', '#eef5fa', -0.3);
  // railway oval + animated train
  const rail: THREE.Vector3[] = [];
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    rail.push(new THREE.Vector3(-0.3 + Math.cos(a) * 4.2, 0.12, 0.2 + Math.sin(a) * 3.1));
  }
  for (let i = 0; i < rail.length; i++) {
    const p = rail[i], q = rail[(i + 1) % rail.length];
    k.addRod(k.root, p.x, p.y, p.z, q.x, q.y, q.z, 0.035, '#6b543e', false);
    if (i % 2 === 0) k.addBox(k.root, 0.62, 0.05, 0.1, p.x, p.y - 0.05, p.z, '#8a6238', { ry: Math.atan2(q.x - p.x, q.z - p.z), cast: false });
  }
  const train = new THREE.Group();
  k.root.add(train);
  k.addBox(train, 0.48, 0.44, 1.0, 0, 0.34, 0, '#3f5d4b');
  k.addBox(train, 0.52, 0.14, 0.45, 0, 0.63, -0.2, '#2f3a34');
  k.addBox(train, 0.44, 0.4, 0.85, 0, 0.3, 1.0, '#a84336');
  k.addBox(train, 0.44, 0.4, 0.85, 0, 0.3, 1.95, '#c99a48');
  k.ticks.push(({ t }) => {
    const u = (t * 0.04) % 1;
    const i = Math.floor(u * rail.length) % rail.length;
    const p = rail[i], q = rail[(i + 1) % rail.length];
    train.position.set(p.x, p.y, p.z);
    train.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
  });
  // frozen pond, snowmen, snowy pines, icicles
  F.addPool(k, 2.8, 0.04, 2.7, 1.35, 0.9, '#a8d9e6', '#dfe9ee');
  for (const [x, z, s] of [[-3.9, 3.6, 0.9], [-4.7, 2.1, 0.85], [-2.9, -4.6, 0.75], [4.5, -4.2, 0.85], [4.8, 0.4, 0.9], [-4.9, -0.6, 0.8]] as Array<[number, number, number]>) addPine(k, x, 0.05, z, s, true);
  for (const [x, z] of [[-1.6, 3.4], [0.6, 4.2]] as Array<[number, number]>) {
    k.addCyl(k.root, 0.14, 0.18, 0.32, 7, x, 0.18, z, '#f3f8fa');
    k.addCyl(k.root, 0.11, 0.11, 0.25, 7, x, 0.46, z, '#f3f8fa');
    k.addBox(k.root, 0.05, 0.05, 0.2, x + 0.15, 0.46, z, '#8a6238', { cast: false });
    k.addBox(k.root, 0.06, 0.06, 0.06, x, 0.63, z, '#d94b3d');
  }
  for (const [x, z] of [[-4.6, 5.1], [-1.2, 5.5], [2.0, 5.5], [4.8, 4.8]] as Array<[number, number]>) {
    k.addCyl(k.root, 0.04, 0.1, 0.42, 5, x, -0.35, z, '#d8eef6', { cast: false });
  }

}

export function SnowyRailwayStation({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SnowyRailwayStationProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6ebf2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SnowyRailwayStation diorama" />;
}

export default SnowyRailwayStation;
