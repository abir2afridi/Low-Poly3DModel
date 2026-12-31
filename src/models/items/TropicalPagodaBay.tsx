import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TropicalPagodaBayProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addWaterSlab(k, { water: '#34a3b4', waterDeep: '#5ac6d0', soil: '#9f7854' });
  addIslandPatch(k, -1.8, 0.06, -2.8, 2.4, 1.8, '#86aa58', '#9a7d5d', 0.55);
  addIslandPatch(k, 3.4, 0.06, -2.0, 1.5, 1.2, '#86aa58', '#9a7d5d', 0.4);
  addPagoda(k, -1.8, 0.6, -2.8, 4, 1.3, '#d6a046', '#3d4446', 0, true);
  addGableHouse(k, 3.4, 0.45, -2.0, 1.1, 0.7, 1.0, '#c5a574', '#6c5a44', -0.3);
  addArchBridge(k, -0.2, 0.45, -1.6, 2.7, 0.45, -1.4, 0.52, '#c99b62', 0.35);
  F.addWaterfall(k, -3.4, 0.6, -1.8, 0.45, 0.6);
  for (const [x, z] of [[-4.6, -0.4], [4.6, -0.2], [4.4, 2.2], [-4.5, 2.4]]) addPalm(k, x, 0.08, z, 0.95);
  for (const [x, z, ry] of [[-1.2, 1.4, 0.3], [1.4, 2.2, -0.4], [2.8, 3.4, 0.5], [-3.0, 3.2, -0.2]] as Array<[number, number, number]>) {
    F.addBoat(k, x, 0.1, z, ry, '#a57442', 1.0);
  }
  S.addCrowd(k, 8, -1.0, 3.5);
}

export function TropicalPagodaBay({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TropicalPagodaBayProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TropicalPagodaBay diorama" />;
}

export default TropicalPagodaBay;
