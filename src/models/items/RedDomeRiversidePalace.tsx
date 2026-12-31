import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface RedDomeRiversidePalaceProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 3, palms: 3 });
  S.addMughalBuilding(k, { x: -0.4, z: -2.6, w: 4.4, h: 2.1, d: 2.2, wall: '#be5f4c', dome: '#d47866', domes: 1, chhatris: true });
  S.addCharbagh(k, -0.4, 0.2, 1.6, "#83a95a", "#c99e7c");
  S.addHaveli(k, 3.9, 0.08, -1.6, 1.7, 1.5, 1.5, "#b55d49", "#e3c9aa", 2, -0.2);
  S.addCrowd(k, 10, 0, 1.7);
}

export function RedDomeRiversidePalace({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: RedDomeRiversidePalaceProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly RedDomeRiversidePalace diorama" />;
}

export default RedDomeRiversidePalace;
