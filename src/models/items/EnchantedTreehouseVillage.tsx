import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface EnchantedTreehouseVillageProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#82ad55', soil: '#9c7852', rock: '#786f63', waterfalls: [[-2.8, 5.6, 0.75, 2.3], [3.1, 5.6, 0.75, 2.3]] });
  // giant oak trunk + branches + canopy puffs
  k.addCyl(k.root, 0.62, 1.25, 3.6, 8, 0.0, 1.8, -0.4, '#7a5230', { rough: 0.94 });
  k.addCyl(k.root, 0.45, 0.62, 2.1, 8, 0.0, 4.5, -0.4, '#6f4a2b');
  for (const ang of [0.3, 1.3, 2.4, 3.5, 4.6, 5.5]) {
    k.addRod(k.root, Math.cos(ang) * 0.5, 1.4, -0.4 + Math.sin(ang) * 0.5, Math.cos(ang) * 1.8, 0.12, -0.4 + Math.sin(ang) * 1.6, 0.22, '#6f4a2b');
  }
  for (const [ax, ay, az, bx, by, bz] of [[0, 4.6, -0.4, -2.0, 4.9, -0.3], [0, 4.6, -0.4, 2.2, 4.2, 0.0], [0, 5.2, -0.4, 0.4, 5.6, -2.2]] as Array<[number,number,number,number,number,number]>) {
    k.addRod(k.root, ax, ay, az, bx, by, bz, 0.2, '#6f4a2b');
  }
  for (const [x, y, z, r] of [[0, 6.1, -0.2, 1.25], [-1.5, 5.7, 0.2, 1.0], [1.55, 5.5, -0.4, 1.05], [0.3, 6.5, -1.4, 0.95], [-0.9, 6.0, -1.5, 0.85], [1.1, 5.9, 0.9, 0.9], [0, 5.3, 1.2, 0.7]] as Array<[number, number, number, number]>) {
    addPuff(k, x, y, z, r, r > 1 ? '#649a46' : '#78ad4e', x + z, 0.82);
  }
  // 3 treehouses + bridges
  addGableHouse(k, -3.1, 1.7, -1.6, 1.3, 1.0, 1.1, '#a97748', '#8a5f37', 0.25);
  addGableHouse(k, -0.1, 4.1, -0.2, 1.5, 1.15, 1.2, '#a97748', '#8a5f37', 0.1);
  addGableHouse(k, 0.1, 1.55, 0.7, 1.2, 0.95, 1.0, '#b58250', '#9c6b3f', -0.3);
  F.addRopeBridge(k, -2.3, 1.8, -1.5, -0.8, 4.2, -0.4, 0.65);
  F.addRopeBridge(k, 0.8, 4.1, -0.3, 2.6, 2.3, -0.6, 0.65);
  // watchtower + greenhouse
  const tw = new THREE.Group(); tw.position.set(3.4, 0.1, -1.6); k.root.add(tw);
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.4, 0.4]) k.addBox(tw, 0.07, 2.2, 0.07, sx, 1.1, sz, '#8a5f37');
  k.addBox(tw, 1.1, 0.12, 1.1, 0, 2.2, 0, '#a57442');
  k.addBox(tw, 1.2, 0.5, 1.2, 0, 2.5, 0, '#a57442');
  k.addCyl(tw, 0.03, 0.7, 0.6, 4, 0, 3.05, 0, '#6b4c34', { ry: Math.PI / 4 });
  k.addBox(tw, 1.4, 0.18, 0.04, 0, 2.85, 0.4, '#d95a3d', { cast: false });
  const gh = new THREE.Group(); gh.position.set(3.5, 0.1, 1.8); gh.rotation.y = -0.3; k.root.add(gh);
  k.addBox(gh, 1.6, 0.8, 1.2, 0, 0.4, 0, '#8a5f37');
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.7, 1.25), new THREE.MeshStandardMaterial({ color: '#cdeae8', transparent: true, opacity: 0.62, roughness: 0.15 }));
  roof.position.set(0, 1.12, 0); roof.rotation.z = 0.15; gh.add(roof);
  for (const [x, z, c] of [[-0.4, -0.2, '#e06a4a'], [0.3, 0.25, '#e8bc48']] as Array<[number, number, string]>) k.addCyl(gh, 0.08, 0.1, 0.3, 6, x, 0.35, z, c);
  // pond + waterwheel + camp + lanterns
  F.addPool(k, -2.0, 0.06, 2.8, 1.75, 1.0, '#53b9c4', '#a3aa96');
  const wheel = new THREE.Group(); wheel.position.set(-3.5, 0.55, 1.0); wheel.rotation.y = 0.5; k.root.add(wheel);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(wheel, 0.5, 0.06, 0.1, 0, Math.cos(a) * 0.55, Math.sin(a) * 0.55, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 5, 11), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.75; });
  F.addCampfire(k, 0.4, 0.06, 3.4, 0.9);
  k.addBox(k.root, 0.8, 0.2, 0.35, -0.9, 0.16, 3.8, '#b5834e');
  for (const [x, y, z] of [[-1.5, 3.6, -0.5], [1.4, 3.6, 0.2], [2.4, 2.8, -0.7], [-2.5, 2.6, -1.2]] as Array<[number, number, number]>) F.addLantern(k, k.root, x, y, z, 1.1);
  for (const [x, z, s] of [[-4.6, -2.8, 0.8], [4.8, -3.6, 0.8], [-4.8, 3.0, 0.75], [4.6, 3.8, 0.75]] as Array<[number, number, number]>) addPine(k, x, 0.05, z, s, false, 1);
  for (const [x, z, s] of [[-4.5, 0.2, 0.5], [4.6, -0.2, 0.5]] as Array<[number, number, number]>) addPuff(k, x, 0.6, z, s, '#6ba54e', x + z, 0.85);

}

export function EnchantedTreehouseVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: EnchantedTreehouseVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ebe3' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly EnchantedTreehouseVillage diorama" />;
}

export default EnchantedTreehouseVillage;
