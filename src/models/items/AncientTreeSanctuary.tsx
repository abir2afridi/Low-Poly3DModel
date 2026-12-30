import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface AncientTreeSanctuaryProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#7fa952', soil: '#967452', rock: '#746c62', waterfalls: [[-2.8, 5.6, 0.75, 2.3], [2.7, 5.6, 0.75, 2.3]] });
  k.addCyl(k.root, 0.65, 1.35, 3.4, 8, 0.1, 1.7, -0.8, '#6e4c30', { rough: 0.94 });
  for (const ang of [0.3, 1.4, 2.5, 3.6, 4.7, 5.6]) k.addRod(k.root, 0.1 + Math.cos(ang) * 0.5, 1.1, -0.8 + Math.sin(ang) * 0.5, 0.1 + Math.cos(ang) * 1.9, 0.1, -0.8 + Math.sin(ang) * 1.6, 0.24, '#6e4c30');
  k.addRod(k.root, 0.1, 3.4, -0.8, -2.0, 3.7, -1.2, 0.22, '#6e4c30');
  k.addRod(k.root, 0.1, 3.4, -0.8, 2.2, 3.3, -0.8, 0.22, '#6e4c30');
  for (const [x, y, z, r] of [[0.1, 4.9, -0.8, 1.8], [-1.5, 4.5, -0.4, 1.15], [1.6, 4.4, -0.5, 1.15], [0.0, 5.6, -1.6, 1.2]] as Array<[number,number,number,number]>) addPuff(k, x, y, z, r, '#6ca04c', x + z, 0.82);
  addGableHouse(k, -3.2, 1.4, -1.3, 1.45, 1.1, 1.15, '#a97748', '#8a5f37', 0.2);
  addGableHouse(k, 0.1, 2.8, -0.7, 1.3, 1.0, 1.05, '#b58250', '#9c6b3f', -0.2);
  addGableHouse(k, 3.3, 0.08, 0.6, 1.2, 0.9, 1.0, '#a97748', '#8a5f37', 0.3);
  F.addRopeBridge(k, -2.4, 1.5, -1.3, -0.6, 2.9, -0.8, 0.6);
  F.addRopeBridge(k, 0.8, 2.8, -0.7, 2.6, 1.0, 0.4, 0.6);
  F.addPool(k, -1.6, 0.05, 2.7, 1.8, 1.1, '#52b9c4', '#a3aa96');
  F.addPool(k, 1.5, 0.05, 2.7, 1.6, 1.0, '#52b9c4', '#a3aa96');
  F.addCampfire(k, 0.0, 0.06, 3.5, 0.8);
  const tw = new THREE.Group(); tw.position.set(3.8, 0.06, -2.3); k.root.add(tw);
  for (const sx of [-0.38, 0.38]) for (const sz of [-0.38, 0.38]) k.addBox(tw, 0.07, 2.1, 0.07, sx, 1.05, sz, '#8a5f37');
  k.addBox(tw, 1.05, 0.1, 1.05, 0, 2.1, 0, '#a57442');
  k.addBox(tw, 1.15, 0.4, 1.15, 0, 2.35, 0, '#b5834e');

}

export function AncientTreeSanctuary({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: AncientTreeSanctuaryProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ebe3' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly AncientTreeSanctuary diorama" />;
}

export default AncientTreeSanctuary;
