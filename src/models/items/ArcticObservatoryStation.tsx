import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface ArcticObservatoryStationProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#e8f1f6', soil: '#9a9086', rock: '#6d727a', deep: '#4e545e', snow: true, waterfalls: [[2.9, 5.6, 0.8, 2.3]] });
  const mt = new THREE.Mesh(new THREE.ConeGeometry(2.0, 2.8, 7), k.mat('#7c8792', 0.92)); mt.position.set(-1.4, 1.4, -3.2); mt.castShadow = true; k.root.add(mt);
  k.addCyl(k.root, 1.4, 1.6, 0.4, 10, -1.4, 2.85, -3.2, '#7f8b96');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.35, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#e9f1f7', 0.7));
  dome.position.set(-1.4, 3.05, -3.2); dome.castShadow = true; k.root.add(dome);
  k.addCyl(k.root, 0.2, 0.3, 1.1, 8, -1.0, 4.15, -2.7, '#48515c', { rx: 0.6 });
  k.addGlow(-1.4, 3.6, -2.1, 0.9, 0.28, '#a8dcf2');
  // ice arch + tents + hut
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; k.addBox(k.root, 0.4, 0.3, 0.7, 2.1 + Math.cos(a) * 1.2, Math.sin(a) * 1.2 + 0.15, -2.6, i % 2 ? '#c4e4f0' : '#a7d2e4', { rz: a - Math.PI / 2 }); }
  addGableHouse(k, 2.4, 0.08, -0.8, 1.4, 1.0, 1.2, '#b98a5a', '#eef5fa', -0.2);
  for (const [x, z] of [[-3.6, 0.2], [-3.0, 1.6], [0.2, 2.8]]) {
    const ig = new THREE.Mesh(new THREE.SphereGeometry(0.6, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#eaf3f8', 0.85));
    ig.position.set(x, 0.06, z); k.root.add(ig);
  }
  F.addPool(k, 0.8, 0.04, 1.4, 1.6, 1.0, '#9fd8e8', '#dce9ee');
  for (const [x, z, s] of [[-4.7, -1.2, 0.9], [-4.4, 3.4, 0.85], [4.6, -3.6, 0.9], [4.8, 1.4, 0.85], [2.0, 3.9, 0.7]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true);
  for (const [x, z] of [[-0.5, 1.8], [1.9, 0.4], [3.4, 2.8]]) {
    k.addCyl(k.root, 0.16, 0.2, 0.32, 7, x, 0.18, z, '#f2f7fa');
    k.addCyl(k.root, 0.12, 0.12, 0.24, 7, x, 0.46, z, '#f2f7fa');
    k.addBox(k.root, 0.05, 0.05, 0.18, x + 0.15, 0.45, z, '#e89b3c', { cast: false });
  }

}

export function ArcticObservatoryStation({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: ArcticObservatoryStationProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6ebf2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly ArcticObservatoryStation diorama" />;
}

export default ArcticObservatoryStation;
