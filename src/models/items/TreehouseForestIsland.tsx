import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TreehouseForestIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#7aa650', soil: '#987451', waterfalls: [[-2.8, 4.4, 0.55, 2.2]] });
  addGiantTree(k, 0.4, 0.08, -1.4, 1.4, true);
  F.addRopeBridge(k, -1.0, 2.6, -1.1, -3.4, 0.35, 0.6, 0.45);
  addGableHouse(k, 2.8, 0.08, -1.8, 1.1, 0.7, 0.95, '#b58b5c', '#6b4b34', -0.25);
  k.addCyl(k.root, 1.5, 1.5, 0.04, 12, 0.8, 0.09, 2.0, '#46b2c0');
  for (const [x, z] of [[-4.0, -2.0], [3.8, 1.6], [-3.4, 2.8]]) addPine(k, x, 0.08, z, 0.85);
  addTree(k, 4.0, 0.08, -3.0, 'green', 0.8);
  addAnimal(k, -2.2, 0.08, 2.2, 'deer', 0.55, 0.6);
  F.addCampfire(k, 2.4, 0.08, 1.2, 0.7);
}

export function TreehouseForestIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TreehouseForestIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TreehouseForestIsland diorama" />;
}

export default TreehouseForestIsland;
