import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface JungleWaterfallRuinsIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#6fa052', soil: '#967652', waterfalls: [[0.6, 4.6, 0.7, 2.3], [-3.0, 3.8, 0.4, 2.0]] });
  k.addCyl(k.root, 1.8, 2.3, 2.2, 8, 0.2, 1.15, -2.8, '#7c8776', { rough: 0.95 });
  k.addCyl(k.root, 1.2, 1.6, 0.8, 8, 0.5, 2.6, -2.2, '#8f9a84', { rough: 0.95 });
  F.addWaterfall(k, 0.8, 2.05, -0.2, 0.72, 2.0);
  for (const [x, z] of [[-0.8, -2.0], [1.8, -2.0], [-0.8, -3.2], [1.8, -3.2]]) k.addBox(k.root, 0.14, 1.0, 0.14, x, 0.55, z, '#9a9585');
  k.addBox(k.root, 2.8, 0.14, 1.6, 0.5, 1.05, -2.6, '#8f8a7b');
  k.addCyl(k.root, 0.35, 0.45, 0.8, 6, 0.5, 1.5, -2.6, '#9a9585');
  addGableHouse(k, -3.0, 0.08, -0.8, 1.2, 0.75, 1.0, '#b59264', '#6c5a44', 0.2);
  addPalm(k, -4.0, 0.08, 1.8, 0.95); addPalm(k, 3.8, 0.08, -1.6, 0.9); addPalm(k, 3.6, 0.08, 2.0, 0.8);
  F.addBoat(k, 2.0, 0.1, 3.2, -0.3, '#a57442', 0.85);
}

export function JungleWaterfallRuinsIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: JungleWaterfallRuinsIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly JungleWaterfallRuinsIsland diorama" />;
}

export default JungleWaterfallRuinsIsland;
