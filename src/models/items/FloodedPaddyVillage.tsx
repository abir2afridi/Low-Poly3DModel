import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface FloodedPaddyVillageProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addWaterSlab(k, { water: '#43aeb9', waterDeep: '#65cad0', soil: '#8d7054' });
  for (const [x, z, r] of [[-2.8, -2.2, 2.0], [2.4, -2.4, 1.9], [-1.4, 1.8, 1.4], [3.6, 1.6, 1.5]] as Array<[number, number, number]>) {
    addIslandPatch(k, x, 0.06, z, r, r * 0.75, '#86ac58', '#8c7458', 0.32);
  }
  for (const [x, z, s] of [[-3.4, -2.4, 1.05], [-2.1, -2.5, 0.9], [2.4, -2.6, 1.0], [3.5, 1.4, 0.85]]) {
    k.addBox(k.root, 1.1 * s, 0.55 * s, 0.85 * s, x, 0.65 * s, z, '#c0a57a');
    k.addCyl(k.root, 0.03, 0.76 * s, 0.34 * s, 4, x, 1.1 * s, z, '#6d5d48', { ry: Math.PI / 4 });
  }
  for (const [x, z] of [[-3.2, -0.6], [-2.2, -0.6], [2.4, -0.8], [3.4, -0.8]]) k.addCyl(k.root, 0.05, 0.06, 0.7, 6, x, 0.4, z, '#7c5634');
  k.addBox(k.root, 2.4, 0.07, 0.55, -2.7, 0.76, -0.6, '#7c5634');
  k.addBox(k.root, 2.4, 0.07, 0.55, 2.9, 0.76, -0.8, '#7c5634');
  addArchBridge(k, -0.4, 0.35, -0.2, 1.4, 0.35, 0.6, 0.5, '#a87c50', 0.22);
  for (const [x, z] of [[-4.6, -3.6], [4.6, -3.4], [-4.6, 1.4], [4.6, 3.2]]) addPalm(k, x, 0.08, z, 0.9);
  for (const [x, z, ry] of [[-1.6, 2.8, 0.3], [0.8, 3.4, -0.3], [3.0, 3.6, 0.4]] as Array<[number, number, number]>) F.addBoat(k, x, 0.1, z, ry, '#a57442', 0.95);
}

export function FloodedPaddyVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: FloodedPaddyVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly FloodedPaddyVillage diorama" />;
}

export default FloodedPaddyVillage;
