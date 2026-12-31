import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TerracottaDomedTempleProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 1.9, boatCount: 2, palms: 3 });
  S.addTerracottaHall(k, { x: -0.7, z: -2.2, w: 4.4, h: 1.7, d: 2.4, domeRows: 2, domeCols: 5, wall: '#b66849', dome: '#cc8562' });
  S.addShikharaTemple(k, 3.4, 0.08, -2.8, 0.52, "#b66849");
  S.addHaveli(k, -4.2, 0.08, -3.0, 1.3, 1.4, 1.2, "#b66849", "#d8ab86", 2, 0.2);
  S.addCrowd(k, 11, -0.5, 1.6);
}

export function TerracottaDomedTemple({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TerracottaDomedTempleProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TerracottaDomedTemple diorama" />;
}

export default TerracottaDomedTemple;
