import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface WoodlandFarmIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#7fa853', soil: '#9d7a55', waterfalls: [[2.4, 4.4, 0.5, 2.1]] });
  addGiantTree(k, -2.0, 0.08, -2.0, 1.05, false);
  addGableHouse(k, 1.4, 0.08, -1.8, 2.0, 1.15, 1.5, '#a87a4e', '#5c4836', -0.2);
  k.addBox(k.root, 1.8, 0.06, 1.0, 2.4, 0.1, 0.4, '#b7c866', { cast: false });
  F.addFence(k, 1.5, -0.2, 3.4, -0.2, 0.06);
  F.addFence(k, 1.5, 1.1, 3.4, 1.1, 0.06);
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-0.6, 0.08, -0.6], [0.4, 0.08, -0.6], [1.6, 0.08, 5.4], [-1.4, 0.08, 5.4], new THREE.Color('#48b4c2'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  addArchBridge(k, -0.7, 0.14, 1.0, 0.4, 0.14, 1.8, 0.5, '#a87c50', 0.25);
  for (const [x, z, kind] of [[-4.0, 1.2, 'green'], [4.0, -2.6, 'green'], [-3.4, -3.6, 'pine']] as Array<[number, number, string]>) {
    if (kind === 'pine') addPine(k, x, 0.08, z, 0.85); else addTree(k, x, 0.08, z, 'green', 0.85);
  }
  addAnimal(k, -2.8, 0.08, 2.2, 'deer', 0.55, 0.4);
  addAnimal(k, 2.6, 0.08, 0.4, 'horse', 0.5, -0.3);
}

export function WoodlandFarmIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: WoodlandFarmIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly WoodlandFarmIsland diorama" />;
}

export default WoodlandFarmIsland;
