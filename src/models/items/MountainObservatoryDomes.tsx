import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface MountainObservatoryDomesProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#6e7f84', soil: '#6e6258', deep: '#3c4048' });
  const mt = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.8, 7), k.mat('#5f6d76', 0.93)); mt.position.set(-0.4, 1.4, -2.8); mt.castShadow = true; k.root.add(mt);
  for (const [x, z, r] of [[-0.6, -2.4, 1.15], [1.6, -1.4, 0.8]] as Array<[number,number,number]>) {
    k.addCyl(k.root, r, r * 1.1, 0.5, 10, x, 2.6, z, '#8b949c');
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#e6e8e4', 0.7));
    d.position.set(x, 2.85, z); d.castShadow = true; k.root.add(d);
    k.addCyl(k.root, 0.15, 0.22, 0.7, 7, x + 0.3, 3.5, z + 0.3, '#48535e', { rx: 0.6 });
  }
  for (const [x, z] of [[-4.0, -0.6], [4.0, -1.2]] as Array<[number,number]>) {
    k.addCyl(k.root, 0.08, 0.12, 1.2, 7, x, 0.6, z, '#98a8c0');
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.22, 9, 1, true), k.mat('#dce6f0', 0.5));
    dish.position.set(x, 1.35, z); dish.rotation.z = 0.6; k.root.add(dish);
  }
  addGableHouse(k, 3.2, 0.08, 1.4, 1.4, 1.0, 1.2, '#b98a5a', '#6d777f', -0.3);
  F.addPool(k, -0.6, 0.05, 1.8, 1.7, 1.1, '#4fb9c4', '#8e9a96');
  for (const [x, z, s] of [[-4.8, -3.4, 0.85], [4.8, -3.4, 0.85], [4.7, 2.6, 0.8]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true);

}

export function MountainObservatoryDomes({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MountainObservatoryDomesProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#dedfe6' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MountainObservatoryDomes diorama" />;
}

export default MountainObservatoryDomes;
