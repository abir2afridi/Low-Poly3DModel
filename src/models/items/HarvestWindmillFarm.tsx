import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface HarvestWindmillFarmProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#8cb455', soil: '#a78055', rock: '#7e746a', waterfalls: [[-3.0, 5.6, 0.7, 2.2]] });
  F.addWindmill(k, -3.0, 0.08, -2.0, 2.4, '#e8dcc0', '#a27a52', 0.3);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) k.addCyl(k.root, 0.02, 0.03, 0.28, 4, -4.6 + c * 0.28, 0.16, -3.2 + r * 0.32, r % 2 ? '#dfb95a' : '#8ac04e', { cast: false });
  const br = new THREE.Group(); br.position.set(-0.3, 0.08, 1.2); br.rotation.y = 0.2; k.root.add(br);
  for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI; k.addBox(br, 0.32, 0.22, 1.15, Math.cos(a) * 1.0, Math.sin(a) * 0.6, 0, i % 2 ? '#9ea29c' : '#8c908a', { rz: a - Math.PI / 2 }); }
  k.addBox(br, 2.4, 0.12, 1.2, 0, 0.78, 0, '#b2b5ae');
  F.addPool(k, -0.2, 0.05, 2.5, 2.0, 1.3, '#4db8c7', '#a99b78');
  const wheel = new THREE.Group(); wheel.position.set(-1.8, 0.55, 2.3); wheel.rotation.y = 0.5; k.root.add(wheel);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(wheel, 0.55, 0.06, 0.1, 0, Math.cos(a) * 0.58, Math.sin(a) * 0.58, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 5, 11), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.75; });
  addGableHouse(k, 2.1, 0.08, -1.5, 1.7, 1.2, 1.35, '#b58250', '#8a5f37', -0.2);
  addGableHouse(k, 3.9, 0.08, 0.8, 1.2, 0.9, 1.0, '#e4d5b6', '#7a6448', 0.3);
  F.addFence(k, 2.2, 1.8, 4.8, 1.8); F.addFence(k, 2.2, 3.4, 4.8, 3.4);
  for (const [x, z] of [[3.0, 2.5], [4.0, 2.6]]) addPuff(k, x, 0.26, z, 0.17, '#f4f0e6', x + z, 0.85);
  for (const [x, z, s] of [[-5.0, 0.7, 0.85], [4.8, -3.4, 0.85], [-4.9, 3.9, 0.75]]) addPine(k, x, 0.05, z, s, false, 1);

}

export function HarvestWindmillFarm({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: HarvestWindmillFarmProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ede8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly HarvestWindmillFarm diorama" />;
}

export default HarvestWindmillFarm;
