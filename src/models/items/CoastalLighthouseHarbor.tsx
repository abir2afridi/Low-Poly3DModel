import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface CoastalLighthouseHarborProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#88ad5a', soil: '#a6805a', rock: '#7d756c', waterfalls: [[-3.3, 5.6, 0.7, 2.2], [2.8, 5.6, 0.75, 2.2]] });
  F.addPool(k, 0.0, 0.05, 1.8, 4.4, 2.9, '#46b8c6', '#c3a77c');
  k.addCyl(k.root, 1.6, 2.2, 1.7, 8, -3.2, 0.85, -2.0, '#86837c');
  for (let i = 0; i < 8; i++) k.addCyl(k.root, 0.5 - i * 0.03, 0.54 - i * 0.03, 0.4, 9, -3.2, 1.85 + i * 0.4, -2.0, i % 2 ? '#f1e8da' : '#d64032');
  k.addCyl(k.root, 0.65, 0.58, 0.12, 9, -3.2, 5.05, -2.0, '#4a5158');
  k.addCyl(k.root, 0.36, 0.36, 0.5, 9, -3.2, 5.35, -2.0, k.glassMat);
  k.addCyl(k.root, 0.08, 0.47, 0.5, 9, -3.2, 5.85, -2.0, '#d64032');
  k.addGlow(-3.2, 6.2, -2.0, 1.6, 0.4);
  addGableHouse(k, -0.8, 0.2, -3.1, 1.4, 1.05, 1.15, '#e4d5b8', '#a5573c', 0.2);
  addGableHouse(k, 0.9, 0.2, -2.7, 1.25, 0.95, 1.05, '#cf9e6a', '#5f7286', -0.2);
  addGableHouse(k, 2.6, 0.2, -2.4, 1.2, 0.95, 1.0, '#8ea9bd', '#b85d3d', 0.25);
  for (const [px, pz, len, ry] of [[-2.2, 0.5, 2.8, 0.2], [0.2, 0.9, 2.3, 0.0], [2.4, 0.7, 2.1, -0.3]] as Array<[number,number,number,number]>) {
    for (let i = 0; i < Math.round(len / 0.22); i++) k.addBox(k.root, 0.2, 0.06, 1.0, px - len / 2 + i * 0.22, 0.2, pz, i % 2 ? '#b5834e' : '#a57442', { ry });
    for (const sx of [-0.8, 0.8]) for (const sz of [-0.42, 0.42]) k.addCyl(k.root, 0.05, 0.06, 0.6, 6, px + sx, -0.1, pz + sz, '#6b4729');
  }
  F.addBoat(k, -1.9, 0.12, 2.4, -0.4, '#efe4ce', 1.0);
  F.addBoat(k, 0.5, 0.12, 2.2, 0.3, '#e9d8bc', 1.05);
  F.addBoat(k, 2.6, 0.12, 2.6, -0.5, '#c9543e', 0.85);
  for (const [x, z, s] of [[-4.8, -0.3, 0.85], [-4.5, -3.6, 0.9], [4.5, -3.8, 0.85], [4.8, -1.0, 0.8]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 1);
  F.addBarrelCrate(k, -1.2, 0.08, 0.4, true); F.addBarrelCrate(k, 1.6, 0.08, 0.3);

}

export function CoastalLighthouseHarbor({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CoastalLighthouseHarborProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e5ebf0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CoastalLighthouseHarbor diorama" />;
}

export default CoastalLighthouseHarbor;
