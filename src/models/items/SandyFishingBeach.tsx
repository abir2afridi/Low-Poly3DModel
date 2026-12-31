import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SandyFishingBeachProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addLandSlab(k, { top: '#e5cf9e', soil: '#b38b61', rock: '#93755c' });
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-5.6, 0.07, 1.2], [-5.6, 0.07, 5.6], [5.6, 0.07, 5.6], [5.6, 0.07, 0.6], new THREE.Color('#33adc0'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  for (let i = 0; i < 3; i++) {
    k.addBox(k.root, 7.0, 0.03, 0.1, 0, 0.1, 0.9 + i * 0.65, '#eef3f2', { cast: false });
  }
  addGableHouse(k, 2.8, 0.08, -2.6, 1.5, 0.85, 1.1, '#c6a271', '#7e6346', -0.2);
  addGableHouse(k, 4.2, 0.08, -1.4, 1.0, 0.65, 0.9, '#c6a271', '#7e6346', 0.2);
  for (const x of [-2.0, -1.2, -0.4]) k.addBox(k.root, 0.08, 0.6, 0.08, x, 0.35, -0.4, '#8d6840');
  k.addBox(k.root, 2.2, 0.07, 0.6, -1.2, 0.68, -0.4, '#8d6840');
  for (const [x, z, ry] of [[-3.4, 2.2, 0.3], [-1.4, 3.4, -0.25], [1.2, 2.8, 0.4], [3.4, 3.8, -0.3], [-4.2, 0.6, 0.2]] as Array<[number, number, number]>) F.addBoat(k, x, 0.1, z, ry, '#a57442', 0.95);
  for (const [x, z] of [[-4.6, -2.8], [0.4, -3.8], [4.6, -3.4], [4.7, 0.2]]) addPalm(k, x, 0.08, z, 0.9);
  S.addCrowd(k, 10, -0.5, 1.0);
}

export function SandyFishingBeach({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SandyFishingBeachProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SandyFishingBeach diorama" />;
}

export default SandyFishingBeach;
