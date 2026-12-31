import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TerracottaStepwellLabyrinthProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 1, palms: 2 });
  S.addStepwell(k, { z: -1.0, half: 3.9, tiers: 7, wall: '#b96d4c', pyramid: true, courtyard: true });
  S.addShikharaTemple(k, -4.2, 0.08, -3.4, 0.4, "#b96d4c");
  S.addCrowd(k, 10, -0.5, 1.7);
}

export function TerracottaStepwellLabyrinth({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TerracottaStepwellLabyrinthProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TerracottaStepwellLabyrinth diorama" />;
}

export default TerracottaStepwellLabyrinth;
