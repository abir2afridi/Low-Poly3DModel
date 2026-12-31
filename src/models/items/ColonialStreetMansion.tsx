import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface ColonialStreetMansionProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addLandSlab(k, { top: '#c99d79', soil: '#a27656', rock: '#85705c' });
  k.addBox(k.root, 10.2, 0.05, 10.2, 0, 0.08, 0, '#b68a69', { cast: false });
  S.addHaveli(k, -0.6, 0.08, -2.3, 5.2, 3.0, 2.6, '#b9624c', '#e8ded0', 3);
  k.addBox(k.root, 5.5, 0.16, 2.9, -0.6, 3.12, -2.3, '#e8ded0');
  for (const x of [-2.6, -0.6, 1.4]) k.addRock(k.root, 0.13, x, 3.3, -2.3, '#5e8f4e', 1.2, 0.7, 1.0, x);
  S.addHaveli(k, 3.7, 0.08, -0.6, 2.2, 2.0, 2.0, '#ddd6c8', '#b9ae9d', 2, -Math.PI / 2);
  for (const [x, z] of [[-4.4, -3.6], [-4.4, 2.2], [4.5, 3.4]]) addTree(k, x, 0.08, z, 'green', 0.85);
  for (const [x, z] of [[-3.2, 1.6], [1.0, 2.4], [3.2, 2.8]]) {
    k.addBox(k.root, 0.45, 0.18, 0.3, x, 0.18, z, '#c94a38', { cast: false });
    k.addBox(k.root, 0.45, 0.04, 0.04, x, 0.42, z, '#4b4642', { cast: false });
  }
  F.addMarketStall(k, -3.4, 0.08, 0.8, '#e0a63c', 0.4);
  S.addCrowd(k, 14, 0.2, 4.2);
}

export function ColonialStreetMansion({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: ColonialStreetMansionProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly ColonialStreetMansion diorama" />;
}

export default ColonialStreetMansion;
