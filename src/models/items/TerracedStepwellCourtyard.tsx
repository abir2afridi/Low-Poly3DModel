import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TerracedStepwellCourtyardProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 1.9, boatCount: 2, palms: 3 });
  S.addStepwell(k, { z: -1.4, half: 3.6, tiers: 6, wall: '#b86d4b', pyramid: true, courtyard: true });
  S.addHaveli(k, 4.0, 0.08, -3.0, 1.4, 1.4, 1.3, "#b86d4b", "#ddb996", 2, -0.2);
  S.addCrowd(k, 12, -0.4, 1.7);
}

export function TerracedStepwellCourtyard({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TerracedStepwellCourtyardProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TerracedStepwellCourtyard diorama" />;
}

export default TerracedStepwellCourtyard;
