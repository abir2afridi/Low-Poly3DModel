import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface FishingHarborLighthouseProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#86a95b', soil: '#9b7a58', rock: '#7c7470', waterfalls: [[-3.3, 5.6, 0.75, 2.2], [3.2, 5.6, 0.75, 2.2]] });
  // turquoise harbor basin
  F.addPool(k, 0.0, 0.05, 1.9, 4.6, 3.0, '#46b5c2', '#b99e72');
  // red-white lighthouse on right rock
  k.addCyl(k.root, 1.15, 1.5, 1.1, 8, 3.75, 0.55, -1.5, '#808182');
  for (let i = 0; i < 6; i++) k.addCyl(k.root, 0.5 - i * 0.03, 0.54 - i * 0.03, 0.36, 9, 3.75, 1.25 + i * 0.36, -1.5, i % 2 ? '#f2ece1' : '#d64032');
  k.addCyl(k.root, 0.62, 0.56, 0.14, 9, 3.75, 3.45, -1.5, '#4a5158');
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(k.root, 0.05, 0.3, 0.05, 3.75 + Math.cos(a) * 0.58, 3.66, -1.5 + Math.sin(a) * 0.58, '#4a5158', { cast: false }); }
  k.addCyl(k.root, 0.35, 0.35, 0.5, 9, 3.75, 3.82, -1.5, k.glassMat);
  k.addCyl(k.root, 0.08, 0.46, 0.5, 9, 3.75, 4.3, -1.5, '#d64032');
  k.addGlow(3.75, 4.95, -1.5, 1.4, 0.35);
  // village houses along upper quay
  addGableHouse(k, -3.4, 0.25, -2.6, 1.3, 1.0, 1.1, '#d9c39b', '#7c6a56', 0.2);
  addGableHouse(k, -1.7, 0.25, -3.1, 1.35, 1.1, 1.15, '#cf9e6a', '#a5573c', -0.2);
  addGableHouse(k, -0.1, 0.25, -3.2, 1.5, 1.25, 1.2, '#e0b062', '#657b8c', 0.1);
  addGableHouse(k, 1.5, 0.25, -2.6, 1.3, 1.0, 1.1, '#8ea9bd', '#b85d3d', -0.25);
  k.addCyl(k.root, 1.3, 1.5, 0.4, 8, -0.6, 0.2, -0.9, '#8a8c88');
  const arch = new THREE.Group(); arch.position.set(-0.6, 0.15, -0.9); k.root.add(arch);
  for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI; k.addBox(arch, 0.3, 0.2, 0.9, Math.cos(a) * 0.95, Math.sin(a) * 0.65, 0, i % 2 ? '#a8aaa5' : '#929691', { rz: a - Math.PI / 2 }); }
  // wooden piers & fishing boats
  for (const [px, pz, len, ry] of [[-2.5, 0.7, 3.0, 0.15], [-0.1, 0.9, 2.4, 0.0], [2.2, 0.5, 2.2, -0.35]] as Array<[number,number,number,number]>) {
    for (let i = 0; i < Math.round(len / 0.22); i++) k.addBox(k.root, 0.2, 0.06, 1.05, px - len / 2 + i * 0.22, 0.2, pz, i % 2 ? '#b5834e' : '#a57442', { ry });
    for (const sx of [-0.8, 0.8]) for (const sz of [-0.4, 0.4]) k.addCyl(k.root, 0.05, 0.06, 0.6, 6, px + sx, -0.12, pz + sz, '#6b4729');
  }
  F.addBoat(k, -2.5, 0.1, 2.4, -0.4, '#efe4ce', 1.05);
  F.addBoat(k, 0.35, 0.1, 1.9, 0.3, '#e9d8bc', 1.1);
  F.addBoat(k, 1.85, 0.1, 2.75, -0.5, '#c9543e', 0.9);
  F.addBoat(k, -4.2, 0.1, 1.8, 0.4, '#efe4ce', 0.85);
  // utility poles, crates, barrel, gulls
  for (const [x, z] of [[-4.6, -0.9], [-2.8, -1.1], [-1.0, -1.3]] as Array<[number, number]>) k.addCyl(k.root, 0.045, 0.055, 1.6, 5, x, 0.85, z, '#6b4729');
  for (let i = 0; i < 2; i++) k.addRod(k.root, -4.6, 1.6 - i * 0.18, -0.9, -1.0, 1.6 - i * 0.18, -1.3, 0.01, '#4a4238', false);
  for (const [x, z] of [[-3.2, 0.2], [-1.5, 0.3], [0.8, 0.1], [2.2, -0.2]] as Array<[number, number]>) F.addBarrelCrate(k, x, 0.08, z, true);
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.26, 0.02, 0.07, -0.07, 0, 0, '#f4f5f0', { cast: false, rz: 0.25 });
    k.addBox(g, 0.26, 0.02, 0.07, 0.07, 0, 0, '#f4f5f0', { cast: false, rz: -0.25 });
    k.root.add(g);
    k.ticks.push(({ t }) => { const a = t * 0.5 + i * 1.6; g.position.set(Math.cos(a) * 3.5, 3.5 + Math.sin(a * 2) * 0.3, -1 + Math.sin(a) * 2); g.rotation.y = -a; });
  }

}

export function FishingHarborLighthouse({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: FishingHarborLighthouseProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e4ebf0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly FishingHarborLighthouse diorama" />;
}

export default FishingHarborLighthouse;
