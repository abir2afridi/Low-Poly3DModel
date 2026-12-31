import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TropicalPalmPaddyHamletProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
addLandSlab(k, { top: '#8caf5c', soil: '#a07a55', rock: '#857262' });
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-1.8, 0.07, -1.4], [3.0, 0.07, -1.4], [5.5, 0.07, 5.5], [-4.2, 0.07, 5.5], new THREE.Color('#42b4c2'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  for (let i = 0; i < 4; i++) {
    k.addBox(k.root, 3.2 - i * 0.2, 0.08, 0.55, 1.4, 0.1 + i * 0.04, 1.1 + i * 0.68, i % 2 ? '#a8c864' : '#7fb956', { cast: false });
  }
  addGableHouse(k, -2.6, 0.08, -2.6, 2.0, 0.95, 1.4, '#b59264', '#7a593d', 0.1);
  addGableHouse(k, 1.0, 0.08, -3.0, 1.6, 0.85, 1.2, '#b59264', '#7a593d', -0.2);
  k.addBox(k.root, 2.2, 0.07, 0.5, -2.6, 0.4, -1.2, '#8d6840');
  for (const x of [-3.4, -1.8]) k.addCyl(k.root, 0.05, 0.06, 0.7, 6, x, 0.4, -1.2, '#7c5634');
  for (const [x, z] of [[-4.6, -3.4], [-4.6, 0.4], [4.4, -3.6], [4.6, -0.8], [-3.8, 3.8], [4.2, 3.6]]) addPalm(k, x, 0.08, z, 0.95);
  for (const [x, z, ry] of [[-1.0, 2.4, 0.3], [1.6, 3.4, -0.3], [-2.4, 4.2, 0.2]] as Array<[number, number, number]>) F.addBoat(k, x, 0.1, z, ry, '#a57442', 0.85);
}

export function TropicalPalmPaddyHamlet({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TropicalPalmPaddyHamletProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TropicalPalmPaddyHamlet diorama" />;
}

export default TropicalPalmPaddyHamlet;
