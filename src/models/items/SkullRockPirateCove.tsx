import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SkullRockPirateCoveProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addWaterSlab(k, { water: '#2d9cb0', waterDeep: '#4fc2d0', soil: '#b49268', crystals: false });
  addIslandPatch(k, -1.4, 0.06, -2.4, 3.0, 2.2, '#d9be8c', '#a78a66', 0.7);
  k.addRock(k.root, 2.2, -2.3, 2.4, -2.6, '#9d9487', 0.95, 1.25, 0.9, 0.4);
  k.addRock(k.root, 1.3, -2.3, 2.8, -1.6, '#ada396', 0.9, 0.95, 0.85, 0.1);
  k.addBox(k.root, 0.42, 0.44, 0.1, -2.85, 2.9, -0.75, '#3b3530', { cast: false });
  k.addBox(k.root, 0.42, 0.44, 0.1, -1.75, 2.9, -0.75, '#3b3530', { cast: false });
  k.addBox(k.root, 0.34, 0.2, 0.1, -2.3, 2.35, -0.8, '#3b3530', { cast: false });
  F.addWaterfall(k, -2.3, 1.7, -0.6, 0.6, 1.6);
  addGableHouse(k, 2.0, 0.08, -2.0, 1.6, 1.1, 1.3, '#8c623e', '#5c412e', -0.25);
  k.addBox(k.root, 1.5, 1.8, 1.3, 3.7, 0.98, -1.8, '#8c623e');
  k.addCyl(k.root, 0.04, 0.9, 0.4, 4, 3.7, 2.08, -1.8, '#5c412e', { ry: Math.PI / 4 });
  F.addRopeBridge(k, -0.6, 1.6, -1.6, 2.4, 1.6, -2.0, 0.55);
  F.addBoat(k, -1.0, 0.1, 1.6, 0.4, '#6b4428', 1.4);
  F.addBoat(k, 2.6, 0.1, 2.8, -0.3, '#8a5a32', 1.1);
  for (const [x, z] of [[-4.6, 0.6], [4.7, 0.4], [4.4, 2.8], [-4.4, 3.2]]) addPalm(k, x, 0.08, z, 0.9);
  for (const [x, y, z] of [[1.6, 1.1, -2.0], [3.7, 1.7, -1.8]]) F.addLantern(k, k.root, x, y, z, 0.7);
}

export function SkullRockPirateCove({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SkullRockPirateCoveProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SkullRockPirateCove diorama" />;
}

export default SkullRockPirateCove;
