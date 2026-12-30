import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface FloatingLighthouseHarborProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#7ea852', soil: '#a97d52', rock: '#7c7265', waterfalls: [[-3.2, 5.65, 0.75, 2.4], [3.4, 5.55, 0.8, 2.3]] });
  // central bay water + stone island tower with lighthouse
  F.addPool(k, 0, 0.06, 1.5, 3.3, 2.4, '#45b8c6', '#c9a97b');
  k.addCyl(k.root, 1.55, 2.1, 1.8, 8, 0.05, 0.9, -2.2, '#8a8374', { rough: 0.94 });
  k.addCyl(k.root, 1.25, 1.4, 0.3, 8, 0.05, 1.9, -2.2, '#7fa556');
  const lh = new THREE.Group();
  lh.position.set(0.05, 2.05, -2.2);
  k.root.add(lh);
  for (let i = 0; i < 7; i++) k.addCyl(lh, 0.6 - i * 0.035, 0.64 - i * 0.035, 0.42, 9, 0, 0.21 + i * 0.42, 0, i % 2 ? '#f0e8d8' : '#c98048');
  k.addCyl(lh, 0.7, 0.64, 0.14, 9, 0, 3.0, 0, '#6b5a48');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    k.addBox(lh, 0.05, 0.34, 0.05, Math.cos(a) * 0.65, 3.22, Math.sin(a) * 0.65, '#6b5a48', { cast: false });
  }
  k.addCyl(lh, 0.4, 0.4, 0.6, 9, 0, 3.45, 0, k.glassMat);
  k.addCyl(lh, 0.1, 0.52, 0.6, 9, 0, 4.05, 0, '#c98048');
  k.addCyl(lh, 0.03, 0.03, 0.25, 5, 0, 4.42, 0, '#4a4238');
  k.addGlow(0.05, 5.5, -2.2, 1.7, 0.35);
  // beam cone
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.5, 7, 1, true), new THREE.MeshBasicMaterial({ color: '#fff2c4', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.set(-2.0, 5.5, -2.2);
  beam.rotation.z = Math.PI / 2;
  k.root.add(beam);
  // village cottages, docks, waterwheel, windmills, bridge
  addGableHouse(k, -3.35, 0.08, -2.2, 1.25, 1.0, 1.1, '#d8c69c', '#9c6b3f', 0.3);
  addGableHouse(k, 3.3, 0.08, -2.4, 1.2, 0.95, 1.05, '#e3d1ae', '#b8804a', -0.3);
  addGableHouse(k, 3.9, 0.08, 0.4, 1.1, 0.85, 0.95, '#c8986a', '#8a5f37', 0.25);
  F.addWindmill(k, -2.1, 1.85, -3.4, 1.15, '#e8e0cc', '#9c7a55', 0.4);
  F.addWindmill(k, 2.6, 1.85, -3.35, 1.05, '#e8e0cc', '#9c7a55', -0.3);
  F.addRopeBridge(k, -1.3, 1.9, -2.6, 1.4, 1.9, -2.6, 0.7);
  const wheel = new THREE.Group();
  wheel.position.set(-0.95, 0.55, 0.4);
  wheel.rotation.y = 0.5;
  k.root.add(wheel);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.addBox(wheel, 0.55, 0.06, 0.1, 0, Math.cos(a) * 0.6, Math.sin(a) * 0.6, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 5, 12), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.8; });
  F.addPool(k, -2.3, 0.04, 2.1, 1.35, 0.75, '#45b8c6', '#a57442');
  for (let i = 0; i < 7; i++) k.addBox(k.root, 0.2, 0.06, 1.0, -3.0 + i * 0.22, 0.25, 2.1, i % 2 ? '#b5834e' : '#a57442');
  F.addBoat(k, 0.45, 0.12, 2.2, -0.4, '#efe3c8', 1.2);
  for (const [x, z, s] of [[-4.5, -0.6, 0.9], [-4.3, -3.4, 0.8], [4.4, -3.7, 0.85], [4.7, -1.1, 0.75]] as Array<[number, number, number]>) addPine(k, x, 0.05, z, s, false, 1);
  for (const [x, z, s] of [[-4.4, -2.5, 0.55], [4.5, 2.2, 0.5]] as Array<[number, number, number]>) addPuff(k, x, 0.6 + s, z, s, '#d69a46', x + z, 0.85);
  F.addBarrelCrate(k, -1.8, 0.08, 1.1, true);
  F.addBarrelCrate(k, -1.45, 0.08, 1.25);

}

export function FloatingLighthouseHarbor({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: FloatingLighthouseHarborProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e4e7e6' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly FloatingLighthouseHarbor diorama" />;
}

export default FloatingLighthouseHarbor;
