import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface TurquoiseLighthouseBayProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#d8bc8f', soil: '#b48d62', rock: '#867b6d', waterfalls: [[-3.5, 3.5, 0.65, 2.2], [3.5, 3.5, 0.65, 2.2]] });
  F.addPool(k, 0, 0.05, 0.4, 4.3, 3.4, '#4ec2cb', '#d6bb8e');
  k.addCyl(k.root, 0.9, 1.1, 0.5, 8, 2.8, 0.25, -2.4, '#8d8c85');
  for (let i = 0; i < 6; i++) k.addCyl(k.root, 0.42 - i * 0.025, 0.45 - i * 0.025, 0.34, 9, 2.8, 0.65 + i * 0.34, -2.4, i % 2 ? '#f1e8da' : '#d64032');
  k.addCyl(k.root, 0.52, 0.48, 0.1, 9, 2.8, 2.75, -2.4, '#4a5158');
  k.addCyl(k.root, 0.3, 0.3, 0.4, 9, 2.8, 3.0, -2.4, k.glassMat);
  k.addCyl(k.root, 0.06, 0.4, 0.4, 9, 2.8, 3.4, -2.4, '#d64032');
  k.addGlow(2.8, 3.7, -2.4, 1.2, 0.3);
  addGableHouse(k, -2.5, 0.1, -2.0, 1.4, 1.05, 1.2, '#8ea9bd', '#b85d3d', 0.25);
  addGableHouse(k, -0.5, 0.1, -2.9, 1.3, 1.0, 1.1, '#e0b062', '#657b8c', -0.2);
  for (const [px, pz] of [[-1.8, 0.5], [0.6, 1.0]] as Array<[number,number]>) {
    for (let i = 0; i < 9; i++) k.addBox(k.root, 0.2, 0.06, 0.95, px - 0.9 + i * 0.22, 0.2, pz, i % 2 ? '#b5834e' : '#a57442');
    for (const sx of [-0.75, 0.75]) for (const sz of [-0.4, 0.4]) k.addCyl(k.root, 0.05, 0.06, 0.6, 6, px + sx, -0.1, pz + sz, '#6b4729');
  }
  F.addBoat(k, -1.5, 0.1, 2.2, -0.3, '#efe4ce', 1.0);
  F.addBoat(k, 1.2, 0.1, 2.4, 0.4, '#c9543e', 0.85);
  for (const [x, z, s] of [[-4.4, -2.6, 0.85], [-4.3, 1.2, 0.8], [4.4, 0.8, 0.8]] as Array<[number,number,number]>) addPalm(k, x, 0.06, z, s, 0.08);

}

export function TurquoiseLighthouseBay({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TurquoiseLighthouseBayProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e9e8df' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TurquoiseLighthouseBay diorama" />;
}

export default TurquoiseLighthouseBay;
