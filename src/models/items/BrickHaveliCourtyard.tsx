import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface BrickHaveliCourtyardProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 1.9, boatCount: 2, palms: 2 });
  S.addHaveli(k, -0.6, 0.08, -2.6, 4.2, 2.3, 2.0, "#a95640", "#decbb2", 3);
  S.addHaveli(k, -4.1, 0.08, -0.8, 1.5, 1.4, 1.5, "#b06146", "#decbb2", 2, 0.25);
  S.addHaveli(k, 3.8, 0.08, -1.0, 1.6, 1.5, 1.5, "#b06146", "#decbb2", 2, -0.25);
  S.addCharbagh(k, -0.4, 0.3, 1.4, "#79a652", "#caa27d");
  S.addCrowd(k, 10, -0.3, 1.6);
}

export function BrickHaveliCourtyard({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: BrickHaveliCourtyardProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly BrickHaveliCourtyard diorama" />;
}

export default BrickHaveliCourtyard;
