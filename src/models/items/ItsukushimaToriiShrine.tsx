import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface ItsukushimaToriiShrineProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addWaterSlab(k, { water: '#2f9aa9', waterDeep: '#55c3cf', soil: '#9a8263' });
  // wooded hill back-left
  k.addCyl(k.root, 2.3, 2.9, 1.35, 9, -2.6, 0.72, -2.5, '#7c9c58', { rough: 0.94 });
  k.addCyl(k.root, 1.4, 1.9, 0.9, 9, -2.6, 1.82, -2.5, '#8baa64', { rough: 0.94 });
  addPagoda(k, -2.6, 2.25, -2.5, 5, 1.25, '#7d5339', '#3d4245');
  F.addStairRun(k, -2.6, 0.1, -0.4, -2.6, 2.2, -1.5, 12, 0.75, '#b5ada0');
  // shrine wharf on stilts
  k.addBox(k.root, 4.4, 0.14, 1.9, 1.7, 0.42, -0.4, '#a47549');
  for (const sx of [-1.9, -0.6, 0.7, 2.0]) for (const sz of [-0.8, 0.8]) k.addCyl(k.root, 0.05, 0.06, 0.45, 6, 1.7 + sx, 0.2, -0.4 + sz, '#7c5634');
  k.addBox(k.root, 1.9, 0.75, 1.2, 1.0, 0.85, -0.6, '#c44630');
  k.addCyl(k.root, 0.03, 1.35, 0.42, 4, 1.0, 1.4, -0.6, '#3c4245', { ry: Math.PI / 4 });
  k.addBox(k.root, 1.7, 0.6, 1.0, 2.8, 0.78, -0.5, '#d6c5a8');
  k.addCyl(k.root, 0.03, 1.2, 0.34, 4, 2.8, 1.22, -0.5, '#3c4245', { ry: Math.PI / 4 });
  addArchBridge(k, 0.2, 0.45, 0.6, 1.8, 0.45, 1.4, 0.5, '#a47549', 0.18);
  // giant floating torii in water
  addTorii(k, -1.4, 0.08, 2.4, 1.6, '#d4472c', 0.2);
  // sandy beach + deer
  addIslandPatch(k, 3.9, 0.06, 1.6, 1.4, 1.2, '#d8c494', '#a69376', 0.24);
  for (const [x, z, ry] of [[3.5, 1.3, 0.5], [4.3, 2.0, -0.4], [-4.3, 0.6, 0.8]] as Array<[number, number, number]>) addAnimal(k, x, 0.3, z, 'deer', 0.55, ry);
  for (const [x, y, z, kind] of [[-4.5, 1.6, -3.5, 'cherry'], [-0.8, 0.8, -3.9, 'maple'], [4.5, 0.1, -3.2, 'cherry'], [-4.6, 0.1, -0.8, 'green']] as Array<[number, number, number, 'cherry' | 'maple' | 'green']>) addTree(k, x, y, z, kind, 0.72);
  F.addBoat(k, 0.4, 0.1, 3.7, 0.3, '#a57442', 0.95);
  F.addBoat(k, 3.1, 0.1, 3.2, -0.4, '#a57442', 0.85);
  for (const x of [0.1, 0.9, 2.4, 3.2]) F.addLantern(k, k.root, x, 0.52, -1.25, 0.7);
}

export function ItsukushimaToriiShrine({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: ItsukushimaToriiShrineProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece5d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly ItsukushimaToriiShrine diorama" />;
}

export default ItsukushimaToriiShrine;
