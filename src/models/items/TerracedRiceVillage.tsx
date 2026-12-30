import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface TerracedRiceVillageProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#7fa84e', soil: '#8d7351', rock: '#6f6a60', waterfalls: [[-3.5, 3.5, 0.7, 2.3], [3.5, 3.5, 0.7, 2.3]] });
  for (let t = 0; t < 5; t++) {
    const r = 3.8 - t * 0.55;
    const y = 0.08 + t * 0.42;
    k.addCyl(k.root, r, r + 0.15, 0.42, 10, 0, y, -0.9, t % 2 ? '#8fb858' : '#79a54c');
  }
  const pag = new THREE.Group(); pag.position.set(0, 2.3, -1.6); k.root.add(pag);
  for (let t = 0; t < 2; t++) { const w = 1.2 - t * 0.25; k.addBox(pag, w, 0.55, w, 0, 0.28 + t * 0.6, 0, '#cf4838'); k.addCyl(pag, 0.04, w * 0.85, 0.35, 4, 0, 0.7 + t * 0.6, 0, '#3d424a', { ry: Math.PI / 4 }); }
  F.addStairRun(k, 0, 0.1, 1.0, 0, 2.25, -0.9, 10, 0.7, '#9c9a90');
  F.addPool(k, -0.3, 0.05, 2.8, 1.8, 1.2, '#4db8c4', '#8c9a72');
  for (const [x, z, s] of [[-4.4, -1.8, 0.85], [-4.4, 1.6, 0.8], [4.4, -1.8, 0.85], [4.4, 1.6, 0.8]] as Array<[number,number,number]>) addPuff(k, x, 0.6, z, s * 0.6, '#5e9b4a', x + z, 0.85);
  addGableHouse(k, 3.0, 0.08, 2.2, 1.2, 0.9, 1.0, '#d9c39b', '#7c6a52', 0.2);
  F.addCampfire(k, -2.6, 0.06, 2.6, 0.7);

}

export function TerracedRiceVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TerracedRiceVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ece3' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TerracedRiceVillage diorama" />;
}

export default TerracedRiceVillage;
