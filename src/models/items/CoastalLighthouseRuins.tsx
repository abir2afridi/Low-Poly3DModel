import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface CoastalLighthouseRuinsProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addWaterSlab(k, { water: '#36a9b9', waterDeep: '#5cc7d0', soil: '#b0926c' });
  addIslandPatch(k, -1.6, 0.06, -1.8, 3.2, 2.4, '#e0c794', '#a78b68', 0.5);
  for (let i = 0; i < 5; i++) k.addCyl(k.root, 0.25 - i * 0.015, 0.28 - i * 0.015, 0.56, 10, -2.6, 0.32 + i * 0.56, -2.2, i % 2 ? '#d44836' : '#f0ece4');
  k.addCyl(k.root, 0.28, 0.28, 0.16, 10, -2.6, 3.1, -2.2, '#3c4348');
  k.addCyl(k.root, 0.02, 0.3, 0.3, 10, -2.6, 3.34, -2.2, '#d44836');
  k.addGlow(-2.6, 2.95, -2.2, 0.85, 0.42);
  addGableHouse(k, -0.4, 0.55, -1.4, 1.2, 0.7, 0.95, '#d6bd94', '#8b6c4c', 0.2);
  k.addBox(k.root, 1.5, 1.6, 1.4, 2.9, 0.85, -2.0, '#b47a58');
  k.addBox(k.root, 1.6, 0.16, 1.5, 2.9, 1.7, -2.0, '#9a6347');
  for (const [x, z] of [[-4.5, 0.2], [4.6, -0.4], [4.3, 2.4]]) addPalm(k, x, 0.08, z, 0.9);
  F.addBoat(k, 0.2, 0.1, 1.8, 0.35, '#a57442', 1.15);
  F.addBoat(k, 2.8, 0.1, 2.8, -0.3, '#a57442', 0.9);
  S.addCrowd(k, 6, -0.8, 1.2);
}

export function CoastalLighthouseRuins({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CoastalLighthouseRuinsProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CoastalLighthouseRuins diorama" />;
}

export default CoastalLighthouseRuins;
