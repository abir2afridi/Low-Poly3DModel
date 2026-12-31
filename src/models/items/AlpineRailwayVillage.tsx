import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface AlpineRailwayVillageProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
addSquarePlinth(k, 5.7, { top: '#86aa5b', soil: '#9d7a57', deep: '#6b5647' });
  k.addCyl(k.root, 2.4, 3.0, 2.5, 7, -0.8, 1.3, -3.4, '#7b8a96', { rough: 0.94 });
  k.addCyl(k.root, 0.02, 1.9, 1.5, 7, -0.8, 3.25, -3.4, '#e9f2f7', { rough: 0.9 });
  addGableHouse(k, 2.8, 0.06, -2.6, 1.8, 1.1, 1.4, '#a87a4e', '#6b4b34', -0.2);
  addGableHouse(k, -3.4, 0.06, -1.4, 1.5, 0.95, 1.2, '#b89264', '#6b4b34', 0.2);
  // stone viaduct with open arches + train
  for (let i = 0; i < 5; i++) {
    const x = -3.6 + i * 1.8;
    k.addBox(k.root, 0.3, 1.1, 0.7, x, 0.6, 0.8, '#aba294');
    k.addBox(k.root, 1.5, 0.24, 0.7, x + 0.9, 1.05, 0.8, '#aba294');
  }
  k.addBox(k.root, 8.2, 0.14, 0.85, 0, 1.25, 0.8, '#9e9588');
  const train = new THREE.Group(); k.root.add(train);
  for (let i = 0; i < 4; i++) k.addBox(train, 0.46, 0.34, 0.56, -1.5 + i * 0.55, 1.5, 0.8, i === 0 ? '#3b4146' : i === 1 ? '#c94a36' : '#e0b84c');
  F.addWaterfall(k, 2.6, 1.4, -1.4, 0.45, 1.35);
  for (const [x, z] of [[-4.8, -3.8], [4.6, -3.8], [4.6, 2.6], [-4.6, 2.6]]) addPine(k, x, 0.06, z, 0.8, true);
}

export function AlpineRailwayVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: AlpineRailwayVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly AlpineRailwayVillage diorama" />;
}

export default AlpineRailwayVillage;
