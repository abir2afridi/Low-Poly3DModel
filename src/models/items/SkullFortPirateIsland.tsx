import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SkullFortPirateIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#82aa58', soil: '#a07a55', waterfalls: [[-2.4, 4.4, 0.5, 2.1]] });
  k.addRock(k.root, 1.7, -2.0, 2.0, -2.0, '#a39a8c', 0.95, 1.2, 0.85, 0.3);
  k.addRock(k.root, 0.95, -2.0, 2.4, -1.1, '#b0a698', 0.9, 0.95, 0.8, 0.1);
  for (const x of [-2.5, -1.5]) k.addBox(k.root, 0.44, 0.46, 0.12, x, 2.45, -0.35, '#38322d', { cast: false });
  k.addBox(k.root, 0.28, 0.18, 0.1, -2.0, 1.95, -0.4, '#38322d', { cast: false });
  k.addBox(k.root, 1.6, 1.35, 1.3, 2.0, 0.75, 0.2, '#8c623e');
  k.addBox(k.root, 1.8, 0.12, 1.45, 2.0, 1.48, 0.2, '#62442f');
  for (const [x, z] of [[1.2, -1.2], [2.8, -1.2], [1.2, -2.6], [2.8, -2.6]]) k.addCyl(k.root, 0.08, 0.1, 1.2, 6, x, 0.62, z, '#724e32');
  k.addCyl(k.root, 0.45, 0.65, 0.9, 8, 3.6, 0.55, -0.4, '#a08a6c');
  addTorii(k, 0.2, 0.08, 0.8, 0.6, '#8c623e');
  F.addBoat(k, -0.4, 0.1, 3.5, 0.3, '#6b4428', 1.2);
  addPalm(k, 4.2, 0.08, 1.8, 0.9);
  F.addLantern(k, k.root, 2.0, 1.55, -1.2, 0.7);
}

export function SkullFortPirateIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SkullFortPirateIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SkullFortPirateIsland diorama" />;
}

export default SkullFortPirateIsland;
