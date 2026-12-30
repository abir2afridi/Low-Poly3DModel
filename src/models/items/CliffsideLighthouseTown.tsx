import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface CliffsideLighthouseTownProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#88ad5b', soil: '#9f7d57', rock: '#7e756c', waterfalls: [[-2.8, 5.6, 0.75, 2.3], [2.9, 5.6, 0.75, 2.3]] });
  F.addPool(k, 0.0, 0.05, 1.8, 4.4, 2.9, '#46b8c6', '#c3a77c');
  k.addCyl(k.root, 1.5, 2.0, 1.9, 8, -2.9, 0.95, -2.3, '#88867e');
  for (let i = 0; i < 8; i++) k.addCyl(k.root, 0.52 - i * 0.03, 0.56 - i * 0.03, 0.38, 9, -2.9, 2.0 + i * 0.38, -2.3, i % 2 ? '#f1e8da' : '#d64032');
  k.addCyl(k.root, 0.65, 0.58, 0.12, 9, -2.9, 5.05, -2.3, '#4a5158');
  k.addCyl(k.root, 0.36, 0.36, 0.5, 9, -2.9, 5.35, -2.3, k.glassMat);
  k.addCyl(k.root, 0.08, 0.47, 0.5, 9, -2.9, 5.85, -2.3, '#d64032');
  k.addGlow(-2.9, 6.2, -2.3, 1.5, 0.35);
  for (const [x, z, w, wall, roof] of [[-0.6, -2.9, 1.3, '#e4d5b6', '#8a5f37'], [1.0, -2.8, 1.25, '#d9c39b', '#a5573c'], [2.4, -2.4, 1.2, '#cf9e6a', '#5f7286'], [3.7, -0.5, 1.1, '#e4d5b6', '#8a5f37']] as Array<[number,number,number,string,string]>) addGableHouse(k, x, 0.15, z, w, 1.05, 1.1, wall, roof, 0.18);
  for (const [px, pz, len] of [[-1.8, 0.7, 2.8], [1.4, 0.8, 2.6]] as Array<[number,number,number]>) {
    for (let i = 0; i < Math.round(len / 0.22); i++) k.addBox(k.root, 0.2, 0.06, 1.0, px - len / 2 + i * 0.22, 0.2, pz, i % 2 ? '#b5834e' : '#a57442');
    for (const sx of [-0.8, 0.8]) for (const sz of [-0.42, 0.42]) k.addCyl(k.root, 0.05, 0.06, 0.6, 6, px + sx, -0.1, pz + sz, '#6b4729');
  }
  F.addBoat(k, -1.5, 0.1, 2.4, -0.3, '#efe4ce', 1.0);
  F.addBoat(k, 1.2, 0.1, 2.3, 0.4, '#c9543e', 0.9);
  for (const [x, z, s] of [[-4.8, -0.3, 0.85], [4.7, -3.4, 0.85], [4.8, 1.2, 0.8]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 1);

}

export function CliffsideLighthouseTown({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CliffsideLighthouseTownProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e5ebf0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CliffsideLighthouseTown diorama" />;
}

export default CliffsideLighthouseTown;
