import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TerracottaDomeRiverTempleProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 1.8, boatCount: 3, palms: 3 });
  S.addTerracottaHall(k, { x: -0.8, z: -2.3, w: 4.2, h: 1.55, d: 2.2, domeRows: 2, domeCols: 4, wall: '#b96b4b', dome: '#cf8a64' });
  S.addHaveli(k, 3.6, 0.08, -2.8, 1.3, 1.5, 1.3, "#b96b4b", "#d8b28e", 2, -0.2);
  S.addCharbagh(k, -0.8, 0.2, 1.2, "#80a856", "#cba17e");
  S.addCrowd(k, 10, -0.3, 1.6);
}

export function TerracottaDomeRiverTemple({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TerracottaDomeRiverTempleProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TerracottaDomeRiverTemple diorama" />;
}

export default TerracottaDomeRiverTemple;
