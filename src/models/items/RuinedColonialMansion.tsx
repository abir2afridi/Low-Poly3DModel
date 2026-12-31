import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface RuinedColonialMansionProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 2, palms: 2 });
  S.addHaveli(k, -0.4, 0.08, -2.5, 3.8, 2.0, 1.8, '#b86248', '#dec9b0', 2);
  k.addBox(k.root, 1.9, 1.3, 1.2, 2.5, 0.72, -2.8, '#a9553e', { rz: -0.08 });
  k.addBox(k.root, 2.1, 0.1, 1.35, 2.5, 1.4, -2.8, '#d8c2a6', { rz: -0.08 });
  k.addBox(k.root, 0.5, 0.4, 0.4, -2.5, 2.2, -2.0, '#b86248', { rz: 0.15 });
  addArchBridge(k, 2.2, 0.16, 0.1, 4.2, 0.16, 1.2, 0.55, '#c49d78', 0.28);
  addTree(k, -4.4, 0.08, -1.6, 'green', 0.9);
  S.addCrowd(k, 8, -0.4, 1.6);
}

export function RuinedColonialMansion({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: RuinedColonialMansionProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly RuinedColonialMansion diorama" />;
}

export default RuinedColonialMansion;
