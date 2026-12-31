import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface MediterraneanCliffHarborAltProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
addWaterSlab(k, { water: '#2ca3b8', waterDeep: '#55c8d2', soil: '#b3916b', crystals: false });
  k.addCyl(k.root, 2.6, 3.4, 1.3, 9, -1.0, 0.7, -3.2, '#c9a77d', { rough: 0.94 });
  k.addCyl(k.root, 1.9, 2.3, 0.45, 9, -1.0, 1.55, -3.2, '#d4b48b', { rough: 0.94 });
  const houses: Array<[number, number, number, number, string]> = [
    [-2.4, -3.2, 0.9, 1.2, '#e6c88e'], [-1.2, -3.5, 1.0, 1.5, '#d4725a'], [0.2, -3.4, 1.1, 1.7, '#d98b6a'],
    [-2.2, -1.6, 0.9, 1.0, '#ead1a2'], [-0.9, -1.9, 1.0, 1.3, '#c96b52'], [0.5, -2.0, 0.95, 1.1, '#e3b57d'],
    [2.6, -2.9, 0.9, 1.4, '#e6c88e'], [3.4, -1.7, 0.85, 1.0, '#d98b6a'],
  ];
  for (const [x, z, s, h, c] of houses) {
    const y = (z < -3.0 && x > -2.6 && x < 1.0) ? 1.75 : 0.55;
    k.addBox(k.root, s, h, s, x, y + h / 2, z, c);
    k.addCyl(k.root, 0.03, s * 0.72, 0.28, 4, x, y + h + 0.14, z, '#ad5340', { ry: Math.PI / 4 });
    k.addBox(k.root, 0.16, 0.24, 0.05, x, y + h * 0.55, z + s / 2 + 0.02, '#5c493c', { cast: false });
  }
  k.addCyl(k.root, 0.16, 0.2, 1.5, 8, 2.0, 1.3, -3.6, '#d8bd96');
  S.addOnionDome(k, k.root, 2.0, 2.05, -3.6, 0.22, '#c96b52');
  k.addRock(k.root, 1.3, 4.0, 0.9, 0.4, '#b9a68a', 0.8, 1.2, 0.9, 0.4);
  for (const [x, z, ry] of [[-2.4, 1.8, 0.3], [0.2, 2.4, -0.4], [2.6, 3.0, 0.2], [-0.8, 4.0, -0.3], [3.4, 1.4, 0.5]] as Array<[number, number, number]>) F.addBoat(k, x, 0.1, z, ry, '#a57442', 0.95);
  addPalm(k, -4.6, 0.08, 0.4, 0.85); addPalm(k, 4.6, 0.08, -1.2, 0.8);
}

export function MediterraneanCliffHarborAlt({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MediterraneanCliffHarborAltProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MediterraneanCliffHarborAlt diorama" />;
}

export default MediterraneanCliffHarborAlt;
