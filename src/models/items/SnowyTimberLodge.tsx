import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SnowyTimberLodgeProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#e8f1f6', soil: '#9a9086', rock: '#72767d', deep: '#525861', snow: true, waterfalls: [[-3.5, 3.5, 0.75, 2.3], [3.5, 3.5, 0.75, 2.3]] });
  k.addBox(k.root, 3.4, 0.2, 2.8, 0, 0.1, -1.2, '#8a6238');
  addGableHouse(k, 0, 0.2, -1.2, 2.8, 1.65, 2.0, '#a97748', '#eef5fa', 0);
  k.addBox(k.root, 3.1, 0.12, 0.6, 0, 1.0, -0.1, '#eef5fa');
  k.addBox(k.root, 0.3, 0.8, 0.3, -0.9, 2.3, -1.6, '#8d8378');
  F.addCloud(k, -0.9, 2.9, -1.6, 0.35);
  F.addPool(k, 0.2, 0.04, 2.2, 1.9, 1.3, '#a4d8e8', '#dce9ee');
  F.addRopeBridge(k, -1.1, 0.5, 1.0, 0.1, 0.2, 1.9, 0.55, '#8a6238');
  for (const [x, z, s] of [[-4.4, -2.0, 0.95], [-4.5, 1.0, 0.85], [-3.6, 3.0, 0.8], [4.4, -2.0, 0.95], [4.5, 1.0, 0.85], [3.6, 3.0, 0.8]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true);
  F.addCampfire(k, -2.2, 0.06, 2.8, 0.7);

}

export function SnowyTimberLodge({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SnowyTimberLodgeProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6ebf2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SnowyTimberLodge diorama" />;
}

export default SnowyTimberLodge;
