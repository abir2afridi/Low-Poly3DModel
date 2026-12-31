import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface SnowyGasshoHamletProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addLandSlab(k, { top: '#e6eef3', soil: '#a08871', rock: '#857d76', snow: true });
  // snowy mountain & waterfall
  k.addCyl(k.root, 1.55, 2.2, 2.3, 7, 0.5, 1.2, -3.5, '#717b84', { rough: 0.95 });
  k.addCyl(k.root, 0.02, 1.15, 1.1, 7, 0.5, 2.85, -3.5, '#e9f1f6', { rough: 0.9 });
  F.addWaterfall(k, 0.5, 1.5, -2.2, 0.58, 1.45);
  // stream to front
  const wpos: number[] = [], wcol: number[] = [];
  k.pushQuadUp(wpos, wcol, [0.0, 0.08, -1.8], [1.0, 0.08, -1.8], [1.4, 0.08, 5.5], [-1.0, 0.08, 5.5], new THREE.Color('#48b4c4'));
  k.root.add(new THREE.Mesh(k.finishGeo(wpos, wcol), k.vcMatDS));
  // gassho thatched houses (steep A-frame)
  const gassho = (x: number, z: number, s: number, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0.08, z); g.scale.setScalar(s); g.rotation.y = ry; k.root.add(g);
    k.addBox(g, 1.35, 0.75, 1.15, 0, 0.38, 0, '#a8845e');
    const sl = Math.hypot(0.85, 1.05);
    const ang = Math.atan2(1.05, 0.85);
    for (const sx of [-1, 1]) {
      k.addBox(g, sl, 0.12, 1.45, sx * 0.48, 1.25, 0, '#c9a574', { rz: -sx * ang });
      k.addBox(g, sl * 0.92, 0.06, 1.4, sx * 0.47, 1.34, 0, '#eaf2f6', { rz: -sx * ang, cast: false });
    }
    k.addBox(g, 0.35, 0.35, 0.06, 0, 0.42, 0.6, k.glassMat, { cast: false });
  };
  gassho(-0.2, -0.8, 0.95, 0.1);
  gassho(-3.1, -0.9, 0.85, -0.15);
  gassho(2.9, -1.6, 0.9, 0.2);
  gassho(-3.7, 2.5, 0.7, 0.25);
  // snowy terraced paddies right
  for (let i = 0; i < 3; i++) {
    k.addBox(k.root, 2.0, 0.1, 0.55, 3.2, 0.1 + i * 0.06, 0.6 + i * 0.65, '#79b0a9', { cast: false });
    k.addBox(k.root, 2.15, 0.06, 0.09, 3.2, 0.17 + i * 0.06, 0.32 + i * 0.65, '#e6eef3', { cast: false });
  }
  // waterwheels
  for (const [x, z] of [[1.8, 0.4], [4.2, 2.4]]) {
    const wheel = k.addCyl(k.root, 0.38, 0.38, 0.08, 10, x, 0.46, z, '#9a6c40', { rx: Math.PI / 2 });
    k.ticks.push(({ t }) => { wheel.rotation.z = -t * 0.6; });
  }
  // bridges, torii, trees
  k.addBox(k.root, 1.7, 0.07, 0.38, 0.2, 0.22, 1.4, '#a6794e', { ry: 0.2 });
  addTorii(k, -3.9, 0.08, 0.9, 0.65, '#b84632', -0.2);
  for (const [x, z] of [[-4.8, -2.7], [-1.8, -3.5], [3.6, -3.4], [4.7, -0.5], [-4.6, 3.6]]) addPine(k, x, 0.08, z, 0.85, true);
  addTree(k, -2.2, 0.08, -2.2, 'cherry', 0.65);
  addAnimal(k, 2.1, 0.08, 3.3, 'horse', 0.6, 0.3);
}

export function SnowyGasshoHamlet({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SnowyGasshoHamletProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8e4de' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SnowyGasshoHamlet diorama" />;
}

export default SnowyGasshoHamlet;
