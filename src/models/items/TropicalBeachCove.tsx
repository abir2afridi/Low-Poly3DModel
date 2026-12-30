import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface TropicalBeachCoveProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#e2c697', soil: '#c49a6c', rock: '#8d7c68', waterfalls: [[-2.6, 5.6, 0.7, 2.2]] });
  F.addPool(k, 0.8, 0.05, 1.1, 4.0, 3.6, '#4ec2cb', '#d6bb8e');
  // thatched tiki hut on beach
  const hut = new THREE.Group(); hut.position.set(-2.6, 0.06, -1.8); hut.rotation.y = 0.3; k.root.add(hut);
  k.addBox(hut, 1.7, 1.05, 1.45, 0, 0.52, 0, '#a57442');
  k.addCyl(hut, 0.06, 1.35, 1.0, 7, 0, 1.52, 0, '#c99b58');
  k.addBox(hut, 0.5, 0.85, 0.06, -0.2, 0.43, 0.75, '#5e4028');
  const pane = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.06), k.glassMat); pane.position.set(0.45, 0.65, 0.75); hut.add(pane);
  // carved tiki idol + campfire + beach lounge
  k.addBox(k.root, 0.55, 1.6, 0.5, -0.4, 0.8, -3.0, '#8a6244');
  k.addBox(k.root, 0.7, 0.5, 0.6, -0.4, 1.75, -3.0, '#9a704c');
  for (const sx of [-0.18, 0.18]) k.addBox(k.root, 0.14, 0.1, 0.05, -0.4 + sx, 1.82, -2.68, '#e8b548', { cast: false });
  F.addCampfire(k, -1.2, 0.06, 0.9, 0.85);
  for (const [x, z] of [[-3.4, 1.0], [-3.8, 1.6]]) k.addBox(k.root, 0.7, 0.1, 0.4, x, 0.1, z, '#d65a40', { ry: 0.3 });
  F.addBoat(k, 1.2, 0.1, 2.2, -0.4, '#a57442', 1.05);
  F.addBoat(k, 3.0, 0.1, 0.4, 0.5, '#efe4ce', 0.9);
  for (const [x, z, s, lean] of [[-4.7, -0.6, 0.95, 0.1], [-4.0, -3.6, 0.85, -0.08], [1.6, -3.2, 0.9, 0.06]] as Array<[number,number,number,number]>) addPalm(k, x, 0.06, z, s, lean);
  for (const [x, z] of [[3.5, 2.8], [-2.2, 3.6]]) k.addRock(k.root, 0.35, x, 0.12, z, '#8d8b84', 1.2, 0.7, 1.0, x);

}

export function TropicalBeachCove({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TropicalBeachCoveProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e9e8df' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TropicalBeachCove diorama" />;
}

export default TropicalBeachCove;
