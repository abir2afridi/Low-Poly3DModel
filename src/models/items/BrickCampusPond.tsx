import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface BrickCampusPondProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#89aa5e', soil: '#a07d59', rock: '#81786e' });
  k.addBox(k.root, 11.0, 0.03, 0.85, 0, 0.08, 4.95, '#61656b', { cast: false });
  // academic blocks around quad
  addCampusBlock(k, -2.9, 0.08, -2.8, 2.1, 2.3, 1.6, '#b35f3f', '#4e7084', true, true, 0.1);
  addCampusBlock(k, 0.5, 0.08, -3.3, 1.6, 2.8, 1.5, '#b86442', '#3f6074', false, true);
  addCampusBlock(k, 3.0, 0.08, -2.4, 1.9, 2.1, 1.6, '#ad5c3e', '#4e7084', true, true, -0.1);
  addCampusBlock(k, 3.6, 0.08, 0.3, 1.6, 1.7, 1.5, '#b86442', '#4e7084', true, false);
  // central koi pond + wooden deck
  k.addCyl(k.root, 1.65, 1.7, 0.05, 14, 0.0, 0.08, 0.2, '#41b2c1');
  for (const [x, z] of [[-0.6, -0.4], [0.7, 0.6], [-0.4, 0.9]]) k.addCyl(k.root, 0.18, 0.18, 0.02, 8, x, 0.12, z, '#69aa58', { cast: false });
  k.addBox(k.root, 2.9, 0.05, 0.42, 0, 0.12, -1.15, '#a87b4e');
  k.addBox(k.root, 0.42, 0.05, 2.4, -1.75, 0.12, 0.2, '#a87b4e');
  // circular amphitheater + big tree
  for (let i = 0; i < 4; i++) k.addCyl(k.root, 0.8 + i * 0.2, 0.8 + i * 0.2, 0.06, 12, -3.1, 0.1 + i * 0.04, 0.6, '#c9b9a0', { cast: false });
  addTree(k, -3.1, 0.2, 0.6, 'green', 1.0);
  // sports field front right
  addSportsField(k, 2.2, 0.08, 3.0, 3.0, 1.65, true);
  // entrance gate front left
  k.addBox(k.root, 1.6, 0.85, 0.7, -3.2, 0.48, 3.5, '#d4d2c9');
  k.addBox(k.root, 1.7, 0.1, 0.85, -3.2, 0.95, 3.5, '#b35f3f');
  k.addBox(k.root, 0.28, 0.45, 0.06, -3.2, 0.58, 3.88, '#4e7084', { cast: false });
  // buses / cars
  for (const [x, z, c] of [[-0.6, 4.9, '#efb63e'], [1.2, 4.9, '#e6e3da'], [4.5, 4.8, '#dfe3e8']] as Array<[number, number, string]>) {
    k.addBox(k.root, 0.7, 0.26, 0.24, x, 0.22, z, c);
  }
  for (const [x, z] of [[-4.6, 1.8], [-4.5, -1.0], [1.6, -1.4], [4.6, -1.2], [0.8, 1.6]]) addTree(k, x, 0.08, z, 'green', 0.6);
  k.addBox(k.root, 1.5, 0.3, 0.1, -2.2, -0.62, 5.8, '#3a3d42', { cast: false });
}

export function BrickCampusPond({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: BrickCampusPondProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece7de' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly BrickCampusPond diorama" />;
}

export default BrickCampusPond;
