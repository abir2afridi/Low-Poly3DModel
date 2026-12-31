import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface IslandAirfieldHangarProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#7c9e58', soil: '#9b7d59', deep: '#585047' });
  k.addBox(k.root, 9.8, 0.06, 3.0, 0, 0.1, 0.8, '#5c6268');
  for (let i = 0; i < 12; i++) k.addBox(k.root, 0.18, 0.02, 0.6, -4.4 + i * 0.8, 0.14, 0.8, '#f0e8d8', { cast: false });
  k.addBox(k.root, 2.8, 1.6, 2.4, -2.6, 0.8, -2.4, '#a7a8a5');
  k.addCyl(k.root, 1.4, 1.4, 2.4, 10, -2.6, 0.8, -2.4, '#a7a8a5', { rx: Math.PI / 2 });
  k.addBox(k.root, 1.2, 2.6, 1.2, 2.6, 1.3, -2.4, '#8f9396');
  k.addBox(k.root, 1.3, 0.3, 1.3, 2.6, 2.7, -2.4, '#5b6066');
  k.addCyl(k.root, 0.05, 0.1, 0.7, 5, 2.6, 3.2, -2.4, '#d8ae52');
  k.addBox(k.root, 0.9, 0.45, 1.1, 0.2, 0.3, -1.4, '#4f8fa8');
  for (const [x, z, s] of [[-5.0, 2.4, 0.75], [5.0, 2.4, 0.75], [5.0, -2.6, 0.8]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 1);

}

export function IslandAirfieldHangar({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: IslandAirfieldHangarProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e5e9ec' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly IslandAirfieldHangar diorama" />;
}

export default IslandAirfieldHangar;
