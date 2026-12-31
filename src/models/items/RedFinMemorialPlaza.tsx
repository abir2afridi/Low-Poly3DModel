import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface RedFinMemorialPlazaProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addLandSlab(k, { top: '#8fb05c', soil: '#a8704c', rock: '#8c6148' });
  k.addBox(k.root, 8.0, 0.08, 7.0, 0, 0.1, -0.5, '#d6c7ae', { cast: false });
  for (let i = 0; i < 7; i++) {
    const x = -1.8 + i * 0.6;
    const h = 3.6 + Math.sin((i / 6) * Math.PI) * 1.3;
    k.addBox(k.root, 0.22, h, 0.7, x, h / 2 + 0.12, -2.6, i % 2 ? '#b8342c' : '#d04a36', { rx: 0.06 * (i - 3) });
  }
  for (let i = 0; i < 5; i++) k.addBox(k.root, 4.6 - i * 0.45, 0.08, 0.4, 0, 0.16 + i * 0.08, -0.7 + i * 0.42, '#e0d0b5', { cast: false });
  k.addCyl(k.root, 0.5, 0.55, 0.14, 12, 0, 0.48, 2.3, '#d8cebd');
  k.addCyl(k.root, 0.4, 0.4, 0.04, 12, 0, 0.56, 2.3, '#48b4c2');
  for (const s of [-1, 1]) {
    k.addBox(k.root, 2.6, 1.1, 0.9, s * 3.4, 0.62, -2.5, '#d8c7a8');
    k.addBox(k.root, 2.8, 0.1, 1.05, s * 3.4, 1.2, -2.5, '#b8342c');
  }
  for (const [x, z] of [[-4.6, 1.8], [4.6, 1.8], [-4.5, -1.0], [4.5, -1.0]]) addPalm(k, x, 0.08, z, 0.85);
  S.addCrowd(k, 14, 0, 4.5);
}

export function RedFinMemorialPlaza({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: RedFinMemorialPlazaProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly RedFinMemorialPlaza diorama" />;
}

export default RedFinMemorialPlaza;
