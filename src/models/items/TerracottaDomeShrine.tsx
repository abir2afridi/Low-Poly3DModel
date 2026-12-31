import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TerracottaDomeShrineProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 1.9, boatCount: 2, palms: 3 });
  S.addTerracottaHall(k, { x: -0.6, z: -2.2, w: 3.8, h: 1.6, d: 2.2, domeRows: 2, domeCols: 4, wall: '#b96a49', dome: '#cd8761' });
  S.addHaveli(k, 3.5, 0.08, -2.8, 1.3, 1.6, 1.3, "#b96a49", "#d9b28e", 2, -0.2);
  S.addCrowd(k, 10, -0.3, 1.6);
}

export function TerracottaDomeShrine({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TerracottaDomeShrineProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TerracottaDomeShrine diorama" />;
}

export default TerracottaDomeShrine;
