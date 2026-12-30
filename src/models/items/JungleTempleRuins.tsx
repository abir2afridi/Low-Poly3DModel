import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface JungleTempleRuinsProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#7ba84e', soil: '#8d7250', rock: '#746c60', waterfalls: [[-1.6, 5.6, 0.75, 2.3], [2.4, 5.6, 0.7, 2.3]] });
  // step pyramid temple with golden sun crest
  for (let tier = 0; tier < 4; tier++) {
    const w = 3.6 - tier * 0.65;
    k.addBox(k.root, w, 0.55, w, -0.5, 0.3 + tier * 0.55, -2.0, tier % 2 ? '#8d987c' : '#9ba88a');
  }
  k.addBox(k.root, 1.7, 1.15, 1.5, -0.5, 2.75, -2.0, '#96a286');
  k.addCyl(k.root, 0.45, 0.45, 0.16, 12, -0.5, 3.45, -1.15, '#e2b644', { rx: Math.PI / 2, emissive: 0.35 });
  F.addStairRun(k, -0.5, 0.05, -0.2, -0.5, 2.2, -1.2, 10, 1.0, '#9da88c');
  // stone idol statues
  for (const [x, z] of [[-3.2, -1.4], [2.1, -1.2]] as Array<[number, number]>) {
    k.addBox(k.root, 0.55, 1.4, 0.5, x, 0.75, z, '#8b947e');
    k.addBox(k.root, 0.7, 0.5, 0.6, x, 1.65, z, '#98a18a');
    k.addBox(k.root, 0.2, 0.12, 0.05, x - 0.16, 1.72, z + 0.32, '#e8b548', { cast: false });
    k.addBox(k.root, 0.2, 0.12, 0.05, x + 0.16, 1.72, z + 0.32, '#e8b548', { cast: false });
  }
  // wooden scaffolding + watchtower + rope bridge
  const tw = new THREE.Group(); tw.position.set(3.9, 0.08, -1.8); k.root.add(tw);
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.4, 0.4]) k.addBox(tw, 0.07, 2.0, 0.07, sx, 1.0, sz, '#8a5f37');
  k.addBox(tw, 1.1, 0.1, 1.1, 0, 2.05, 0, '#a57442');
  k.addBox(tw, 1.15, 0.35, 1.15, 0, 2.28, 0, '#b5834e');
  k.addBox(tw, 0.5, 0.28, 0.03, 0.25, 2.65, 0, '#3f8fb0', { cast: false });
  F.addRopeBridge(k, 1.6, 2.3, -1.6, 3.4, 2.15, -1.8, 0.65);
  for (const sx of [-0.2, 0.2]) k.addRod(k.root, -2.2 + sx, 0.06, -0.6, -2.2 + sx, 1.7, -0.6, 0.04, '#8a5f37');
  // lagoon with lily pads & stepping stones
  F.addPool(k, 0.3, 0.06, 2.3, 2.9, 1.9, '#4bb8c4', '#a99b78');
  for (const [x, z] of [[-1.1, 2.2], [-0.3, 2.8], [0.8, 2.4], [1.6, 3.0]] as Array<[number, number]>) {
    k.addCyl(k.root, 0.2, 0.2, 0.03, 7, x, 0.1, z, '#5fa858', { cast: false });
    k.addCyl(k.root, 0.07, 0.07, 0.06, 6, x, 0.14, z, '#f2a6b8', { cast: false });
  }
  for (const [x, z] of [[-0.9, 3.3], [-0.2, 3.2], [0.5, 3.2]] as Array<[number, number]>) k.addRock(k.root, 0.24, x, 0.1, z, '#9aa08a', 1.2, 0.5, 1.0, x);
  // explorer camp: tent, jeep, crates, waterwheel
  const tent = new THREE.Group(); tent.position.set(2.9, 0.06, 2.6); tent.rotation.y = -0.3; k.root.add(tent);
  const tp: number[] = []; const tc: number[] = [];
  k.pushTri(tp, tc, [-0.7, 0, -0.55], [0.7, 0, -0.55], [0, 0.9, -0.55], new THREE.Color('#e7dbc4'));
  k.pushQuadUp(tp, tc, [-0.7, 0, -0.55], [0, 0.9, -0.55], [0, 0.9, 0.55], [-0.7, 0, 0.55], new THREE.Color('#f1e8d6'));
  k.pushQuadUp(tp, tc, [0, 0.9, -0.55], [0.7, 0, -0.55], [0.7, 0, 0.55], [0, 0.9, 0.55], new THREE.Color('#dfd0b4'));
  tent.add(new THREE.Mesh(k.finishGeo(tp, tc), k.vcMatDS));
  k.addBox(k.root, 0.7, 0.32, 1.2, 3.9, 0.28, 1.7, '#c9a84a');
  k.addBox(k.root, 0.65, 0.2, 0.6, 3.9, 0.5, 2.0, '#6b8a68');
  for (const sx of [-0.38, 0.38]) for (const sz of [-0.42, 0.42]) k.addCyl(k.root, 0.16, 0.16, 0.1, 8, 3.9 + sx, 0.16, 1.7 + sz, '#31363a', { rz: Math.PI / 2 });
  F.addCampfire(k, 2.0, 0.06, 2.9, 0.8);
  for (const [x, z] of [[4.1, 3.2], [3.5, 0.8]] as Array<[number, number]>) F.addBarrelCrate(k, x, 0.06, z, true);
  for (const [x, z, s, lean] of [[-4.6, -2.8, 0.95, 0.08], [-4.3, 0.6, 0.9, -0.08], [2.9, -3.8, 0.85, 0.1], [4.7, 0.2, 0.8, -0.1], [-3.7, 3.8, 0.8, 0.06]] as Array<[number, number, number, number]>) addPalm(k, x, 0.06, z, s, lean);

}

export function JungleTempleRuins({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: JungleTempleRuinsProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ebe5d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly JungleTempleRuins diorama" />;
}

export default JungleTempleRuins;
