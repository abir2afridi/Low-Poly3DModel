import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface DesertOasisCityProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#e2bc89', soil: '#c48f5c', rock: '#a67048', deep: '#7d4f36', waterfalls: [[3.5, 3.5, 0.65, 2.2]] });
  k.addBox(k.root, 2.8, 2.4, 2.0, -1.4, 1.2, -2.0, '#dfb684');
  for (const sx of [-1.2, 1.2]) { k.addCyl(k.root, 0.6, 0.65, 2.9, 8, -1.4 + sx, 1.45, -2.0, '#e4c398'); k.addCyl(k.root, 0.7, 0.7, 0.18, 8, -1.4 + sx, 3.0, -2.0, '#c7935f'); }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#f0e2c8', 0.85));
  dome.position.set(-1.4, 2.4, -2.0); k.root.add(dome);
  addGableHouse(k, 2.7, 0.1, -1.8, 1.4, 1.1, 1.2, '#dfb684', '#c7935f', -0.25);
  F.addPool(k, -0.2, 0.05, 1.5, 2.6, 1.8, '#45bcc6', '#c99f6a');
  for (const [x, z, s] of [[-4.1, -0.4, 0.85], [-3.5, 2.4, 0.9], [1.8, -0.4, 0.85], [3.5, 1.4, 0.8]] as Array<[number,number,number]>) addPalm(k, x, 0.06, z, s, 0.08);
  F.addMarketStall(k, 2.6, 0.06, 2.0, '#c95640', 0.25);
  F.addMarketStall(k, -2.8, 0.06, 1.2, '#3f8fa6', -0.2);
  F.addCampfire(k, 0.4, 0.06, 3.4, 0.7);

}

export function DesertOasisCity({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: DesertOasisCityProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe4d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly DesertOasisCity diorama" />;
}

export default DesertOasisCity;
