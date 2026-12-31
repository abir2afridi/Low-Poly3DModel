import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface MangroveFishingHamletProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addWaterSlab(k, { water: '#379da9', waterDeep: '#5dc2c9', soil: '#947554' });
  addIslandPatch(k, -2.6, 0.06, -2.0, 2.5, 1.8, '#83a75a', '#967a5b', 0.42);
  addIslandPatch(k, 2.6, 0.06, -2.6, 1.9, 1.4, '#83a75a', '#967a5b', 0.42);
  for (const [x, z, s] of [[-3.5, -2.2, 1.0], [-1.8, -2.5, 0.9], [2.6, -2.7, 0.95]]) {
    k.addBox(k.root, 1.1 * s, 0.55 * s, 0.85 * s, x, 0.7 * s, z, '#b0956d');
    k.addCyl(k.root, 0.03, 0.78 * s, 0.36 * s, 4, x, 1.15 * s, z, '#6b5a48', { ry: Math.PI / 4 });
  }
  for (const [x, z] of [[-4.6, -3.4], [-3.2, -4.2], [-1.5, -4.0], [3.9, -3.6], [4.7, -1.6], [0.4, -4.4]]) addTree(k, x, 0.08, z, 'green', 0.95);
  for (const x of [-3.4, -2.3]) k.addCyl(k.root, 0.05, 0.07, 0.85, 6, x, 0.45, -0.7, '#7c5634');
  k.addBox(k.root, 2.2, 0.07, 0.55, -2.85, 0.9, -0.7, '#7c5634');
  addArchBridge(k, -0.4, 0.4, -1.4, 1.8, 0.4, -1.8, 0.5, '#a87c50', 0.22);
  for (const [x, z, ry] of [[-2.6, 1.4, 0.3], [1.0, 0.8, -0.4], [2.8, 2.4, 0.5], [-0.6, 3.6, -0.2]] as Array<[number, number, number]>) F.addBoat(k, x, 0.1, z, ry, '#9a6c40', 0.95);
  S.addCrowd(k, 8, -0.5, 3.0);
}

export function MangroveFishingHamlet({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MangroveFishingHamletProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MangroveFishingHamlet diorama" />;
}

export default MangroveFishingHamlet;
