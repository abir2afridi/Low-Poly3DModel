import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface PagodaSakuraGardenProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#7fa852', soil: '#927457', rock: '#77726c', waterfalls: [[-3.5, 3.5, 0.7, 2.3], [3.5, 3.5, 0.7, 2.3]] });
  k.addCyl(k.root, 1.6, 1.9, 0.6, 8, -0.6, 0.3, -1.8, '#8c8b82');
  const pag = new THREE.Group(); pag.position.set(-0.6, 0.6, -1.8); k.root.add(pag);
  for (let t = 0; t < 2; t++) { const w = 1.5 - t * 0.35; k.addBox(pag, w, 0.65, w, 0, 0.33 + t * 0.8, 0, '#cf4838'); k.addCyl(pag, 0.04, w * 0.85, 0.42, 4, 0, 0.8 + t * 0.8, 0, '#3d424a', { ry: Math.PI / 4 }); k.addBox(pag, w + 0.1, 0.06, w + 0.1, 0, 0.68 + t * 0.8, 0, '#eef5fa'); }
  F.addPool(k, 0.0, 0.05, 1.9, 2.2, 1.5, '#4db8c4', '#9da69a');
  const br = new THREE.Group(); br.position.set(0, 0.14, 1.5); k.root.add(br);
  for (let i = 0; i < 9; i++) { const t = i / 8; k.addBox(br, 0.25, 0.06, 0.7, -1.0 + t * 2, Math.sin(t * Math.PI) * 0.45, 0, '#d64032'); }
  for (const [x, y, z, s, seed] of [[-3.6, 0.06, 0.2, 1.0, 1], [2.2, 0.06, -0.6, 0.85, 2], [3.5, 0.06, 1.8, 0.8, 3]] as Array<[number,number,number,number,number]>) {
    k.addRod(k.root, x, y, z, x + 0.1, y + 1.1 * s, z, 0.09 * s, '#5a4036');
    addPuff(k, x, y + 1.6 * s, z, 0.62 * s, '#f3b3c6', seed, 0.8);
  }
  addGableHouse(k, 3.0, 0.06, -2.4, 1.2, 0.9, 1.0, '#e3d4b6', '#3d434b', -0.25);
  for (const [x, z] of [[-2.0, 1.0], [1.9, 0.8]] as Array<[number,number]>) F.addLantern(k, k.root, x, 0.5, z, 1.0);

}

export function PagodaSakuraGarden({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: PagodaSakuraGardenProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#eee9f0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly PagodaSakuraGarden diorama" />;
}

export default PagodaSakuraGarden;
