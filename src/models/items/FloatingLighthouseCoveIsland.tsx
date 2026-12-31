import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface FloatingLighthouseCoveIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#86ad5a', soil: '#a17c56', waterfalls: [[-3.4, 3.8, 0.6, 2.3], [2.2, 4.8, 0.5, 2.0]] });
  k.addCyl(k.root, 1.2, 1.6, 1.2, 8, -2.6, 0.65, -2.4, '#9a9182', { rough: 0.94 });
  for (let i = 0; i < 6; i++) k.addCyl(k.root, 0.24 - i * 0.012, 0.27 - i * 0.012, 0.5, 10, 0.2, 0.3 + i * 0.5, -1.6, i % 2 ? '#cf4d38' : '#f0ece4');
  k.addCyl(k.root, 0.28, 0.28, 0.16, 10, 0.2, 3.35, -1.6, '#3c4348');
  k.addCyl(k.root, 0.02, 0.3, 0.3, 10, 0.2, 3.58, -1.6, '#cf4d38');
  k.addGlow(0.2, 3.2, -1.6, 0.95, 0.45);
  addGableHouse(k, 0.8, 0.08, -1.4, 1.4, 0.8, 1.1, '#d8c6a6', '#7a5b42', 0.2);
  k.addBox(k.root, 1.6, 0.1, 2.4, 2.5, 0.28, 1.6, '#a6794e');
  for (const x of [1.9, 3.1]) for (const z of [0.7, 2.4]) k.addCyl(k.root, 0.05, 0.06, 0.45, 6, x, 0.1, z, '#7c5634');
  F.addBoat(k, 2.4, 0.1, 4.3, 0.2, '#a57442', 0.85);
  addPine(k, -3.9, 0.08, 0.6, 0.8); addPine(k, 3.8, 0.08, -2.8, 0.85);
  addPalm(k, 4.0, 0.08, 1.2, 0.8);
  F.addCloud(k, -4.2, 3.8, -2.2, 0.6);
}

export function FloatingLighthouseCoveIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: FloatingLighthouseCoveIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly FloatingLighthouseCoveIsland diorama" />;
}

export default FloatingLighthouseCoveIsland;
