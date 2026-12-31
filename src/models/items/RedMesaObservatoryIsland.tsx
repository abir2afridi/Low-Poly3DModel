import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface RedMesaObservatoryIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#c77d50', soil: '#a9613f', rock: '#915a44', waterfalls: [[-2.6, 4.2, 0.45, 2.0]] });
  k.addCyl(k.root, 2.0, 2.6, 1.9, 7, 0.2, 1.0, -1.7, '#c9784d', { rough: 0.94 });
  k.addCyl(k.root, 1.55, 1.85, 0.35, 7, 0.2, 2.1, -1.7, '#db9566', { rough: 0.94 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#e2dfd6', 0.7));
  dome.position.set(0.2, 2.18, -1.7); k.root.add(dome);
  k.addBox(k.root, 0.14, 0.5, 0.5, 0.2, 2.85, -1.35, '#4c5358', { rx: -0.5 });
  k.addGlow(0.2, 2.7, -1.3, 0.5, 0.3, '#8fd8f0');
  F.addWindmill(k, -3.3, 0.08, -1.8, 1.75, '#e9dcc0', '#a06c4c', 0.4);
  k.addBox(k.root, 1.2, 0.55, 0.7, 3.2, 0.4, 1.2, '#d8b44a', { ry: 0.3 });
  k.addBox(k.root, 0.65, 0.4, 0.65, 2.6, 0.32, 1.35, '#e6e2d8', { ry: 0.3 });
  for (const [x, z] of [[-3.6, 2.2], [4.0, -1.6], [2.8, -3.4]]) addCactus(k, x, 0.08, z, 0.8);
  addAnimal(k, 1.2, 0.08, 2.8, 'camel', 0.6, 0.5);
  for (const [x, y, z, s] of [[-2.6, 4.2, -2.0, 0.3], [3.2, 3.6, -2.4, 0.25]] as Array<[number, number, number, number]>) addPuff(k, x, y, z, s, '#f2e6d6', x + 9, 0.7);
}

export function RedMesaObservatoryIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: RedMesaObservatoryIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly RedMesaObservatoryIsland diorama" />;
}

export default RedMesaObservatoryIsland;
