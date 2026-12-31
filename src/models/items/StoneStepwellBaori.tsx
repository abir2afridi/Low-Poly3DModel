import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface StoneStepwellBaoriProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.4, boatCount: 2, palms: 2 });
  S.addStepwell(k, { z: -1.0, half: 3.8, tiers: 6, wall: '#b4ab99', pyramid: false, courtyard: true });
  S.addMughalBuilding(k, { x: 3.6, y: 0.08, z: -3.0, w: 1.6, h: 1.4, d: 1.4, wall: "#d6cfc2", domes: 1, chhatris: false, stairs: false });
  S.addCrowd(k, 12, -2, 2.0);
}

export function StoneStepwellBaori({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: StoneStepwellBaoriProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly StoneStepwellBaori diorama" />;
}

export default StoneStepwellBaori;
