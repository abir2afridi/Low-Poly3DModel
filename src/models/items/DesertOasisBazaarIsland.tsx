import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface DesertOasisBazaarIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#d9b784', soil: '#bd9468', rock: '#9d7a5a', waterfalls: [[1.4, 4.6, 0.45, 2.1]] });
  k.addCyl(k.root, 2.1, 2.6, 1.8, 8, -0.6, 0.95, -1.9, '#c99b6c', { rough: 0.94 });
  k.addBox(k.root, 2.4, 1.4, 1.8, -0.6, 2.4, -1.9, '#c99b6c');
  S.addOnionDome(k, k.root, -0.6, 3.1, -1.9, 0.72, '#e2ba86');
  for (const x of [-1.5, 0.3]) S.addChhatri(k, k.root, x, 3.1, -1.2, 0.7, '#c99b6c', '#e2ba86');
  F.addStairRun(k, -0.6, 0.1, -0.5, -0.6, 2.0, -1.0, 8, 0.9, '#d6b183');
  k.addCyl(k.root, 1.2, 1.25, 0.04, 12, 1.5, 0.1, 1.8, '#49b6c4');
  F.addMarketStall(k, 3.0, 0.08, -1.2, '#d65a40', -0.3);
  F.addMarketStall(k, -3.0, 0.08, 1.0, '#e0a63c', 0.3);
  for (const [x, z] of [[-4.0, -2.2], [4.0, -1.6], [-3.8, 2.6], [3.6, 2.6]]) addPalm(k, x, 0.08, z, 0.9);
  for (const [x, z] of [[-2.6, 0.6], [2.6, 0.2]]) addAnimal(k, x, 0.08, z, 'camel', 0.6, 0.4);
}

export function DesertOasisBazaarIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: DesertOasisBazaarIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly DesertOasisBazaarIsland diorama" />;
}

export default DesertOasisBazaarIsland;
