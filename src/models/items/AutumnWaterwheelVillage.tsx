import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface AutumnWaterwheelVillageProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#a6a954', soil: '#9d7348', rock: '#7a6c5e', waterfalls: [[-2.8, 5.6, 0.75, 2.2], [2.6, 5.6, 0.75, 2.2]] });
  const wheel = new THREE.Group(); wheel.position.set(0.3, 1.25, -0.6); wheel.rotation.y = 0.25; k.root.add(wheel);
  k.addCyl(wheel, 2.2, 2.2, 1.3, 14, 0, 0, 0, '#a97748', { rx: Math.PI / 2 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.addBox(wheel, 0.45, 0.18, 1.35, Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0, '#8a5f37', { rz: -a }); }
  k.addCyl(wheel, 0.75, 0.75, 1.6, 10, 0, 0, 0, '#e0cfa8', { rx: Math.PI / 2 });
  const pane = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.07, 10), k.glassMat); pane.rotation.x = Math.PI / 2; pane.position.z = 0.82; wheel.add(pane);
  k.ticks.push(({ t }) => { wheel.rotation.z = t * 0.18; });
  addGableHouse(k, 3.4, 0.08, -2.0, 1.6, 1.15, 1.3, '#c98a4a', '#7a5230', -0.25);
  addGableHouse(k, -3.5, 0.08, -1.4, 1.4, 1.05, 1.2, '#e0cfa8', '#8a5f37', 0.25);
  F.addPool(k, 0.0, 0.05, 2.8, 2.6, 1.8, '#4db8c7', '#a99b78');
  F.addRopeBridge(k, -1.4, 1.8, -0.6, -2.4, 0.8, -1.4, 0.6);
  F.addRopeBridge(k, 1.8, 1.8, -0.6, 2.8, 0.8, -1.6, 0.6);
  for (const [x, z] of [[-3.4, 2.4], [-2.5, 3.2], [2.6, 2.6], [3.8, 1.4]] as Array<[number,number]>) {
    k.addRock(k.root, 0.2, x, 0.14, z, '#e88632', 1.15, 0.85, 1.1, x);
  }
  for (const [x, z, s] of [[-4.7, -3.6, 0.95], [4.7, -3.6, 0.95], [-4.8, 1.0, 0.85], [4.8, 1.0, 0.85]] as Array<[number,number,number]>) {
    k.addRod(k.root, x, 0.06, z, x, 1.2 * s, z, 0.1 * s, '#6b4729');
    addPuff(k, x, 1.7 * s, z, 0.7 * s, s > 0.9 ? '#d99a3e' : '#c97436', x + z, 0.82);
  }

}

export function AutumnWaterwheelVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: AutumnWaterwheelVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe5da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly AutumnWaterwheelVillage diorama" />;
}

export default AutumnWaterwheelVillage;
