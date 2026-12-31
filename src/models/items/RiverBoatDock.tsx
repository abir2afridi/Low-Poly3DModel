import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface RiverBoatDockProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addWaterSlab(k, { water: '#3aa5b5', waterDeep: '#5ec7d1', soil: '#a07350' });
  addIslandPatch(k, -2.6, 0.06, -2.4, 2.2, 1.7, '#91ad60', '#9b7d5c', 0.4);
  addIslandPatch(k, 3.1, 0.06, -2.6, 1.5, 1.2, '#91ad60', '#9b7d5c', 0.4);
  for (const [x, z, s] of [[-3.6, -2.6, 1.1], [-1.7, -2.9, 0.9], [3.2, -2.7, 0.95]]) {
    k.addBox(k.root, 1.0 * s, 0.55 * s, 0.8 * s, x, 0.65 * s, z, '#b89b74');
    k.addCyl(k.root, 0.03, 0.76 * s, 0.34 * s, 4, x, 1.12 * s, z, '#6c6358', { ry: Math.PI / 4 });
  }
  for (const x of [-4.0, -3.1, -2.2]) k.addBox(k.root, 0.08, 0.7, 0.08, x, 0.42, -1.2, '#8b613e');
  k.addBox(k.root, 2.3, 0.08, 0.7, -3.1, 0.78, -1.2, '#8b613e');
  k.addBox(k.root, 2.5, 0.1, 0.85, -3.1, 0.9, -1.2, '#6b5a48');
  addArchBridge(k, -0.8, 0.42, -1.5, 1.9, 0.42, -1.8, 0.6, '#a87c50', 0.28);
  for (const [x, z, ry, s] of [[-2.0, 0.8, 0.25, 1.3], [1.0, 1.6, -0.3, 1.1], [3.0, 0.2, 0.4, 1.2], [-3.6, 2.9, -0.2, 1.0]] as Array<[number, number, number, number]>) {
    F.addBoat(k, x, 0.1, z, ry, '#a07042', s);
    k.addBox(k.root, 0.35, 0.22, 0.55, x, 0.3, z, '#c4a174', { ry });
  }
  for (const [x, z] of [[-4.8, -3.5], [4.6, -3.4], [4.7, 1.2]]) addPalm(k, x, 0.08, z, 0.9);
  S.addCrowd(k, 8, -1.0, 3.5);
}

export function RiverBoatDock({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: RiverBoatDockProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly RiverBoatDock diorama" />;
}

export default RiverBoatDock;
