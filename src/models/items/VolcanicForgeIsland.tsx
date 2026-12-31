import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface VolcanicForgeIslandProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#453f3d', soil: '#3d3432', deep: '#252325' });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.0, 2.6, 8), k.mat('#3e3839', 0.94)); cone.position.set(1.1, 1.3, -2.1); cone.castShadow = true; k.root.add(cone);
  k.addCyl(k.root, 0.5, 0.5, 0.1, 8, 1.1, 2.6, -2.1, '#ff741e', { emissive: 1.0 });
  k.addGlow(1.1, 2.8, -2.1, 1.5, 0.5, '#ff6a20');
  for (const [x, z, w, ry] of [[0.2, -0.6, 0.45, -0.4], [-1.0, 0.7, 0.5, 0.3], [-2.6, 2.0, 0.55, -0.2]] as Array<[number,number,number,number]>) {
    k.addBox(k.root, w, 0.06, 1.7, x, 0.12, z, '#ff6a18', { ry, emissive: 0.9, cast: false });
  }
  addGableHouse(k, -2.4, 0.08, -1.8, 2.1, 1.35, 1.5, '#5b514b', '#3a3332', 0.2);
  k.addCyl(k.root, 0.18, 0.22, 1.5, 7, -3.1, 1.9, -2.2, '#48403c');
  F.addCloud(k, -3.1, 2.8, -2.2, 0.4);
  F.addPool(k, 3.0, 0.06, 1.8, 1.3, 0.9, '#ff7a22', '#5a4d48');
  for (const [x, z] of [[-4.4, 2.5], [4.2, 3.0]] as Array<[number,number]>) F.addBarrelCrate(k, x, 0.06, z, true);

}

export function VolcanicForgeIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: VolcanicForgeIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#2b282a' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly VolcanicForgeIsland diorama" />;
}

export default VolcanicForgeIsland;
