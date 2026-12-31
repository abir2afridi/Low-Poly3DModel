import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SteppedSandstoneTempleProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 2, palms: 2 });
  S.addStepwell(k, { z: -1.5, half: 3.4, tiers: 6, wall: '#b96e4c', pyramid: true });
  S.addHaveli(k, -4.0, 0.08, -3.4, 1.5, 1.3, 1.3, "#b76a4b", "#d9b590", 2, 0.2);
  S.addHaveli(k, 4.0, 0.08, -3.4, 1.5, 1.3, 1.3, "#b76a4b", "#d9b590", 2, -0.2);
  S.addCrowd(k, 10, 0, 1.7);
}

export function SteppedSandstoneTemple({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SteppedSandstoneTempleProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SteppedSandstoneTemple diorama" />;
}

export default SteppedSandstoneTemple;
