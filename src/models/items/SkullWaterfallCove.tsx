import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SkullWaterfallCoveProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#cfa87c', soil: '#a88258', deep: '#5e574e' });
  F.addPool(k, -0.5, 0.05, 1.7, 3.6, 2.6, '#48b9c4', '#b99e72');
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), k.mat('#d9ceba', 0.92));
  skull.position.set(0.2, 2.5, -2.8); skull.scale.set(1.1, 1.05, 0.9); skull.castShadow = true; k.root.add(skull);
  for (const sx of [-0.7, 0.7]) k.addCyl(k.root, 0.42, 0.42, 0.32, 8, 0.2 + sx, 2.4, -1.15, '#2e2925', { rx: Math.PI / 2 });
  F.addWaterfall(k, 3.6, 1.6, -2.2, 0.7, 1.6);
  addGableHouse(k, -3.4, 0.1, -2.2, 1.3, 1.0, 1.1, '#a97748', '#c99754', 0.25);
  addGableHouse(k, 3.2, 0.1, -0.6, 1.3, 1.0, 1.1, '#a97748', '#c99754', -0.25);
  F.addRopeBridge(k, -2.3, 1.0, -1.8, -0.7, 2.0, -2.4, 0.6);
  F.addBoat(k, -1.8, 0.1, 2.5, -0.35, '#a57442', 1.0);
  for (const [x, z, s] of [[-4.7, -0.4, 0.85], [-4.3, 3.4, 0.8], [4.6, 1.8, 0.8]] as Array<[number,number,number]>) addPalm(k, x, 0.06, z, s, 0.08);

}

export function SkullWaterfallCove({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SkullWaterfallCoveProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e7e2d9' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SkullWaterfallCove diorama" />;
}

export default SkullWaterfallCove;
