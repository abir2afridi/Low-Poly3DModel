import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface MarbleDomeMausoleumProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 2, palms: 3 });
  S.addMughalBuilding(k, { x: -0.2, z: -2.1, w: 4.2, h: 2.0, d: 3.0, wall: '#e8e5dd', trim: '#c8bfb0', dome: '#e8e5dd', domes: 5, chhatris: true });
  S.addCharbagh(k, -0.2, 0.7, 1.2, "#79a452", "#d0bd9f");
  S.addCrowd(k, 10, 0, 1.8);
}

export function MarbleDomeMausoleum({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MarbleDomeMausoleumProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MarbleDomeMausoleum diorama" />;
}

export default MarbleDomeMausoleum;
