import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface WillowSwampTreehouseProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#7ba652', soil: '#8a7350', rock: '#6d685d', deep: '#514c45', waterfalls: [[-2.4, 5.6, 0.7, 2.2], [2.2, 5.6, 0.7, 2.2]] });
  // huge gnarled tree in center-back
  k.addCyl(k.root, 0.75, 1.4, 3.0, 8, 0.1, 1.5, -1.6, '#6e4c30', { rough: 0.94 });
  for (const ang of [0.2, 1.2, 2.3, 3.4, 4.5, 5.4]) {
    k.addRod(k.root, 0.1 + Math.cos(ang) * 0.4, 1.1, -1.6 + Math.sin(ang) * 0.4, 0.1 + Math.cos(ang) * 1.9, 0.1, -1.6 + Math.sin(ang) * 1.7, 0.24, '#6e4c30');
  }
  k.addRod(k.root, 0.1, 3.0, -1.6, -2.2, 3.4, -2.0, 0.22, '#6e4c30');
  k.addRod(k.root, 0.1, 3.0, -1.6, 2.4, 3.2, -1.8, 0.22, '#6e4c30');
  for (const [x, y, z, r] of [[0.1, 4.5, -1.6, 1.7], [-1.4, 4.2, -1.2, 1.1], [1.7, 4.1, -1.3, 1.1], [0.2, 5.2, -2.3, 1.2], [-0.9, 4.7, -2.6, 0.95]] as Array<[number, number, number, number]>) addPuff(k, x, y, z, r, '#6f9f4c', x + z, 0.7);
  // hanging moss strands
  for (let i = 0; i < 12; i++) { const a = i * 1.9; const x = 0.1 + Math.cos(a) * 1.6; const z = -1.6 + Math.sin(a) * 1.3; k.addRod(k.root, x, 4.1, z, x, 3.2 - (i % 3) * 0.2, z, 0.012, '#7fa66a', false); }
  // two treehouses + rope bridge to watchtower
  addGableHouse(k, -3.1, 1.4, -1.5, 1.5, 1.1, 1.2, '#a97748', '#8a5f37', 0.2);
  addGableHouse(k, 1.4, 2.6, -1.5, 1.1, 0.9, 1.0, '#b58250', '#9c6b3f', -0.2);
  F.addRopeBridge(k, 2.1, 2.7, -1.5, 3.6, 2.2, 0.2, 0.6);
  const tw = new THREE.Group(); tw.position.set(3.8, 0.06, 0.6); k.root.add(tw);
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.4, 0.4]) k.addBox(tw, 0.07, 2.2, 0.07, sx, 1.1, sz, '#8a5f37');
  k.addBox(tw, 1.1, 0.1, 1.1, 0, 2.2, 0, '#a57442');
  k.addBox(tw, 0.05, 0.05, 0.6, 0.35, 1.85, 0.4, '#5e5752');
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 6, 10), k.mat('#303338', 0.9));
  tire.position.set(0.35, 1.15, 0.4); tw.add(tire);
  // swamp pond with lily pads & rowboats
  F.addPool(k, 0.2, 0.05, 2.1, 4.2, 2.7, '#5da99b', '#8c9a72');
  for (const [x, z] of [[-1.5, 1.5], [-0.2, 2.4], [1.4, 1.6], [2.6, 2.8]] as Array<[number, number]>) {
    k.addCyl(k.root, 0.22, 0.22, 0.03, 7, x, 0.1, z, '#5da05a', { cast: false });
    k.addCyl(k.root, 0.08, 0.08, 0.06, 6, x, 0.14, z, '#e8a6b8', { cast: false });
  }
  F.addBoat(k, -2.4, 0.1, 2.6, 0.4, '#a57442', 0.9);
  F.addBoat(k, 0.9, 0.1, 3.0, -0.5, '#9c6b3f', 0.85);
  F.addBoat(k, 1.5, 0.1, -0.2, 0.2, '#a57442', 0.8);
  // willow trees + pier + waterwheel + campfire + lanterns
  const willow = (x: number, z: number, s: number) => {
    k.addRod(k.root, x, 0.06, z, x + 0.1, 1.4 * s, z, 0.09 * s, '#6e4c30');
    addPuff(k, x + 0.1, 1.6 * s, z, 0.55 * s, '#7aa854', x + z, 0.8);
    for (let i = 0; i < 6; i++) { const a = i * 1.05; k.addRod(k.root, x + 0.1 + Math.cos(a) * 0.4 * s, 1.5 * s, z + Math.sin(a) * 0.4 * s, x + 0.1 + Math.cos(a) * 0.55 * s, 0.5 * s, z + Math.sin(a) * 0.55 * s, 0.015, '#7aa854', false); }
  };
  willow(-4.5, 0.2, 1.0); willow(4.6, 3.2, 0.95);
  const wheel = new THREE.Group(); wheel.position.set(-2.9, 0.5, 1.0); wheel.rotation.y = 0.5; k.root.add(wheel);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(wheel, 0.5, 0.06, 0.1, 0, Math.cos(a) * 0.5, Math.sin(a) * 0.5, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 5, 10), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.7; });
  for (let i = 0; i < 6; i++) k.addBox(k.root, 0.2, 0.06, 0.95, -2.6 + i * 0.22, 0.22, 1.5, i % 2 ? '#b5834e' : '#a57442');
  F.addCampfire(k, -3.6, 0.06, 2.9, 0.8);
  F.addBarrelCrate(k, -3.0, 0.06, 2.2, true);
  for (const [x, y, z] of [[-2.1, 2.6, -1.0], [0.4, 2.8, -1.0], [1.6, 3.5, -1.4]] as Array<[number, number, number]>) F.addLantern(k, k.root, x, y, z, 1.0);

}

export function WillowSwampTreehouse({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: WillowSwampTreehouseProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e5e8e0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly WillowSwampTreehouse diorama" />;
}

export default WillowSwampTreehouse;
