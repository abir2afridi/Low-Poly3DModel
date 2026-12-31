import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface RedDomeGardenPalaceProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 2, palms: 3 });
  S.addMughalBuilding(k, { x: 0, z: -2.8, w: 4.4, h: 2.0, d: 2.0, wall: '#bf5e4b', dome: '#d07a65', domes: 1, chhatris: true });
  S.addCharbagh(k, 0, 0.2, 1.6, "#7da853", "#cca27e");
  S.addHaveli(k, -4.1, 0.08, -1.6, 1.3, 1.3, 1.2, "#b55845", "#e2c5a8", 2, 0.25);
  S.addCrowd(k, 10, -0.4, 1.8);
}

export function RedDomeGardenPalace({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: RedDomeGardenPalaceProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly RedDomeGardenPalace diorama" />;
}

export default RedDomeGardenPalace;
