import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SteppedTerracottaGhatProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 1.7, boatCount: 3, palms: 2 });
  S.addStepwell(k, { z: -2.0, half: 3.0, tiers: 5, wall: '#b96c4a', pyramid: true });
  k.addCyl(k.root, 1.15, 1.3, 0.36, 12, 2.6, 0.28, 0.3, "#c68c66");
  k.addCyl(k.root, 0.85, 0.85, 0.04, 12, 2.6, 0.48, 0.3, "#4eb3c0");
  addArchBridge(k, 1.5, 0.14, 0.3, 3.6, 0.14, 1.1, 0.5, "#c48f6c", 0.25);
  S.addCrowd(k, 12, -0.5, 1.5);
}

export function SteppedTerracottaGhat({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SteppedTerracottaGhatProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SteppedTerracottaGhat diorama" />;
}

export default SteppedTerracottaGhat;
