import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SakuraShrineVillageProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#7fa852', soil: '#927457', rock: '#77726c', waterfalls: [[-2.8, 5.6, 0.75, 2.3], [2.6, 5.6, 0.75, 2.3]] });
  k.addCyl(k.root, 2.4, 2.9, 1.2, 8, -0.4, 0.6, -2.2, '#85867f');
  const pag = new THREE.Group(); pag.position.set(-0.4, 1.2, -2.2); k.root.add(pag);
  for (let t = 0; t < 3; t++) {
    const w = 1.7 - t * 0.35; const y = t * 0.8;
    k.addBox(pag, w, 0.65, w, 0, y + 0.33, 0, '#d64032');
    k.addCyl(pag, 0.04, w * 0.85, 0.42, 4, 0, y + 0.85, 0, '#3d424a', { ry: Math.PI / 4 });
  }
  k.addCyl(pag, 0.03, 0.03, 0.5, 5, 0, 2.8, 0, '#d8ae52');
  F.addStairRun(k, -0.4, 0.06, 0.3, -0.4, 1.25, -1.1, 9, 0.95, '#b6b7ad');
  for (const [x, y, z, s] of [[-2.5, 1.2, -1.2, 0.7], [2.6, 0.06, 1.9, 0.6]] as Array<[number,number,number,number]>) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); k.root.add(g);
    for (const sx of [-0.8, 0.8]) k.addCyl(g, 0.08, 0.1, 1.6, 7, sx, 0.8, 0, '#d64032');
    k.addBox(g, 2.2, 0.13, 0.16, 0, 1.62, 0, '#d64032'); k.addBox(g, 2.4, 0.13, 0.2, 0, 1.86, 0, '#b83228');
  }
  F.addPool(k, 0.1, 0.05, 2.1, 2.1, 1.4, '#4db8c4', '#9da69a');
  for (const [x, z, c] of [[0.7, 2.0, '#f08a3c'], [-0.4, 2.6, '#f2eee4'], [1.1, 2.6, '#ee8640']] as Array<[number,number,string]>) k.addCyl(k.root, 0.1, 0.12, 0.25, 6, x, 0.12, z, c, { ry: 0.5 });
  const br = new THREE.Group(); br.position.set(0.1, 0.12, 1.6); k.root.add(br);
  for (let i = 0; i < 9; i++) { const t = i / 8; k.addBox(br, 0.25, 0.06, 0.8, -1.0 + t * 2, Math.sin(t * Math.PI) * 0.45, 0, '#d64032'); }
  addGableHouse(k, 2.9, 0.2, -0.4, 1.45, 1.0, 1.2, '#e3d4b6', '#3d434b', -0.25);
  for (const [x, y, z, s, seed] of [[-3.8, 0.06, -0.7, 1.0, 1], [2.1, 1.35, -2.7, 0.8, 2], [-2.8, 0.06, 2.4, 0.8, 3], [4.0, 0.06, 2.6, 0.75, 4]] as Array<[number,number,number,number,number]>) {
    k.addRod(k.root, x, y, z, x + 0.1, y + 1.1 * s, z, 0.09 * s, '#5a4036');
    addPuff(k, x, y + 1.6 * s, z, 0.6 * s, seed % 2 ? '#f3b3c6' : '#f7c6d5', seed, 0.8);
    addPuff(k, x + 0.55 * s, y + 1.45 * s, z + 0.2, 0.42 * s, '#e99bb4', seed + 2, 0.8);
  }

}

export function SakuraShrineVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SakuraShrineVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#eee9f0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SakuraShrineVillage diorama" />;
}

export default SakuraShrineVillage;
