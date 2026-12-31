import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface AutumnMountainShrineProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#7c9d50', soil: '#8f7053', rock: '#7a726a' });
  // upper shrine terrace
  k.addBox(k.root, 7.0, 1.1, 4.2, -0.5, 0.6, -2.7, '#8a877c');
  k.addBox(k.root, 7.0, 0.06, 4.2, -0.5, 1.17, -2.7, '#7fa153', { cast: false });
  // main shrine hall with gold trim
  k.addBox(k.root, 2.3, 1.05, 1.5, -1.3, 1.72, -2.5, '#7a4c34');
  k.addCyl(k.root, 0.04, 1.75, 0.6, 4, -1.3, 2.54, -2.5, '#3e4346', { ry: Math.PI / 4 });
  k.addBox(k.root, 2.45, 0.09, 0.2, -1.3, 2.45, -1.72, '#e2b445');
  for (const wx of [-1.9, -1.3, -0.7]) k.addBox(k.root, 0.24, 0.42, 0.05, wx, 1.82, -1.72, k.glassMat, { cast: false });
  // red pagoda on right
  addPagoda(k, 1.9, 1.2, -3.1, 5, 1.15, '#b84230', '#3e4346');
  // stone staircases
  F.addStairRun(k, -1.3, 1.18, -0.75, -1.3, 0.08, 0.8, 10, 0.9, '#b6aea0');
  F.addStairRun(k, 1.9, 1.18, -0.75, 1.9, 0.08, 0.6, 10, 0.75, '#b6aea0');
  // stream waterfall + red bridge
  F.addWaterfall(k, 0.3, 1.15, -0.5, 0.65, 1.1);
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-0.5, 0.07, -0.4], [1.1, 0.07, -0.4], [2.2, 0.07, 5.5], [-1.5, 0.07, 5.5], new THREE.Color('#3faec0'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  addArchBridge(k, -0.6, 0.16, 1.2, 1.8, 0.16, 1.7, 0.65, '#c94a34', 0.42);
  // tea stall with red umbrellas on right
  addGableHouse(k, 3.9, 0.08, 1.2, 1.2, 0.72, 1.0, '#bba688', '#43484b', -0.2);
  for (const [x, z] of [[3.4, 2.5], [4.6, 2.6]]) k.addCyl(k.root, 0.05, 0.32, 0.12, 10, x, 0.95, z, '#d6493a', { cast: false });
  // autumn foliage + stone lanterns
  for (const [x, y, z, kind] of [[-4.6, 1.2, -3.0, 'maple'], [-4.5, 0.08, 1.4, 'autumn'], [-3.4, 1.2, -4.2, 'green'], [4.5, 1.2, -3.2, 'maple'], [4.6, 0.08, 3.8, 'autumn'], [-2.9, 0.08, 3.6, 'green']] as Array<[number, number, number, 'maple' | 'autumn' | 'green']>) addTree(k, x, y, z, kind, 0.78);
  for (const [x, y, z] of [[-0.6, 1.2, -0.5], [1.5, 1.2, -0.5], [-1.8, 0.1, 0.9]] as Array<[number, number, number]>) F.addLantern(k, k.root, x, y, z, 0.8);
}

export function AutumnMountainShrine({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: AutumnMountainShrineProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece4d7' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly AutumnMountainShrine diorama" />;
}

export default AutumnMountainShrine;
