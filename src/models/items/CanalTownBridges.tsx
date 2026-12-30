import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface CanalTownBridgesProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#8fae60', soil: '#a07f5c', rock: '#7b736b', waterfalls: [[-2.8, 5.6, 0.7, 2.3], [2.8, 5.6, 0.7, 2.3]] });
  const canal: number[] = []; const cc: number[] = [];
  k.pushQuadUp(canal, cc, [-1.1, 0.05, -5.5], [1.1, 0.05, -5.5], [1.1, 0.05, 5.5], [-1.1, 0.05, 5.5], new THREE.Color('#4bb6c4'));
  k.root.add(new THREE.Mesh(k.finishGeo(canal, cc), k.vcMatDS));
  for (const [x, z, w, h, d, col] of [[-3.2, -2.0, 1.7, 1.9, 1.6, '#c95a42'], [-2.8, 0.8, 1.6, 1.6, 1.5, '#d8a646'], [3.1, -2.2, 1.8, 2.0, 1.5, '#c95a42'], [3.3, 0.7, 1.6, 1.6, 1.4, '#e0cfa8']] as Array<[number,number,number,number,number,string]>) {
    addGableHouse(k, x, 0.08, z, w, h, d, col, '#6b5a4c', x < 0 ? 0.2 : -0.2);
  }
  k.addBox(k.root, 0.9, 2.9, 0.9, -4.5, 1.45, -3.6, '#b4a68c');
  k.addCyl(k.root, 0.1, 0.55, 0.8, 4, -4.5, 3.3, -3.6, '#5e5752', { ry: Math.PI / 4 });
  for (const [z, col] of [[-1.6, '#b0b2ab'], [1.6, '#b0b2ab']] as Array<[number,string]>) {
    const br = new THREE.Group(); br.position.set(0, 0.15, z); k.root.add(br);
    for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI; k.addBox(br, 0.3, 0.2, 1.1, Math.cos(a) * 1.45, Math.sin(a) * 0.65, 0, i % 2 ? col : '#9fa19b', { rz: a - Math.PI / 2 }); }
    k.addBox(br, 3.2, 0.12, 1.15, 0, 0.82, 0, '#b9bbb4');
  }
  F.addBoat(k, 0, 0.1, 0.0, 0, '#a57442', 1.0);
  F.addBoat(k, 0.1, 0.1, 3.6, Math.PI, '#7c5230', 0.9);
  for (const [x, z] of [[-4.4, 2.8], [4.4, 2.8]] as Array<[number,number]>) addPuff(k, x, 0.55, z, 0.45, '#679c4e', x + z, 0.85);

}

export function CanalTownBridges({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CanalTownBridgesProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ebe9' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CanalTownBridges diorama" />;
}

export default CanalTownBridges;
