import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface EruptingLavaIslandProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#4d4745', soil: '#463b38', rock: '#3a3536', deep: '#2c2a2d', waterfalls: [[-3.5, 3.5, 0.6, 2.2]] });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.6, 8), k.mat('#443e40', 0.94)); cone.position.set(-0.3, 1.8, -1.6); cone.castShadow = true; k.root.add(cone);
  k.addCyl(k.root, 0.55, 0.55, 0.1, 8, -0.3, 3.55, -1.6, '#ff741e', { emissive: 1.0 });
  k.addGlow(-0.3, 3.7, -1.6, 1.6, 0.5, '#ff6a20');
  for (const [x, z, w] of [[0.4, -0.4, 0.35], [1.3, 0.5, 0.4], [1.5, 2.1, 0.45]] as Array<[number,number,number]>) k.addBox(k.root, w, 0.06, 1.6, x, 0.12, z, '#ff6a18', { ry: -0.5, emissive: 0.9, cast: false });
  for (const [x, z] of [[3.4, 3.4], [4.2, 1.4]] as Array<[number,number]>) {
    const p: number[] = []; const c: number[] = [];
    for (let i = 0; i < 7; i++) { const ya = 0.05 - i * 0.28, yb = ya - 0.28; k.pushQuadUp(p, c, [x - 0.2, ya, z], [x + 0.2, ya, z], [x + 0.2, yb, z + 0.1], [x - 0.2, yb, z + 0.1], new THREE.Color('#ff6a18')); }
    k.root.add(new THREE.Mesh(k.finishGeo(p, c), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ff4a0c', emissiveIntensity: 0.8, side: THREE.DoubleSide })));
  }
  addGableHouse(k, -3.1, 0.08, -0.6, 1.4, 1.0, 1.2, '#5f5652', '#413a39', 0.2);
  addGableHouse(k, 2.6, 0.08, -2.0, 1.3, 0.95, 1.1, '#6b6059', '#463e3c', -0.25);
  k.addCyl(k.root, 0.2, 0.24, 1.3, 7, 3.4, 0.75, 0.4, '#5a514c');
  F.addCloud(k, 3.4, 1.6, 0.4, 0.4);
  F.addPool(k, 1.0, 0.06, 2.2, 0.9, 0.6, '#ff7a22', '#5a4d48');
  for (const [x, z, s] of [[-4.3, -2.4, 0.8], [4.3, -2.5, 0.85], [4.4, 1.8, 0.7]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 0);

}

export function EruptingLavaIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: EruptingLavaIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#2b282a' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly EruptingLavaIsland diorama" />;
}

export default EruptingLavaIsland;
