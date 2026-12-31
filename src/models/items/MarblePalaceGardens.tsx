import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface MarblePalaceGardensProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.2, boatCount: 2, palms: 3 });
  S.addMughalBuilding(k, { x: 0, z: -2.8, w: 4.8, h: 2.1, d: 2.0, wall: '#eae6de', trim: '#cdc3b2', dome: '#eae6de', domes: 3, chhatris: true });
  S.addCharbagh(k, 0, 0.1, 1.7, "#78a551", "#cba27e");
  S.addHaveli(k, -4.3, 0.08, -2.6, 1.3, 1.2, 1.2, "#c26b4c", "#e8dcc8", 2, 0.2);
  S.addCrowd(k, 12, -0.5, 1.9);
}

export function MarblePalaceGardens({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MarblePalaceGardensProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MarblePalaceGardens diorama" />;
}

export default MarblePalaceGardens;
