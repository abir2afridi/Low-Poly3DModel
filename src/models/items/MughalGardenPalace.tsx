import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface MughalGardenPalaceProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 2, palms: 3 });
  S.addMughalBuilding(k, { x: 0, z: -2.9, w: 4.2, h: 2.0, d: 2.0, wall: '#c26a4e', dome: '#d8bda8', domes: 3, chhatris: true });
  S.addCharbagh(k, 0, 0.1, 1.75, "#7aa654", "#d0a684");
  S.addHaveli(k, -4.2, 0.08, -1.8, 1.4, 1.3, 1.3, "#b96548", "#e2c6a8", 2, 0.25);
  S.addHaveli(k, 4.2, 0.08, -1.8, 1.4, 1.3, 1.3, "#b96548", "#e2c6a8", 2, -0.25);
  S.addCrowd(k, 10, -0.5, 1.7);
}

export function MughalGardenPalace({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MughalGardenPalaceProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MughalGardenPalace diorama" />;
}

export default MughalGardenPalace;
