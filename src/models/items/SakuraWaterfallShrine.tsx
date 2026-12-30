import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SakuraWaterfallShrineProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#7fa852', soil: '#927457', rock: '#77726c', waterfalls: [[-3.8, 3.4, 0.75, 2.3], [3.8, 3.4, 0.75, 2.3]] });
  k.addCyl(k.root, 2.2, 2.6, 1.3, 8, -0.8, 0.65, -1.8, '#86877f');
  const pag = new THREE.Group(); pag.position.set(-0.8, 1.3, -1.8); k.root.add(pag);
  for (let t = 0; t < 3; t++) { const w = 1.6 - t * 0.32; k.addBox(pag, w, 0.6, w, 0, 0.3 + t * 0.72, 0, '#d64032'); k.addCyl(pag, 0.04, w * 0.85, 0.4, 4, 0, 0.75 + t * 0.72, 0, '#3d424a', { ry: Math.PI / 4 }); }
  k.addCyl(pag, 0.03, 0.03, 0.45, 5, 0, 2.6, 0, '#d8ae52');
  F.addStairRun(k, -0.8, 0.06, 0.8, -0.8, 1.3, -0.6, 9, 0.95, '#b6b7ad');
  F.addPool(k, 0.2, 0.05, 2.0, 2.2, 1.5, '#4db8c4', '#9da69a');
  const br = new THREE.Group(); br.position.set(0.2, 0.15, 1.5); k.root.add(br);
  for (let i = 0; i < 9; i++) { const t = i / 8; k.addBox(br, 0.25, 0.06, 0.75, -1.0 + t * 2, Math.sin(t * Math.PI) * 0.45, 0, '#d64032'); }
  for (const [x, y, z, s, seed] of [[-3.8, 0.06, 0.2, 1.0, 1], [2.4, 1.25, -2.4, 0.8, 2], [3.4, 0.06, 0.2, 0.85, 3], [-2.6, 0.06, 2.8, 0.75, 4]] as Array<[number,number,number,number,number]>) {
    k.addRod(k.root, x, y, z, x + 0.1, y + 1.1 * s, z, 0.09 * s, '#5a4036');
    addPuff(k, x, y + 1.6 * s, z, 0.62 * s, seed % 2 ? '#f3b3c6' : '#f7c6d5', seed, 0.8);
  }
  for (const [x, z] of [[-2.2, 0.6], [1.8, 0.6], [2.6, 3.0]] as Array<[number,number]>) {
    k.addCyl(k.root, 0.07, 0.1, 0.42, 6, x, 0.25, z, '#9ea49c');
    k.addBox(k.root, 0.18, 0.18, 0.18, x, 0.54, z, k.glassMat);
    k.addCyl(k.root, 0.04, 0.2, 0.18, 4, x, 0.72, z, '#8f958d', { ry: Math.PI / 4 });
  }

}

export function SakuraWaterfallShrine({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SakuraWaterfallShrineProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#eee9f0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SakuraWaterfallShrine diorama" />;
}

export default SakuraWaterfallShrine;
