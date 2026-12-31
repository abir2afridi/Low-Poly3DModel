import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface SakuraCliffWaterfallShrineProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addLandSlab(k, { top: '#7fa655', soil: '#9e6f4c', rock: '#85634f' });
  k.addCyl(k.root, 2.4, 3.0, 2.1, 8, 1.2, 1.1, -2.4, '#8d8378', { rough: 0.95 });
  k.addCyl(k.root, 1.5, 2.0, 1.1, 8, 1.2, 2.65, -2.4, '#9c9486', { rough: 0.95 });
  F.addWaterfall(k, 1.2, 1.8, -0.6, 0.72, 1.75);
  k.addCyl(k.root, 1.7, 1.7, 0.04, 14, 1.2, 0.08, 1.3, '#43b1c0');
  k.root.children[k.root.children.length - 1].scale.z = 0.7;
  addTorii(k, 1.2, 0.1, -0.1, 0.75, '#c94232');
  addArchBridge(k, -0.2, 0.14, 1.2, 1.2, 0.14, 2.3, 0.5, '#c94232', 0.35);
  addGableHouse(k, -3.1, 0.08, -1.5, 1.7, 1.0, 1.3, '#b24a36', '#3d4346', 0.25);
  addPagoda(k, -3.4, 0.08, -3.6, 3, 1.1, '#b24a36', '#3d4346', 0.1, true);
  addGableHouse(k, 3.9, 0.08, -0.8, 1.2, 0.8, 1.0, '#d6c3a3', '#3d4346', -0.3);
  for (const [x, z] of [[-4.4, 0.5], [-2.4, -3.5], [3.8, -3.4], [4.6, 1.8], [-1.2, 3.2]]) addTree(k, x, 0.08, z, 'cherry', 0.85);
  for (const [x, z] of [[-4.7, -1.0], [4.7, -2.0]]) addPine(k, x, 0.08, z, 0.7);
  S.addCrowd(k, 10, -0.5, 3.5);
}

export function SakuraCliffWaterfallShrine({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SakuraCliffWaterfallShrineProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SakuraCliffWaterfallShrine diorama" />;
}

export default SakuraCliffWaterfallShrine;
