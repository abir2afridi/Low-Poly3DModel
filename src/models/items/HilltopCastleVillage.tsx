import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface HilltopCastleVillageProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#8caf5a', soil: '#9c7d56', rock: '#7a7168', waterfalls: [[-3.5, 3.5, 0.7, 2.3], [3.5, 3.5, 0.7, 2.3]] });
  k.addCyl(k.root, 2.2, 2.8, 1.5, 8, -0.4, 0.75, -1.7, '#827d75', { rough: 0.94 });
  k.addBox(k.root, 2.4, 2.2, 2.0, -0.4, 2.6, -1.7, '#a8a49c');
  for (const [x, z, h] of [[-1.5, -2.6, 3.5], [0.7, -2.6, 3.3], [-1.5, -0.8, 3.1], [0.7, -0.8, 3.0]] as Array<[number,number,number]>) {
    k.addCyl(k.root, 0.48, 0.56, h, 8, x, h / 2 + 0.5, z, '#a8a49c');
    k.addCyl(k.root, 0.06, 0.65, 0.8, 6, x, h + 0.9, z, '#6f5a48', { ry: Math.PI / 4 });
    k.addBox(k.root, 0.06, 0.45, 0.25, x, h * 0.55, z + 0.5, '#d64032', { cast: false });
  }
  for (const wx of [-0.9, 0.1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.5, 0.06), k.glassMat); p.position.set(wx, 2.9, -0.68); k.root.add(p); }
  F.addStairRun(k, -0.4, 0.06, 0.6, -0.4, 1.5, -0.6, 9, 0.9, '#a8a49c');
  addGableHouse(k, -3.2, 0.08, 1.2, 1.35, 1.0, 1.15, '#e0cfa8', '#8a5f37', 0.2);
  addGableHouse(k, 2.8, 0.08, 1.0, 1.35, 1.0, 1.15, '#e0cfa8', '#8a5f37', -0.2);
  F.addPool(k, 0.0, 0.05, 3.0, 1.8, 1.1, '#4db8c4', '#a49c8c');
  F.addCampfire(k, -2.2, 0.06, 3.0, 0.7);
  for (const [x, z, s] of [[-4.6, -2.0, 0.8], [4.6, -2.0, 0.85], [-4.7, 2.4, 0.75], [4.7, 2.4, 0.75]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 0);

}

export function HilltopCastleVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: HilltopCastleVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8e6e0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly HilltopCastleVillage diorama" />;
}

export default HilltopCastleVillage;
