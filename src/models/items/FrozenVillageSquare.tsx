import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface FrozenVillageSquareProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#e8f1f6', soil: '#9a9086', rock: '#72767d', deep: '#525861', snow: true, waterfalls: [[-3.5, 3.5, 0.75, 2.3], [3.5, 3.5, 0.75, 2.3]] });
  F.addPool(k, 0, 0.04, 0.6, 2.4, 1.8, '#a4d8e8', '#dce9ee');
  for (const [x, z, w, col] of [[-3.2, -1.8, 1.4, '#a97748'], [-1.0, -2.8, 1.5, '#b58250'], [1.4, -2.6, 1.4, '#a97748'], [3.3, -1.4, 1.3, '#b58250']] as Array<[number,number,number,string]>) addGableHouse(k, x, 0.08, z, w, 1.1, 1.1, col, '#edf4f8', 0.15);
  for (const [x, z] of [[-3.0, 1.4], [3.0, 1.4]] as Array<[number,number]>) {
    k.addCyl(k.root, 0.14, 0.18, 0.32, 7, x, 0.18, z, '#f2f7fa');
    k.addCyl(k.root, 0.11, 0.11, 0.25, 7, x, 0.46, z, '#f2f7fa');
    k.addBox(k.root, 0.05, 0.05, 0.2, x + 0.15, 0.46, z, '#8a6238', { cast: false });
    k.addBox(k.root, 0.06, 0.06, 0.06, x, 0.63, z, '#d94b3d');
  }
  for (const [x, z, s] of [[-4.5, -0.2, 0.9], [-4.3, 3.0, 0.8], [4.5, -0.2, 0.9], [4.3, 3.0, 0.8], [0.0, -4.3, 0.75]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true);
  F.addRopeBridge(k, -2.0, 0.3, 1.8, -1.0, 0.2, 2.5, 0.55, '#8a6238');
  F.addCampfire(k, 2.0, 0.06, 2.6, 0.7);

}

export function FrozenVillageSquare({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: FrozenVillageSquareProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6ebf2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly FrozenVillageSquare diorama" />;
}

export default FrozenVillageSquare;
