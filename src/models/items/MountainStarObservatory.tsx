import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface MountainStarObservatoryProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#7d8f7b', soil: '#7b7166', rock: '#5f6268', deep: '#454952', waterfalls: [[-2.6, 5.6, 0.75, 2.3], [2.6, 5.6, 0.75, 2.3]] });
  const mt = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.0, 7), k.mat('#6f7b84', 0.93)); mt.position.set(0.0, 1.5, -3.0); mt.castShadow = true; k.root.add(mt);
  k.addCyl(k.root, 1.3, 1.5, 0.4, 10, 0.0, 3.05, -3.0, '#7a838c');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#dbe3e8', 0.65));
  dome.position.set(0.0, 3.25, -3.0); dome.castShadow = true; k.root.add(dome);
  k.addCyl(k.root, 0.2, 0.3, 1.1, 8, 0.4, 4.25, -2.5, '#48515c', { rx: 0.65 });
  k.addGlow(0, 3.8, -2.0, 1.1, 0.28, '#a8dcf2');
  F.addRopeBridge(k, -1.3, 3.0, -2.8, -3.6, 1.8, -1.8, 0.6);
  addGableHouse(k, 3.1, 0.1, -1.4, 1.5, 1.05, 1.25, '#b98a5a', '#6d777f', -0.25);
  F.addPool(k, 0.2, 0.05, 1.6, 2.0, 1.3, '#4fb9c4', '#8e9a96');
  for (const [x, z, c] of [[-3.9, 2.4, '#a95be8'], [3.8, 2.2, '#4cd8e8']] as Array<[number,number,string]>) F.addCrystal(k, x, 0.06, z, 0.7, c);
  for (const [x, z, s] of [[-4.7, -3.3, 0.85], [4.6, -3.4, 0.9], [-4.8, 0.6, 0.8], [4.8, 0.6, 0.85], [-4.4, 3.4, 0.75], [4.4, 3.4, 0.75]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true);

}

export function MountainStarObservatory({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MountainStarObservatoryProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e3e7ef' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MountainStarObservatory diorama" />;
}

export default MountainStarObservatory;
