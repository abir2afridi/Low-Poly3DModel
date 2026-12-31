import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface VillageMarketSquareProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#8ab15a', soil: '#a07c56', deep: '#5b5249' });
  F.addPool(k, 0.2, 0.05, 2.6, 2.2, 1.4, '#4db8c4', '#a49c80');
  F.addMarketStall(k, -3.0, 0.06, -2.2, '#d65a40', 0.3);
  F.addMarketStall(k, 3.0, 0.06, -2.0, '#4f8fa8', -0.3);
  F.addMarketStall(k, -3.2, 0.06, 0.6, '#e8c044', 0.2);
  addGableHouse(k, 0.2, 0.08, -3.2, 1.8, 1.25, 1.3, '#e4d5b6', '#8a5f37', 0);
  k.addCyl(k.root, 1.6, 1.8, 0.3, 8, 0.4, 0.18, 0.8, '#d8c8a8');
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.addCyl(k.root, 0.05, 0.07, 1.2, 5, 0.4 + Math.cos(a) * 1.5, 0.8, 0.8 + Math.sin(a) * 1.5, '#8a5f37'); }
  k.addCyl(k.root, 0.08, 1.7, 0.5, 8, 0.4, 1.55, 0.8, '#d65a40', { ry: Math.PI / 4 });
  for (const [x, z, s] of [[-4.7, 3.4, 0.8], [4.7, 3.4, 0.8], [4.7, -0.4, 0.75]] as Array<[number,number,number]>) addPuff(k, x, 0.6, z, s * 0.6, '#5e9c4a', x + z, 0.85);

}

export function VillageMarketSquare({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: VillageMarketSquareProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ebe7de' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly VillageMarketSquare diorama" />;
}

export default VillageMarketSquare;
