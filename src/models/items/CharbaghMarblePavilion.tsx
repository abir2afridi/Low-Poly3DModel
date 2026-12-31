import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface CharbaghMarblePavilionProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.2, boatCount: 1, palms: 2 });
  k.addBox(k.root, 8.6, 0.28, 0.35, 0, 0.24, -3.6, "#b65c46");
  k.addBox(k.root, 0.35, 0.28, 7.4, -4.2, 0.24, 0, "#b65c46");
  k.addBox(k.root, 0.35, 0.28, 7.4, 4.2, 0.24, 0, "#b65c46");
  S.addCharbagh(k, 0, -0.4, 3.4, "#7fa855", "#c9a17d");
  S.addMughalBuilding(k, { x: 0, z: -2.8, w: 2.4, h: 1.6, d: 1.6, wall: '#e8e4dc', dome: '#e8e4dc', domes: 1, chhatris: true });
  S.addHaveli(k, -3.6, 0.08, -2.8, 1.3, 1.3, 1.2, "#b65c46", "#e2d2bc", 2, 0.2);
  S.addHaveli(k, 3.6, 0.08, -2.8, 1.3, 1.3, 1.2, "#b65c46", "#e2d2bc", 2, -0.2);
  S.addCrowd(k, 10, -0.5, 1.9);
}

export function CharbaghMarblePavilion({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CharbaghMarblePavilionProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CharbaghMarblePavilion diorama" />;
}

export default CharbaghMarblePavilion;
