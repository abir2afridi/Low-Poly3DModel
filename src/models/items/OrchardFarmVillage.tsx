import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface OrchardFarmVillageProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#8db75a', soil: '#a27d53', rock: '#7c736a', waterfalls: [[-2.8, 5.6, 0.75, 2.3]] });
  addGableHouse(k, -2.6, 0.08, -2.0, 1.7, 1.2, 1.35, '#b58250', '#8a5f37', 0.2);
  addGableHouse(k, 1.0, 0.08, -2.8, 1.5, 1.1, 1.2, '#e4d5b6', '#7a6450', -0.2);
  for (const [x, z] of [[0.2, -0.5], [-2.0, 1.6], [3.0, 1.8]] as Array<[number,number]>) {
    k.addCyl(k.root, 0.08, 0.1, 0.65, 6, x, 0.35, z, '#8a5f37');
    k.addCyl(k.root, 0.32, 0.32, 0.2, 8, x, 0.72, z, '#9ea49e');
    k.addRod(k.root, x - 0.25, 0.85, z, x + 0.25, 0.85, z, 0.025, '#8a5f37');
  }
  // orchard trees with fruit
  for (const [x, z] of [[-4.4, -1.2], [-3.8, 0.6], [-4.3, 2.4], [2.8, -0.9], [4.2, -2.2], [4.3, 0.4]] as Array<[number,number]>) {
    k.addCyl(k.root, 0.07, 0.1, 0.75, 6, x, 0.4, z, '#6b4729');
    addPuff(k, x, 1.15, z, 0.5, '#68a34d', x + z, 0.9);
    k.addRock(k.root, 0.07, x + 0.25, 1.05, z + 0.2, '#e0523c');
    k.addRock(k.root, 0.07, x - 0.25, 1.2, z - 0.15, '#e0523c');
  }
  F.addPool(k, 0.6, 0.05, 1.8, 2.1, 1.4, '#4db8c7', '#a49c80');
  F.addBoat(k, 0.2, 0.1, 2.0, 0.4, '#a57442', 0.8);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) k.addCyl(k.root, 0.02, 0.03, 0.22, 4, -1.0 + c * 0.25, 0.14, 2.6 + r * 0.28, '#d9b555', { cast: false });
  F.addCampfire(k, -2.2, 0.06, 3.2, 0.7);
  for (const [x, z] of [[1.8, -0.2], [3.4, 2.4]]) F.addBarrelCrate(k, x, 0.06, z, true);

}

export function OrchardFarmVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: OrchardFarmVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ece4' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly OrchardFarmVillage diorama" />;
}

export default OrchardFarmVillage;
