import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface UnderwaterGlassBiodomeProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
addLandSlab(k, { top: '#d8c69a', soil: '#a8916e', rock: '#7f867f', deep: '#526c74', undersideGlow: false });
  // translucent water cube
  const waterMat = new THREE.MeshStandardMaterial({ color: '#3fb5c8', transparent: true, opacity: 0.26, roughness: 0.12, side: THREE.DoubleSide, depthWrite: false });
  k.addBox(k.root, 9.4, 4.8, 9.4, 0, 2.45, 0, waterMat, { cast: false, recv: false });
  for (const s of [-1, 1]) {
    k.addBox(k.root, 9.5, 0.06, 0.06, 0, 4.85, s * 4.7, '#cde9ef', { cast: false });
    k.addBox(k.root, 0.06, 0.06, 9.5, s * 4.7, 4.85, 0, '#cde9ef', { cast: false });
    for (const t of [-1, 1]) k.addBox(k.root, 0.08, 4.8, 0.08, s * 4.7, 2.45, t * 4.7, '#cde9ef', { cast: false });
  }
  // glass domes on seabed
  for (const [x, z, r] of [[-2.2, -2.0, 1.2], [2.0, 0.6, 1.4], [-0.2, 2.4, 0.9]] as Array<[number, number, number]>) {
    k.addCyl(k.root, r, r * 1.05, 0.12, 12, x, 0.12, z, '#9aa7a6');
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d8f2f5', transparent: true, opacity: 0.45, roughness: 0.1, side: THREE.DoubleSide }));
    d.position.set(x, 0.18, z); k.root.add(d);
    k.addCyl(k.root, 0.2, 0.24, 0.3, 8, x, 0.32, z, '#f2dfae');
  }
  // coral, rocks, sub, fish
  for (const [x, z, c] of [[-3.4, 2.2, '#e0725c'], [3.2, -2.8, '#e5a74b'], [0.8, -3.4, '#c96f9c'], [-3.2, -3.0, '#58b8a4']] as Array<[number, number, string]>) {
    k.addCyl(k.root, 0.05, 0.14, 0.5, 6, x, 0.32, z, c);
    k.addCyl(k.root, 0.04, 0.1, 0.32, 6, x + 0.2, 0.22, z + 0.12, c);
  }
  const sub = new THREE.Group(); sub.position.set(0, 2.8, 0); k.root.add(sub);
  k.addCyl(sub, 0.32, 0.32, 1.2, 10, 0, 0, 0, '#e2b84c', { rz: Math.PI / 2 });
  k.addBox(sub, 0.3, 0.24, 0.25, 0, 0.35, 0, '#e2b84c');
  k.addCyl(sub, 0.02, 0.26, 0.2, 6, -0.7, 0, 0, '#c9563c', { rz: Math.PI / 2 });
  k.ticks.push(({ t }) => { sub.position.x = Math.sin(t * 0.5) * 1.5; sub.position.y = 2.7 + Math.sin(t * 0.9) * 0.2; });
  for (let i = 0; i < 8; i++) k.addRock(k.root, 0.09, -3 + i * 0.85, 1.2 + (i % 3) * 0.65, (i % 2 ? 2.6 : -2.4), '#f2c65a', 1.5, 0.6, 0.5, i);
}

export function UnderwaterGlassBiodome({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: UnderwaterGlassBiodomeProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly UnderwaterGlassBiodome diorama" />;
}

export default UnderwaterGlassBiodome;
