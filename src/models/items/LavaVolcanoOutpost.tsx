import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface LavaVolcanoOutpostProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#4d4745', soil: '#463b38', rock: '#3a3536', deep: '#2c2a2d', waterfalls: [[2.8, 5.6, 0.7, 2.2]] });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.0, 8), k.mat('#443e40', 0.94)); cone.position.set(-1.2, 2.0, -2.1); cone.castShadow = true; k.root.add(cone);
  k.addCyl(k.root, 0.6, 0.6, 0.1, 8, -1.2, 3.95, -2.1, '#ff741e', { emissive: 1.0 });
  k.addGlow(-1.2, 4.1, -2.1, 1.7, 0.5, '#ff6a20');
  for (const [x, z, w] of [[-0.6, -0.4, 0.45], [0.4, 0.6, 0.4], [-1.8, 0.9, 0.5]] as Array<[number,number,number]>) {
    k.addBox(k.root, w, 0.06, 1.7, x, 0.1, z, '#ff6a18', { ry: -0.35, emissive: 0.85, cast: false });
  }
  for (const [x, z, w] of [[-3.4, 5.6, 0.5], [0.4, 5.6, 0.45]]) {
    const p: number[] = []; const c: number[] = [];
    for (let i = 0; i < 7; i++) { const ya = 0.05 - i * 0.28, yb = ya - 0.28; k.pushQuadUp(p, c, [x - w / 2, ya, z], [x + w / 2, ya, z], [x + w / 2, yb, z + 0.1], [x - w / 2, yb, z + 0.1], new THREE.Color('#ff6a18')); }
    k.root.add(new THREE.Mesh(k.finishGeo(p, c), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ff4a0c', emissiveIntensity: 0.8, side: THREE.DoubleSide })));
  }
  k.addCyl(k.root, 1.0, 1.2, 1.4, 8, 2.7, 0.7, -2.0, '#5a524d');
  k.addCyl(k.root, 0.85, 0.9, 0.4, 10, 2.7, 1.6, -2.0, '#8d8680');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#d5d0c8', 0.7));
  dome.position.set(2.7, 1.8, -2.0); k.root.add(dome);
  addGableHouse(k, -3.6, 0.06, 0.3, 1.4, 1.0, 1.2, '#6e6259', '#4d4440', 0.2);
  F.addRopeBridge(k, 1.5, 1.7, -2.0, 3.0, 1.8, -1.4, 0.55);
  F.addPool(k, 2.5, 0.06, 1.6, 1.25, 0.9, '#ff7a22', '#6e6259');
  for (const [x, z, s] of [[4.5, -3.0, 0.8], [4.8, 0.5, 0.75], [-4.7, -2.6, 0.75]]) addPine(k, x, 0.05, z, s, false, 0);

}

export function LavaVolcanoOutpost({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: LavaVolcanoOutpostProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#d9d3d2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly LavaVolcanoOutpost diorama" />;
}

export default LavaVolcanoOutpost;
