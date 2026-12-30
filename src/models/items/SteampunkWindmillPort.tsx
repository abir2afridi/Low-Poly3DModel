import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SteampunkWindmillPortProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#a58c72', soil: '#8a6650', rock: '#65554c', deep: '#493e3a', waterfalls: [[-3.5, 3.5, 0.65, 2.2]] });
  F.addWindmill(k, -1.4, 0.08, -1.8, 3.1, '#d9c6a0', '#8a6238', 0.2);
  k.addCyl(k.root, 0.8, 1.0, 2.4, 9, 1.9, 1.2, -1.6, '#9c6b3f');
  k.addCyl(k.root, 0.55, 0.62, 0.5, 9, 1.9, 2.6, -1.6, '#5e5148');
  k.addCyl(k.root, 0.1, 0.65, 0.7, 6, 1.9, 3.1, -1.6, '#c98a4a', { ry: Math.PI / 4 });
  addGableHouse(k, 3.2, 0.08, 0.8, 1.3, 1.0, 1.1, '#9c6b3f', '#5e5148', -0.3);
  const bal = new THREE.Group(); bal.position.set(-2.7, 3.4, 0.8); k.root.add(bal);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 7), k.mat('#e3d5b8', 0.75)); b.scale.set(1.6, 0.85, 0.85); bal.add(b);
  k.addBox(bal, 0.45, 0.2, 0.35, 0, -0.7, 0, '#8a5a34');
  k.ticks.push(({ t }) => { bal.position.y = 3.4 + Math.sin(t * 0.7) * 0.15; });
  F.addRopeBridge(k, -0.5, 2.0, -1.7, 1.3, 2.4, -1.6, 0.55, '#6b625a');
  for (const [x, z] of [[-3.4, 2.6], [2.8, 2.8]] as Array<[number,number]>) F.addBarrelCrate(k, x, 0.06, z, true);
  F.addPool(k, 0.0, 0.05, 1.8, 1.7, 1.1, '#46b5c2', '#8a8376');

}

export function SteampunkWindmillPort({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SteampunkWindmillPortProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#eee5da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SteampunkWindmillPort diorama" />;
}

export default SteampunkWindmillPort;
