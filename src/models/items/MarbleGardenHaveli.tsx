import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface MarbleGardenHaveliProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.1, boatCount: 2, palms: 3 });
  S.addMughalBuilding(k, { x: 0, z: -2.7, w: 4.4, h: 1.9, d: 2.0, wall: '#e7e2d8', trim: '#c4b49d', dome: '#e7e2d8', domes: 1, chhatris: true });
  S.addCharbagh(k, 0, 0.15, 1.6, "#7fa855", "#c99e7a");
  S.addHaveli(k, -4.0, 0.08, -2.5, 1.4, 1.3, 1.3, "#d2c3ad", "#ece6da", 2, 0.2);
  S.addHaveli(k, 4.0, 0.08, -2.5, 1.4, 1.3, 1.3, "#d2c3ad", "#ece6da", 2, -0.2);
  S.addCrowd(k, 10, -0.4, 1.8);
}

export function MarbleGardenHaveli({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MarbleGardenHaveliProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MarbleGardenHaveli diorama" />;
}

export default MarbleGardenHaveli;
