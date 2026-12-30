import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface NeonCyberpunkHarborProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#343b4a', soil: '#2b303e', rock: '#242936', deep: '#1b1f2b', waterfalls: [[-2.6, 5.6, 0.7, 2.2]] });
  F.addPool(k, 0.0, 0.05, 1.4, 4.2, 2.8, '#257c9e', '#2b3646');
  const tower = (x: number, z: number, h: number, c: string, glow: string) => {
    k.addBox(k.root, 0.9, h, 0.9, x, h / 2, z, c);
    for (let i = 0; i < Math.floor(h / 0.55); i++) k.addBox(k.root, 0.94, 0.12, 0.94, x, 0.4 + i * 0.55, z, glow, { emissive: 0.9, cast: false });
    k.addBox(k.root, 0.06, 0.5, 0.1, x, h + 0.3, z, '#8896b0');
  };
  tower(-3.4, -2.4, 3.4, '#3a4156', '#e04fa0');
  tower(-1.5, -3.0, 2.4, '#3d445a', '#42d8f0');
  tower(1.0, -2.8, 3.0, '#353b50', '#e86a42');
  tower(3.2, -1.8, 2.2, '#3f465c', '#a85be8');
  for (const [x, z, c] of [[-2.4, -0.5, '#e04fa0'], [0.2, -1.0, '#42d8f0'], [2.6, -0.3, '#e86a42']] as Array<[number,number,string]>) {
    k.addBox(k.root, 1.1, 0.14, 0.1, x, 1.4, z, c, { emissive: 1.0, cast: false });
    k.addBox(k.root, 0.06, 1.4, 0.06, x - 0.5, 0.7, z, '#4d5670');
    k.addBox(k.root, 0.06, 1.4, 0.06, x + 0.5, 0.7, z, '#4d5670');
  }
  F.addRopeBridge(k, -3.0, 2.0, -2.0, 1.0, 2.3, -2.4, 0.6, '#5b6480');
  for (const [x, z, len, ry] of [[-2.0, 0.6, 2.6, 0.2], [1.2, 0.8, 2.4, -0.2]] as Array<[number,number,number,number]>) {
    for (let i = 0; i < Math.round(len / 0.22); i++) k.addBox(k.root, 0.2, 0.06, 1.0, x - len / 2 + i * 0.22, 0.2, z, '#4f5872', { ry });
    for (const sx of [-0.8, 0.8]) for (const sz of [-0.42, 0.42]) k.addCyl(k.root, 0.05, 0.06, 0.6, 6, x + sx, -0.1, z + sz, '#343b4c');
  }
  F.addBoat(k, -1.4, 0.1, 2.4, -0.3, '#4a5570', 1.0);
  F.addBoat(k, 1.6, 0.1, 2.2, 0.4, '#4a5570', 0.95);
  for (const [x, y, z] of [[-3.2, 1.4, -2.0], [0.2, 1.2, -2.5], [2.8, 1.3, -1.5]]) k.addGlow(x, y, z, 2.0, 0.4, '#4fd8f0');

}

export function NeonCyberpunkHarbor({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: NeonCyberpunkHarborProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#22283a' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly NeonCyberpunkHarbor diorama" />;
}

export default NeonCyberpunkHarbor;
