import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface SummerPalaceLakeProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addWaterSlab(k, { water: '#3aa7b8', waterDeep: '#5ac7d2', soil: '#9d8360' });
  // Longevity hill at back
  k.addCyl(k.root, 3.0, 3.8, 1.5, 9, 0.4, 0.8, -3.0, '#7e9660', { rough: 0.94 });
  k.addCyl(k.root, 2.1, 2.6, 1.1, 9, 0.4, 2.05, -3.0, '#8aa46a', { rough: 0.94 });
  k.addCyl(k.root, 1.2, 1.5, 0.6, 9, 0.4, 2.85, -3.0, '#9bad79', { rough: 0.94 });
  // golden pagoda + white stupa + halls
  addPagoda(k, 0.4, 3.1, -3.0, 4, 1.4, '#b8422f', '#e2a93c', 0, true);
  k.addCyl(k.root, 0.24, 0.34, 0.9, 8, -1.5, 2.3, -3.4, '#ebe7db');
  k.addCyl(k.root, 0.02, 0.24, 0.35, 8, -1.5, 2.92, -3.4, '#ebe7db');
  addPagoda(k, 2.4, 1.6, -2.3, 2, 1.1, '#b8422f', '#e2a93c', 0.2, true);
  F.addStairRun(k, 0.4, 0.1, -0.9, 0.4, 3.1, -2.2, 12, 0.75, '#c8bfae');
  // long covered corridor along shoreline
  for (let i = 0; i < 8; i++) {
    const x = -4.6 + i * 0.62, z = 0.6 - Math.sin(i * 0.4) * 0.25;
    k.addBox(k.root, 0.08, 0.55, 0.08, x, 0.38, z, '#b24130');
  }
  k.addBox(k.root, 4.7, 0.1, 0.55, -2.4, 0.7, 0.45, '#3e4b48');
  // stone 17-arch bridge to right island
  addArchBridge(k, 1.6, 0.12, 0.5, 4.7, 0.12, 2.2, 0.68, '#d9d2c3', 0.55);
  addIslandPatch(k, 4.4, 0.06, 2.5, 1.1, 0.85, '#8db060', '#9d8d78', 0.3);
  addPagoda(k, 4.5, 0.35, 2.5, 2, 0.9, '#b24130', '#3c4445', 0.3, false);
  // marble boat onshore
  k.addBox(k.root, 1.3, 0.35, 0.45, -3.5, 0.3, 0.85, '#e6e2d6');
  k.addBox(k.root, 0.7, 0.22, 0.35, -3.5, 0.58, 0.85, '#c9c2b2');
  // dragon boats & lotus
  for (const [x, z, ry] of [[-1.8, 2.8, 0.4], [0.6, 3.2, -0.3], [2.4, 3.8, 0.2], [-3.6, 3.8, -0.5]] as Array<[number, number, number]>) {
    F.addBoat(k, x, 0.1, z, ry, '#a66a3c', 0.95);
    k.addBox(k.root, 0.12, 0.18, 0.3, x, 0.26, z - 0.25, '#d99b3a', { cast: false });
  }
  for (const [x, z] of [[-1.0, 1.9], [1.2, 2.1], [-2.5, 4.2], [3.2, 1.4]]) k.addCyl(k.root, 0.2, 0.2, 0.02, 8, x, 0.09, z, '#6da85a', { cast: false });
  for (const [x, z] of [[-4.8, -0.4], [-2.3, -0.2], [2.9, -0.5], [4.8, -1.0]]) addTree(k, x, 0.12, z, 'willow', 0.82);
  addTorii(k, -4.4, 0.1, -1.4, 0.7, '#b24130', 0.4);
}

export function SummerPalaceLake({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SummerPalaceLakeProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece5d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SummerPalaceLake diorama" />;
}

export default SummerPalaceLake;
