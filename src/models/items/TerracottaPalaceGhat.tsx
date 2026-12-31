import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TerracottaPalaceGhatProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 1.9, boatCount: 3, palms: 3 });
  S.addTerracottaHall(k, { x: -0.5, z: -2.2, w: 4.0, h: 1.65, d: 2.2, domeRows: 2, domeCols: 4, wall: '#b96a49', dome: '#cf8a62' });
  S.addHaveli(k, 3.6, 0.08, -2.8, 1.4, 1.7, 1.3, "#b96a49", "#dcb792", 2, -0.25);
  S.addChhatri(k, k.root, -4.0, 0.08, -2.8, 1.0, "#b96a49", "#cf8a62");
  S.addCrowd(k, 12, -0.4, 1.6);
}

export function TerracottaPalaceGhat({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TerracottaPalaceGhatProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TerracottaPalaceGhat diorama" />;
}

export default TerracottaPalaceGhat;
