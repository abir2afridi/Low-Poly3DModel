import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface NaraDeerTempleProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#86aa5b', soil: '#9c7d58', rock: '#7e756b' });
  // Todaiji hall
  k.addBox(k.root, 3.5, 0.24, 2.6, -1.9, 0.2, -2.3, '#b8ada0');
  k.addBox(k.root, 3.1, 1.25, 2.1, -1.9, 0.95, -2.3, '#a87b4e');
  k.addCyl(k.root, 0.04, 2.35, 0.85, 4, -1.9, 2.02, -2.3, '#3f4447', { ry: Math.PI / 4 });
  k.addBox(k.root, 3.4, 0.12, 2.4, -1.9, 1.58, -2.3, '#6b4e38');
  for (const sx of [-1, 1]) {
    k.addCyl(k.root, 0.05, 0.08, 0.35, 6, -1.9 + sx * 1.35, 2.55, -2.3, '#e0b64a');
  }
  for (const wx of [-2.8, -2.2, -1.6, -1.0]) k.addBox(k.root, 0.26, 0.5, 0.05, wx, 1.0, -1.23, k.glassMat, { cast: false });
  F.addStairRun(k, -1.9, 0.1, -0.25, -1.9, 0.32, -1.15, 6, 1.5, '#b8ada0');
  // five-story pagoda
  addPagoda(k, 2.5, 0.08, -2.9, 5, 1.3, '#8e5d3d', '#3e4346');
  // bamboo & cherry hill behind
  k.addCyl(k.root, 2.0, 2.5, 0.9, 8, 2.4, 0.48, -4.4, '#789c55', { rough: 0.94 });
  for (const [x, z] of [[1.4, -4.6], [2.4, -4.8], [3.4, -4.4]]) addTree(k, x, 0.9, z, 'bamboo', 0.9);
  // stream + bridge
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-5.6, 0.07, 1.4], [1.2, 0.07, 1.0], [2.6, 0.07, 5.5], [-4.0, 0.07, 5.5], new THREE.Color('#41b0be'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  addArchBridge(k, -0.5, 0.14, 1.2, 0.8, 0.14, 2.4, 0.6, '#b7aea0', 0.35);
  F.addWaterfall(k, 4.5, 0.8, 0.8, 0.5, 0.8);
  // deer herd + lanterns + torii
  for (const [x, z, ry] of [[2.9, 1.6, 0.4], [3.8, 2.2, -0.5], [4.4, 1.1, 0.9], [2.1, 2.9, -0.2], [4.7, 3.3, 0.6]] as Array<[number, number, number]>) addAnimal(k, x, 0.08, z, 'deer', 0.58, ry);
  for (const [x, z] of [[-3.6, 0.2], [-2.5, 0.2], [0.7, -0.6], [-0.3, -0.6]]) F.addLantern(k, k.root, x, 0.08, z, 0.8);
  addTorii(k, 4.4, 0.08, -0.7, 0.75, '#c44730', -0.3);
  for (const [x, z, kind] of [[-4.7, -1.6, 'cherry'], [-4.4, 2.4, 'cherry'], [0.5, -2.3, 'green'], [4.8, -2.2, 'maple']] as Array<[number, number, 'cherry' | 'green' | 'maple']>) addTree(k, x, 0.08, z, kind, 0.72);
}

export function NaraDeerTemple({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: NaraDeerTempleProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece5d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly NaraDeerTemple diorama" />;
}

export default NaraDeerTemple;
