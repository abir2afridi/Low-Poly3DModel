import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface Route66CanyonHighwayProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#c77d50', soil: '#b36b46', rock: '#8e654d', deep: '#5b473c' });
  // turquoise river ribbon
  const rpos: number[] = [], rcol: number[] = [];
  const rpts: Array<[number, number, number]> = [[-1.4, -5.6, 0.62], [-1.1, -3.5, 0.78], [-0.3, -1.4, 0.64], [-0.9, 0.7, 0.88], [0.1, 2.8, 0.72], [1.1, 5.5, 0.95]];
  for (let i = 0; i < rpts.length - 1; i++) {
    const [x0, z0, w0] = rpts[i], [x1, z1, w1] = rpts[i + 1];
    k.pushQuadUp(rpos, rcol, [x0 - w0, 0.07, z0], [x0 + w0, 0.07, z0], [x1 + w1, 0.07, z1], [x1 - w1, 0.07, z1],
      new THREE.Color(i % 2 ? '#42b3c6' : '#51c2d2'));
  }
  k.root.add(new THREE.Mesh(k.finishGeo(rpos, rcol), k.vcMatDS));
  // layered red mesas
  const mesas: Array<[number, number, number, number, number]> = [
    [-3.6, -2.6, 1.5, 2.6, 0], [-0.2, -4.4, 1.7, 3.3, 1], [3.4, -3.2, 1.4, 2.4, 0],
    [-4.2, 1.2, 1.2, 1.7, 0], [3.8, 1.4, 1.1, 1.5, 1], [-2.6, 3.6, 1.0, 1.4, 0],
  ];
  for (const [x, z, r, h, t] of mesas) {
    k.addCyl(k.root, r * 0.78, r * 1.18, h, 7, x, 0.04 + h / 2, z, t ? '#d48a5a' : '#c47149', { rough: 0.94 });
    k.addCyl(k.root, r * 0.8, r * 0.8, 0.08, 7, x, 0.04 + h + 0.02, z, '#e09c6b', { rough: 0.94 });
  }
  // train tunnel + arched bridge
  k.addBox(k.root, 0.9, 0.65, 0.12, -0.2, 2.45, -3.4, '#3b2b26');
  k.addBox(k.root, 1.3, 0.18, 0.8, -0.2, 2.1, -3.0, '#9f8d78');
  const train = new THREE.Group(); k.root.add(train);
  for (let i = 0; i < 4; i++) {
    k.addBox(train, 0.38, 0.3, 0.62, -0.05 + i * 0.58, 2.35 - i * 0.12, -2.95 + i * 0.42, i === 0 ? '#c74a32' : i % 2 ? '#e6c458' : '#d6d2c4', { ry: -0.6 });
  }
  F.addCloud(k, 0.5, 2.9, -2.7, 0.35);
  // winding Route 66 asphalt
  const road: Array<[number, number]> = [[3.4, -3.6], [2.5, -2.0], [2.7, -0.6], [1.8, 0.8], [1.0, 2.4], [0.4, 4.2], [-0.4, 5.5]];
  for (let i = 0; i < road.length - 1; i++) {
    const [ax, az] = road[i], [bx, bz] = road[i + 1];
    const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az);
    k.addBox(k.root, 1.05, 0.04, len * 1.08, (ax + bx) / 2, 0.09, (az + bz) / 2, '#46494d', { ry, cast: false });
    for (let d = 0; d < 2; d++) {
      const t = (d + 0.5) / 2;
      k.addBox(k.root, 0.055, 0.012, len * 0.28, ax + (bx - ax) * t, 0.115, az + (bz - az) * t, '#f2cd57', { ry, cast: false });
    }
  }
  // Route 66 gas station & diner
  k.addBox(k.root, 1.5, 0.62, 0.95, 3.35, 0.35, -1.15, '#d8d1c2');
  k.addBox(k.root, 1.65, 0.12, 1.1, 3.35, 0.72, -1.15, '#4b9aa8');
  k.addBox(k.root, 0.45, 0.9, 0.06, 2.85, 0.5, -0.65, '#3a6e8c', { cast: false });
  k.addBox(k.root, 0.5, 0.32, 0.06, 2.85, 1.12, -0.65, '#d64a38', { cast: false });
  k.addBox(k.root, 0.75, 0.28, 0.4, 2.55, 0.22, -0.15, '#c94a3a', { ry: 0.3 });
  k.addBox(k.root, 0.85, 0.38, 0.42, 4.15, 0.26, -0.2, '#e4e1d6', { ry: -0.2 });
  k.addBox(k.root, 0.6, 0.24, 0.32, 1.85, 0.18, 1.5, '#e8bd43', { ry: -0.5 });
  // stone watchtower with railing
  k.addCyl(k.root, 0.36, 0.46, 1.75, 8, -3.6, 2.95, -2.6, '#a08b72');
  k.addCyl(k.root, 0.42, 0.42, 0.12, 8, -3.6, 3.88, -2.6, '#8b7761');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.addBox(k.root, 0.04, 0.22, 0.04, -3.6 + Math.cos(a) * 0.4, 4.0, -2.6 + Math.sin(a) * 0.4, '#8b7761', { cast: false });
  }
  // rafts on river
  for (const [x, z, c] of [[-0.8, -0.4, '#f0be45'], [-0.4, 2.1, '#e06d3c']] as Array<[number, number, string]>) {
    k.addBox(k.root, 0.38, 0.08, 0.34, x, 0.13, z, c, { ry: 0.3 });
  }
  for (const [x, z, s] of [[-4.6, -0.2, 0.7], [-2.3, 1.5, 0.65], [3.1, 2.6, 0.8], [4.5, 3.5, 0.6], [-3.0, -4.6, 0.6]] as Array<[number, number, number]>) addCactus(k, x, 0.06, z, s);
  addAnimal(k, 4.2, 3.2, -3.2, 'deer', 0.55, -0.5);
  // soaring eagle
  k.addRod(k.root, -2.8, 4.5, -3.9, -2.35, 4.65, -3.75, 0.025, '#4b3b32', false);
  k.addRod(k.root, -2.35, 4.65, -3.75, -1.9, 4.5, -3.9, 0.025, '#4b3b32', false);
}

export function Route66CanyonHighway({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: Route66CanyonHighwayProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe4d7' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Route66CanyonHighway diorama" />;
}

export default Route66CanyonHighway;
