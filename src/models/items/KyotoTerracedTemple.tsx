import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface KyotoTerracedTempleProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#7da653', soil: '#9a7754', rock: '#7e746b' });
  // upper terrace
  k.addBox(k.root, 10.6, 0.7, 6.4, 0, 0.39, -2.3, '#8e8b7f');
  k.addBox(k.root, 10.6, 0.06, 6.4, 0, 0.76, -2.3, '#7fa657', { cast: false });
  // main wooden hall on stilts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.addCyl(k.root, 0.06, 0.07, 1.15, 6, -2.4 + sx * 0.95, 1.35, -2.5 + sz * 0.75, '#7e5336');
  k.addBox(k.root, 2.5, 0.95, 2.0, -2.4, 2.2, -2.5, '#8a623e');
  k.addBox(k.root, 2.9, 0.08, 2.4, -2.4, 1.7, -2.5, '#a47549');
  k.addCyl(k.root, 0.05, 2.05, 0.65, 4, -2.4, 2.95, -2.5, '#6b5646', { ry: Math.PI / 4 });
  k.addBox(k.root, 2.6, 0.1, 0.55, -2.4, 2.42, -1.45, '#a47549');
  for (const wx of [-3.1, -2.4, -1.7]) k.addBox(k.root, 0.3, 0.45, 0.05, wx, 2.35, -1.45, k.glassMat, { cast: false });
  // five-story pagoda
  addPagoda(k, 1.8, 0.8, -3.2, 5, 1.45, '#6e4f38', '#3d4245');
  // stone stairs down to lower level
  F.addStairRun(k, -2.4, 0.8, 0.8, -2.4, 0.08, 2.0, 8, 1.1, '#b7b0a3');
  F.addStairRun(k, 1.9, 0.8, 0.8, 1.9, 0.08, 1.9, 8, 0.9, '#b7b0a3');
  // stream & pond with waterfall
  k.addCyl(k.root, 1.9, 1.9, 0.04, 14, -0.3, 0.08, 3.1, '#3faebc');
  k.root.children[k.root.children.length - 1].scale.z = 0.7;
  F.addWaterfall(k, -0.3, 0.78, 0.7, 0.62, 0.75);
  addArchBridge(k, -2.0, 0.14, 1.8, -0.8, 0.14, 3.0, 0.5, '#c84a34', 0.3);
  addArchBridge(k, 0.7, 0.14, 2.7, 2.0, 0.14, 3.6, 0.5, '#c84a34', 0.28);
  // teahouses right
  addGableHouse(k, 3.9, 0.1, 0.0, 1.2, 0.85, 1.0, '#d9c7a8', '#3e4346', -0.2);
  addGableHouse(k, 3.7, 0.1, 1.8, 1.0, 0.75, 0.9, '#d9c7a8', '#3e4346', 0.15);
  k.addCyl(k.root, 0.26, 0.26, 0.04, 10, 4.2, 0.65, 2.4, '#d6493a', { cast: false });
  // trees & lanterns
  for (const [x, y, z, kind] of [[-4.6, 0.8, -2.5, 'cherry'], [-4.4, 0.08, 2.2, 'maple'], [-1.5, 0.8, -4.4, 'maple'], [4.5, 0.8, -2.6, 'green'], [4.5, 0.08, 3.6, 'cherry']] as Array<[number, number, number, 'cherry' | 'maple' | 'green']>) addTree(k, x, y, z, kind, 0.75);
  F.addLantern(k, k.root, -0.8, 0.12, 1.0, 0.8);
  F.addLantern(k, k.root, 1.2, 0.12, 1.4, 0.8);
}

export function KyotoTerracedTemple({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: KyotoTerracedTempleProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece4d7' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly KyotoTerracedTemple diorama" />;
}

export default KyotoTerracedTemple;
