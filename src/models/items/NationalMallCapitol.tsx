import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface NationalMallCapitolProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#8eb064', soil: '#a38461', rock: '#8c7e72' });
  // upper lawn + lower terrace
  k.addBox(k.root, 10.8, 0.18, 5.4, 0, 0.13, -2.7, '#9bbb70', { cast: false });
  // Capitol building
  k.addBox(k.root, 2.9, 0.85, 1.5, 2.5, 0.65, -3.0, '#e8e6de');
  k.addCyl(k.root, 0.58, 0.72, 0.5, 12, 2.5, 1.3, -3.0, '#eae8e0');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#e6e5de'));
  dome.position.set(2.5, 1.55, -3.0); k.root.add(dome);
  k.addCyl(k.root, 0.03, 0.06, 0.4, 6, 2.5, 2.2, -3.0, '#e2e0d8');
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) {
    k.addCyl(k.root, 0.05, 0.05, 0.72, 6, 2.5 + sx * (0.9 + i * 0.19), 0.68, -2.22, '#e8e6de');
  }
  // Washington Monument
  k.addCyl(k.root, 0.09, 0.3, 4.4, 4, -0.25, 2.32, -0.6, '#eeeae2', { ry: Math.PI / 4 });
  k.addCyl(k.root, 0.02, 0.09, 0.4, 4, -0.25, 4.72, -0.6, '#eeeae2', { ry: Math.PI / 4 });
  // Lincoln Memorial
  k.addBox(k.root, 1.7, 0.16, 0.9, -3.3, 0.3, -2.9, '#d9d4c9');
  for (let i = 0; i < 7; i++) k.addCyl(k.root, 0.055, 0.06, 0.68, 6, -4.0 + i * 0.23, 0.7, -2.55, '#ecebe5');
  k.addBox(k.root, 1.8, 0.15, 1.0, -3.3, 1.1, -2.9, '#e8e5dd');
  // reflecting pool
  k.addBox(k.root, 0.95, 0.03, 3.5, -0.25, 0.07, -2.6, '#48aebd', { cast: false });
  k.addBox(k.root, 1.1, 0.08, 3.65, -0.25, 0.03, -2.6, '#d5d2c6', { cast: false });
  // White House
  k.addBox(k.root, 1.5, 0.55, 0.85, 3.2, 0.4, 0.75, '#f0eee8');
  for (let i = 0; i < 6; i++) k.addCyl(k.root, 0.045, 0.05, 0.46, 6, 2.6 + i * 0.24, 0.4, 1.2, '#f4f3ee');
  k.addBox(k.root, 1.6, 0.1, 0.95, 3.2, 0.72, 0.75, '#e4e2da');
  // tidal basin front + Jefferson memorial
  k.addCyl(k.root, 2.1, 2.1, 0.04, 16, -0.9, 0.07, 3.2, '#49b4c2', { cast: false });
  k.addCyl(k.root, 0.55, 0.65, 0.28, 12, -3.85, 0.25, 2.5, '#eae8e0');
  k.addCyl(k.root, 0.02, 0.52, 0.28, 12, -3.85, 0.52, 2.5, '#eae8e0');
  // cherry blossom ring
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = -0.9 + Math.cos(a) * 2.6, z = 3.2 + Math.sin(a) * 2.15;
    if (x > -5.2 && x < 5.2 && z > -5.2 && z < 5.2) addTree(k, x, 0.06, z, 'cherry', 0.52);
  }
  for (const [x, z] of [[-4.3, -0.8], [-3.6, 0.5], [1.4, -4.5], [4.3, -4.5], [4.4, -1.2], [1.0, 1.8], [2.3, 1.4]]) addTree(k, x, 0.2, z, 'green', 0.6);
  // metro tunnel glimpses on front face
  k.addBox(k.root, 1.6, 0.35, 0.08, -3.6, -0.65, 5.75, '#3d3a37', { cast: false });
  k.addBox(k.root, 1.6, 0.35, 0.08, 2.7, -0.65, 5.75, '#3d3a37', { cast: false });
}

export function NationalMallCapitol({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: NationalMallCapitolProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece7de' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly NationalMallCapitol diorama" />;
}

export default NationalMallCapitol;
