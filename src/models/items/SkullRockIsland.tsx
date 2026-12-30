import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SkullRockIslandProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#cfa87c', soil: '#a88258', rock: '#7f756a', waterfalls: [[-3.8, 3.4, 0.7, 2.2], [3.8, 3.4, 0.7, 2.2]] });
  F.addPool(k, 0, 0.05, 2.0, 3.6, 2.6, '#48b9c4', '#b99e72');
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), k.mat('#d9ceba', 0.92));
  skull.position.set(-0.6, 2.6, -2.4); skull.scale.set(1.1, 1.05, 0.9); skull.castShadow = true; k.root.add(skull);
  for (const sx of [-0.75, 0.75]) k.addCyl(k.root, 0.46, 0.46, 0.35, 8, -0.6 + sx, 2.5, -0.75, '#2e2925', { rx: Math.PI / 2 });
  k.addCyl(k.root, 0.22, 0.3, 0.25, 3, -0.6, 1.75, -0.75, '#2e2925', { rx: Math.PI / 2, rz: Math.PI });
  k.addBox(k.root, 1.6, 0.7, 1.1, -0.6, 1.1, -1.8, '#cfc4ae');
  addGableHouse(k, -3.3, 0.1, -0.6, 1.25, 1.0, 1.1, '#a97748', '#c99754', 0.25);
  addGableHouse(k, 3.1, 0.1, -1.0, 1.3, 1.0, 1.1, '#a97748', '#c99754', -0.25);
  F.addRopeBridge(k, -2.5, 1.0, -0.4, -1.1, 1.6, -1.4, 0.6);
  F.addCampfire(k, -2.2, 0.06, 2.6, 0.8);
  F.addBoat(k, 1.5, 0.1, 1.6, -0.4, '#a57442', 1.0);
  F.addPool(k, 2.6, 0.05, 2.4, 1.0, 0.7, '#e8b53e', '#8a5a34');
  for (const [x, z, s] of [[-4.4, -2.0, 0.85], [-3.8, 2.4, 0.8], [3.6, -3.0, 0.85], [4.2, 0.5, 0.8]] as Array<[number,number,number]>) addPalm(k, x, 0.06, z, s, 0.08);

}

export function SkullRockIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SkullRockIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e7e2d9' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SkullRockIsland diorama" />;
}

export default SkullRockIsland;
