import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface GreatBuddhaBambooTempleProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addWaterSlab(k, { water: '#38a6b6', waterDeep: '#5bc6cf', soil: '#a48866' });
  // sandy peninsula + terraces
  k.addBox(k.root, 9.2, 0.55, 7.6, -0.8, 0.33, -1.7, '#dcc8a0');
  k.addBox(k.root, 8.6, 0.06, 7.0, -0.8, 0.63, -1.7, '#8caa5e', { cast: false });
  // giant seated bronze Buddha
  const bx = -2.0, bz = -1.8;
  k.addCyl(k.root, 1.15, 1.3, 0.3, 12, bx, 0.8, bz, '#96978e');
  k.addCyl(k.root, 0.95, 1.05, 0.45, 12, bx, 1.05, bz, '#5d998d');
  for (const sx of [-1, 1]) {
    k.addBox(k.root, 0.72, 0.28, 1.05, bx + sx * 0.48, 1.35, bz + 0.25, '#5f9c90', { ry: sx * 0.25 });
  }
  k.addCyl(k.root, 0.5, 0.76, 1.05, 10, bx, 1.95, bz - 0.1, '#5d998d');
  k.addBox(k.root, 1.12, 0.26, 0.48, bx, 2.35, bz - 0.05, '#5d998d');
  for (const sx of [-1, 1]) k.addCyl(k.root, 0.16, 0.22, 0.85, 7, bx + sx * 0.58, 1.75, bz + 0.05, '#5d998d', { rz: sx * 0.22 });
  k.addRock(k.root, 0.42, bx, 2.72, bz - 0.05, '#669e92', 0.92, 1.15, 0.92, 0.3);
  for (const sx of [-1, 1]) k.addBox(k.root, 0.1, 0.3, 0.16, bx + sx * 0.42, 2.6, bz - 0.05, '#5d998d');
  F.addStairRun(k, bx, 0.1, 1.7, bx, 0.63, 0.5, 8, 1.6, '#c9c0ad');
  // bamboo hill back-right
  k.addCyl(k.root, 2.1, 2.6, 1.1, 8, 2.2, 1.15, -3.1, '#7fa158', { rough: 0.94 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    addTree(k, 2.2 + Math.cos(a) * 1.45, 1.7, -3.1 + Math.sin(a) * 1.3, 'bamboo', 0.95);
  }
  // temple hall + torii + lanterns
  addGableHouse(k, 2.5, 0.66, -0.4, 1.8, 1.0, 1.3, '#8a6242', '#3e4346', -0.3);
  addTorii(k, 0.1, 0.66, 1.3, 0.85, '#c64a33', 0.25);
  for (const [x, z] of [[-3.9, 1.3], [-0.5, 0.4], [1.5, 1.1]]) F.addLantern(k, k.root, x, 0.66, z, 0.85);
  addTree(k, -4.5, 0.66, -3.3, 'cherry', 0.75);
  // beach + boat
  F.addBoat(k, 1.9, 0.1, 3.6, -0.3, '#a57442', 0.95);
  F.addBoat(k, -2.8, 0.1, 4.3, 0.4, '#a57442', 0.8);
}

export function GreatBuddhaBambooTemple({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: GreatBuddhaBambooTempleProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece5d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly GreatBuddhaBambooTemple diorama" />;
}

export default GreatBuddhaBambooTemple;
