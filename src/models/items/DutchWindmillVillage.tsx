import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface DutchWindmillVillageProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#89b453', soil: '#a48055', rock: '#7e756a', waterfalls: [[-2.4, 5.6, 0.8, 2.3], [0.7, 5.6, 0.8, 2.3]] });
  // canal + stone arch bridge + waterwheel
  F.addPool(k, -0.2, 0.05, 1.6, 3.2, 2.6, '#4db8c7', '#a99b78');
  const bridge = new THREE.Group(); bridge.position.set(-0.3, 0.08, 1.0); bridge.rotation.y = 0.1; k.root.add(bridge);
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; k.addBox(bridge, 0.32, 0.22, 1.25, Math.cos(a) * 1.1, Math.sin(a) * 0.65, 0, i % 2 ? '#a2a69e' : '#8f948c', { rz: a - Math.PI / 2 }); }
  k.addBox(bridge, 2.6, 0.12, 1.3, 0, 0.84, 0, '#b4b7af');
  const wheel = new THREE.Group(); wheel.position.set(-1.7, 0.55, 1.9); wheel.rotation.y = 0.4; k.root.add(wheel);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.addBox(wheel, 0.6, 0.06, 0.1, 0, Math.cos(a) * 0.62, Math.sin(a) * 0.62, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 5, 12), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.75; });
  // 3 Dutch windmills
  F.addWindmill(k, -3.7, 0.08, -2.6, 2.0, '#e8dcc0', '#a27a52', 0.3);
  F.addWindmill(k, -0.3, 0.08, -3.3, 2.3, '#e8dcc0', '#a27a52', -0.2);
  F.addWindmill(k, 3.3, 0.08, -2.6, 2.0, '#e8dcc0', '#a27a52', 0.25);
  // cottages, market stalls, sheep pen, crops
  addGableHouse(k, -3.4, 0.08, 0.7, 1.45, 1.05, 1.2, '#e4d5b6', '#8a5f37', 0.2);
  addGableHouse(k, 1.8, 0.08, -1.3, 1.5, 1.1, 1.25, '#e4d5b6', '#7a6a58', -0.2);
  addGableHouse(k, 0.9, 0.08, -2.4, 1.2, 0.9, 1.0, '#d5b582', '#8a5f37', 0.3);
  F.addMarketStall(k, 2.0, 0.06, 1.5, '#efe3c8', -0.3);
  F.addMarketStall(k, 3.1, 0.06, 2.1, '#d8a646', 0.2);
  F.addFence(k, 3.4, -0.2, 5.0, -0.2); F.addFence(k, 3.4, 0.9, 5.0, 0.9);
  F.addFence(k, 3.4, -0.2, 3.4, 0.9); F.addFence(k, 5.0, -0.2, 5.0, 0.9);
  for (const [x, z] of [[3.8, 0.3], [4.5, 0.5]] as Array<[number, number]>) addPuff(k, x, 0.26, z, 0.16, '#f4f0e6', x + z, 0.85);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) k.addCyl(k.root, 0.03, 0.04, 0.22, 4, -4.4 + c * 0.25, 0.14, 2.4 + r * 0.32, r % 2 ? '#e06a4a' : '#5a9c44', { cast: false });
  F.addBoat(k, 2.2, 0.1, 3.7, 0.7, '#a57442', 1.0);
  for (const [x, z, r] of [[-3.8, 4.8, 0.5], [2.3, 4.8, 0.5]] as Array<[number, number, number]>) {
    const gear = new THREE.Group(); gear.position.set(x, -1.0, z); gear.rotation.y = Math.PI / 2; k.root.add(gear);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(gear, r * 1.1, 0.06, 0.12, 0, Math.cos(a) * r, Math.sin(a) * r, '#8a6c46', { rz: -a }); }
    gear.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 5, 11), k.mat('#b5834e')));
    k.ticks.push(({ t }) => { gear.rotation.x = t * 0.6; });
  }
  for (const [x, z, s] of [[-5.1, -0.4, 0.75], [4.8, -3.4, 0.8], [-4.9, 3.8, 0.7]] as Array<[number, number, number]>) addPine(k, x, 0.05, z, s, false, 1);
  for (const [x, z, s] of [[4.7, 1.4, 0.42], [-4.5, 1.8, 0.4]] as Array<[number, number, number]>) addPuff(k, x, 0.55, z, s, '#5e9c4a', x + z, 0.85);

}

export function DutchWindmillVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: DutchWindmillVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e9edf1' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly DutchWindmillVillage diorama" />;
}

export default DutchWindmillVillage;
