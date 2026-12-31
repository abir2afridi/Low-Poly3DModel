import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface DomedTerracottaHallProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 1.9, boatCount: 2, palms: 3 });
  S.addTerracottaHall(k, { x: -0.4, z: -2.2, w: 4.4, h: 1.7, d: 2.3, domeRows: 2, domeCols: 5, wall: '#b56848', dome: '#c9835e', turret: false });
  S.addChhatri(k, k.root, 3.3, 0.08, -2.6, 1.3, "#b56848", "#c9835e");
  S.addCharbagh(k, -0.4, 0.2, 1.25, "#80a856", "#cba27e");
  S.addCrowd(k, 10, -0.3, 1.6);
}

export function DomedTerracottaHall({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: DomedTerracottaHallProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly DomedTerracottaHall diorama" />;
}

export default DomedTerracottaHall;
