import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface GoldenGateBayCityProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addWaterSlab(k, { water: '#2a8fa4', waterDeep: '#4fbdc9', soil: '#9e8361' });
  // SF peninsula
  addIslandPatch(k, 2.7, 0.06, -1.7, 2.7, 3.4, '#89ab5b', '#9c8a72', 0.65);
  addIslandPatch(k, -4.1, 0.06, -2.3, 1.5, 1.8, '#7ba054', '#9a866d', 0.7);
  // hills
  k.addCyl(k.root, 1.5, 2.1, 1.2, 8, 1.6, 0.7, -3.1, '#82a45a', { rough: 0.94 });
  k.addCyl(k.root, 1.1, 1.5, 0.9, 8, 3.5, 0.55, -0.2, '#7ea153', { rough: 0.94 });
  // Golden Gate bridge
  addCableBridge(k, -4.4, -1.4, -0.3, 1.7, 1.25, 3.1, '#d24d34', 0.92);
  // downtown towers & Transamerica pyramid
  addTower(k, 3.6, 0.7, -2.1, 0.55, 0.55, 3.4, '#c8c2b5', '#57778a', 0);
  addTower(k, 4.2, 0.7, -1.4, 0.45, 0.45, 2.5, '#9ba8b2', '#55768a', 0.25);
  addTower(k, 3.2, 0.7, -1.3, 0.45, 0.45, 2.0, '#b29b84', '#55768a', 0);
  k.addCyl(k.root, 0.02, 0.42, 3.0, 4, 4.05, 2.25, -2.55, '#d6d2c8', { ry: Math.PI / 4 });
  // hilltop lighthouse + winding road
  k.addCyl(k.root, 0.16, 0.22, 1.1, 8, 1.5, 1.85, -3.2, '#e8e3d6');
  k.addCyl(k.root, 0.12, 0.12, 0.2, 8, 1.5, 2.48, -3.2, '#f2c650', { emissive: 0.4 });
  const road: Array<[number, number]> = [[1.4, -2.5], [2.1, -2.0], [1.6, -1.3], [2.5, -0.8], [2.2, 0.2]];
  for (let i = 0; i < road.length - 1; i++) {
    const [ax, az] = road[i], [bx, bz] = road[i + 1];
    k.addBox(k.root, 0.34, 0.03, Math.hypot(bx - ax, bz - az), (ax + bx) / 2, 0.85 - i * 0.1, (az + bz) / 2, '#b5afa2', { ry: Math.atan2(bx - ax, bz - az), cast: false });
  }
  // Victorian houses row
  for (const [x, z, c] of [[2.6, -2.3, '#9fc5b5'], [3.0, -2.0, '#d9c38e'], [3.4, -1.7, '#c9a6a0']] as Array<[number, number, string]>) {
    k.addBox(k.root, 0.42, 0.5, 0.42, x, 0.9, z, c);
    k.addCyl(k.root, 0.02, 0.34, 0.26, 4, x, 1.28, z, '#7d5a45', { ry: Math.PI / 4 });
  }
  // piers + red boathouse
  for (const z of [0.1, 1.2, 2.3]) k.addBox(k.root, 1.8, 0.14, 0.45, 2.4, 0.25, z, '#a97d4f');
  k.addBox(k.root, 0.8, 0.36, 0.5, 1.75, 0.48, 1.2, '#cd533c');
  // small island with lighthouse
  addIslandPatch(k, -0.4, 0.06, 2.3, 1.05, 0.72, '#8fb063', '#9e8e78', 0.35);
  k.addBox(k.root, 0.62, 0.32, 0.42, -0.55, 0.52, 2.25, '#e6e1d4');
  k.addCyl(k.root, 0.09, 0.12, 0.72, 7, -0.05, 0.7, 2.25, '#e8e3d6');
  F.addBoat(k, -2.2, 0.1, 0.4, 0.6, '#f2f0ea', 1.05);
  F.addBoat(k, -1.5, 0.1, 2.9, -0.4, '#d8573c', 0.8);
  for (const [x, z] of [[4.6, -3.4], [1.1, -2.0], [4.4, 1.1]]) addTree(k, x, 0.7, z, 'green', 0.6);
}

export function GoldenGateBayCity({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: GoldenGateBayCityProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ede7dc' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly GoldenGateBayCity diorama" />;
}

export default GoldenGateBayCity;
