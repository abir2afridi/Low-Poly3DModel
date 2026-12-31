import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface DesertOasisFortProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addLandSlab(k, { top: '#dfbf88', soil: '#c29a68', rock: '#9e7b58', deep: '#735943' });
  k.addBox(k.root, 8.0, 0.22, 0.3, 0, 0.2, -3.6, '#b9865a');
  k.addBox(k.root, 0.3, 0.22, 6.6, -4.0, 0.2, -0.3, '#b9865a');
  k.addBox(k.root, 0.3, 0.22, 6.6, 4.0, 0.2, -0.3, '#b9865a');
  for (const [x, z] of [[-4.0, -3.6], [4.0, -3.6]]) {
    k.addBox(k.root, 0.85, 1.8, 0.85, x, 0.98, z, '#c49466');
    S.addOnionDome(k, k.root, x, 1.88, z, 0.34, '#c49466');
  }
  S.addHaveli(k, -1.4, 0.08, -2.2, 2.6, 1.6, 1.8, '#c08c60', '#e0bd90', 2);
  k.addCyl(k.root, 1.4, 1.5, 0.06, 14, 1.1, 0.11, 1.0, '#43b1c0');
  for (const [x, z] of [[0.6, 0.7], [1.6, 1.3]]) k.addCyl(k.root, 0.16, 0.16, 0.02, 8, x, 0.15, z, '#69a758', { cast: false });
  k.addCyl(k.root, 0.07, 0.09, 0.9, 6, 3.4, 0.5, 0.5, '#9c7046');
  const mill = k.addCyl(k.root, 0.55, 0.55, 0.07, 8, 3.4, 1.05, 0.5, '#d4b487', { rx: Math.PI / 2 });
  k.ticks.push(({ t }) => { mill.rotation.z = t * 0.6; });
  for (const [x, z] of [[-4.6, 0.8], [4.6, -0.8], [-3.6, 2.8], [3.8, 2.6]]) addPalm(k, x, 0.08, z, 0.9);
  addCactus(k, -2.8, 0.08, 3.2, 0.7);
  for (const [x, z] of [[-2.4, 1.2], [2.0, -0.2], [0.2, 3.0]]) addAnimal(k, x, 0.08, z, 'camel', 0.65, 0.4);
  S.addCrowd(k, 8, -0.5, 2.5);
}

export function DesertOasisFort({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: DesertOasisFortProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly DesertOasisFort diorama" />;
}

export default DesertOasisFort;
