import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface TimberRailDepotProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#86ad58', soil: '#9f7c55', deep: '#5a5149' });
  addGableHouse(k, -1.4, 0.08, -2.4, 2.4, 1.4, 1.7, '#a97748', '#6e4630', 0.1);
  k.addBox(k.root, 3.6, 0.14, 1.4, -1.4, 0.1, -0.8, '#8a6238');
  for (const sx of [-3.0, -0.2, 1.6]) k.addBox(k.root, 0.12, 1.5, 0.12, sx, 0.75, -0.8, '#6e4630');
  k.addBox(k.root, 3.8, 0.16, 1.5, -1.4, 1.6, -0.8, '#8a6238');
  F.addPool(k, 1.4, 0.05, 2.2, 2.4, 2.0, '#4bb5c4', '#a49c80');
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; k.addBox(k.root, 0.3, 0.2, 0.9, 1.4 + Math.cos(a) * 1.1, Math.sin(a) * 0.6 + 0.15, 0.8, '#a8a59c', { rz: a - Math.PI / 2 }); }
  for (const [x, z, s] of [[-4.8, -2.6, 0.9], [-4.8, 1.4, 0.8], [4.7, -3.0, 0.85], [4.7, 1.2, 0.85]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 1);
  F.addCampfire(k, -3.2, 0.06, 2.4, 0.7);

}

export function TimberRailDepot({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TimberRailDepotProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8e5dd' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TimberRailDepot diorama" />;
}

export default TimberRailDepot;
