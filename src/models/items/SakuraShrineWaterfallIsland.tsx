import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SakuraShrineWaterfallIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#83aa5a', soil: '#a47d58', waterfalls: [[1.2, 4.8, 0.7, 2.3]] });
  k.addCyl(k.root, 1.6, 2.1, 1.9, 8, -0.8, 1.0, -3.0, '#8d8479', { rough: 0.95 });
  F.addWaterfall(k, -0.8, 1.8, -1.2, 0.62, 1.75);
  k.addCyl(k.root, 1.6, 1.6, 0.04, 14, 0.8, 0.08, 1.5, '#45b2c0');
  k.root.children[k.root.children.length - 1].scale.z = 0.68;
  addTorii(k, 0.4, 0.1, -0.2, 0.8, '#c84632', 0.2);
  addArchBridge(k, -0.8, 0.14, 1.1, 0.9, 0.14, 2.3, 0.5, '#c84632', 0.35);
  addGableHouse(k, 2.0, 0.08, -1.6, 1.8, 1.0, 1.3, '#b84935', '#3e4346', 0.25);
  addPagoda(k, -3.2, 0.08, -3.5, 3, 1.05, '#b84935', '#3e4346', 0.1, true);
  addTree(k, -4.2, 0.08, 0.6, 'cherry', 0.9);
  addTree(k, 3.8, 0.08, -2.4, 'cherry', 0.85);
  addTree(k, 4.0, 0.08, 1.6, 'green', 0.8);
  F.addLantern(k, k.root, -1.3, 0.1, 0.3, 0.8);
}

export function SakuraShrineWaterfallIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SakuraShrineWaterfallIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SakuraShrineWaterfallIsland diorama" />;
}

export default SakuraShrineWaterfallIsland;
