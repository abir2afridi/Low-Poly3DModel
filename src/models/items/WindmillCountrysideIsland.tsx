import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface WindmillCountrysideIslandProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#88b355', soil: '#a78055', rock: '#7e756b', waterfalls: [[1.6, 5.6, 0.8, 2.3]] });
  // stream + stone arch bridge + waterwheel
  F.addPool(k, 0.4, 0.05, 1.6, 2.1, 2.6, '#4ab7c7', '#b99f72');
  const bridge = new THREE.Group();
  bridge.position.set(0.0, 0.1, 1.2);
  bridge.rotation.y = 0.15;
  k.root.add(bridge);
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; k.addBox(bridge, 0.34, 0.22, 1.2, Math.cos(a) * 1.05, Math.sin(a) * 0.65, 0, i % 2 ? '#9ca09b' : '#8b8f8a', { rz: a - Math.PI / 2 }); }
  k.addBox(bridge, 2.5, 0.12, 1.25, 0, 0.82, 0, '#b0b3ad');
  const wheel = new THREE.Group(); wheel.position.set(-1.1, 0.5, 2.3); wheel.rotation.y = 0.4; k.root.add(wheel);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(wheel, 0.55, 0.06, 0.1, 0, Math.cos(a) * 0.55, Math.sin(a) * 0.55, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 5, 11), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.8; });
  // 3 wind turbines on back hill
  k.addCyl(k.root, 3.2, 3.8, 0.75, 8, -1.4, 0.4, -3.3, '#8db458', { rough: 0.94 });
  for (const [x, z, h] of [[-2.8, -3.4, 2.8], [-1.1, -3.8, 3.3], [0.5, -3.5, 2.7]] as Array<[number, number, number]>) {
    const g = new THREE.Group(); g.position.set(x, 0.75, z); k.root.add(g);
    k.addCyl(g, 0.05, 0.13, h, 7, 0, h / 2, 0, '#f0f2f0');
    const rotor = new THREE.Group(); rotor.position.set(0, h, 0.14); g.add(rotor);
    for (let i = 0; i < 3; i++) { const b = new THREE.Group(); b.rotation.z = (i / 3) * Math.PI * 2; rotor.add(b); k.addBox(b, 0.1, 1.05, 0.04, 0, 0.55, 0, '#f6f8f6', { cast: false }); }
    k.ticks.push(({ t }) => { rotor.rotation.z = t * 0.8; });
  }
  // cottages + fenced sheep pasture
  addGableHouse(k, -3.4, 0.08, 0.9, 1.5, 1.05, 1.25, '#e4d5b8', '#7c6a52', 0.25);
  addGableHouse(k, 1.85, 0.1, -1.35, 1.35, 1.0, 1.15, '#d9c39b', '#967144', -0.25);
  addGableHouse(k, 3.7, 0.08, -2.3, 1.2, 0.9, 1.0, '#c99a68', '#7b6448', 0.3);
  F.addFence(k, 2.0, 1.0, 4.5, 1.0); F.addFence(k, 2.0, 3.0, 4.5, 3.0);
  F.addFence(k, 2.0, 1.0, 2.0, 3.0); F.addFence(k, 4.5, 1.0, 4.5, 3.0);
  for (const [x, z] of [[2.6, 1.8], [3.4, 2.2], [4.0, 1.5]] as Array<[number, number]>) addPuff(k, x, 0.26, z, 0.17, '#f4f0e6', x + z, 0.85);
  // crop terraces & market stall
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) k.addCyl(k.root, 0.02, 0.03, 0.3, 4, -4.6 + c * 0.28, 0.18, -1.3 + r * 0.35, '#d9b555', { cast: false });
  F.addMarketStall(k, 3.2, 0.06, 2.7, '#d8a646', -0.3);
  F.addBoat(k, 0.8, 0.1, 3.1, 0.6, '#a57442', 0.85);
  for (const [x, z, s] of [[-4.8, -2.8, 0.9], [4.7, -3.8, 0.85], [-4.9, 3.5, 0.8]] as Array<[number, number, number]>) addPine(k, x, 0.05, z, s, false, 1);
  for (const [x, z, s] of [[-4.6, 2.4, 0.4], [4.6, 0.0, 0.42]] as Array<[number, number, number]>) addPuff(k, x, 0.5, z, s, '#5e9c4a', x + z, 0.85);

}

export function WindmillCountrysideIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: WindmillCountrysideIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6ecec' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly WindmillCountrysideIsland diorama" />;
}

export default WindmillCountrysideIsland;
