import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface AlpineRailViaductProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#86ae58', soil: '#9a7c58', rock: '#787068', waterfalls: [[-2.5, 5.6, 0.75, 2.3], [2.8, 5.6, 0.75, 2.3]] });
  for (const [x, z, r, h] of [[-3.6, -3.0, 1.4, 2.0], [3.4, -3.0, 1.5, 2.2], [0.0, -4.0, 1.6, 2.5]] as Array<[number,number,number,number]>) {
    k.addCyl(k.root, r * 0.8, r, h, 7, x, h / 2, z, '#838d8c', { rough: 0.94 });
    k.addCyl(k.root, r * 0.85, r * 0.9, 0.2, 7, x, h, z, '#e2ecf2');
  }
  // stone viaduct with arches across valley
  for (let i = 0; i < 6; i++) { const x = -2.8 + i * 1.1; k.addBox(k.root, 0.3, 1.5, 0.7, x, 0.75, -1.6, '#a8a59c'); k.addBox(k.root, 0.45, 0.2, 0.8, x + 0.55, 1.55, -1.6, '#b8b4aa'); }
  k.addBox(k.root, 7.0, 0.18, 0.85, 0.0, 1.68, -1.6, '#b8b4aa');
  for (let i = 0; i < 36; i++) { const t = i / 35; k.addRod(k.root, -3.4 + t * 6.8, 1.82, -1.8, -3.4 + (t + 0.028) * 6.8, 1.82, -1.8, 0.03, '#5c544e', false); }
  const train = new THREE.Group(); train.position.set(-2.5, 1.85, -1.6); k.root.add(train);
  k.addBox(train, 0.42, 0.4, 0.8, 0, 0.22, 0, '#3f5d4b');
  k.addBox(train, 0.4, 0.36, 0.7, -0.9, 0.2, 0, '#a84336');
  k.ticks.push(({ t }) => { train.position.x = -3.0 + ((t * 0.8) % 5.8); });
  addGableHouse(k, -3.5, 0.08, 1.2, 1.5, 1.05, 1.2, '#a97748', '#6e4630', 0.25);
  addGableHouse(k, 3.5, 0.08, 1.0, 1.35, 1.0, 1.1, '#b58250', '#6e4630', -0.25);
  F.addPool(k, 0.4, 0.05, 2.0, 2.2, 1.5, '#4bb5c4', '#a49c8c');
  F.addRopeBridge(k, -1.7, 0.3, 1.2, 0.0, 0.2, 2.2, 0.55);
  for (const [x, z, s] of [[-4.8, -0.6, 0.9], [4.8, -0.7, 0.9], [-4.7, 3.3, 0.8], [4.7, 3.3, 0.8], [1.6, -3.2, 0.7]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true, 0);

}

export function AlpineRailViaduct({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: AlpineRailViaductProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e7ecef' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly AlpineRailViaduct diorama" />;
}

export default AlpineRailViaduct;
