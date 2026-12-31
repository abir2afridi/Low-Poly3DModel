import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface JapaneseCastleKoiGardenProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#7ca854', soil: '#9a7956', rock: '#80766d' });
  // koi pond
  k.addCyl(k.root, 2.6, 2.6, 0.05, 14, -0.3, 0.08, 1.5, '#3faab9');
  k.root.children[k.root.children.length - 1].scale.z = 0.72;
  for (const [x, z] of [[-1.6, 1.9], [0.5, 2.2], [-0.6, 0.9]]) k.addCyl(k.root, 0.17, 0.17, 0.02, 8, x, 0.12, z, '#70ae58', { cast: false });
  // castle stone base + white keep
  k.addCyl(k.root, 1.65, 2.0, 1.15, 8, 1.5, 0.62, -2.0, '#8d877c', { rough: 0.95 });
  addPagoda(k, 1.5, 1.18, -2.0, 4, 1.55, '#eceae2', '#3c4247', Math.PI / 4, true);
  k.addBox(k.root, 1.1, 0.65, 0.9, 3.1, 1.5, -1.5, '#eceae2');
  k.addCyl(k.root, 0.03, 0.8, 0.35, 4, 3.1, 2.0, -1.5, '#3c4247', { ry: Math.PI / 4 });
  F.addStairRun(k, 1.5, 0.1, -0.3, 1.5, 1.18, -1.0, 8, 0.8, '#a8a298');
  // golden pavilion over pond (left)
  for (const sx of [-0.45, 0.45]) for (const sz of [-0.4, 0.4]) k.addCyl(k.root, 0.045, 0.05, 0.55, 6, -3.4 + sx, 0.32, 0.6 + sz, '#7e5a38');
  k.addBox(k.root, 1.15, 0.55, 0.95, -3.4, 0.85, 0.6, '#e8b742');
  k.addCyl(k.root, 0.03, 0.82, 0.35, 4, -3.4, 1.28, 0.6, '#54483c', { ry: Math.PI / 4 });
  k.addBox(k.root, 0.8, 0.42, 0.7, -3.4, 1.5, 0.6, '#e8b742');
  k.addCyl(k.root, 0.02, 0.62, 0.28, 4, -3.4, 1.84, 0.6, '#54483c', { ry: Math.PI / 4 });
  k.addCyl(k.root, 0.02, 0.06, 0.24, 6, -3.4, 2.04, 0.6, '#f4d264');
  // red arched bridge + torii
  addArchBridge(k, -2.3, 0.14, 1.5, 0.6, 0.14, 1.9, 0.55, '#c84a34', 0.35);
  addTorii(k, -1.2, 0.1, -0.4, 0.7, '#c84a34', 0.2);
  // stepping stones + lanterns
  for (const [x, z] of [[-0.9, 1.1], [-0.4, 1.35], [0.2, 1.6]]) k.addCyl(k.root, 0.14, 0.15, 0.05, 7, x, 0.13, z, '#a8a49a');
  F.addLantern(k, k.root, -2.0, 0.1, 0.1, 0.85);
  F.addLantern(k, k.root, 1.2, 0.1, 0.2, 0.85);
  // mill house + water wheel
  addGableHouse(k, 4.1, 0.08, 1.5, 1.1, 0.75, 1.0, '#d6c6a8', '#42474b', -0.3);
  const wheel = k.addCyl(k.root, 0.42, 0.42, 0.08, 10, 3.4, 0.48, 2.1, '#9a6c40', { rx: Math.PI / 2 });
  k.ticks.push(({ t }) => { wheel.rotation.z = -t * 0.7; });
  for (const [x, z, kind] of [[-4.5, -2.3, 'cherry'], [-4.3, -0.8, 'green'], [4.7, -2.5, 'cherry'], [-3.6, 3.5, 'green'], [3.9, 3.7, 'cherry']] as Array<[number, number, 'cherry' | 'green']>) addTree(k, x, 0.08, z, kind, 0.72);
  for (const [x, z] of [[-4.9, 1.8], [-4.7, 0.6]]) addTree(k, x, 0.08, z, 'bamboo', 0.8);
  F.addBoat(k, -1.2, 0.11, 2.3, 0.3, '#a57442', 0.8);
}

export function JapaneseCastleKoiGarden({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: JapaneseCastleKoiGardenProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece5d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly JapaneseCastleKoiGarden diorama" />;
}

export default JapaneseCastleKoiGarden;
