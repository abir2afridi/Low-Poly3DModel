import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface VolcanoGeothermalLabProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#5c5a52', soil: '#4f4540', rock: '#3e3a39', deep: '#2c2b2d', waterfalls: [[3.8, 5.5, 0.75, 2.2]] });
  // smoking volcano with lava flows
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.3, 3.9, 8), k.mat('#4a4242', 0.94));
  cone.position.set(0.35, 1.95, -2.4);
  cone.castShadow = true;
  k.root.add(cone);
  k.addCyl(k.root, 0.55, 0.55, 0.1, 8, 0.35, 3.85, -2.4, '#ff741e', { emissive: 0.9 });
  k.addGlow(0.35, 3.95, -2.4, 1.5, 0.5, '#ff6a20');
  for (let i = 0; i < 7; i++) k.addRock(k.root, 0.14 + i * 0.02, 0.35 + Math.sin(i * 1.5) * (0.3 + i * 0.2), 3.7 - i * 0.48, -2.4 + Math.cos(i * 1.5) * (0.3 + i * 0.2), '#ff5c16', 1, 0.6, 1, i);
  for (const [x, z, w] of [[-0.4, -0.9, 0.4], [0.6, -0.6, 0.35], [1.25, 0.2, 0.3]] as Array<[number, number, number]>) {
    k.addBox(k.root, w, 0.05, 1.5, x, 0.1, z, '#ff6a18', { ry: -0.4, emissive: 0.8, cast: false });
  }
  // lava cascades off front edge
  for (const [x, z, w] of [[-2.8, 5.6, 0.55], [1.0, 5.6, 0.45]] as Array<[number, number, number]>) {
    const p: number[] = []; const c: number[] = [];
    for (let i = 0; i < 7; i++) {
      const ya = 0.05 - i * 0.28, yb = ya - 0.28;
      k.pushQuadUp(p, c, [x - w / 2, ya, z], [x + w / 2, ya, z], [x + w / 2, yb, z + 0.1], [x - w / 2, yb, z + 0.1], new THREE.Color('#ff6a18'));
    }
    k.root.add(new THREE.Mesh(k.finishGeo(p, c), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ff4a0c', emissiveIntensity: 0.8, side: THREE.DoubleSide })));
  }
  // observatory dome + industrial lab building
  k.addCyl(k.root, 0.85, 0.95, 0.5, 10, 2.65, 2.7, -2.15, '#8c8d8c');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.88, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#d5d8d8', 0.7));
  dome.position.set(2.65, 2.95, -2.15); dome.castShadow = true; k.root.add(dome);
  k.addCyl(k.root, 0.25, 0.3, 0.75, 8, 2.65, 3.35, -1.55, '#4a4e54', { rx: 0.6 });
  addGableHouse(k, -2.75, 1.1, -1.6, 2.4, 1.5, 1.6, '#7d7468', '#5b524a', 0.2);
  addGableHouse(k, -3.2, 0.08, 0.4, 1.4, 1.0, 1.2, '#8d8376', '#5e544c', 0.3);
  F.addStairRun(k, -1.4, 0.1, 0.1, -2.0, 1.1, -1.0, 8, 0.85, '#8a7e70');
  // cable car over lava
  k.addBox(k.root, 0.1, 1.1, 0.1, -3.9, 2.7, -2.6, '#5b6066');
  k.addRod(k.root, -3.9, 3.2, -2.6, 0.3, 3.8, -2.4, 0.018, '#3f454b', false);
  const cars: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.38, 0.34, 0.34, 0, -0.4, 0, '#d8a646');
    k.root.add(g); cars.push(g);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < cars.length; i++) { const u = (t * 0.06 + i / 2) % 1; cars[i].position.set(-3.9 + 4.2 * u, 3.2 + 0.6 * u, -2.6 + 0.2 * u); }
  });
  // geothermal terraced pools + machinery
  for (const [x, z, r] of [[2.3, 1.4, 1.25], [3.0, 2.7, 0.95]] as Array<[number, number, number]>) {
    F.addPool(k, x, 0.08, z, r, r * 0.75, '#6ec7cc', '#8e8980');
    F.addCloud(k, x, 0.7, z, r * 0.45);
  }
  const gear = new THREE.Group();
  gear.position.set(-0.2, 0.45, 2.6);
  gear.rotation.y = 0.4;
  k.root.add(gear);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.addBox(gear, 0.7, 0.06, 0.1, 0, Math.cos(a) * 0.65, Math.sin(a) * 0.65, '#6b6258', { rz: -a }); }
  gear.add(new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.05, 5, 12), k.mat('#8a8074')));
  k.ticks.push(({ t }) => { gear.rotation.x = t * 0.7; });
  for (const [x, z, s] of [[-4.6, -3.2, 0.8], [4.6, -3.4, 0.85], [4.8, -0.3, 0.75], [4.5, 3.2, 0.7]] as Array<[number, number, number]>) addPine(k, x, 0.05, z, s, false, 0);
  F.addBarrelCrate(k, -1.3, 0.06, 2.9, true);
  F.addBarrelCrate(k, 0.6, 0.06, 3.4);

}

export function VolcanoGeothermalLab({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: VolcanoGeothermalLabProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#d9d4d2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly VolcanoGeothermalLab diorama" />;
}

export default VolcanoGeothermalLab;
