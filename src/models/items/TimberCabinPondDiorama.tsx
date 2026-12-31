import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TimberCabinPondDioramaProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
addSquarePlinth(k, 5.7, { top: '#7fa855', soil: '#9f7853', deep: '#6c5645' });
  addGableHouse(k, -2.2, 0.06, -2.6, 2.6, 1.35, 1.8, '#9c7248', '#5d4836', 0.08);
  k.addBox(k.root, 2.8, 0.08, 0.55, -2.2, 0.38, -1.6, '#8c623e');
  k.addCyl(k.root, 2.1, 2.15, 0.04, 14, 0.8, 0.08, 1.4, '#45b2c0');
  k.root.children[k.root.children.length - 1].scale.z = 0.65;
  addGiantTree(k, 3.2, 0.06, -2.2, 1.0, true);
  F.addRopeBridge(k, 2.3, 1.85, -1.8, 4.0, 0.4, -0.6, 0.4);
  addWaterwheel(k, -4.0, 0.45, -1.2, 0.4);
  for (const [x, z] of [[-4.6, -4.0], [-4.6, 2.6], [4.6, 2.6]]) addPine(k, x, 0.06, z, 0.8);
  for (const [x, z] of [[-0.2, 1.0], [1.0, 1.8], [1.6, 0.8]]) k.addBox(k.root, 0.15, 0.11, 0.22, x, 0.14, z, '#e8d8a2', { cast: false });
  addAnimal(k, -3.0, 0.06, 2.6, 'deer', 0.5, -0.4);
}

export function TimberCabinPondDiorama({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TimberCabinPondDioramaProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TimberCabinPondDiorama diorama" />;
}

export default TimberCabinPondDiorama;
