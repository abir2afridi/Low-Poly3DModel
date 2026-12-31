import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface YellowstoneGeyserSpringsProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#9fb06c', soil: '#a47e58', rock: '#87796c' });
  // hot spring terraces
  k.addCyl(k.root, 1.65, 1.85, 0.12, 14, -1.5, 0.1, 1.6, '#e39d45');
  k.addCyl(k.root, 1.38, 1.5, 0.1, 14, -1.5, 0.17, 1.6, '#f2c95a');
  k.addCyl(k.root, 1.12, 1.2, 0.08, 14, -1.5, 0.23, 1.6, '#4fc4d0');
  k.addCyl(k.root, 0.82, 0.86, 0.06, 14, -1.5, 0.28, 1.6, '#2b86b8');
  // geyser cone + boardwalk
  k.addCyl(k.root, 0.52, 0.85, 0.4, 10, -0.8, 0.24, -2.2, '#d5c7ad');
  k.addCyl(k.root, 0.22, 0.28, 0.14, 10, -0.8, 0.46, -2.2, '#75cddb');
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.addBox(k.root, 0.22, 0.05, 0.65, -0.8 + Math.cos(a) * 1.25, 0.12, -2.2 + Math.sin(a) * 1.25, '#a6794e', { ry: -a, cast: false });
    if (i % 2 === 0) k.addBox(k.root, 0.04, 0.28, 0.04, -0.8 + Math.cos(a) * 1.55, 0.24, -2.2 + Math.sin(a) * 1.55, '#8a5f3a', { cast: false });
  }
  const steam = new THREE.Group(); k.root.add(steam);
  for (let i = 0; i < 5; i++) {
    const p = addPuff(k, -0.8, 0.9 + i * 0.52, -2.2, 0.28 + i * 0.07, '#eef5f8', i + 1, 1.1);
    steam.add(p);
  }
  k.ticks.push(({ t }) => {
    steam.children.forEach((c, i) => {
      c.position.y = 0.9 + i * 0.52 + Math.sin(t * 1.1 + i * 0.7) * 0.14;
      c.position.x = -0.8 + Math.sin(t * 0.6 + i) * 0.06;
    });
  });
  // waterfall cliff & river
  k.addCyl(k.root, 1.5, 2.0, 1.6, 7, 2.6, 0.84, -1.9, '#9b7b66', { rough: 0.94 });
  k.addCyl(k.root, 1.15, 1.4, 0.8, 7, 2.6, 2.0, -1.9, '#c7a87d', { rough: 0.94 });
  F.addWaterfall(k, 2.3, 1.6, -0.9, 0.65, 1.5);
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [1.3, 0.08, -0.6], [3.2, 0.08, -0.6], [3.8, 0.08, 5.5], [0.4, 0.08, 5.5], new THREE.Color('#3faec2'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  k.addBox(k.root, 2.1, 0.08, 0.35, 1.5, 0.42, 0.7, '#a47445', { ry: 0.12 });
  // timber lodge
  addGableHouse(k, -3.4, 0.06, -2.6, 2.1, 0.95, 1.5, '#8a6242', '#5c4130', 0.25);
  k.addBox(k.root, 1.0, 0.35, 0.9, -4.4, 0.25, -1.5, '#8a6242');
  // smaller steam vents
  for (const [x, z] of [[0.8, -0.6], [1.3, -2.7]]) {
    k.addCyl(k.root, 0.18, 0.25, 0.1, 7, x, 0.1, z, '#d6c4a6');
    addPuff(k, x, 0.42, z, 0.18, '#e9f2f5', x * 3 + 4, 0.9);
  }
  for (const [x, z, s] of [[-4.9, 0.2, 0.85], [-4.6, 2.8, 0.8], [-2.8, -4.4, 0.9], [-0.4, -4.6, 0.95], [1.8, -4.3, 0.85], [4.5, -3.5, 0.8], [4.7, 2.6, 0.8]] as Array<[number, number, number]>) addPine(k, x, 0.05, z, s);
  for (const [x, z, ry] of [[3.6, 1.8, 0.4], [4.3, 1.0, -0.3], [3.9, 3.2, 0.8], [4.8, 2.3, -0.6]] as Array<[number, number, number]>) addAnimal(k, x, 0.06, z, 'bison', 0.7, ry);
  addAnimal(k, -0.3, 0.08, 3.3, 'deer', 0.55, 0.4);
}

export function YellowstoneGeyserSprings({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: YellowstoneGeyserSpringsProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ede5d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly YellowstoneGeyserSprings diorama" />;
}

export default YellowstoneGeyserSprings;
