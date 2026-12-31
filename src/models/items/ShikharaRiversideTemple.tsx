import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface ShikharaRiversideTempleProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 1.9, boatCount: 3, palms: 3 });
  S.addShikharaTemple(k, -0.5, 0.08, -2.2, 1.15, "#b76b4a");
  S.addShikharaTemple(k, -3.4, 0.08, -2.8, 0.52, "#b76b4a");
  S.addShikharaTemple(k, 3.0, 0.08, -2.6, 0.55, "#b76b4a");
  S.addHaveli(k, 3.9, 0.08, -0.6, 1.3, 1.2, 1.2, "#b76b4a", "#ddb994", 2, -0.2);
  S.addCrowd(k, 12, -0.3, 1.6);
}

export function ShikharaRiversideTemple({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: ShikharaRiversideTempleProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly ShikharaRiversideTemple diorama" />;
}

export default ShikharaRiversideTemple;
