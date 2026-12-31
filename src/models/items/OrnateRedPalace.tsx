import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface OrnateRedPalaceProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.1, boatCount: 2, palms: 3 });
  S.addHaveli(k, -0.4, 0.08, -2.7, 5.2, 2.3, 2.1, "#b45c45", "#dfc4a8", 3);
  S.addOnionDome(k, k.root, -0.4, 2.4, -2.7, 0.42, "#d08063");
  S.addChhatri(k, k.root, -2.3, 2.4, -1.9, 1.0, "#b45c45", "#d08063");
  S.addChhatri(k, k.root, 1.5, 2.4, -1.9, 1.0, "#b45c45", "#d08063");
  S.addCharbagh(k, -0.4, 0.3, 1.5, "#7ba653", "#c99d79");
  S.addCrowd(k, 12, -0.5, 1.8);
}

export function OrnateRedPalace({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: OrnateRedPalaceProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly OrnateRedPalace diorama" />;
}

export default OrnateRedPalace;
