import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface LighthouseCoastalIslandProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#87ad5b', soil: '#a6805a', deep: '#7a6150' });
  F.addPool(k, 0.8, 0.05, 1.6, 3.4, 2.6, '#46b8c6', '#c3a77c');
  k.addCyl(k.root, 1.1, 1.5, 1.4, 8, -3.1, 0.7, -2.6, '#85837d');
  for (let i = 0; i < 7; i++) k.addCyl(k.root, 0.46 - i * 0.03, 0.5 - i * 0.03, 0.36, 9, -3.1, 1.55 + i * 0.36, -2.6, i % 2 ? '#f1e8da' : '#d64032');
  k.addCyl(k.root, 0.6, 0.54, 0.12, 9, -3.1, 4.1, -2.6, '#4a5158');
  k.addCyl(k.root, 0.32, 0.32, 0.45, 9, -3.1, 4.38, -2.6, k.glassMat);
  k.addCyl(k.root, 0.08, 0.42, 0.45, 9, -3.1, 4.8, -2.6, '#d64032');
  k.addGlow(-3.1, 5.2, -2.6, 1.4, 0.35);
  addGableHouse(k, 0.2, 0.1, -2.9, 1.4, 1.05, 1.15, '#e4d5b8', '#a5573c', 0.2);
  F.addRopeBridge(k, -1.6, 0.7, -1.4, -0.2, 0.3, 0.2, 0.6);
  F.addBoat(k, 1.2, 0.1, 2.2, -0.4, '#efe4ce', 1.0);
  for (const [x, z, s] of [[-4.8, 0.0, 0.9], [-4.5, -3.6, 0.85], [4.5, -3.6, 0.9], [4.7, 0.4, 0.8]] as Array<[number,number,number]>) addPine(k, x, 0.06, z, s, false, 1);

}

export function LighthouseCoastalIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: LighthouseCoastalIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8e5dc' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly LighthouseCoastalIsland diorama" />;
}

export default LighthouseCoastalIsland;
