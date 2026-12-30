import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface GiantTreeHideoutProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#7fa852', soil: '#967452', rock: '#746c62', waterfalls: [[-3.5, 3.5, 0.7, 2.3], [3.5, 3.5, 0.7, 2.3]] });
  k.addCyl(k.root, 0.7, 1.4, 3.2, 8, 0.0, 1.6, -0.4, '#6e4c30', { rough: 0.94 });
  for (const ang of [0.3, 1.4, 2.5, 3.6, 4.7, 5.6]) k.addRod(k.root, Math.cos(ang) * 0.4, 1.0, -0.4 + Math.sin(ang) * 0.4, Math.cos(ang) * 1.9, 0.1, -0.4 + Math.sin(ang) * 1.7, 0.22, '#6e4c30');
  k.addRod(k.root, 0, 3.2, -0.4, -2.0, 3.5, -0.6, 0.2, '#6e4c30');
  k.addRod(k.root, 0, 3.2, -0.4, 2.0, 3.4, -0.6, 0.2, '#6e4c30');
  for (const [x, y, z, r] of [[0, 4.7, -0.4, 1.8], [-1.5, 4.3, 0, 1.1], [1.6, 4.3, -0.2, 1.1], [0.2, 5.4, -1.2, 1.1]] as Array<[number,number,number,number]>) addPuff(k, x, y, z, r, '#67a04a', x + z, 0.82);
  addGableHouse(k, -2.6, 1.5, -0.8, 1.3, 1.0, 1.1, '#a97748', '#8a5f37', 0.25);
  addGableHouse(k, 0.0, 2.8, -0.4, 1.3, 1.0, 1.05, '#b58250', '#9c6b3f', 0);
  F.addRopeBridge(k, -1.9, 1.6, -0.8, -0.6, 2.9, -0.5, 0.6);
  for (const [x, y, z] of [[-1.2, 2.8, 0.3], [1.2, 2.8, 0.2], [0.0, 3.8, 0.5]] as Array<[number,number,number]>) F.addLantern(k, k.root, x, y, z, 1.1);
  F.addPool(k, -1.8, 0.05, 2.5, 1.6, 1.0, '#52b9c4', '#a3aa96');
  F.addCampfire(k, 1.8, 0.06, 2.6, 0.8);

}

export function GiantTreeHideout({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: GiantTreeHideoutProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ebe3' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly GiantTreeHideout diorama" />;
}

export default GiantTreeHideout;
