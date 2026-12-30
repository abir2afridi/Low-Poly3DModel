import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface UnderwaterBiodomeProps extends DioramaProps {}

function build(k: Kit) {

  const box = new THREE.Mesh(new THREE.BoxGeometry(10.0, 4.2, 10.0), new THREE.MeshStandardMaterial({ color: '#2b95ad', roughness: 0.18, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
  box.position.set(0, 0.9, 0); k.root.add(box);
  k.addCyl(k.root, 5.0, 5.2, 0.4, 24, 0, -1.1, 0, '#c8b28c');
  k.addCyl(k.root, 4.8, 4.8, 0.7, 24, 0, -1.5, 0, '#4a6c70');
  k.addShadow(0.55, 18);
  for (const [x, z, r] of [[-0.6, -1.2, 1.35], [2.1, 0.5, 0.8], [-2.4, 1.0, 0.75]] as Array<[number,number,number]>) {
    k.addCyl(k.root, r, r * 1.05, 0.6, 10, x, -0.6, z, '#5e7f86');
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cfe8e6', roughness: 0.2, transparent: true, opacity: 0.55 }));
    d.position.set(x, -0.3, z); k.root.add(d);
    for (let i = 0; i < 3; i++) k.addCyl(k.root, 0.1, 0.14, 0.4, 6, x + (i - 1) * 0.35, -0.4, z, i % 2 ? '#68a858' : '#e0a848');
  }
  k.addRod(k.root, -2.4, -0.4, 1.0, -0.6, -0.4, -1.2, 0.22, '#7f9fa4', false);
  k.addRod(k.root, -0.6, -0.4, -1.2, 2.1, -0.4, 0.5, 0.22, '#7f9fa4', false);
  const sub = new THREE.Group(); k.root.add(sub);
  k.addCyl(sub, 0.25, 0.25, 1.0, 8, 0, 0, 0, '#e8b83c', { rz: Math.PI / 2 });
  k.addCyl(sub, 0.1, 0.1, 0.4, 6, 0, 0.28, 0, '#b8892c');
  k.ticks.push(({ t }) => { sub.position.set(2.2 + Math.sin(t * 0.5) * 0.6, 1.0 + Math.sin(t * 0.8) * 0.2, 1.6 + Math.cos(t * 0.5) * 0.4); sub.rotation.y = -t * 0.5; });
  for (const [x, z, c] of [[-3.6, -2.8, '#e07b8e'], [3.4, -2.2, '#d99a4e'], [-3.4, 2.8, '#c46a94']] as Array<[number,number,string]>) k.addRock(k.root, 0.3, x, -0.7, z, c, 1.2, 0.8, 1.2, x);
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    k.addCyl(g, 0.02, 0.1, 0.28, 5, 0, 0, 0, '#f0b44a', { rz: Math.PI / 2 });
    k.root.add(g);
    k.ticks.push(({ t }) => { const a = t * 0.4 + i * 1.25; g.position.set(Math.cos(a) * 3.4, 0.6 + Math.sin(t + i) * 0.3, Math.sin(a) * 3.4); g.rotation.y = -a + Math.PI / 2; });
  }

}

export function UnderwaterBiodome({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: UnderwaterBiodomeProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#dbe7ec' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly UnderwaterBiodome diorama" />;
}

export default UnderwaterBiodome;
