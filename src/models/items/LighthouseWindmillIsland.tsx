import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface LighthouseWindmillIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
F.addRoundBase(k, { top: '#83ab57', soil: '#9c7c58', waterfalls: [[-2.2, 4.6, 0.6, 2.1], [3.5, 3.6, 0.5, 2.0]] });
  k.addCyl(k.root, 1.8, 2.3, 1.6, 8, -1.2, 0.85, -2.0, '#848d8c', { rough: 0.94 });
  k.addCyl(k.root, 1.1, 1.4, 1.0, 8, 2.0, 0.55, -1.6, '#969a92', { rough: 0.94 });
  const lx = -2.6, lz = -1.2;
  for (let i = 0; i < 5; i++) k.addCyl(k.root, 0.22 - i * 0.014, 0.24 - i * 0.014, 0.55, 10, lx, 0.3 + i * 0.55, lz, i % 2 ? '#d44836' : '#f0ece4');
  k.addCyl(k.root, 0.26, 0.26, 0.18, 10, lx, 3.05, lz, '#3c4348');
  k.addCyl(k.root, 0.02, 0.28, 0.3, 10, lx, 3.28, lz, '#d44836');
  k.addGlow(lx, 2.9, lz, 0.9, 0.45);
  F.addWindmill(k, 3.0, 1.05, -1.6, 1.6, '#efe6d0', '#a07a55', 0.4);
  addGableHouse(k, -0.2, 0.08, -0.4, 1.2, 0.75, 1.0, '#e0d2b8', '#6b5948', 0.2);
  F.addWaterfall(k, 1.0, 1.1, -1.8, 0.4, 1.1);
  for (const [x, z] of [[-3.8, 1.8], [4.0, 1.4], [0.6, 4.2], [-1.6, -4.2], [2.8, -3.8]]) addPine(k, x, 0.08, z, 0.8);
  F.addBoat(k, -1.2, 0.1, 3.6, 0.4, '#a57442', 0.9);
}

export function LighthouseWindmillIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: LighthouseWindmillIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly LighthouseWindmillIsland diorama" />;
}

export default LighthouseWindmillIsland;
