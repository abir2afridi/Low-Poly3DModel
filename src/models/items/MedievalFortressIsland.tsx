import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface MedievalFortressIslandProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#82a856', soil: '#9b7e56', rock: '#77716c', deep: '#585350', waterfalls: [[-2.8, 5.6, 0.7, 2.2], [0.4, 5.6, 0.7, 2.2], [3.2, 5.6, 0.65, 2.2]] });
  // outer curtain walls + corner towers
  const stone = '#9b9b96';
  const addTower = (x: number, z: number, r: number, h: number) => {
    k.addCyl(k.root, r, r * 1.08, h, 8, x, h / 2, z, stone, { rough: 0.93 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.addBox(k.root, 0.24, 0.32, 0.24, x + Math.cos(a) * r, h + 0.16, z + Math.sin(a) * r, '#adada7'); }
    k.addCyl(k.root, 0.06, 0.55, 0.7, 4, x, h + 0.65, z, '#6f5a48', { ry: Math.PI / 4 });
    k.addBox(k.root, 0.06, 0.5, 0.3, x, h * 0.55, z + r * 0.9, '#d64032', { cast: false });
  };
  for (const [x, z, r, h] of [[-4.4, -3.9, 0.65, 2.3], [4.4, -3.9, 0.65, 2.3], [-4.6, 2.4, 0.6, 1.7], [4.6, 2.4, 0.6, 1.7]] as Array<[number,number,number,number]>) addTower(x, z, r, h);
  for (const [x, z, w, d] of [[0, -4.3, 9.2, 0.55], [0, 2.9, 9.2, 0.55], [-4.7, -0.7, 0.55, 7.2], [4.7, -0.7, 0.55, 7.2]] as Array<[number,number,number,number]>) {
    k.addBox(k.root, w, 1.55, d, x, 0.78, z, stone);
    const n = Math.round(Math.max(w, d) / 0.55);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      k.addBox(k.root, 0.24, 0.3, 0.24, w > d ? x - w / 2 + t * w : x, 1.7, w > d ? z : z - d / 2 + t * d, '#adada7');
    }
  }
  // tall central keep + half-timber houses
  addTower(-1.7, -1.9, 1.0, 3.6);
  k.addBox(k.root, 1.9, 2.6, 1.8, -1.7, 1.3, -1.9, '#a2a29d');
  for (const wx of [-0.4, 0.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.06), k.glassMat); p.position.set(-1.7 + wx, 2.2, -0.97); k.root.add(p); }
  addGableHouse(k, 1.4, 0.08, -2.4, 1.9, 1.35, 1.5, '#e3d4b6', '#8a5f37', 0.2);
  addGableHouse(k, 2.9, 0.08, -0.5, 1.5, 1.1, 1.25, '#e3d4b6', '#8a5f37', -0.25);
  // gatehouse + drawbridge + stream + waterwheel
  k.addBox(k.root, 2.2, 1.9, 0.8, 0.4, 0.95, 3.0, '#9b9b96');
  k.addCyl(k.root, 0.55, 0.55, 0.9, 8, 0.4, 0.55, 3.4, '#3b3834', { rx: Math.PI / 2 });
  for (let i = 0; i < 6; i++) k.addBox(k.root, 0.35, 0.06, 1.6, 0.4, 0.12, 3.7 + i * 0.28, '#a57442');
  F.addPool(k, -0.8, 0.04, 1.4, 1.8, 2.6, '#4db5c4', '#a89f8e');
  const wheel = new THREE.Group(); wheel.position.set(1.5, 0.6, 0.3); wheel.rotation.y = 0.4; k.root.add(wheel);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.addBox(wheel, 0.7, 0.06, 0.1, 0, Math.cos(a) * 0.72, Math.sin(a) * 0.72, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 5, 12), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.7; });
  F.addCampfire(k, -3.0, 0.06, 1.2, 0.8);
  for (const [x, z] of [[-3.6, -1.0], [-2.5, 0.5]] as Array<[number, number]>) F.addBarrelCrate(k, x, 0.06, z);
  for (const [x, z, s] of [[-5.2, -1.4, 0.75], [5.2, -2.6, 0.8], [5.2, 1.2, 0.7]] as Array<[number, number, number]>) addPine(k, x, 0.06, z, s, false, 0);

}

export function MedievalFortressIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MedievalFortressIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6e5e2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MedievalFortressIsland diorama" />;
}

export default MedievalFortressIsland;
