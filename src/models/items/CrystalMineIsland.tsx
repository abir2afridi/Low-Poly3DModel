import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface CrystalMineIslandProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#6e7366', soil: '#6c5b50', rock: '#57504e', deep: '#3f3a3d', waterfalls: [[-2.6, 5.6, 0.75, 2.3], [2.1, 5.6, 0.75, 2.3]], crystals: true });
  // central crystal cave + glowing clusters
  k.addCyl(k.root, 2.6, 3.2, 1.45, 8, 0, 0.72, -1.8, '#5d5755', { rough: 0.94 });
  k.addCyl(k.root, 0.95, 0.95, 0.5, 8, 0, 0.6, 0.95, '#26232a', { rx: Math.PI / 2 });
  k.addGlow(0, 0.65, 1.15, 1.5, 0.45, '#69dcf0');
  for (const [x, y, z, h, c] of [
    [0, 0.3, 1.1, 1.5, '#52d8ea'], [-0.6, 0.3, 1.3, 1.0, '#b464f0'], [0.6, 0.3, 1.3, 0.9, '#b464f0'],
    [-3.8, 0.06, -1.8, 1.2, '#b464f0'], [3.7, 0.06, -1.5, 1.1, '#52d8ea'], [-2.5, 0.06, 2.8, 1.0, '#52d8ea'],
    [2.5, 0.06, 2.5, 1.15, '#b464f0'], [0.2, 0.06, 3.6, 0.9, '#f0b04a'], [-4.2, 0.06, 2.0, 0.8, '#b464f0'],
  ] as Array<[number,number,number,number,string]>) F.addCrystal(k, x, y, z, h, c);
  // mine processing shed + smokestack
  addGableHouse(k, 0.6, 1.45, -2.5, 1.9, 1.15, 1.4, '#8a725c', '#5e5148', 0.15);
  k.addCyl(k.root, 0.18, 0.22, 1.1, 7, 1.2, 2.55, -2.9, '#5a514c');
  F.addCloud(k, 1.2, 3.25, -2.9, 0.4);
  // minecart railway loop + animated cart
  const rail: THREE.Vector3[] = [];
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; rail.push(new THREE.Vector3(-2.0 + Math.cos(a) * 3.3, 0.14, 0.4 + Math.sin(a) * 2.4)); }
  for (let i = 0; i < rail.length; i++) { const p = rail[i], q = rail[(i + 1) % rail.length]; k.addRod(k.root, p.x, p.y, p.z, q.x, q.y, q.z, 0.03, '#5c544e', false); }
  const cart = new THREE.Group(); k.root.add(cart);
  k.addBox(cart, 0.42, 0.3, 0.6, 0, 0.3, 0, '#7a5a44');
  k.addBox(cart, 0.36, 0.12, 0.5, 0, 0.46, 0, '#a866f0', { emissive: 0.3, cast: false });
  k.ticks.push(({ t }) => {
    const u = (t * 0.06) % 1;
    const i = Math.floor(u * rail.length) % rail.length;
    const p = rail[i], q = rail[(i + 1) % rail.length];
    cart.position.set(p.x, p.y, p.z); cart.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
  });
  // mine entrance timbers, ladders, tents, waterwheel
  for (const sx of [-0.85, 0.85]) k.addBox(k.root, 0.16, 1.4, 0.16, sx, 0.7, 1.05, '#6b4c34');
  k.addBox(k.root, 1.9, 0.16, 0.16, 0, 1.45, 1.05, '#6b4c34');
  for (const [x, z] of [[-3.2, 0.7], [2.8, 0.7]] as Array<[number, number]>) {
    for (const sx of [-0.12, 0.12]) k.addRod(k.root, x + sx, 0.06, z, x + sx, 1.45, z, 0.03, '#8a5f37');
    for (let i = 0; i < 5; i++) k.addBox(k.root, 0.3, 0.04, 0.05, x, 0.2 + i * 0.28, z, '#a57442', { cast: false });
  }
  for (const [x, z] of [[3.3, 2.6], [4.1, 2.0]] as Array<[number, number]>) {
    const t = new THREE.Group(); t.position.set(x, 0.06, z); k.root.add(t);
    const p: number[] = []; const c: number[] = [];
    k.pushTri(p, c, [-0.6, 0, -0.45], [0.6, 0, -0.45], [0, 0.75, -0.45], new THREE.Color('#e4dcc8'));
    k.pushQuadUp(p, c, [-0.6, 0, -0.45], [0, 0.75, -0.45], [0, 0.75, 0.45], [-0.6, 0, 0.45], new THREE.Color('#eee6d2'));
    k.pushQuadUp(p, c, [0, 0.75, -0.45], [0.6, 0, -0.45], [0.6, 0, 0.45], [0, 0.75, 0.45], new THREE.Color('#dfd3ba'));
    t.add(new THREE.Mesh(k.finishGeo(p, c), k.vcMatDS));
  }
  const wheel = new THREE.Group(); wheel.position.set(-2.5, 0.5, 3.0); wheel.rotation.y = 0.5; k.root.add(wheel);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(wheel, 0.5, 0.06, 0.1, 0, Math.cos(a) * 0.55, Math.sin(a) * 0.55, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 5, 10), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.65; });
  F.addCampfire(k, 1.3, 0.06, 2.6, 0.7);
  for (const [x, z] of [[2.5, 3.5], [-3.5, 3.5]] as Array<[number, number]>) F.addBarrelCrate(k, x, 0.06, z, true);

}

export function CrystalMineIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CrystalMineIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#d5d2dd' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CrystalMineIsland diorama" />;
}

export default CrystalMineIsland;
