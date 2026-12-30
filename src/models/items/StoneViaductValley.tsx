import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface StoneViaductValleyProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#87ad58', soil: '#9a7c58', rock: '#787068', waterfalls: [[-3.5, 3.5, 0.7, 2.3], [3.5, 3.5, 0.7, 2.3]] });
  for (let i = 0; i < 7; i++) { const x = -3.0 + i * 1.0; k.addBox(k.root, 0.3, 1.4, 0.7, x, 0.7, -1.2, '#a8a59c'); k.addBox(k.root, 0.45, 0.2, 0.8, x + 0.5, 1.45, -1.2, '#b8b4aa'); }
  k.addBox(k.root, 7.0, 0.18, 0.9, 0.0, 1.58, -1.2, '#b8b4aa');
  for (let i = 0; i < 34; i++) { const t = i / 33; k.addRod(k.root, -3.3 + t * 6.6, 1.72, -1.4, -3.3 + (t + 0.03) * 6.6, 1.72, -1.4, 0.03, '#5c544e', false); }
  const train = new THREE.Group(); train.position.set(-2.5, 1.75, -1.2); k.root.add(train);
  k.addBox(train, 0.42, 0.4, 0.75, 0, 0.22, 0, '#3f5d4b');
  k.addBox(train, 0.4, 0.36, 0.65, -0.85, 0.2, 0, '#a84336');
  k.ticks.push(({ t }) => { train.position.x = -3.0 + ((t * 0.75) % 5.8); });
  F.addPool(k, 0.2, 0.05, 2.0, 2.6, 1.6, '#4bb5c4', '#a49c8c');
  addGableHouse(k, -3.5, 0.08, 1.4, 1.4, 1.0, 1.2, '#a97748', '#6e4630', 0.25);
  addGableHouse(k, 3.3, 0.08, 1.2, 1.3, 1.0, 1.1, '#b58250', '#6e4630', -0.25);
  for (const [x, z, s] of [[-4.6, -1.4, 0.9], [4.6, -1.4, 0.9], [-4.6, 2.6, 0.8], [4.6, 2.6, 0.8], [1.6, -3.4, 0.75]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true, 0);

}

export function StoneViaductValley({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: StoneViaductValleyProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e7ecef' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly StoneViaductValley diorama" />;
}

export default StoneViaductValley;
