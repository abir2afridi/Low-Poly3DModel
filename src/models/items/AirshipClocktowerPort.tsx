import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface AirshipClocktowerPortProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#9a917e', soil: '#8a6a4e', deep: '#4c413b' });
  for (const [x, y, z, s] of [[-5.0, -1.6, 3.2, 0.9], [5.0, -1.7, 3.0, 0.85]] as Array<[number,number,number,number]>) F.addCloud(k, x, y, z, s);
  k.addCyl(k.root, 0.8, 1.1, 3.8, 9, 1.8, 1.9, -1.8, '#a97748');
  k.addCyl(k.root, 0.85, 0.85, 0.16, 10, 1.8, 3.85, -0.85, '#f0e2c4', { rx: Math.PI / 2 });
  k.addCyl(k.root, 0.2, 0.7, 0.75, 6, 1.8, 4.45, -1.8, '#5e5148', { ry: Math.PI / 4 });
  addGableHouse(k, -2.4, 0.08, -1.4, 1.8, 1.25, 1.3, '#9c6b3f', '#5e5148', 0.2);
  F.addRopeBridge(k, -1.3, 1.4, -1.4, 1.1, 2.5, -1.7, 0.55, '#6b625a');
  const bal = new THREE.Group(); bal.position.set(-2.8, 3.3, 0.8); k.root.add(bal);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 7), k.mat('#e3d5b8', 0.75)); b.scale.set(1.8, 0.85, 0.85); bal.add(b);
  k.addBox(bal, 0.5, 0.2, 0.35, 0, -0.75, 0, '#8a5a34');
  k.ticks.push(({ t }) => { bal.position.y = 3.3 + Math.sin(t * 0.7) * 0.15; });
  F.addPool(k, 0.0, 0.05, 2.0, 2.0, 1.3, '#46b5c2', '#8a8376');

}

export function AirshipClocktowerPort({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: AirshipClocktowerPortProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8e6de' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly AirshipClocktowerPort diorama" />;
}

export default AirshipClocktowerPort;
