import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface WoodlandCreekDioramaProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
addSquarePlinth(k, 5.7, { top: '#84ab57', soil: '#a07b56', deep: '#6e5847' });
  addGableHouse(k, -2.8, 0.06, -2.4, 2.2, 1.3, 1.6, '#b28a5c', '#6b4e38', 0.15);
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-0.8, 0.07, -1.4], [0.4, 0.07, -1.4], [2.2, 0.07, 5.6], [-1.4, 0.07, 5.6], new THREE.Color('#46b1c0'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  addArchBridge(k, -1.1, 0.14, 0.9, 0.9, 0.14, 1.2, 0.55, '#a87c50', 0.3);
  addGiantTree(k, 3.2, 0.06, -2.2, 1.0, true);
  F.addRopeBridge(k, 2.4, 1.9, -1.8, 4.2, 0.4, -0.4, 0.4);
  for (const [x, z] of [[-4.6, -3.8], [-4.4, 1.4], [-3.8, 4.0], [4.6, 2.8]]) addPine(k, x, 0.06, z, 0.8);
  addTree(k, 4.4, 0.06, 0.6, 'green', 0.8);
  addAnimal(k, -3.2, 0.06, 2.6, 'deer', 0.5, 0.3);
  F.addLantern(k, k.root, -1.4, 0.1, -1.0, 0.7);
}

export function WoodlandCreekDiorama({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: WoodlandCreekDioramaProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly WoodlandCreekDiorama diorama" />;
}

export default WoodlandCreekDiorama;
