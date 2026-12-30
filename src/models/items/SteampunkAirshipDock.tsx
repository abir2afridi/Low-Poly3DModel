import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SteampunkAirshipDockProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#a89278', soil: '#a0714e', rock: '#7a6557', deep: '#574840', waterfalls: [[-2.5, 5.6, 0.65, 2.2], [2.8, 5.6, 0.65, 2.2]], crystals: false });
  // industrial factory with smokestacks
  k.addBox(k.root, 3.6, 1.8, 2.5, 1.3, 0.95, -1.6, '#a46b4a');
  k.addBox(k.root, 3.8, 0.16, 2.7, 1.3, 1.94, -1.6, '#595452');
  for (const sx of [0.2, 1.45]) {
    k.addCyl(k.root, 0.2, 0.24, 1.6, 8, 1.3 + sx, 2.6, -2.2, '#6e5a4e');
    for (let i = 0; i < 3; i++) k.addRock(k.root, 0.18 + i * 0.06, 1.3 + sx, 3.5 + i * 0.38 + ((i * 0.3) % 0.4), -2.2, '#e3e2de', 1, 0.8, 1, i);
  }
  for (const wx of [0.2, 1.0, 1.8]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.06), k.glassMat); p.position.set(wx, 1.25, -0.33); k.root.add(p); }
  // control tower
  k.addBox(k.root, 0.18, 2.6, 0.18, -1.8, 1.3, -0.4, '#5e5752');
  k.addBox(k.root, 1.0, 0.75, 1.0, -1.8, 2.85, -0.4, '#a46b4a');
  k.addCyl(k.root, 0.14, 0.55, 0.45, 4, -1.8, 3.45, -0.4, '#5e5752', { ry: Math.PI / 4 });
  k.addCyl(k.root, 0.03, 0.03, 0.55, 5, -1.8, 3.9, -0.4, '#d8ae52');
  // steel truss dock platform + airship
  k.addBox(k.root, 4.0, 0.12, 3.2, -1.2, 0.35, 1.4, '#5f5b58');
  for (const [x, z] of [[-3.0, 0.0], [0.6, 0.0], [-3.0, 2.8], [0.6, 2.8]] as Array<[number, number]>) k.addBox(k.root, 0.12, 1.8, 0.12, x, 0.9, z, '#4f4d4d');
  F.addRopeBridge(k, 0.2, 2.6, -0.4, 0.8, 1.8, 0.9, 0.6, '#6b625a');
  const ship = new THREE.Group(); ship.position.set(-2.3, 3.1, 0.7); ship.rotation.y = 0.35; k.root.add(ship);
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), k.mat('#e3d5b8', 0.75));
  balloon.scale.set(2.0, 0.85, 0.85); balloon.castShadow = true; ship.add(balloon);
  k.addBox(ship, 1.2, 0.35, 0.55, 0, -0.85, 0, '#8a5a34');
  for (const sx of [-0.75, 0.75]) k.addRod(ship, sx, -0.65, 0, sx * 0.5, -0.2, 0, 0.02, '#5e5752');
  for (const sx of [-1.55, 1.55]) {
    const prop = new THREE.Group(); prop.position.set(sx, -0.8, 0.32); ship.add(prop);
    for (let i = 0; i < 3; i++) { const b = new THREE.Group(); b.rotation.z = i * 2.1; prop.add(b); k.addBox(b, 0.05, 0.4, 0.02, 0, 0.2, 0, '#b5834e', { cast: false }); }
    k.ticks.push(({ t }) => { prop.rotation.z = t * 4; });
  }
  k.ticks.push(({ t }) => { ship.position.y = 3.1 + Math.sin(t * 0.8) * 0.12; });
  // crane + hanging crate + gears + pipes
  k.addBox(k.root, 0.14, 2.0, 0.14, 3.7, 1.0, 1.2, '#4f4d4d');
  k.addRod(k.root, 3.7, 1.95, 1.2, 2.3, 3.0, 1.9, 0.07, '#4f4d4d');
  k.addRod(k.root, 2.3, 3.0, 1.9, 2.3, 2.1, 1.9, 0.015, '#d8c9a8', false);
  F.addBarrelCrate(k, 2.3, 0.7, 1.9, true);
  for (const [x, z, r] of [[-2.8, 4.8, 0.55], [2.0, 4.8, 0.5]] as Array<[number, number, number]>) {
    const gear = new THREE.Group(); gear.position.set(x, -1.0, z); gear.rotation.y = Math.PI / 2; k.root.add(gear);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.addBox(gear, r * 1.1, 0.06, 0.12, 0, Math.cos(a) * r, Math.sin(a) * r, '#8a6c46', { rz: -a }); }
    gear.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 5, 12), k.mat('#b5834e')));
    k.ticks.push(({ t }) => { gear.rotation.x = t * 0.6; });
  }
  for (const [x, z] of [[-4.3, 1.8], [3.9, -2.4]] as Array<[number, number]>) k.addCyl(k.root, 0.07, 0.08, 1.6, 6, x, 0.85, z, '#b5834e');
  F.addBarrelCrate(k, -0.6, 0.06, 2.8, true); F.addBarrelCrate(k, 0.2, 0.06, 3.0);

}

export function SteampunkAirshipDock({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SteampunkAirshipDockProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#eee5da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SteampunkAirshipDock diorama" />;
}

export default SteampunkAirshipDock;
