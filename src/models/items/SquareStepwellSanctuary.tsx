import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SquareStepwellSanctuaryProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.1, boatCount: 2, palms: 2 });
  S.addStepwell(k, { z: -1.2, half: 3.8, tiers: 6, wall: '#ba6f4d', pyramid: true, courtyard: true });
  S.addChhatri(k, k.root, 0, 0.08, -4.3, 1.2, "#ba6f4d", "#d38d65");
  S.addCrowd(k, 12, -0.5, 1.8);
}

export function SquareStepwellSanctuary({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SquareStepwellSanctuaryProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SquareStepwellSanctuary diorama" />;
}

export default SquareStepwellSanctuary;
