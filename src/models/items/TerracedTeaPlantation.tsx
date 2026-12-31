import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TerracedTeaPlantationProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addLandSlab(k, { top: '#79a452', soil: '#a0714c', rock: '#84634c' });
  for (let i = 0; i < 6; i++) {
    k.addCyl(k.root, 2.4 - i * 0.24, 2.6 - i * 0.24, 0.34, 10, -0.3, 0.2 + i * 0.32, -1.7, i % 2 ? '#67a04b' : '#7db45a', { rough: 0.94 });
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * Math.PI * 2 + i * 0.4;
      const r = 2.0 - i * 0.24;
      k.addRock(k.root, 0.14, -0.3 + Math.cos(a) * r, 0.4 + i * 0.32, -1.7 + Math.sin(a) * r, '#4f8c45', 1.4, 0.7, 1.0, a);
    }
  }
  addGableHouse(k, -0.4, 2.25, -1.7, 1.2, 0.65, 1.0, '#d9c6a6', '#9d5340', 0.3);
  k.addCyl(k.root, 0.1, 0.1, 0.9, 6, 0.4, 2.7, -1.5, '#a57442');
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [1.2, 0.08, -1.0], [2.2, 0.08, -1.0], [4.2, 0.08, 5.5], [1.6, 0.08, 5.5], new THREE.Color('#47b3c2'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  F.addWaterfall(k, 1.7, 1.9, -0.9, 0.45, 1.8);
  for (const [x, z] of [[-4.5, -2.5], [-4.2, 1.5], [4.5, -3.0], [4.6, 1.2]]) addTree(k, x, 0.08, z, 'green', 0.85);
  for (const [x, z] of [[-4.6, -0.4], [4.6, 0.2]]) addPalm(k, x, 0.08, z, 0.8);
  S.addCrowd(k, 8, 0.5, 4.5);
}

export function TerracedTeaPlantation({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TerracedTeaPlantationProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TerracedTeaPlantation diorama" />;
}

export default TerracedTeaPlantation;
