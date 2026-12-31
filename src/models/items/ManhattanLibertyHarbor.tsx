import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface ManhattanLibertyHarborProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addWaterSlab(k, { water: '#2b8b9e', waterDeep: '#4ebbc8', soil: '#9c8060' });
  // Manhattan island
  addIslandPatch(k, 1.5, 0.06, -2.4, 3.3, 2.5, '#8fb064', '#9c8f7a', 0.42);
  k.addBox(k.root, 4.6, 0.06, 3.2, 1.6, 0.5, -2.3, '#b9b8b0');
  const towers: Array<[number, number, number, number, number, string, number]> = [
    [0.2, -3.4, 0.72, 0.72, 6.0, '#7e94a6', 1.3],
    [1.75, -3.0, 0.62, 0.62, 4.9, '#c3b9a5', 0.8],
    [2.85, -3.1, 0.58, 0.58, 3.6, '#8ea6b4', 0],
    [-0.9, -2.9, 0.52, 0.52, 3.1, '#a9a293', 0],
    [0.8, -1.9, 0.55, 0.55, 3.8, '#b5b0a2', 0],
    [1.95, -1.75, 0.48, 0.48, 2.9, '#9e8d79', 0],
    [3.3, -1.9, 0.56, 0.56, 3.3, '#8a9ba8', 0.35],
    [2.5, -1.2, 0.46, 0.46, 2.2, '#b5967d', 0],
    [-0.35, -1.7, 0.44, 0.44, 2.5, '#d0c8b8', 0],
  ];
  for (const [x, z, w, d, h, c, sp] of towers) addTower(k, x, 0.52, z, w, d, h, c, '#54768a', sp);
  // Statue of Liberty island
  addIslandPatch(k, -2.2, 0.06, 0.6, 1.25, 1.0, '#86aa5b', '#9a8f7e', 0.34);
  k.addCyl(k.root, 0.55, 0.72, 0.35, 6, -2.2, 0.48, 0.6, '#b9aa92');
  k.addBox(k.root, 0.5, 0.6, 0.5, -2.2, 0.95, 0.6, '#c9b99e');
  k.addCyl(k.root, 0.14, 0.26, 0.85, 7, -2.2, 1.65, 0.6, '#5aa28f');
  k.addRock(k.root, 0.15, -2.2, 2.18, 0.6, '#5aa28f', 0.85, 1.05, 0.85, 0.3);
  k.addRod(k.root, -2.12, 1.95, 0.6, -2.02, 2.55, 0.6, 0.045, '#5aa28f');
  k.addCyl(k.root, 0.06, 0.09, 0.14, 6, -2.02, 2.62, 0.6, '#f0c04a', { emissive: 0.35 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.addRod(k.root, -2.2, 2.22, 0.6, -2.2 + Math.cos(a) * 0.22, 2.38, 0.6 + Math.sin(a) * 0.22, 0.014, '#5aa28f', false);
  }
  // Brooklyn bridge
  k.addBox(k.root, 1.2, 0.4, 3.4, 3.7, 0.3, 1.8, '#8a8377');
  addCableBridge(k, 0.9, 3.3, 4.3, 0.1, 0.65, 2.3, '#c6a882', 0.72);
  // harbor boats
  F.addBoat(k, -3.6, 0.1, 2.6, 0.5, '#f0eee6', 1.2);
  F.addBoat(k, -0.6, 0.1, 2.3, -0.6, '#cf4d3b', 0.95);
  k.addBox(k.root, 0.08, 0.9, 0.04, -3.7, 0.55, -1.3, '#efeee8', { cast: false });
  k.addCyl(k.root, 0.02, 0.35, 0.55, 3, -3.7, 0.93, -1.3, '#f7f5ed', { ry: Math.PI / 4, cast: false });
  // yellow cabs & trees along shore
  for (const [x, z] of [[1.2, -0.95], [2.2, -0.9], [3.1, -0.95]]) k.addBox(k.root, 0.24, 0.12, 0.14, x, 0.58, z, '#f2bf3e');
  for (const [x, z] of [[-0.5, -2.1], [0.4, -1.4], [3.6, -2.7], [2.7, -0.9]]) addTree(k, x, 0.52, z, 'green', 0.55);
  // helicopter
  k.addBox(k.root, 0.26, 0.14, 0.16, 2.7, 5.3, -3.8, '#e6e8ea');
  k.addBox(k.root, 0.9, 0.02, 0.05, 2.7, 5.44, -3.8, '#444a52', { cast: false });
}

export function ManhattanLibertyHarbor({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: ManhattanLibertyHarborProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ede7dd' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly ManhattanLibertyHarbor diorama" />;
}

export default ManhattanLibertyHarbor;
