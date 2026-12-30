import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SteampunkSkyCityProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#8b8376', soil: '#7c5f4a', rock: '#61544d', deep: '#453c3a', waterfalls: [[-2.6, 5.6, 0.7, 2.3], [2.5, 5.6, 0.7, 2.3]] });
  k.addCyl(k.root, 1.15, 1.35, 3.4, 10, -1.8, 1.7, -2.2, '#a5744c');
  k.addCyl(k.root, 0.9, 1.0, 1.8, 10, -1.8, 4.2, -2.2, '#8a5f3e');
  k.addCyl(k.root, 0.12, 0.6, 0.65, 4, -1.8, 5.3, -2.2, '#5e5148', { ry: Math.PI / 4 });
  k.addBox(k.root, 2.2, 1.6, 1.7, 1.5, 0.8, -2.0, '#a46b4a');
  k.addCyl(k.root, 0.18, 0.22, 1.6, 8, 1.9, 2.4, -2.5, '#6e5a4e');
  F.addCloud(k, 1.9, 3.3, -2.5, 0.42);
  F.addRopeBridge(k, -0.7, 2.5, -2.2, 0.7, 1.7, -2.0, 0.55, '#6b625a');
  F.addRopeBridge(k, 0.7, 1.7, -2.0, 2.6, 1.5, 0.3, 0.55, '#6b625a');
  // moored airships
  for (const [x, y, z, s] of [[2.6, 3.5, 0.6, 1.0], [-3.3, 3.8, 1.2, 0.75]] as Array<[number,number,number,number]>) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); k.root.add(g);
    const bal = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 7), k.mat('#e3d5b8', 0.75));
    bal.scale.set(1.8, 0.8, 0.8); g.add(bal);
    k.addBox(g, 0.8, 0.25, 0.4, 0, -0.7, 0, '#8a5a34');
    k.addRod(g, -0.5, -0.6, 0, -0.3, -0.15, 0, 0.015, '#5e5752');
    k.addRod(g, 0.5, -0.6, 0, 0.3, -0.15, 0, 0.015, '#5e5752');
  }
  for (const [x, z, r] of [[-3.3, 3.2, 0.5], [3.2, 3.2, 0.55]]) {
    const gear = new THREE.Group(); gear.position.set(x, -1.0, z); gear.rotation.y = Math.PI / 2; k.root.add(gear);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(gear, r * 1.1, 0.06, 0.12, 0, Math.cos(a) * r, Math.sin(a) * r, '#8a6c46', { rz: -a }); }
    gear.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 5, 11), k.mat('#b5834e')));
    k.ticks.push(({ t }) => { gear.rotation.x = t * 0.6; });
  }
  F.addPool(k, -0.2, 0.05, 1.8, 1.6, 1.1, '#46b5c2', '#8a8376');
  for (const [x, z] of [[-3.8, -0.4], [3.8, -0.8], [0.5, 3.4]]) F.addBarrelCrate(k, x, 0.06, z, true);

}

export function SteampunkSkyCity({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SteampunkSkyCityProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#eee5da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SteampunkSkyCity diorama" />;
}

export default SteampunkSkyCity;
