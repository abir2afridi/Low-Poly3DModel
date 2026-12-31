import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface GiantTreeVillageIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#7ea752', soil: '#9a7753', waterfalls: [[-1.8, 4.8, 0.55, 2.2]] });
  addGiantTree(k, 0.2, 0.08, -1.6, 1.45, true);
  F.addRopeBridge(k, -1.2, 2.7, -1.3, -3.4, 0.4, 0.8, 0.45);
  F.addRopeBridge(k, 1.6, 2.7, -1.3, 3.4, 0.4, 0.6, 0.45);
  addGableHouse(k, -3.4, 0.08, 1.4, 1.0, 0.7, 0.9, '#b98d5c', '#6b4b34', 0.3);
  k.addCyl(k.root, 1.2, 1.25, 0.04, 12, 0.2, 0.09, 2.4, '#45b2c0');
  for (const [x, z] of [[-4.0, -2.4], [4.0, -2.0], [3.4, 2.6]]) addPine(k, x, 0.08, z, 0.8);
  addAnimal(k, -2.6, 0.08, 2.8, 'deer', 0.55, 0.5);
  addAnimal(k, 2.4, 0.08, 2.4, 'deer', 0.5, -0.4);
}

export function GiantTreeVillageIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: GiantTreeVillageIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly GiantTreeVillageIsland diorama" />;
}

export default GiantTreeVillageIsland;
