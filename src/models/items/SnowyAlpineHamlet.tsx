import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SnowyAlpineHamletProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#e8f1f6', soil: '#9a9086', rock: '#72767d', deep: '#525861', snow: true, waterfalls: [[-3.5, 3.5, 0.75, 2.3], [3.5, 3.5, 0.75, 2.3]] });
  const mt = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.7, 7), k.mat('#7c8792', 0.92)); mt.position.set(-1.3, 1.35, -2.6); mt.castShadow = true; k.root.add(mt);
  addGableHouse(k, 0.3, 0.1, -1.1, 2.1, 1.45, 1.6, '#a97748', '#edf4f8', 0.1);
  addGableHouse(k, -3.0, 0.08, 0.4, 1.3, 1.0, 1.1, '#b58250', '#edf4f8', 0.25);
  addGableHouse(k, 3.0, 0.08, 0.2, 1.3, 1.0, 1.1, '#b58250', '#edf4f8', -0.25);
  F.addPool(k, 0.4, 0.04, 2.2, 1.8, 1.2, '#a4d8e8', '#dce9ee');
  F.addRopeBridge(k, -1.2, 0.4, 1.2, 0.2, 0.2, 2.0, 0.55, '#8a6238');
  for (const [x, z, s] of [[-4.4, -2.4, 0.9], [-4.6, 0.8, 0.85], [-3.8, 3.0, 0.8], [4.4, -2.4, 0.9], [4.6, 0.8, 0.85], [3.8, 3.0, 0.8], [0.5, -4.2, 0.7]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true);
  for (const [x, z] of [[-1.6, 3.0], [2.2, 2.8]] as Array<[number,number]>) {
    k.addCyl(k.root, 0.14, 0.18, 0.32, 7, x, 0.18, z, '#f2f7fa');
    k.addCyl(k.root, 0.11, 0.11, 0.25, 7, x, 0.46, z, '#f2f7fa');
    k.addBox(k.root, 0.06, 0.06, 0.06, x, 0.63, z, '#d94b3d');
  }
  F.addCampfire(k, 0.0, 0.06, 3.6, 0.7);

}

export function SnowyAlpineHamlet({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SnowyAlpineHamletProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6ebf2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SnowyAlpineHamlet diorama" />;
}

export default SnowyAlpineHamlet;
