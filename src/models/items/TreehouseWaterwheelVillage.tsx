import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface TreehouseWaterwheelVillageProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#83ad54', soil: '#967452', deep: '#554d45' });
  k.addCyl(k.root, 0.68, 1.4, 3.4, 8, -0.2, 1.7, -1.6, '#6e4c30', { rough: 0.94 });
  for (const ang of [0.3, 1.4, 2.5, 3.6, 4.7, 5.6]) k.addRod(k.root, -0.2 + Math.cos(ang) * 0.45, 1.1, -1.6 + Math.sin(ang) * 0.45, -0.2 + Math.cos(ang) * 1.9, 0.1, -1.6 + Math.sin(ang) * 1.7, 0.22, '#6e4c30');
  k.addRod(k.root, -0.2, 3.4, -1.6, -2.2, 3.7, -1.8, 0.2, '#6e4c30');
  k.addRod(k.root, -0.2, 3.4, -1.6, 2.0, 3.4, -1.6, 0.2, '#6e4c30');
  for (const [x, y, z, r] of [[-0.2, 4.8, -1.6, 1.8], [-1.7, 4.4, -1.2, 1.1], [1.5, 4.4, -1.3, 1.1]] as Array<[number,number,number,number]>) addPuff(k, x, y, z, r, '#67a04a', x + z, 0.82);
  addGableHouse(k, -2.7, 1.5, -1.6, 1.3, 1.0, 1.1, '#a97748', '#8a5f37', 0.2);
  addGableHouse(k, 0.1, 2.9, -1.6, 1.2, 0.95, 1.0, '#b58250', '#9c6b3f', 0);
  const wheel = new THREE.Group(); wheel.position.set(-3.3, 0.65, 0.7); wheel.rotation.y = 0.5; k.root.add(wheel);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(wheel, 0.55, 0.06, 0.1, 0, Math.cos(a) * 0.65, Math.sin(a) * 0.65, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.05, 5, 11), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.75; });
  F.addPool(k, 0.4, 0.05, 2.2, 2.4, 1.6, '#52b9c4', '#a3aa96');
  F.addCampfire(k, 2.6, 0.06, 2.4, 0.75);

}

export function TreehouseWaterwheelVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TreehouseWaterwheelVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ebe3' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TreehouseWaterwheelVillage diorama" />;
}

export default TreehouseWaterwheelVillage;
