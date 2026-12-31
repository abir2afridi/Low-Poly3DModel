import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SakuraShrineEstateProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#7fa852', soil: '#927457', deep: '#5a514a' });
  k.addCyl(k.root, 2.3, 2.7, 1.1, 8, -1.2, 0.55, -2.1, '#86877f');
  addGableHouse(k, -1.2, 1.1, -2.1, 2.0, 1.3, 1.6, '#e3d4b6', '#3d424a', 0);
  for (const [x, y, z, s] of [[-0.8, 1.1, -0.7, 0.75], [2.8, 0.06, 1.4, 0.6]] as Array<[number,number,number,number]>) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); k.root.add(g);
    for (const sx of [-0.8, 0.8]) k.addCyl(g, 0.08, 0.1, 1.6, 7, sx, 0.8, 0, '#d64032');
    k.addBox(g, 2.2, 0.13, 0.16, 0, 1.62, 0, '#d64032'); k.addBox(g, 2.4, 0.13, 0.2, 0, 1.86, 0, '#b83228');
  }
  F.addStairRun(k, -1.2, 0.06, 0.2, -1.2, 1.1, -1.0, 7, 1.0, '#b6b7ad');
  F.addPool(k, 0.1, 0.05, 1.8, 2.8, 1.8, '#4db8c4', '#9da69a');
  const br = new THREE.Group(); br.position.set(0.1, 0.15, 1.2); k.root.add(br);
  for (let i = 0; i < 9; i++) { const t = i / 8; k.addBox(br, 0.25, 0.06, 0.8, -1.0 + t * 2, Math.sin(t * Math.PI) * 0.45, 0, '#d64032'); }
  for (const [x, y, z, s, seed] of [[-4.2, 0.06, -1.2, 1.0, 1], [3.6, 0.06, -1.8, 0.95, 2], [4.1, 0.06, 1.6, 0.85, 3]] as Array<[number,number,number,number,number]>) {
    k.addRod(k.root, x, y, z, x + 0.1, y + 1.1 * s, z, 0.09 * s, '#5a4036');
    addPuff(k, x, y + 1.6 * s, z, 0.62 * s, seed % 2 ? '#f3b3c6' : '#f7c6d5', seed, 0.8);
  }

}

export function SakuraShrineEstate({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SakuraShrineEstateProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#eee9f0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SakuraShrineEstate diorama" />;
}

export default SakuraShrineEstate;
