import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface RedShikharaGhatProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 3, palms: 3 });
  S.addShikharaTemple(k, 0, 0.08, -2.3, 1.25, "#b86a49");
  S.addShikharaTemple(k, -3.0, 0.08, -2.8, 0.4, "#b86a49");
  S.addShikharaTemple(k, 3.0, 0.08, -2.8, 0.4, "#b86a49");
  S.addHaveli(k, -4.2, 0.08, -0.6, 1.3, 1.2, 1.2, "#b86a49", "#deba96", 2, 0.2);
  S.addCrowd(k, 12, -0.3, 1.8);
}

export function RedShikharaGhat({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: RedShikharaGhatProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly RedShikharaGhat diorama" />;
}

export default RedShikharaGhat;
