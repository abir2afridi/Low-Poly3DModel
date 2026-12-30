import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SakuraPagodaGardenProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#7fa952', soil: '#947452', rock: '#77746e', waterfalls: [[-2.6, 5.6, 0.75, 2.3], [2.7, 5.6, 0.75, 2.3]], crystals: false });
  // shrine plateau + pagoda + torii
  k.addCyl(k.root, 2.6, 3.0, 1.25, 8, -0.3, 0.62, -2.35, '#86877e', { rough: 0.94 });
  k.addCyl(k.root, 2.3, 2.5, 0.2, 8, -0.3, 1.32, -2.35, '#7da652');
  const pagoda = new THREE.Group();
  pagoda.position.set(-0.3, 1.42, -2.35);
  k.root.add(pagoda);
  for (let tier = 0; tier < 3; tier++) {
    const w = 1.6 - tier * 0.32;
    const y = tier * 0.85;
    k.addBox(pagoda, w, 0.72, w, 0, y + 0.36, 0, '#cf4838');
    k.addCyl(pagoda, 0.05, w * 0.82, 0.45, 4, 0, y + 0.95, 0, '#3c4147', { ry: Math.PI / 4 });
    k.addBox(pagoda, w + 0.15, 0.05, w + 0.15, 0, y + 0.95, 0, '#52575e');
  }
  k.addCyl(pagoda, 0.03, 0.03, 0.5, 5, 0, 3.2, 0, '#c9a24a');
  F.addStairRun(k, -0.3, 0.08, 0.1, -0.3, 1.4, -1.3, 10, 1.0, '#b7b8ae');
  // red torii + red arched bridge
  for (const [x, y, z, s] of [[-2.35, 1.35, -1.2, 0.7], [2.2, 0.08, 2.1, 0.55]] as Array<[number, number, number, number]>) {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.scale.setScalar(s); k.root.add(g);
    for (const sx of [-0.8, 0.8]) k.addCyl(g, 0.08, 0.1, 1.6, 7, sx, 0.8, 0, '#d64032');
    k.addBox(g, 2.2, 0.13, 0.16, 0, 1.62, 0, '#d64032');
    k.addBox(g, 2.4, 0.13, 0.2, 0, 1.86, 0, '#b83228');
  }
  // koi pond with red wooden arch bridge
  F.addPool(k, 0.1, 0.06, 2.2, 2.1, 1.45, '#4fb9c4', '#9ca69a');
  for (const [x, z, c] of [[0.7, 2.1, '#f08a3c'], [-0.5, 2.6, '#f2eee4'], [1.0, 2.7, '#ee8640']] as Array<[number, number, string]>) {
    k.addCyl(k.root, 0.1, 0.12, 0.25, 6, x, 0.12, z, c, { ry: 0.5 });
  }
  const bridge = new THREE.Group();
  bridge.position.set(0.1, 0.15, 1.7);
  k.root.add(bridge);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    k.addBox(bridge, 0.25, 0.06, 0.85, -1.0 + t * 2.0, Math.sin(t * Math.PI) * 0.5, 0, '#d64032');
  }
  for (const sz of [-0.4, 0.4]) {
    for (let i = 0; i < 5; i++) { const t = i / 4; k.addBox(bridge, 0.05, 0.36, 0.05, -0.95 + t * 1.9, Math.sin(t * Math.PI) * 0.5 + 0.2, sz, '#b83228'); }
  }
  // tea house right
  addGableHouse(k, 2.75, 0.2, 0.55, 1.6, 1.05, 1.35, '#e4d5b6', '#3d434b', -0.3);
  k.addBox(k.root, 1.7, 0.06, 0.9, 2.8, 0.9, 1.4, '#d65a40', { rx: 0.25 });
  // sakura trees
  const sakura = (x: number, y: number, z: number, s: number, seed: number) => {
    k.addRod(k.root, x, y, z, x + 0.1, y + 1.1 * s, z, 0.09 * s, '#5a4036');
    const pinks = ['#f3b3c6', '#f7c6d5', '#e99bb4'];
    for (const [px, py, pz, r] of [[0, 1.6, 0, 0.62], [-0.55, 1.45, 0.2, 0.45], [0.55, 1.45, -0.15, 0.48]] as Array<[number, number, number, number]>) {
      addPuff(k, x + px * s, y + py * s, z + pz * s, r * s, pinks[seed % 3], seed + px, 0.8);
    }
  };
  sakura(-3.9, 0.08, -0.8, 1.05, 1); sakura(2.0, 1.35, -2.8, 0.85, 2); sakura(4.1, 0.08, -1.6, 0.9, 3);
  sakura(-2.8, 0.08, 2.3, 0.8, 4); sakura(3.6, 0.08, 3.2, 0.75, 5);
  // stone lanterns & bamboo
  for (const [x, z] of [[-1.5, 0.9], [1.2, 0.7], [3.2, 2.4]] as Array<[number, number]>) {
    k.addCyl(k.root, 0.07, 0.1, 0.42, 6, x, 0.25, z, '#9ea49c');
    k.addBox(k.root, 0.2, 0.18, 0.2, x, 0.54, z, k.glassMat);
    k.addCyl(k.root, 0.04, 0.22, 0.2, 4, x, 0.72, z, '#8f958d', { ry: Math.PI / 4 });
  }
  for (const [x, z, h] of [[4.6, 0.3, 1.7], [4.9, -0.2, 1.9], [4.5, 0.8, 1.5]] as Array<[number, number, number]>) k.addCyl(k.root, 0.045, 0.055, h, 5, x, h / 2, z, '#6ea24c');
  // drifting petals
  const petals = new THREE.Points((() => {
    const arr = new Float32Array(80 * 3);
    for (let i = 0; i < 80; i++) { arr[i * 3] = (hash2D(i, 1) - 0.5) * 11; arr[i * 3 + 1] = hash2D(i, 2) * 5; arr[i * 3 + 2] = (hash2D(i, 3) - 0.5) * 11; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3)); return g;
  })(), new THREE.PointsMaterial({ color: '#f7c2d2', size: 0.1, transparent: true, opacity: 0.85 }));
  k.root.add(petals);
  k.ticks.push(({ t }) => {
    const a = petals.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) { let y = a.getY(i) - 0.004; if (y < 0.1) y = 4.8; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * 0.003); }
    a.needsUpdate = true;
  });

}

export function SakuraPagodaGarden({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SakuraPagodaGardenProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#eee9f0' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SakuraPagodaGarden diorama" />;
}

export default SakuraPagodaGarden;
