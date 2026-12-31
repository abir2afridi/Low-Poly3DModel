import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SunkenStepwellTempleProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.1, boatCount: 1, palms: 2 });
  S.addStepwell(k, { z: -1.2, half: 3.7, tiers: 5, wall: '#bf7350', pyramid: true, courtyard: true });
  S.addTerracottaHall(k, { x: -4.0, y: 0.08, z: -3.2, w: 1.5, h: 1.2, d: 1.2, domeRows: 1, domeCols: 2, turret: false });
  S.addCrowd(k, 10, -0.4, 1.8);
}

export function SunkenStepwellTemple({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SunkenStepwellTempleProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SunkenStepwellTemple diorama" />;
}

export default SunkenStepwellTemple;
