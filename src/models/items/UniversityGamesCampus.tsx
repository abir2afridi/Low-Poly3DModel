import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface UniversityGamesCampusProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#8cab60', soil: '#a28260', rock: '#82786d' });
  // street border
  k.addBox(k.root, 10.9, 0.03, 0.9, 0, 0.08, 4.9, '#666a70', { cast: false });
  k.addBox(k.root, 0.9, 0.03, 10.9, -4.9, 0.08, 0, '#666a70', { cast: false });
  // U-shaped academic blocks
  addCampusBlock(k, -2.5, 0.08, -3.1, 2.3, 2.5, 1.7, '#ab5d3e', '#4e7084', true, true, 0.12);
  addCampusBlock(k, 0.4, 0.08, -3.5, 1.5, 3.2, 1.5, '#b86442', '#3f5f73', false, true);
  addCampusBlock(k, 2.6, 0.08, -2.4, 1.9, 2.2, 1.7, '#ab5d3e', '#4e7084', true, true, -0.12);
  addCampusBlock(k, -3.1, 0.08, -0.6, 1.7, 2.0, 1.8, '#b26a48', '#52778a', true, false);
  addCampusBlock(k, 3.3, 0.08, -0.3, 2.1, 1.9, 1.6, '#ab5d3e', '#4e7084', true, true);
  // central plaza + fountain + amphitheater steps
  k.addBox(k.root, 3.9, 0.05, 2.6, 0.1, 0.08, -0.7, '#d8d3c7', { cast: false });
  k.addCyl(k.root, 0.62, 0.68, 0.12, 12, 0.1, 0.15, -0.6, '#b9b3a5');
  k.addCyl(k.root, 0.52, 0.52, 0.05, 12, 0.1, 0.22, -0.6, '#4eb3c4');
  for (let i = 0; i < 3; i++) k.addCyl(k.root, 0.05 + i * 0.02, 0.05 + i * 0.02, 0.18 + i * 0.08, 7, 0.1, 0.3 + i * 0.06, -0.6, '#cfe7ef');
  for (let i = 0; i < 3; i++) k.addCyl(k.root, 1.0 + i * 0.24, 1.0 + i * 0.24, 0.06, 14, 0.1, 0.11 + i * 0.03, 1.1, '#cfc8bb', { cast: false });
  // running track + soccer pitch
  addSportsField(k, -0.6, 0.08, 2.9, 3.6, 2.0, true);
  // buses & cars
  for (const [x, z, c] of [[-3.6, 4.8, '#e6e3d9'], [1.8, 4.8, '#efb63e'], [3.6, 2.4, '#dfe3e8']] as Array<[number, number, string]>) {
    k.addBox(k.root, 0.72, 0.28, 0.26, x, 0.24, z, c);
  }
  for (const [x, z] of [[-4.2, 2.8], [-4.2, 1.1], [4.3, 1.4], [4.3, -1.5], [1.5, 0.8], [-1.5, 0.9]]) addTree(k, x, 0.08, z, 'green', 0.58);
  // underground tunnel slots
  k.addBox(k.root, 1.4, 0.3, 0.1, -2.4, -0.62, 5.8, '#3a3d42', { cast: false });
  k.addBox(k.root, 1.4, 0.3, 0.1, 2.6, -0.62, 5.8, '#3a3d42', { cast: false });
}

export function UniversityGamesCampus({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: UniversityGamesCampusProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece7de' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly UniversityGamesCampus diorama" />;
}

export default UniversityGamesCampus;
