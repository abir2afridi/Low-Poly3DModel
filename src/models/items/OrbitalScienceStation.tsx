import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface OrbitalScienceStationProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#374152', soil: '#2c3342', rock: '#252b38', deep: '#1b202c', waterfalls: [[-3.5, 3.5, 0.6, 2.1]], clouds: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.65, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9fd8e8', roughness: 0.15, transparent: true, opacity: 0.55 }));
  dome.position.set(-0.4, 0.1, -1.4); k.root.add(dome);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.addRod(k.root, -0.4 + Math.cos(a) * 1.6, 0.1, -1.4 + Math.sin(a) * 1.6, -0.4 + Math.cos(a) * 0.1, 1.75, -1.4 + Math.sin(a) * 0.1, 0.03, '#8896b0', false); }
  k.addBox(k.root, 1.6, 0.9, 1.2, 2.2, 0.45, -1.0, '#5d6a82');
  for (const [x, z] of [[-3.0, -0.4], [3.2, 1.2]] as Array<[number,number]>) {
    k.addCyl(k.root, 0.1, 0.14, 1.2, 7, x, 0.6, z, '#98a8c0');
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.25, 9, 1, true), k.mat('#dce6f0', 0.5));
    dish.position.set(x, 1.35, z); dish.rotation.z = 0.6; k.root.add(dish);
  }
  for (const [x, z] of [[-2.4, 2.0], [0.4, 2.4], [2.8, 2.6]] as Array<[number,number]>) {
    k.addBox(k.root, 0.9, 0.5, 0.7, x, 0.25, z, '#6e7d96');
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: '#4fd8f0', toneMapped: false }));
    p.position.set(x, 0.55, z); k.root.add(p);
  }
  k.addGlow(-0.4, 1.2, -1.4, 2.2, 0.35, '#58d8f0');
  const sat = new THREE.Group(); sat.position.set(-2.6, 3.0, 0.4); k.root.add(sat);
  k.addCyl(sat, 0.18, 0.18, 0.5, 7, 0, 0, 0, '#c9d6e4', { rz: Math.PI / 2 });
  k.addBox(sat, 0.06, 0.04, 1.4, 0, 0, 0, '#4fd8f0', { emissive: 0.8, cast: false });
  k.ticks.push(({ t }) => { sat.position.y = 3.0 + Math.sin(t * 0.6) * 0.15; sat.rotation.y = t * 0.3; });

}

export function OrbitalScienceStation({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: OrbitalScienceStationProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#1c2436' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly OrbitalScienceStation diorama" />;
}

export default OrbitalScienceStation;
