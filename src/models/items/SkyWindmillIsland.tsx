import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SkyWindmillIslandProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#88ae58', soil: '#9e7b54', rock: '#7a7168', waterfalls: [[-2.4, 5.6, 0.7, 2.3], [2.4, 5.6, 0.7, 2.3]] });
  for (const [x, y, z, s] of [[-4.7, -2.1, 3.4, 1.0], [4.8, -2.3, 3.0, 0.95], [-4.9, -1.8, -0.8, 0.8]] as Array<[number,number,number,number]>) F.addCloud(k, x, y, z, s);
  F.addWindmill(k, -0.2, 0.08, -1.8, 3.4, '#e8dcc0', '#a27a52', 0.2);
  addGableHouse(k, 2.8, 0.08, -0.8, 1.4, 1.05, 1.15, '#b58250', '#8a5f37', -0.3);
  F.addPool(k, -0.5, 0.05, 1.9, 1.8, 1.2, '#4db8c7', '#a5aa96');
  for (const [x, z] of [[-3.0, -2.2], [1.8, -2.8]] as Array<[number,number]>) {
    for (let i = 0; i < 4; i++) k.addRod(k.root, x + i * 0.12, 0.06, z, x + 0.4, 2.2 + i * 0.15, z + 0.2, 0.015, '#6b625a', false);
    k.addRock(k.root, 0.12, x + 0.4, -0.5, z + 0.2, '#9c9488');
  }
  const bal = new THREE.Group(); bal.position.set(3.2, 3.6, 1.2); k.root.add(bal);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 7), k.mat('#d96a48', 0.75)); b.scale.set(1.4, 0.9, 0.9); bal.add(b);
  k.addBox(bal, 0.35, 0.2, 0.35, 0, -0.7, 0, '#8a5f37');
  k.ticks.push(({ t }) => { bal.position.x = 3.2 + Math.sin(t * 0.4) * 0.4; });
  F.addBoat(k, 1.0, 0.1, 3.0, 0.5, '#a57442', 0.85);
  for (const [x, z, s] of [[-4.7, 0.4, 0.8], [4.6, -3.2, 0.85]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 1);

}

export function SkyWindmillIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SkyWindmillIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e7ebf2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SkyWindmillIsland diorama" />;
}

export default SkyWindmillIsland;
