import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SakuraRiceTerraceVillageProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
addSquarePlinth(k, 5.7, { top: '#83a957', soil: '#9e7a55', deep: '#6c5645' });
  addPagoda(k, -2.2, 0.06, -2.6, 3, 1.3, '#b84a34', '#3d4346', 0, true);
  addGableHouse(k, 1.4, 0.06, -2.4, 1.6, 0.85, 1.2, '#c6a878', '#5c4836', -0.2);
  for (let i = 0; i < 5; i++) {
    k.addBox(k.root, 4.0 - i * 0.3, 0.1, 0.52, 0.6, 0.12 + i * 0.08, 0.4 + i * 0.62, i % 2 ? '#a9c762' : '#85b756', { cast: false });
    k.addBox(k.root, 4.0 - i * 0.3, 0.05, 0.06, 0.6, 0.19 + i * 0.08, 0.14 + i * 0.62, '#8b7455', { cast: false });
  }
  addWaterwheel(k, 3.6, 0.42, -0.6, 0.4);
  addArchBridge(k, -3.6, 0.14, 0.6, -2.2, 0.14, 1.8, 0.5, '#c84a34', 0.3);
  for (const [x, z] of [[-4.6, -3.4], [-0.4, -4.4], [4.4, -3.4], [4.4, 3.0], [-4.4, 3.4]]) addTree(k, x, 0.06, z, 'cherry', 0.8);
}

export function SakuraRiceTerraceVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SakuraRiceTerraceVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SakuraRiceTerraceVillage diorama" />;
}

export default SakuraRiceTerraceVillage;
