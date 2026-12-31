import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface HilltopFortShrineProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addLandSlab(k, { top: '#8aa95c', soil: '#a46f4b', rock: '#87624d' });
  k.addCyl(k.root, 3.1, 3.7, 1.6, 8, 0, 0.85, -2.0, '#9b8b76', { rough: 0.95 });
  k.addCyl(k.root, 2.2, 2.7, 1.1, 8, 0, 2.15, -2.0, '#a89880', { rough: 0.95 });
  k.addCyl(k.root, 1.1, 1.4, 0.75, 8, 0, 3.05, -2.0, '#b5a58b', { rough: 0.95 });
  k.addCyl(k.root, 0.34, 0.48, 1.8, 8, 0, 4.2, -2.0, '#c46b45');
  S.addOnionDome(k, k.root, 0, 5.1, -2.0, 0.42, '#d98a5e');
  for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [-2.1, -0.8], [2.1, -0.8]]) {
    k.addCyl(k.root, 0.18, 0.24, 0.9, 6, x, 1.4, z, '#b67a58');
    S.addOnionDome(k, k.root, x, 1.85, z, 0.2, '#d08a62');
  }
  F.addStairRun(k, 0, 0.1, 2.4, 0, 3.3, -0.4, 14, 0.9, '#b89d7c');
  F.addWaterfall(k, 2.4, 1.5, -0.8, 0.48, 1.4);
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [1.0, 0.08, 0.2], [3.4, 0.08, 0.2], [4.2, 0.08, 5.5], [-0.4, 0.08, 5.5], new THREE.Color('#42b2c2'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  for (const [x, z] of [[-4.5, -2.5], [-4.4, 1.2], [4.5, -2.0], [4.6, 2.6]]) addPine(k, x, 0.08, z, 0.8);
  addPalm(k, -3.9, 0.08, 2.9, 0.85);
  S.addCrowd(k, 10, 0.5, 4.0);
}

export function HilltopFortShrine({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: HilltopFortShrineProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly HilltopFortShrine diorama" />;
}

export default HilltopFortShrine;
