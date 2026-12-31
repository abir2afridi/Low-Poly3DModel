import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface MughalCharBaghGardenProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.2, boatCount: 2, palms: 2 });
  S.addCharbagh(k, -0.4, -0.2, 3.2);
  S.addMughalBuilding(k, { x: -0.4, z: -3.1, w: 3.4, h: 1.9, d: 1.9, domes: 1, wall: '#e8e4dc', dome: '#e8e4dc' });
  S.addHaveli(k, 3.9, 0.08, -2.0, 1.8, 1.5, 1.6, "#b64b3a", "#e8dcc6", 2, -0.3);
  S.addCrowd(k, 12, -1, 1.8);
}

export function MughalCharBaghGarden({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MughalCharBaghGardenProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MughalCharBaghGarden diorama" />;
}

export default MughalCharBaghGarden;
