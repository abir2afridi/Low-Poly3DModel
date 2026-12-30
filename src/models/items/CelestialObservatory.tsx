import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface CelestialObservatoryProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#7da356', soil: '#8b7a6d', rock: '#68636a', deep: '#4c4954', waterfalls: [[-2.9, 5.6, 0.75, 2.3], [2.2, 5.6, 0.7, 2.3]] });
  // main observatory tower with domed roof + astrolabe
  k.addCyl(k.root, 2.2, 2.5, 0.65, 10, -1.55, 0.32, -1.9, '#7f7a86');
  k.addCyl(k.root, 1.25, 1.4, 2.8, 10, -1.55, 2.0, -1.9, '#887f8c');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#3f4a6e', 0.55));
  dome.position.set(-1.55, 3.4, -1.9); dome.castShadow = true; k.root.add(dome);
  k.addCyl(k.root, 0.22, 0.32, 1.3, 8, -1.1, 4.3, -1.3, '#c9a24a', { rx: 0.7 });
  for (const wx of [-2.05, -1.05]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.06), k.glassMat); p.position.set(wx, 2.3, -0.62); k.root.add(p); }
  const astro = new THREE.Group(); astro.position.set(-1.55, 4.9, -1.9); k.root.add(astro);
  for (const rz of [0, 1.0]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 6, 16), k.mat('#d8ae52', 0.45, 0.25)); t.rotation.z = rz; astro.add(t); }
  k.addCyl(astro, 0.12, 0.12, 0.3, 8, 0, 0, 0, '#d8ae52');
  k.ticks.push(({ t }) => { astro.rotation.y = t * 0.35; });
  // glass conservatory dome right
  k.addCyl(k.root, 1.15, 1.3, 0.45, 10, 2.45, 0.24, -2.0, '#7d7a82');
  const gd = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cde8e4', roughness: 0.15, transparent: true, opacity: 0.55 }));
  gd.position.set(2.45, 0.45, -2.0); k.root.add(gd);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.addRod(k.root, 2.45 + Math.cos(a) * 1.1, 0.45, -2.0 + Math.sin(a) * 1.1, 2.45 + Math.cos(a) * 0.1, 1.55, -2.0 + Math.sin(a) * 0.1, 0.025, '#c9a24a', false); }
  for (const [x, z, c] of [[2.1, -1.7, '#68a858'], [2.8, -2.3, '#a466c8'], [2.6, -1.5, '#74b88a']] as Array<[number, number, string]>) k.addCyl(k.root, 0.16, 0.2, 0.45, 6, x, 0.32, z, c);
  // terrace, stairs, sundial, fountain, stone arch
  k.addCyl(k.root, 2.6, 2.8, 0.3, 10, -1.55, 0.65, -1.9, '#9a95a0');
  F.addStairRun(k, -0.6, 0.06, 0.8, -1.4, 0.8, -0.6, 9, 1.0, '#a5a0a8');
  k.addCyl(k.root, 0.62, 0.7, 0.14, 12, -2.8, 0.85, 0.2, '#d8c6a0');
  k.addBox(k.root, 0.08, 0.45, 0.08, -2.8, 1.1, 0.2, '#d8ae52', { rz: -0.5, cast: false });
  F.addPool(k, 1.3, 0.06, 1.0, 0.85, 0.85, '#62c1cf', '#9b9ba4');
  k.addCyl(k.root, 0.1, 0.16, 0.55, 7, 1.3, 0.35, 1.0, '#8f8f98');
  for (const [x, y, z] of [[-0.5, 2.4, 0.5], [0.3, 2.1, 0.0], [1.1, 2.5, 0.8]] as Array<[number, number, number]>) F.addLantern(k, k.root, x, y, z, 1.2);
  // dock + glowing boat + crystals
  for (let i = 0; i < 6; i++) k.addBox(k.root, 0.2, 0.06, 1.0, 2.4 + i * 0.22, 0.2, 3.5, i % 2 ? '#a57442' : '#b5834e');
  F.addBoat(k, 4.2, 0.1, 3.4, 0.7, '#a57442', 1.1);
  F.addLantern(k, k.root, 4.2, 0.6, 3.4, 1.0);
  for (const [x, z, c] of [[-3.8, 2.5, '#a95be8'], [3.8, 2.0, '#4cd8e8'], [0.4, -2.8, '#b967f0']] as Array<[number, number, string]>) F.addCrystal(k, x, 0.06, z, 0.65, c);
  for (const [x, z, s] of [[3.9, -0.6, 0.45], [-4.6, -0.5, 0.45]] as Array<[number, number, number]>) {
    k.addRod(k.root, x, 0.06, z, x + 0.15, 1.0, z, 0.09, '#6b4c34');
    addPuff(k, x + 0.2 * s, 1.1, z, s, '#d9a53f', x + z, 0.8);
  }

}

export function CelestialObservatory({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CelestialObservatoryProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#dfe0ec' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CelestialObservatory diorama" />;
}

export default CelestialObservatory;
