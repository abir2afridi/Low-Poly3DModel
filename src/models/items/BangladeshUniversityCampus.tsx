import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface BangladeshUniversityCampusProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#84ab5a', soil: '#a17f5b', rock: '#81786e' });
  k.addBox(k.root, 11.0, 0.03, 0.8, 0, 0.08, 4.9, '#5f6368', { cast: false });
  // curved glass central tower
  k.addCyl(k.root, 0.85, 1.05, 3.0, 12, 0.1, 1.55, -3.4, '#3d6e87');
  for (let i = 0; i < 7; i++) k.addCyl(k.root, 0.89 + i * 0.012, 0.89 + i * 0.012, 0.08, 12, 0.1, 0.35 + i * 0.4, -3.4, '#76a7bb', { cast: false });
  k.addCyl(k.root, 0.96, 0.96, 0.1, 12, 0.1, 3.1, -3.4, '#cfd7dc');
  k.addBox(k.root, 1.6, 0.06, 0.8, 1.1, 2.85, -3.1, '#2e5470', { rx: 0.16 });
  // flanking brick academic blocks
  addCampusBlock(k, -2.7, 0.08, -2.8, 1.9, 2.2, 1.6, '#b26040', '#4b6e82', true, true);
  addCampusBlock(k, -3.5, 0.08, -0.6, 1.5, 1.9, 1.5, '#b26040', '#4b6e82', true, false);
  addCampusBlock(k, 2.8, 0.08, -2.7, 1.8, 2.2, 1.5, '#a95b3c', '#4b6e82', true, true);
  addCampusBlock(k, 3.8, 0.08, -0.4, 1.6, 1.8, 1.5, '#d3d7d4', '#4d7a8c', true, true);
  // central amphitheater
  k.addCyl(k.root, 0.95, 1.05, 0.08, 14, 0.1, 0.14, -0.7, '#c9b89c', { cast: false });
  for (let i = 0; i < 4; i++) k.addCyl(k.root, 1.15 + i * 0.22, 1.15 + i * 0.22, 0.07, 14, 0.1, 0.12 + i * 0.05, -0.7, '#d6c9b0', { cast: false });
  k.addBox(k.root, 0.85, 0.4, 0.08, 0.1, 0.45, -1.65, '#2e4d66', { cast: false });
  // twin sports fields
  addSportsField(k, -2.7, 0.08, 2.5, 2.6, 1.6, false);
  addSportsField(k, 2.6, 0.08, 2.5, 2.6, 1.6, false);
  // glass entrance gate front center
  k.addBox(k.root, 2.4, 1.1, 0.9, 0.1, 0.6, 3.7, '#d5d6d0');
  k.addBox(k.root, 2.1, 0.8, 0.1, 0.1, 0.55, 4.16, '#4f8b9c', { cast: false });
  for (const sx of [-1, 1]) k.addBox(k.root, 0.1, 0.9, 0.9, 0.1 + sx * 1.0, 1.05, 3.7, '#69a359');
  // palm boulevard + flags
  for (const x of [-4.4, -1.3, 1.5, 4.4]) addPalm(k, x, 0.08, 1.1, 0.75);
  for (const [x, z, c] of [[-1.9, -4.6, '#ef4444'], [2.2, -4.4, '#2a9d5c'], [-4.0, -2.6, '#f59e0b']] as Array<[number, number, string]>) {
    k.addCyl(k.root, 0.02, 0.03, 1.0, 5, x, 0.55, z, '#d4d6d8');
    k.addBox(k.root, 0.34, 0.2, 0.02, x + 0.17, 0.96, z, c, { cast: false });
  }
  for (const [x, z, c] of [[-3.4, 4.8, '#e07a3c'], [2.7, 4.8, '#3a9cc4']] as Array<[number, number, string]>) k.addBox(k.root, 0.7, 0.26, 0.24, x, 0.22, z, c);
}

export function BangladeshUniversityCampus({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: BangladeshUniversityCampusProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece7de' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly BangladeshUniversityCampus diorama" />;
}

export default BangladeshUniversityCampus;
