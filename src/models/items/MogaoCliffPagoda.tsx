import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface MogaoCliffPagodaProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#d8b783', soil: '#bf986b', rock: '#a37f5e', deep: '#775c48' });
  // sandstone cliff
  const cliffs: Array<[number, number, number, number, number]> = [
    [-3.4, -3.1, 1.7, 2.6, 0], [-1.5, -3.5, 1.6, 3.5, 1], [0.8, -3.4, 1.8, 3.9, 0], [3.2, -3.0, 1.8, 3.1, 1],
  ];
  for (const [x, z, r, h, t] of cliffs) {
    k.addCyl(k.root, r * 0.9, r * 1.2, h, 6, x, 0.05 + h / 2, z, t ? '#d9b588' : '#cba276', { rough: 0.95 });
    k.addCyl(k.root, r * 0.88, r * 0.9, 0.1, 6, x, 0.05 + h + 0.02, z, '#e5c79b', { rough: 0.95 });
  }
  // cave alcoves + murals
  for (const [x, y, z] of [[-2.6, 1.1, -2.2], [-1.5, 1.6, -2.5], [2.3, 1.3, -2.2], [3.2, 0.9, -2.1]] as Array<[number, number, number]>) {
    k.addBox(k.root, 0.44, 0.55, 0.12, x, y, z, '#5c4333');
    k.addBox(k.root, 0.34, 0.4, 0.04, x, y - 0.02, z + 0.08, '#c79a68', { cast: false });
  }
  // red cliffside pagoda
  addPagoda(k, 0.8, 0.75, -1.75, 4, 1.35, '#b64230', '#3c4144', 0, true);
  k.addCyl(k.root, 1.0, 1.15, 0.7, 8, 0.8, 0.4, -1.75, '#c9a57c');
  F.addStairRun(k, 0.8, 0.08, -0.4, 0.8, 0.75, -1.1, 7, 0.65, '#c9a57c');
  // wooden gallery along cliff
  for (const x of [-3.0, -2.0, -1.0]) {
    k.addBox(k.root, 0.06, 0.7, 0.06, x, 0.55, -1.95, '#8a5f37');
  }
  k.addBox(k.root, 2.6, 0.08, 0.55, -2.0, 0.92, -1.95, '#8a5f37');
  k.addBox(k.root, 2.8, 0.1, 0.7, -2.0, 1.08, -1.95, '#4b4f52');
  // oasis stream + lotus pads
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [-5.5, 0.07, 0.2], [-2.8, 0.07, 0.1], [1.8, 0.07, 4.2], [-1.0, 0.07, 5.5], new THREE.Color('#4bb6c4'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  addArchBridge(k, -2.2, 0.12, 0.4, -0.9, 0.12, 1.45, 0.5, '#9c754d', 0.25);
  for (const [x, z] of [[-3.2, 1.4], [-1.8, 2.6], [0.2, 3.5]]) k.addCyl(k.root, 0.16, 0.16, 0.02, 7, x, 0.1, z, '#6ca858', { cast: false });
  // camel caravan
  for (const [x, z, ry] of [[-4.1, 1.5, 0.7], [-3.1, 2.3, 0.7], [-2.2, 3.1, 0.7], [2.2, 0.6, -0.4]] as Array<[number, number, number]>) {
    addAnimal(k, x, 0.08, z, 'camel', 0.72, ry);
  }
  // stone paifang arch + poplars & palms
  for (const sx of [-1, 1]) k.addBox(k.root, 0.12, 1.15, 0.12, 2.5 + sx * 0.55, 0.62, 0.6, '#b7a58d');
  k.addBox(k.root, 1.5, 0.14, 0.2, 2.5, 1.16, 0.6, '#b7a58d');
  k.addBox(k.root, 1.2, 0.1, 0.16, 2.5, 0.86, 0.6, '#8d7b65');
  for (const [x, z] of [[-4.8, -0.6], [4.6, -0.6]]) addPalm(k, x, 0.08, z, 0.85);
  for (const [x, z] of [[-3.9, 0.2], [-2.8, -0.3], [3.8, 1.8], [4.4, 2.8]]) addTree(k, x, 0.08, z, 'green', 0.62);
}

export function MogaoCliffPagoda({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MogaoCliffPagodaProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe4d4' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MogaoCliffPagoda diorama" />;
}

export default MogaoCliffPagoda;
