import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface MediterraneanCliffTownProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#d8c095', soil: '#b89468', rock: '#8b7f70', waterfalls: [[-3.5, 3.5, 0.7, 2.2], [3.5, 3.5, 0.7, 2.2]] });
  k.addCyl(k.root, 2.4, 2.9, 1.5, 8, -0.8, 0.75, -1.7, '#b5a58e', { rough: 0.93 });
  for (const [x, z, w, h, col] of [[-2.3, -2.0, 1.3, 1.4, '#f0e6d2'], [-0.5, -2.4, 1.4, 1.8, '#e6d6ba'], [1.3, -2.0, 1.2, 1.3, '#f0e6d2'], [-1.5, -0.5, 1.2, 1.1, '#e6d6ba'], [0.5, -0.7, 1.3, 1.2, '#f0e6d2']] as Array<[number,number,number,number,string]>) {
    addGableHouse(k, x, 1.5, z, w, h, 1.1, col, '#c45d3e', 0.15);
  }
  k.addCyl(k.root, 0.4, 0.46, 2.6, 8, 2.7, 1.3, -1.5, '#e6d6ba');
  k.addCyl(k.root, 0.1, 0.55, 0.6, 6, 2.7, 2.85, -1.5, '#c45d3e', { ry: Math.PI / 4 });
  F.addPool(k, 0.2, 0.05, 2.1, 3.2, 2.2, '#46b8c6', '#d6bb8e');
  F.addBoat(k, -1.4, 0.1, 2.4, -0.3, '#efe4ce', 1.0);
  F.addBoat(k, 1.3, 0.1, 2.5, 0.4, '#c9543e', 0.9);
  for (const [x, y, z] of [[-3.4, 2.4, 0.5], [3.4, 2.6, 1.2]] as Array<[number,number,number]>) addPalm(k, x, y, z, 0.75, 0.08);
  F.addMarketStall(k, 3.2, 0.06, 1.4, '#d65a40', -0.3);

}

export function MediterraneanCliffTown({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MediterraneanCliffTownProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e9e7e0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MediterraneanCliffTown diorama" />;
}

export default MediterraneanCliffTown;
