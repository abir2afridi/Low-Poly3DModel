import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SnowySkiLodgeLiftProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addLandSlab(k, { top: '#e6eff4', soil: '#9d8269', rock: '#7f7670', snow: true, undersideGlow: false });
  k.addCyl(k.root, 2.2, 2.8, 2.2, 8, -2.8, 1.15, -3.0, '#82909b', { rough: 0.94 });
  k.addCyl(k.root, 0.02, 1.8, 1.3, 8, -2.8, 2.9, -3.0, '#e9f2f7', { rough: 0.9 });
  k.addBox(k.root, 3.6, 0.08, 4.4, -2.2, 0.12, -1.0, '#f0f5f8', { rz: -0.2, cast: false });
  addGableHouse(k, 1.4, 0.15, -1.4, 2.2, 1.3, 1.6, '#8d5e3e', '#6b4b34', -0.18);
  k.addBox(k.root, 0.7, 0.55, 0.7, 2.6, 0.42, -0.5, '#9a6a45');
  // ski lift cables and chairs
  for (const [x, z] of [[0.6, -3.0], [4.3, 1.8]]) {
    k.addCyl(k.root, 0.06, 0.08, 2.2, 6, x, 1.15, z, '#5e656d');
    k.addCyl(k.root, 1.0, 1.0, 0.06, 8, x, 2.25, z, '#5e656d', { rx: Math.PI / 2 });
  }
  k.addRod(k.root, 0.6, 2.25, -3.0, 4.3, 2.25, 1.8, 0.02, '#5e656d', false);
  k.addRod(k.root, 0.6, 2.12, -3.0, 4.3, 2.12, 1.8, 0.02, '#5e656d', false);
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    const cx = 0.6 + 3.7 * t, cz = -3.0 + 4.8 * t;
    k.addRod(k.root, cx, 2.2, cz, cx, 1.55, cz, 0.015, '#5e656d', false);
    k.addBox(k.root, 0.3, 0.08, 0.16, cx, 1.5, cz, '#c94a38', { cast: false });
  }
  k.addBox(k.root, 1.2, 0.07, 0.45, 1.5, 0.35, 2.8, '#a87b50', { ry: 0.35 });
  for (const [x, z] of [[-4.6, -3.6], [-4.6, -1.6], [-1.0, -4.4], [2.5, -3.4], [4.6, -1.6], [4.5, 3.2]]) addPine(k, x, 0.08, z, 0.85, true);
  for (const [x, z] of [[-4.4, 2.2], [3.6, 3.6]]) addAnimal(k, x, 0.08, z, 'deer', 0.55, 0.4);
}

export function SnowySkiLodgeLift({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SnowySkiLodgeLiftProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SnowySkiLodgeLift diorama" />;
}

export default SnowySkiLodgeLift;
