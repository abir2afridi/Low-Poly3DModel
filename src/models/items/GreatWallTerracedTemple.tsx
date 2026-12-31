import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface GreatWallTerracedTempleProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#7f9f56', soil: '#9a7c56', rock: '#7f776d' });
  // mountain ridge
  const ridge: Array<[number, number, number, number]> = [[-3.3, -1.4, 1.2, 1.2], [-2.1, -2.5, 1.4, 2.0], [-0.6, -3.3, 1.5, 2.7], [0.9, -3.5, 1.3, 2.3], [2.4, -3.0, 1.2, 1.6]];
  for (const [x, z, r, h] of ridge) {
    k.addCyl(k.root, r * 0.85, r * 1.2, h, 7, x, 0.05 + h / 2, z, '#7e8079', { rough: 0.95 });
    k.addCyl(k.root, r * 0.82, r * 0.85, 0.08, 7, x, 0.05 + h + 0.02, z, '#8d9d68', { rough: 0.95 });
  }
  // Great Wall sections following ridge
  for (let i = 0; i < ridge.length - 1; i++) {
    const [ax, az, , ah] = ridge[i], [bx, bz, , bh] = ridge[i + 1];
    const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az);
    const y = 0.05 + (ah + bh) / 2 + 0.14;
    k.addBox(k.root, 0.42, 0.34, len * 1.05, (ax + bx) / 2, y, (az + bz) / 2, '#a9a18f', { ry });
    for (let j = 0; j < 5; j++) {
      const t = (j + 0.5) / 5;
      const mx = ax + (bx - ax) * t, mz = az + (bz - az) * t;
      k.addBox(k.root, 0.12, 0.12, 0.12, mx + 0.17, y + 0.22, mz, '#a9a18f', { cast: false });
      k.addBox(k.root, 0.12, 0.12, 0.12, mx - 0.17, y + 0.22, mz, '#a9a18f', { cast: false });
    }
  }
  for (const [x, z, h] of [[-3.3, -1.4, 1.2], [-0.6, -3.3, 2.7], [2.4, -3.0, 1.6]] as Array<[number, number, number]>) {
    k.addBox(k.root, 0.66, 0.6, 0.66, x, 0.05 + h + 0.4, z, '#a9a18f');
    k.addBox(k.root, 0.74, 0.1, 0.74, x, 0.05 + h + 0.74, z, '#8d8474');
  }
  // hilltop temple complex
  k.addCyl(k.root, 1.5, 1.8, 0.7, 8, 2.2, 0.4, -1.8, '#8d8579');
  addPagoda(k, 2.2, 0.75, -1.9, 3, 1.5, '#a94230', '#3c4143', 0, true);
  addPagoda(k, 3.7, 0.45, -0.7, 2, 1.0, '#a94230', '#3c4143', 0.25, true);
  F.addStairRun(k, 1.4, 0.1, -0.7, 2.0, 0.75, -1.3, 8, 0.6, '#b4ac9c');
  // terraced rice fields right
  for (let i = 0; i < 4; i++) {
    k.addBox(k.root, 2.3 - i * 0.18, 0.12, 0.55, 3.6, 0.1 + i * 0.07, 1.0 + i * 0.62, i % 2 ? '#b9c85e' : '#8fbd55', { cast: false });
    k.addBox(k.root, 2.3 - i * 0.18, 0.05, 0.07, 3.6, 0.17 + i * 0.07, 0.72 + i * 0.62, '#8a7455', { cast: false });
  }
  // canal + bridges + boats
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-5.6, 0.07, 1.8], [1.6, 0.07, 1.3], [2.6, 0.07, 5.5], [-4.4, 0.07, 5.5], new THREE.Color('#3ca9b8'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  addArchBridge(k, -1.3, 0.15, 1.6, -0.9, 0.15, 3.2, 0.62, '#b9b1a0', 0.45);
  addArchBridge(k, 1.4, 0.15, 1.35, 2.2, 0.15, 2.8, 0.6, '#b9b1a0', 0.4);
  F.addBoat(k, -2.8, 0.1, 3.4, 0.4, '#9c6b3f', 0.95);
  F.addBoat(k, 0.4, 0.1, 3.9, -0.3, '#9c6b3f', 0.9);
  // village houses + gate
  addGableHouse(k, -3.5, 0.08, -0.1, 0.85, 0.62, 0.7, '#e5dcc6', '#42474b', 0.15);
  addGableHouse(k, -2.4, 0.08, 0.45, 0.8, 0.58, 0.65, '#e5dcc6', '#42474b', -0.1);
  addArchBridge(k, -4.7, 0.08, -0.6, -4.7, 0.08, 0.4, 0.8, '#9b9488', 0.0, false);
  for (const [x, z] of [[-4.4, 0.9], [-1.9, 0.6], [0.6, 0.2], [4.6, -2.0]]) addTree(k, x, 0.08, z, 'green', 0.6);
  addTree(k, -2.7, 0.08, -0.9, 'autumn', 0.75);
  // waterwheel on right
  k.addCyl(k.root, 0.36, 0.36, 0.08, 10, 4.65, 0.42, 0.1, '#9b7046', { rx: Math.PI / 2 });
}

export function GreatWallTerracedTemple({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: GreatWallTerracedTempleProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ede6d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly GreatWallTerracedTemple diorama" />;
}

export default GreatWallTerracedTemple;
