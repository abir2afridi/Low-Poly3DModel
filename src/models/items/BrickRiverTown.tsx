import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface BrickRiverTownProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#8fae60', soil: '#a07f5c', rock: '#7b736b', waterfalls: [[-3.5, 3.5, 0.7, 2.3], [3.5, 3.5, 0.7, 2.3]] });
  const canal: number[] = []; const cc: number[] = [];
  k.pushQuadUp(canal, cc, [-0.9, 0.05, -5.0], [0.9, 0.05, -5.0], [0.9, 0.05, 5.0], [-0.9, 0.05, 5.0], new THREE.Color('#4bb6c4'));
  k.root.add(new THREE.Mesh(k.finishGeo(canal, cc), k.vcMatDS));
  for (const [x, z, w, h, c] of [[-2.7, -2.2, 1.5, 1.9, '#c95a42'], [-2.5, 0.6, 1.5, 1.6, '#d8a646'], [2.7, -2.2, 1.5, 2.0, '#c95a42'], [2.8, 0.5, 1.4, 1.6, '#e0cfa8']] as Array<[number,number,number,number,string]>) addGableHouse(k, x, 0.08, z, w, h, 1.4, c, '#6b5a4c', x < 0 ? 0.2 : -0.2);
  for (const z of [-1.3, 1.9] as number[]) {
    const br = new THREE.Group(); br.position.set(0, 0.12, z); k.root.add(br);
    for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI; k.addBox(br, 0.3, 0.18, 1.0, Math.cos(a) * 1.35, Math.sin(a) * 0.6, 0, i % 2 ? '#b0b2ab' : '#9fa19b', { rz: a - Math.PI / 2 }); }
    k.addBox(br, 3.0, 0.12, 1.05, 0, 0.76, 0, '#b9bbb4');
  }
  F.addBoat(k, 0, 0.1, 0.3, 0, '#a57442', 0.9);
  F.addBoat(k, 0.1, 0.1, 3.5, Math.PI, '#7c5230', 0.85);
  for (const [x, z] of [[-4.2, 2.8], [4.2, 2.8]] as Array<[number,number]>) addPuff(k, x, 0.5, z, 0.45, '#679c4e', x + z, 0.85);

}

export function BrickRiverTown({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: BrickRiverTownProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ebe9' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly BrickRiverTown diorama" />;
}

export default BrickRiverTown;
