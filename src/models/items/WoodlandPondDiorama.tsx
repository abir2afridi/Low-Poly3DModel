import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface WoodlandPondDioramaProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
addSquarePlinth(k, 5.7, { top: '#80a856', soil: '#a07a54', deep: '#6c5645' });
  addGableHouse(k, -2.6, 0.06, -2.6, 2.0, 1.2, 1.5, '#a87a4e', '#6b4b34', 0.25);
  k.addCyl(k.root, 2.2, 2.25, 0.04, 14, 0.4, 0.08, 1.5, '#45b2c0');
  k.root.children[k.root.children.length - 1].scale.z = 0.68;
  addGiantTree(k, 3.0, 0.06, -2.0, 0.95, true);
  F.addRopeBridge(k, 2.1, 1.8, -1.6, 3.8, 0.4, -0.6, 0.4);
  addWaterwheel(k, -3.6, 0.45, -1.8, 0.42);
  F.addWaterfall(k, -3.6, 0.7, -1.4, 0.4, 0.65);
  addArchBridge(k, -1.2, 0.14, 0.8, 0.2, 0.14, 1.6, 0.5, '#a87c50', 0.25);
  for (const [x, z] of [[-4.6, 0.6], [-4.2, -4.0], [4.6, 2.4]]) addPine(k, x, 0.06, z, 0.75);
  addTree(k, -4.5, 0.06, 3.6, 'green', 0.8);
  for (const [x, z] of [[-0.4, 1.2], [1.2, 2.1]]) k.addBox(k.root, 0.16, 0.12, 0.22, x, 0.14, z, '#e8d8a2', { cast: false });
  addAnimal(k, 0.2, 0.06, 3.6, 'deer', 0.5, 0.4);
}

export function WoodlandPondDiorama({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: WoodlandPondDioramaProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly WoodlandPondDiorama diorama" />;
}

export default WoodlandPondDiorama;
