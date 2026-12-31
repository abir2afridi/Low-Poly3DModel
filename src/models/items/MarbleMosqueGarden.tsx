import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface MarbleMosqueGardenProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 2, palms: 3 });
  S.addMughalBuilding(k, { x: 0, z: -2.6, w: 4.6, h: 1.9, d: 2.1, wall: '#eae6de', trim: '#c9c0b2', dome: '#eae6de', domes: 3, chhatris: false });
  for (const x of [-3.4, 3.4]) {
    k.addCyl(k.root, 0.13, 0.17, 3.2, 8, x, 1.68, -2.4, "#eae6de");
    S.addOnionDome(k, k.root, x, 3.28, -2.4, 0.24, "#eae6de");
  }
  S.addCharbagh(k, 0, 0.2, 1.55, "#7aa652", "#d4b493");
  S.addCrowd(k, 10, -0.4, 1.8);
}

export function MarbleMosqueGarden({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MarbleMosqueGardenProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MarbleMosqueGarden diorama" />;
}

export default MarbleMosqueGarden;
