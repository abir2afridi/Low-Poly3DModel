import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TropicalFishingBeachProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addLandSlab(k, { top: '#e2cb9d', soil: '#b28a62', rock: '#92745c' });
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-5.6, 0.07, 1.8], [-1.2, 0.07, 1.5], [0.8, 0.07, 5.6], [-5.6, 0.07, 5.6], new THREE.Color('#3db4c4'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  k.addCyl(k.root, 2.2, 2.8, 1.7, 8, 2.0, 0.9, -2.6, '#7fa05c', { rough: 0.94 });
  F.addWaterfall(k, 0.6, 1.3, -1.6, 0.42, 1.2);
  addGableHouse(k, 1.2, 0.08, -2.4, 1.5, 0.8, 1.2, '#c9a878', '#7c6246', 0.2);
  addGableHouse(k, 3.8, 0.08, -1.4, 1.2, 0.7, 1.0, '#c9a878', '#7c6246', -0.25);
  for (const x of [-3.6, -2.6]) k.addBox(k.root, 0.08, 0.65, 0.08, x, 0.4, -0.4, '#8e673f');
  k.addBox(k.root, 2.4, 0.07, 0.7, -3.1, 0.75, -0.4, '#8e673f');
  for (const [x, z, ry] of [[-3.4, 2.8, 0.4], [-1.8, 3.6, -0.3], [0.2, 4.2, 0.2], [-4.3, 1.2, -0.5]] as Array<[number, number, number]>) F.addBoat(k, x, 0.1, z, ry, '#a57442', 1.0);
  for (const [x, z] of [[-4.6, -3.5], [4.6, -3.2], [4.5, 0.8], [-0.4, -4.2]]) addPalm(k, x, 0.08, z, 0.95);
  addPagoda(k, 4.2, 0.9, -3.6, 2, 0.85, '#d6a046', '#43484b', 0, true);
  S.addCrowd(k, 10, -0.5, 2.0);
}

export function TropicalFishingBeach({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TropicalFishingBeachProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TropicalFishingBeach diorama" />;
}

export default TropicalFishingBeach;
