import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface WindmillCanalTownProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
addWaterSlab(k, { water: '#3aa5b4', waterDeep: '#5ac5cf', soil: '#9b7a59' });
  k.addBox(k.root, 9.6, 0.5, 3.6, 0, 0.3, -2.4, '#9c8c78');
  k.addBox(k.root, 9.4, 0.06, 3.4, 0, 0.58, -2.4, '#b8a98e', { cast: false });
  F.addWindmill(k, -3.4, 0.6, -2.8, 2.5, '#efe6d0', '#a0724c', 0.2);
  // Dutch stepped-gable townhouses
  for (let i = 0; i < 5; i++) {
    const x = -1.2 + i * 1.25;
    const h = 1.7 + (i % 3) * 0.32;
    const wall = ['#9c5a48', '#4a6b82', '#c4a67e', '#7f5a72', '#b06a4c'][i];
    k.addBox(k.root, 1.1, h, 1.3, x, 0.6 + h / 2, -2.3, wall);
    k.addCyl(k.root, 0.03, 0.75, 0.4, 3, x, 0.6 + h + 0.2, -2.3, '#3f4448', { ry: Math.PI / 6 });
    for (let f = 0; f < 3; f++) k.addBox(k.root, 0.28, 0.3, 0.05, x, 0.9 + f * 0.42, -1.63, k.glassMat, { cast: false });
  }
  for (const [x, z, c] of [[-4.2, 0.4, '#e0654a'], [-2.4, 0.4, '#f0be45'], [0.2, 0.4, '#d84a72'], [2.8, 0.4, '#e0654a']] as Array<[number, number, string]>) {
    k.addBox(k.root, 1.1, 0.04, 0.5, x, 0.12, z, '#5a9c4e', { cast: false });
    for (let i = 0; i < 3; i++) k.addRock(k.root, 0.09, x - 0.35 + i * 0.35, 0.2, z, c, 0.9, 0.7, 0.9, i);
  }
  addArchBridge(k, -0.6, 0.62, -0.8, 0.6, 0.62, 1.2, 0.6, '#9a8c78', 0.3);
  F.addBoat(k, -2.6, 0.1, 2.6, 0.2, '#a57442', 1.05);
  F.addBoat(k, 2.4, 0.1, 3.2, -0.3, '#a57442', 0.9);
}

export function WindmillCanalTown({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: WindmillCanalTownProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly WindmillCanalTown diorama" />;
}

export default WindmillCanalTown;
