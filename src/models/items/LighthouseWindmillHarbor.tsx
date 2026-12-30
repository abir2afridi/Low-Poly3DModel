import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface LighthouseWindmillHarborProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#87ad5b', soil: '#a6805a', rock: '#7d756c', waterfalls: [[-3.5, 3.5, 0.7, 2.2], [3.5, 3.5, 0.7, 2.2]] });
  F.addPool(k, 0, 0.05, 1.5, 3.4, 2.3, '#46b8c6', '#c3a77c');
  k.addCyl(k.root, 1.3, 1.7, 1.6, 8, -2.5, 0.8, -2.1, '#86837c');
  for (let i = 0; i < 7; i++) k.addCyl(k.root, 0.48 - i * 0.03, 0.52 - i * 0.03, 0.36, 9, -2.5, 1.7 + i * 0.36, -2.1, i % 2 ? '#f1e8da' : '#d64032');
  k.addCyl(k.root, 0.62, 0.56, 0.12, 9, -2.5, 4.25, -2.1, '#4a5158');
  k.addCyl(k.root, 0.34, 0.34, 0.48, 9, -2.5, 4.55, -2.1, k.glassMat);
  k.addCyl(k.root, 0.08, 0.45, 0.48, 9, -2.5, 5.02, -2.1, '#d64032');
  k.addGlow(-2.5, 5.4, -2.1, 1.4, 0.35);
  F.addWindmill(k, 2.7, 0.08, -2.0, 2.0, '#e8dcc0', '#a27a52', -0.3);
  addGableHouse(k, 0.2, 0.1, -2.8, 1.4, 1.05, 1.15, '#e4d5b8', '#a5573c', 0.15);
  for (const [px, pz] of [[-1.6, 0.7], [1.4, 0.9]] as Array<[number,number]>) {
    for (let i = 0; i < 10; i++) k.addBox(k.root, 0.2, 0.06, 0.95, px - 1.0 + i * 0.22, 0.2, pz, i % 2 ? '#b5834e' : '#a57442');
    for (const sx of [-0.85, 0.85]) for (const sz of [-0.4, 0.4]) k.addCyl(k.root, 0.05, 0.06, 0.6, 6, px + sx, -0.1, pz + sz, '#6b4729');
  }
  F.addBoat(k, -1.2, 0.1, 2.2, -0.4, '#efe4ce', 1.0);
  F.addBoat(k, 1.6, 0.1, 2.4, 0.3, '#e9d8bc', 0.9);
  for (const [x, z, s] of [[-4.5, -0.4, 0.85], [4.5, -3.0, 0.85], [4.5, 1.0, 0.8]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 1);

}

export function LighthouseWindmillHarbor({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: LighthouseWindmillHarborProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e5ebf0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly LighthouseWindmillHarbor diorama" />;
}

export default LighthouseWindmillHarbor;
