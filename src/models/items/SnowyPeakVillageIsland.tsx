import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SnowyPeakVillageIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#e7eff4', soil: '#a08871', rock: '#857d76', snow: true, waterfalls: [[2.6, 4.5, 0.45, 2.1]] });
  k.addCyl(k.root, 2.0, 2.6, 2.4, 7, -0.8, 1.25, -2.4, '#7a8a98', { rough: 0.94 });
  k.addCyl(k.root, 0.02, 1.7, 1.5, 7, -0.8, 3.15, -2.4, '#e9f2f7', { rough: 0.9 });
  addGableHouse(k, 1.4, 0.08, -1.3, 1.8, 1.05, 1.4, '#8d5e3e', '#6b4b34', -0.2);
  k.addCyl(k.root, 1.25, 1.3, 0.05, 12, -2.4, 0.1, 1.6, '#7cc4d2', { cast: false });
  for (const [x, z] of [[1.4, -2.4], [4.0, 0.8]]) {
    k.addCyl(k.root, 0.05, 0.06, 1.6, 6, x, 0.85, z, '#5a636c');
    k.addCyl(k.root, 0.6, 0.6, 0.05, 8, x, 1.68, z, '#5a636c', { rx: Math.PI / 2 });
  }
  k.addRod(k.root, 1.4, 1.68, -2.4, 4.0, 1.68, 0.8, 0.02, '#5a636c', false);
  k.addBox(k.root, 0.3, 0.08, 0.16, 2.7, 1.15, -0.8, '#c94a38', { cast: false });
  for (const [x, z] of [[-4.0, -1.0], [-3.2, 3.2], [3.8, -2.6], [3.6, 3.0]]) addPine(k, x, 0.08, z, 0.8, true);
  addAnimal(k, -2.6, 0.08, 3.2, 'deer', 0.5, 0.4);
}

export function SnowyPeakVillageIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SnowyPeakVillageIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SnowyPeakVillageIsland diorama" />;
}

export default SnowyPeakVillageIsland;
