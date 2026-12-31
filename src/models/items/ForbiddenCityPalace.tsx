import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface ForbiddenCityPalaceProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addWaterSlab(k, { water: '#3da8b8', waterDeep: '#5cc8d2', soil: '#a98964' });
  // raised palace courtyard
  k.addBox(k.root, 8.6, 0.55, 8.6, 0, 0.35, 0, '#d8c9ac');
  k.addBox(k.root, 8.9, 0.08, 8.9, 0, 0.66, 0, '#c3b294');
  // red perimeter walls + gold eaves
  for (const s of [-1, 1]) {
    k.addBox(k.root, 8.7, 0.72, 0.24, 0, 1.02, s * 4.2, '#b73a2d');
    k.addBox(k.root, 0.24, 0.72, 8.7, s * 4.2, 1.02, 0, '#b73a2d');
    k.addBox(k.root, 8.9, 0.1, 0.42, 0, 1.42, s * 4.2, '#e6ad3e');
    k.addBox(k.root, 0.42, 0.1, 8.9, s * 4.2, 1.42, 0, '#e6ad3e');
  }
  // corner towers
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.addBox(k.root, 0.62, 0.65, 0.62, sx * 4.2, 1.5, sz * 4.2, '#b73a2d');
    k.addCyl(k.root, 0.05, 0.5, 0.34, 4, sx * 4.2, 1.98, sz * 4.2, '#e6ad3e', { ry: Math.PI / 4 });
  }
  // tiered marble terraces
  k.addBox(k.root, 4.4, 0.18, 3.3, 0.2, 0.78, -1.2, '#e8e1d2');
  k.addBox(k.root, 3.9, 0.18, 2.8, 0.2, 0.96, -1.2, '#e8e1d2');
  for (let i = 0; i < 3; i++) k.addBox(k.root, 2.2 - i * 0.5, 0.14, 0.26, 0.2, 1.14 + i * 0.14, -0.55 - i * 0.25, '#efe9dc');
  // main golden hall
  const hall = (x: number, z: number, w: number, d: number, h: number, y: number) => {
    k.addBox(k.root, w, h, d, x, y + h / 2, z, '#b63b2d');
    k.addBox(k.root, w + 0.34, 0.12, d + 0.34, x, y + h + 0.04, z, '#e6ad3e');
    k.addCyl(k.root, 0.06, Math.max(w, d) * 0.7, 0.55, 4, x, y + h + 0.34, z, '#efb943', { ry: Math.PI / 4 });
    k.addBox(k.root, w * 0.5, 0.2, 0.06, x, y + h * 0.45, z + d / 2 + 0.03, '#d49b3c', { cast: false });
  };
  hall(0.2, -1.7, 2.6, 1.5, 0.85, 1.25);
  hall(-2.3, 0.3, 1.5, 1.1, 0.68, 0.72);
  hall(2.5, 0.3, 1.5, 1.1, 0.68, 0.72);
  hall(-1.1, 2.5, 1.6, 1.0, 0.62, 0.72);
  hall(1.7, 2.5, 1.6, 1.0, 0.62, 0.72);
  // front gate + courtyard figures
  k.addBox(k.root, 1.9, 0.9, 0.55, 0, 1.1, 3.85, '#b73a2d');
  k.addCyl(k.root, 0.04, 1.2, 0.42, 4, 0, 1.74, 3.85, '#e6ad3e', { ry: Math.PI / 4 });
  for (let i = 0; i < 14; i++) {
    const x = -3 + (i % 7) * 1.0, z = i < 7 ? 1.6 : 3.0;
    k.addCyl(k.root, 0.045, 0.06, 0.16, 5, x, 0.78, z, i % 3 ? '#4a5f78' : '#c94a38', { cast: false });
  }
  // willows + moat boat
  for (const [x, z] of [[-5.1, -2.2], [-5.1, 2.4], [5.1, -2.0], [5.1, 2.6]]) addTree(k, x, 0.08, z, 'willow', 0.8);
  F.addBoat(k, 0.2, 0.09, 5.1, 0.15, '#9b6d42', 0.95);
  k.addBox(k.root, 0.42, 0.26, 0.7, 0.2, 0.22, 5.1, '#a87b4e');
}

export function ForbiddenCityPalace({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: ForbiddenCityPalaceProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ede5d7' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly ForbiddenCityPalace diorama" />;
}

export default ForbiddenCityPalace;
