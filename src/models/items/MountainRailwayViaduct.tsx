import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface MountainRailwayViaductProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
addLandSlab(k, { top: '#7da455', soil: '#9c7552', rock: '#7f7468' });
  k.addCyl(k.root, 2.6, 3.2, 2.4, 8, -1.4, 1.25, -3.0, '#8d8b82', { rough: 0.95 });
  k.addCyl(k.root, 1.8, 2.2, 1.5, 8, 2.8, 0.8, -2.6, '#9d998e', { rough: 0.95 });
  // arched viaduct across front canyon
  for (let i = 0; i < 5; i++) {
    const x = -3.6 + i * 1.8;
    k.addBox(k.root, 0.32, 1.4, 0.85, x, 0.75, 0.4, '#b0a596');
    k.addBox(k.root, 1.48, 0.28, 0.85, x + 0.9, 1.26, 0.4, '#b0a596');
  }
  k.addBox(k.root, 7.8, 0.16, 0.95, 0, 1.5, 0.4, '#a79c8c');
  for (let i = 0; i < 16; i++) k.addBox(k.root, 0.12, 0.06, 0.82, -3.6 + i * 0.48, 1.6, 0.4, '#6b4c33', { cast: false });
  const train = new THREE.Group(); k.root.add(train);
  for (let i = 0; i < 4; i++) {
    k.addBox(train, 0.42, 0.34, 0.6, -1.4 + i * 0.5, 1.86, 0.4, i === 0 ? '#3b3f44' : i === 1 ? '#c74832' : '#d8b44e');
  }
  k.addCyl(train, 0.06, 0.06, 0.14, 7, -1.4, 2.15, 0.4, '#3b3f44', { rx: Math.PI / 2 });
  k.addBox(k.root, 0.8, 0.65, 0.12, -3.5, 1.9, -1.4, '#38322e');
  F.addWaterfall(k, 3.6, 1.5, -1.0, 0.5, 1.5);
  for (const [x, z] of [[-4.6, -2.5], [-3.5, -4.2], [0.2, -4.4], [4.5, -3.2], [4.7, 2.0], [-4.6, 2.6]]) addPine(k, x, 0.08, z, 0.85);
  k.addBox(k.root, 1.2, 0.65, 1.0, -4.0, 0.4, -1.6, '#8a6242');
}

export function MountainRailwayViaduct({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MountainRailwayViaductProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MountainRailwayViaduct diorama" />;
}

export default MountainRailwayViaduct;
