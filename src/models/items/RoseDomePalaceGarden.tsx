import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface RoseDomePalaceGardenProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 3, palms: 3 });
  S.addMughalBuilding(k, { x: -0.3, z: -2.7, w: 4.6, h: 2.0, d: 2.1, wall: '#c76a5c', dome: '#de9484', domes: 1, chhatris: true });
  S.addCharbagh(k, -0.3, 0.2, 1.6, "#7fa855", "#d0a481");
  S.addHaveli(k, 3.9, 0.08, -1.8, 1.4, 1.4, 1.3, "#c06758", "#ead5c0", 2, -0.2);
  S.addCrowd(k, 10, -0.4, 1.8);
}

export function RoseDomePalaceGarden({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: RoseDomePalaceGardenProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly RoseDomePalaceGarden diorama" />;
}

export default RoseDomePalaceGarden;
