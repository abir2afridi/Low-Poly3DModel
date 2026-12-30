import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface PalmLagoonOasisProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#e2bc89', soil: '#c48f5c', rock: '#a67048', deep: '#7d4f36', waterfalls: [[3.5, 3.5, 0.7, 2.3]] });
  F.addPool(k, 0.0, 0.05, 1.0, 3.4, 2.7, '#45bcc6', '#c99f6a');
  addGableHouse(k, -3.2, 0.1, -1.8, 1.4, 1.05, 1.2, '#dfb684', '#b58250', 0.25);
  addGableHouse(k, 3.1, 0.1, -1.6, 1.3, 1.0, 1.1, '#e4c398', '#c7935f', -0.25);
  for (const [x, z, s, lean] of [[-4.3, 0.6, 0.95, 0.08], [-3.4, 2.6, 0.9, -0.08], [-1.2, -3.3, 0.85, 0.06], [2.2, -2.8, 0.9, -0.06], [4.2, 0.5, 0.85, 0.08], [3.5, 2.6, 0.8, -0.08]] as Array<[number,number,number,number]>) addPalm(k, x, 0.06, z, s, lean);
  F.addBoat(k, -0.6, 0.1, 1.8, -0.3, '#a57442', 0.9);
  F.addCampfire(k, -2.6, 0.06, 2.2, 0.7);
  for (const [x, z] of [[3.4, 1.8], [-3.8, -0.6]] as Array<[number,number]>) F.addBarrelCrate(k, x, 0.06, z, true);

}

export function PalmLagoonOasis({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: PalmLagoonOasisProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe4d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly PalmLagoonOasis diorama" />;
}

export default PalmLagoonOasis;
