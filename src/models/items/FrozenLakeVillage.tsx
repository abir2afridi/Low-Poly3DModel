import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface FrozenLakeVillageProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#e8f1f6', soil: '#9d9186', rock: '#6f737a', deep: '#505760', snow: true, waterfalls: [[-2.8, 5.6, 0.8, 2.3], [2.8, 5.6, 0.8, 2.3]] });
  F.addPool(k, 0.1, 0.05, 1.5, 3.0, 2.2, '#a4d8e8', '#e0ebf0');
  addGableHouse(k, -3.1, 0.1, -1.4, 1.65, 1.2, 1.35, '#a97748', '#edf4f8', 0.25);
  addGableHouse(k, 0.2, 0.1, -2.9, 1.9, 1.35, 1.45, '#a97748', '#edf4f8', 0);
  addGableHouse(k, 3.2, 0.1, -1.5, 1.5, 1.1, 1.25, '#b58250', '#edf4f8', -0.3);
  F.addRopeBridge(k, -1.9, 0.5, -1.2, -0.8, 0.3, 0.2, 0.6, '#8a6238');
  F.addRopeBridge(k, 1.4, 0.3, 0.3, 2.4, 0.5, -0.9, 0.6, '#8a6238');
  for (const [x, z, s] of [[-4.8, -3.2, 0.95], [-4.8, 0.4, 0.85], [-3.8, 3.1, 0.8], [4.7, -3.2, 0.95], [4.8, 0.5, 0.85], [3.9, 3.2, 0.8], [0.2, -4.6, 0.75]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true);
  for (const [x, z] of [[-1.5, 3.6], [1.6, 3.7], [2.8, 1.2]]) {
    k.addCyl(k.root, 0.14, 0.18, 0.32, 7, x, 0.18, z, '#f2f7fa');
    k.addCyl(k.root, 0.11, 0.11, 0.25, 7, x, 0.46, z, '#f2f7fa');
    k.addBox(k.root, 0.05, 0.05, 0.2, x + 0.15, 0.46, z, '#8a6238', { cast: false });
    k.addBox(k.root, 0.06, 0.06, 0.06, x, 0.63, z, '#d94b3d');
  }
  F.addCampfire(k, -2.5, 0.06, 3.2, 0.75);
  for (const [x, z] of [[-4.5, 5.0], [-0.5, 5.5], [4.2, 5.0]]) k.addCyl(k.root, 0.05, 0.12, 0.45, 5, x, -0.35, z, '#d8eef6', { cast: false });

}

export function FrozenLakeVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: FrozenLakeVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6ebf2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly FrozenLakeVillage diorama" />;
}

export default FrozenLakeVillage;
