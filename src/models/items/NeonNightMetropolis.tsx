import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface NeonNightMetropolisProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#343b4a', soil: '#2b303e', rock: '#242936', deep: '#1b1f2b', waterfalls: [[-3.5, 3.5, 0.6, 2.1]], clouds: false });
  const tower = (x: number, z: number, h: number, c: string, glow: string) => {
    k.addBox(k.root, 0.85, h, 0.85, x, h / 2, z, c);
    for (let i = 0; i < Math.floor(h / 0.5); i++) k.addBox(k.root, 0.9, 0.1, 0.9, x, 0.35 + i * 0.5, z, glow, { emissive: 1.0, cast: false });
    k.addBox(k.root, 0.06, 0.5, 0.08, x, h + 0.3, z, '#8896b0');
  };
  tower(-3.0, -2.0, 3.4, '#3a4156', '#e04fa0');
  tower(-1.0, -2.8, 2.5, '#3d445a', '#42d8f0');
  tower(1.2, -2.7, 3.2, '#353b50', '#e86a42');
  tower(3.1, -1.4, 2.4, '#3f465c', '#a85be8');
  tower(0.0, -0.6, 1.8, '#3c4358', '#42d8f0');
  for (const [x, z, c] of [[-2.4, 0.6, '#e04fa0'], [0.6, 1.0, '#42d8f0'], [2.6, 0.8, '#e86a42']] as Array<[number,number,string]>) {
    k.addBox(k.root, 1.0, 0.13, 0.08, x, 1.3, z, c, { emissive: 1.0, cast: false });
    for (const sx of [-0.45, 0.45]) k.addBox(k.root, 0.05, 1.3, 0.05, x + sx, 0.65, z, '#4d5670');
  }
  F.addPool(k, 0, 0.05, 2.5, 2.8, 1.8, '#257c9e', '#2b3646');
  F.addBoat(k, -1.0, 0.1, 2.6, -0.3, '#4a5570', 0.9);
  F.addBoat(k, 1.4, 0.1, 2.4, 0.4, '#4a5570', 0.85);
  for (const [x, y, z] of [[-2.6, 1.4, -1.6], [0.2, 1.2, -2.0], [2.8, 1.3, -1.2]] as Array<[number,number,number]>) k.addGlow(x, y, z, 1.9, 0.4, '#4fd8f0');

}

export function NeonNightMetropolis({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: NeonNightMetropolisProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#22283a' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly NeonNightMetropolis diorama" />;
}

export default NeonNightMetropolis;
