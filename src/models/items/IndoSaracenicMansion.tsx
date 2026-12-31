import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface IndoSaracenicMansionProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 2, palms: 3 });
  S.addHaveli(k, -0.4, 0.08, -2.6, 5.0, 2.2, 2.1, "#b66247", "#e1c8ae", 3);
  for (const x of [-2.3, -0.4, 1.5]) S.addOnionDome(k, k.root, x, 2.3, -2.6, 0.34, "#c67c5f");
  S.addChhatri(k, k.root, -2.3, 2.3, -1.8, 0.9, "#b66247", "#c67c5f");
  S.addChhatri(k, k.root, 1.5, 2.3, -1.8, 0.9, "#b66247", "#c67c5f");
  S.addCharbagh(k, -0.4, 0.3, 1.45, "#79a652", "#caa27e");
  S.addCrowd(k, 10, -0.4, 1.8);
}

export function IndoSaracenicMansion({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: IndoSaracenicMansionProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly IndoSaracenicMansion diorama" />;
}

export default IndoSaracenicMansion;
