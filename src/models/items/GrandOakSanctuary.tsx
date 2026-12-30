import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface GrandOakSanctuaryProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#85ad54', soil: '#987452', rock: '#766d62', waterfalls: [[-3.5, 3.5, 0.7, 2.3], [3.5, 3.5, 0.7, 2.3]] });
  k.addCyl(k.root, 0.7, 1.45, 3.5, 8, 0, 1.75, -0.5, '#6e4c30', { rough: 0.94 });
  for (const ang of [0.3, 1.3, 2.3, 3.3, 4.3, 5.3]) k.addRod(k.root, Math.cos(ang) * 0.45, 1.1, -0.5 + Math.sin(ang) * 0.45, Math.cos(ang) * 2.0, 0.1, -0.5 + Math.sin(ang) * 1.8, 0.24, '#6e4c30');
  k.addRod(k.root, 0, 3.4, -0.5, -1.9, 3.7, -0.8, 0.2, '#6e4c30');
  k.addRod(k.root, 0, 3.4, -0.5, 1.9, 3.6, -0.7, 0.2, '#6e4c30');
  for (const [x, y, z, r] of [[0, 5.0, -0.5, 1.9], [-1.6, 4.5, -0.2, 1.2], [1.6, 4.5, -0.4, 1.2], [0.2, 5.7, -1.5, 1.2]] as Array<[number,number,number,number]>) addPuff(k, x, y, z, r, '#68a14a', x + z, 0.82);
  addGableHouse(k, -0.1, 2.9, -0.5, 1.4, 1.05, 1.1, '#b58250', '#8a5f37', 0.1);
  F.addStairRun(k, 0, 0.06, 1.2, 0, 2.9, -0.1, 10, 0.65, '#8a6238');
  F.addPool(k, -2.0, 0.05, 2.2, 1.5, 1.0, '#52b9c4', '#a3aa96');
  F.addCampfire(k, 2.4, 0.06, 2.4, 0.8);
  for (const [x, z] of [[-3.2, -0.6], [3.2, -0.4]] as Array<[number,number]>) F.addLantern(k, k.root, x, 1.8, z, 1.0);

}

export function GrandOakSanctuary({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: GrandOakSanctuaryProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ebe3' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly GrandOakSanctuary diorama" />;
}

export default GrandOakSanctuary;
