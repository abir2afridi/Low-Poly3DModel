import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface TropicalLagoonHamletProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#d8bc8f', soil: '#b89468', deep: '#6b5b4c' });
  F.addPool(k, 0.2, 0.05, 1.5, 4.0, 3.0, '#4ec2cb', '#d6bb8e');
  addGableHouse(k, -2.8, 0.08, -2.4, 1.5, 1.05, 1.2, '#d9c39b', '#c99b58', 0.25);
  addGableHouse(k, 1.0, 0.08, -3.0, 1.4, 1.0, 1.15, '#e4d5b6', '#c99b58', -0.15);
  for (const [px, pz] of [[-1.4, 0.4], [1.6, 0.8]] as Array<[number,number]>) {
    for (let i = 0; i < 9; i++) k.addBox(k.root, 0.2, 0.06, 0.9, px - 0.9 + i * 0.22, 0.2, pz, i % 2 ? '#b5834e' : '#a57442');
  }
  F.addBoat(k, -1.2, 0.1, 2.4, -0.35, '#efe4ce', 1.0);
  F.addBoat(k, 1.8, 0.1, 2.6, 0.4, '#a57442', 0.9);
  for (const [x, z, s] of [[-4.7, -1.0, 0.9], [-4.4, 1.2, 0.85], [4.5, -2.4, 0.9], [4.7, 0.4, 0.85]] as Array<[number,number,number]>) addPalm(k, x, 0.06, z, s, 0.08);

}

export function TropicalLagoonHamlet({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TropicalLagoonHamletProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e9e8df' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TropicalLagoonHamlet diorama" />;
}

export default TropicalLagoonHamlet;
