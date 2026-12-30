import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface CanyonOasisFortressProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#e0b582', soil: '#c98f5c', rock: '#a86b45', deep: '#7d4f36', waterfalls: [[2.5, 5.6, 0.85, 2.3]] });
  // layered canyon walls & central fortress
  for (const [x, z, r, h] of [[-3.5, -3.2, 1.45, 2.0], [2.9, -3.4, 1.55, 2.3], [4.4, -1.5, 1.1, 1.4], [-4.6, -0.4, 1.1, 1.3]] as Array<[number, number, number, number]>) {
    k.addCyl(k.root, r * 0.85, r, h, 7, x, h / 2, z, '#c88457', { rough: 0.95 });
    k.addCyl(k.root, r * 0.9, r * 0.94, 0.2, 7, x, h, z, '#dfab78');
  }
  k.addBox(k.root, 3.3, 2.4, 2.3, 0.25, 1.2, -2.2, '#d8a674');
  k.addCyl(k.root, 0.9, 1.0, 1.2, 8, 1.15, 2.95, -2.3, '#dfb684');
  k.addCyl(k.root, 0.95, 0.95, 0.18, 8, 1.15, 3.6, -2.3, '#c7935f');
  for (const sx of [-1.3, 1.3]) {
    k.addBox(k.root, 0.5, 2.9, 0.5, 0.25 + sx, 1.45, -1.4, '#cfa06c');
    k.addBox(k.root, 0.62, 0.18, 0.62, 0.25 + sx, 2.96, -1.4, '#b58250');
  }
  k.addBox(k.root, 0.7, 1.25, 0.1, 0.25, 0.62, -1.02, '#6b452e');
  k.addBox(k.root, 0.16, 0.6, 0.05, 1.3, 2.2, -1.0, '#3f8fb0', { cast: false });
  F.addStairRun(k, 0.25, 0.1, -0.4, 0.25, 2.2, -1.1, 9, 1.1, '#d8a978');
  F.addRopeBridge(k, -3.5, 2.0, -3.2, -1.4, 2.6, -2.2, 0.7);
  // oasis pool + waterwheel + striped tents
  F.addPool(k, -0.2, 0.06, 1.4, 2.3, 1.55, '#45bcc6', '#c99f6a');
  const wheel = new THREE.Group();
  wheel.position.set(-2.2, 0.8, -0.5);
  wheel.rotation.y = 0.55;
  k.root.add(wheel);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.addBox(wheel, 0.65, 0.06, 0.1, 0, Math.cos(a) * 0.78, Math.sin(a) * 0.78, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.05, 5, 12), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.75; });
  // striped market tents
  for (const [x, z, ry, col] of [[-3.2, 1.7, 0.3, '#c95640'], [-1.85, 2.95, -0.2, '#4f7fa0'], [0.2, 3.5, 0.15, '#c95640']] as Array<[number, number, number, string]>) {
    const g = new THREE.Group();
    g.position.set(x, 0.08, z); g.rotation.y = ry; k.root.add(g);
    const p: number[] = [];
    const c: number[] = [];
    for (let s = 0; s < 6; s++) {
      const x0 = -0.65 + s * (1.3 / 6), x1 = -0.65 + (s + 1) * (1.3 / 6);
      k.pushQuadUp(p, c, [x0, 0.75, -0.5], [x1, 0.75, -0.5], [x1, 0.75, 0.5], [x0, 0.75, 0.5], new THREE.Color(s % 2 ? col : '#f0e2c8'));
    }
    g.add(new THREE.Mesh(k.finishGeo(p, c), k.vcMatDS));
    for (const sx of [-0.62, 0.62]) for (const sz of [-0.48, 0.48]) k.addBox(g, 0.05, 0.78, 0.05, sx, 0.39, sz, '#8a5f37');
  }
  F.addCampfire(k, -2.0, 0.08, 2.2, 0.8);
  for (const [x, z, s, lean] of [[-4.2, 0.4, 0.85, 0.08], [-2.8, -0.9, 0.9, -0.06], [1.9, -0.7, 0.9, 0.08], [3.6, 0.4, 0.85, -0.08], [-3.8, 3.4, 0.75, 0.06], [3.4, 2.6, 0.8, -0.08]] as Array<[number, number, number, number]>) addPalm(k, x, 0.06, z, s, lean);
  for (const [x, z] of [[4.2, 1.2], [-4.3, 2.0]] as Array<[number, number]>) {
    k.addCyl(k.root, 0.1, 0.12, 0.7, 6, x, 0.4, z, '#5a9c48');
    k.addBox(k.root, 0.32, 0.1, 0.1, x, 0.55, z, '#5a9c48', { cast: false });
  }
  for (const [x, z] of [[-0.8, 3.9], [1.4, 4.2], [3.9, 3.8]] as Array<[number, number]>) F.addBarrelCrate(k, x, 0.06, z, true);

}

export function CanyonOasisFortress({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CanyonOasisFortressProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe4d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CanyonOasisFortress diorama" />;
}

export default CanyonOasisFortress;
