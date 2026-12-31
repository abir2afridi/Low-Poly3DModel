import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TerracottaShrineGhatProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 3, palms: 3 });
  S.addTerracottaHall(k, { x: -0.4, z: -2.2, w: 3.6, h: 1.6, d: 2.1, domeRows: 2, domeCols: 4, wall: '#b96b4b', dome: '#cf8a64' });
  S.addShikharaTemple(k, 3.4, 0.08, -2.4, 0.55, "#b96b4b");
  S.addCharbagh(k, -0.4, 0.2, 1.3, "#83aa5a", "#c99e7b");
  S.addCrowd(k, 10, -0.2, 1.7);
}

export function TerracottaShrineGhat({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TerracottaShrineGhatProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TerracottaShrineGhat diorama" />;
}

export default TerracottaShrineGhat;
