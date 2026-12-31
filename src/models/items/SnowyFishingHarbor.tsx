import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SnowyFishingHarborProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
addLandSlab(k, { top: '#e7eff4', soil: '#9e866e', rock: '#847b74', snow: true, undersideGlow: false });
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-5.6, 0.07, 0.8], [5.6, 0.07, 0.8], [5.6, 0.07, 5.6], [-5.6, 0.07, 5.6], new THREE.Color('#48a8bd'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  for (const [x, z, ry] of [[-0.4, 2.0, 0.2], [2.4, 2.4, 0.4], [3.8, 4.0, -0.3]] as Array<[number, number, number]>) {
    F.addBoat(k, x, 0.1, z, ry, '#9c6b45', 1.05);
    k.addBox(k.root, 0.36, 0.24, 0.4, x, 0.26, z, '#e6eff4', { cast: false });
  }
  addGableHouse(k, -3.0, 0.08, -2.6, 1.8, 1.05, 1.4, '#9c6b45', '#e9f2f7', 0.15);
  addGableHouse(k, -0.4, 0.08, -3.0, 1.6, 0.95, 1.2, '#b34032', '#e9f2f7', -0.1);
  addGableHouse(k, 2.4, 0.08, -2.4, 1.5, 0.9, 1.2, '#8d6242', '#e9f2f7', 0.2);
  for (const x of [-3.4, -1.4, 0.6]) k.addBox(k.root, 0.08, 0.65, 0.08, x, 0.4, -0.4, '#7c5634');
  k.addBox(k.root, 3.2, 0.07, 0.65, -1.4, 0.75, -0.4, '#7c5634');
  k.addCyl(k.root, 2.2, 2.8, 2.0, 7, -0.4, 1.05, -4.4, '#7e8d99', { rough: 0.94 });
  k.addCyl(k.root, 0.02, 1.8, 1.2, 7, -0.4, 2.65, -4.4, '#e9f2f7', { rough: 0.9 });
  for (const [x, z] of [[-4.8, -2.0], [-4.6, 0.2], [4.6, -2.6], [4.6, 0.4]]) addPine(k, x, 0.08, z, 0.8, true);
  addAnimal(k, -4.2, 0.08, 2.4, 'deer', 0.55, 0.4);
  addAnimal(k, 4.4, 0.08, -0.8, 'deer', 0.5, -0.4);
}

export function SnowyFishingHarbor({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SnowyFishingHarborProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SnowyFishingHarbor diorama" />;
}

export default SnowyFishingHarbor;
