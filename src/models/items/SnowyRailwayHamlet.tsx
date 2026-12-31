import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SnowyRailwayHamletProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#e8f1f6', soil: '#9c9186', deep: '#525861' });
  const mt = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.5, 7), k.mat('#7c8792', 0.92)); mt.position.set(-1.2, 1.25, -3.2); mt.castShadow = true; k.root.add(mt);
  addGableHouse(k, 1.8, 0.1, -2.3, 2.0, 1.35, 1.5, '#a97748', '#edf4f8', -0.15);
  addGableHouse(k, -3.2, 0.08, -0.8, 1.2, 0.95, 1.05, '#b58250', '#edf4f8', 0.25);
  const rail: THREE.Vector3[] = [];
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; rail.push(new THREE.Vector3(0.2 + Math.cos(a) * 3.8, 0.14, 0.6 + Math.sin(a) * 2.6)); }
  for (let i = 0; i < rail.length; i++) { const p = rail[i], q = rail[(i + 1) % rail.length]; k.addRod(k.root, p.x, p.y, p.z, q.x, q.y, q.z, 0.03, '#6b543e', false); }
  const train = new THREE.Group(); k.root.add(train);
  k.addBox(train, 0.44, 0.42, 0.95, 0, 0.32, 0, '#c94336');
  k.addBox(train, 0.42, 0.38, 0.8, 0, 0.3, 1.0, '#3f5d4b');
  k.ticks.push(({ t }) => { const u = (t * 0.04) % 1; const i = Math.floor(u * rail.length) % rail.length; const p = rail[i], q = rail[(i + 1) % rail.length]; train.position.set(p.x, p.y, p.z); train.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); });
  F.addPool(k, 0.0, 0.04, 2.0, 1.7, 1.1, '#a4d8e8', '#dce9ee');
  for (const [x, z, s] of [[-4.8, -3.2, 0.85], [-4.8, 1.2, 0.8], [4.7, -3.2, 0.9], [4.8, 1.2, 0.85], [0.0, -4.8, 0.7]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true);

}

export function SnowyRailwayHamlet({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SnowyRailwayHamletProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6ebf2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SnowyRailwayHamlet diorama" />;
}

export default SnowyRailwayHamlet;
