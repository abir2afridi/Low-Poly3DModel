import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface HarborVillageBridgeProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#87ad5b', soil: '#9e7d57', rock: '#7d756d', waterfalls: [[-3.0, 5.6, 0.7, 2.2], [3.0, 5.6, 0.7, 2.2]] });
  F.addPool(k, 0.0, 0.05, 1.8, 4.5, 2.9, '#46b8c6', '#c3a77c');
  k.addCyl(k.root, 1.1, 1.5, 1.3, 8, 3.4, 0.65, -2.4, '#84837d');
  for (let i = 0; i < 7; i++) k.addCyl(k.root, 0.48 - i * 0.03, 0.52 - i * 0.03, 0.35, 9, 3.4, 1.45 + i * 0.35, -2.4, i % 2 ? '#f1e8da' : '#d64032');
  k.addCyl(k.root, 0.62, 0.56, 0.12, 9, 3.4, 3.95, -2.4, '#4a5158');
  k.addCyl(k.root, 0.34, 0.34, 0.48, 9, 3.4, 4.22, -2.4, k.glassMat);
  k.addCyl(k.root, 0.08, 0.45, 0.45, 9, 3.4, 4.65, -2.4, '#d64032');
  k.addGlow(3.4, 5.0, -2.4, 1.4, 0.35);
  for (const [x, z, w, roof] of [[-3.5, -2.7, 1.3, '#8a5f37'], [-1.8, -3.1, 1.4, '#b85d3d'], [0.0, -3.1, 1.3, '#5f7286'], [1.5, -2.7, 1.2, '#a5573c']] as Array<[number,number,number,string]>) addGableHouse(k, x, 0.15, z, w, 1.05, 1.1, '#e0cfa8', roof, 0.15);
  const br = new THREE.Group(); br.position.set(-0.3, 0.15, -0.9); k.root.add(br);
  for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI; k.addBox(br, 0.3, 0.2, 0.9, Math.cos(a) * 1.0, Math.sin(a) * 0.65, 0, i % 2 ? '#aaa9a0' : '#94948d', { rz: a - Math.PI / 2 }); }
  k.addBox(br, 2.4, 0.12, 0.95, 0, 0.82, 0, '#b8b7ae');
  for (const [px, pz] of [[-2.2, 0.7], [0.5, 1.0], [2.2, 0.5]] as Array<[number,number]>) {
    for (let i = 0; i < 10; i++) k.addBox(k.root, 0.2, 0.06, 1.0, px - 1.0 + i * 0.22, 0.2, pz, i % 2 ? '#b5834e' : '#a57442');
    for (const sx of [-0.85, 0.85]) for (const sz of [-0.42, 0.42]) k.addCyl(k.root, 0.05, 0.06, 0.6, 6, px + sx, -0.1, pz + sz, '#6b4729');
  }
  F.addBoat(k, -1.9, 0.1, 2.4, -0.4, '#efe4ce', 1.0);
  F.addBoat(k, 0.5, 0.1, 2.5, 0.3, '#e9d8bc', 1.0);
  F.addBoat(k, 1.9, 0.1, 1.9, -0.5, '#c9543e', 0.85);
  for (const [x, z, s] of [[-4.8, -0.3, 0.8], [4.7, -3.5, 0.85], [4.8, 1.0, 0.8]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 1);

}

export function HarborVillageBridge({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: HarborVillageBridgeProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e5ebf0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly HarborVillageBridge diorama" />;
}

export default HarborVillageBridge;
