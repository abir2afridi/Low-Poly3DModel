import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface TerracottaArmyPitProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#bda071', soil: '#a47c52', rock: '#866b53' });
  // excavation pit walls & floor
  k.addBox(k.root, 6.0, 0.12, 3.6, 0, 0.02, 0.9, '#967553');
  for (const s of [-1, 1]) {
    k.addBox(k.root, 6.2, 0.5, 0.22, 0, 0.28, 0.9 + s * 1.8, '#a88159');
    k.addBox(k.root, 0.22, 0.5, 3.6, s * 3.0, 0.28, 0.9, '#a88159');
  }
  // earthen divider walls + wooden shelter
  for (const x of [-1.8, 0.0, 1.8]) k.addBox(k.root, 0.24, 0.38, 3.3, x, 0.22, 0.9, '#b38b61');
  for (const x of [-2.55, -0.9, 0.9, 2.55]) {
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        const zx = -0.35 + col * 0.55, zz = -0.15 + row * 0.62;
        k.addBox(k.root, 0.1, 0.22, 0.08, x + zx * 0.2, 0.18, zz, '#c49b6c');
        k.addRock(k.root, 0.055, x + zx * 0.2, 0.34, zz, '#c9a174', 0.9, 1.1, 0.9, row);
      }
    }
  }
  for (const x of [-2.4, 1.5]) {
    for (const px of [-0.6, 0.6]) k.addBox(k.root, 0.06, 0.8, 0.06, x + px, 0.55, 0.8, '#8a623c');
    k.addBox(k.root, 1.4, 0.06, 1.1, x, 0.96, 0.8, '#b48b5c');
  }
  for (const [x, z] of [[-2.9, 2.6], [2.9, 2.6]]) F.addStairRun(k, x, 0.55, 2.65, x * 0.75, 0.08, 1.9, 6, 0.6, '#a88159');
  // gatehouse courtyard at back
  k.addBox(k.root, 6.8, 0.16, 2.0, 0, 0.13, -3.3, '#d3c2a2');
  addGableHouse(k, -2.0, 0.2, -3.6, 1.6, 0.8, 1.2, '#d8c7a8', '#3c4144', 0.08);
  addGableHouse(k, 2.0, 0.2, -3.6, 1.6, 0.8, 1.2, '#d8c7a8', '#3c4144', -0.08);
  k.addBox(k.root, 1.5, 1.05, 0.8, 0, 0.72, -3.9, '#b84935');
  k.addCyl(k.root, 0.04, 1.05, 0.42, 4, 0, 1.45, -3.9, '#3c4144', { ry: Math.PI / 4 });
  for (const x of [-0.8, 0.8]) k.addCyl(k.root, 0.22, 0.22, 0.12, 8, x, 0.32, -2.7, '#a63c2d', { rx: Math.PI / 2 });
  for (const [x, z] of [[-1.4, -2.6], [-0.4, -2.6], [0.6, -2.6]]) addAnimal(k, x, 0.22, z, 'horse', 0.62, 0.2);
  // willow pond & bamboo
  F.addPool(k, 3.9, 0.08, -2.2, 1.1, 1.2, '#4ab6c2', '#a8a08c');
  addArchBridge(k, 3.1, 0.16, -1.5, 4.6, 0.16, -2.9, 0.5, '#a8a08c', 0.3);
  addTree(k, 4.6, 0.08, -3.5, 'willow', 0.9);
  addTree(k, -4.5, 0.08, -2.4, 'willow', 0.85);
  addTree(k, -4.4, 0.08, 1.5, 'cherry', 0.65);
  for (const [x, z] of [[4.7, 2.0], [4.4, 3.4], [5.0, 0.6]]) addTree(k, x, 0.08, z, 'bamboo', 0.85);
  F.addLantern(k, k.root, -2.7, 0.5, -2.7, 0.8);
  F.addLantern(k, k.root, 2.7, 0.5, -2.7, 0.8);
}

export function TerracottaArmyPit({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TerracottaArmyPitProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece4d7' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TerracottaArmyPit diorama" />;
}

export default TerracottaArmyPit;
