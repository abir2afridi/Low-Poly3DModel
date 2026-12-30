import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface MushroomFairyVillageProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#7cae54', soil: '#8d6a4c', rock: '#6f645c', deep: '#504744', waterfalls: [[-2.8, 5.6, 0.75, 2.3], [2.7, 5.6, 0.75, 2.3]], crystals: true });
  // giant spotted mushroom houses
  const mushroom = (x: number, y: number, z: number, h: number, r: number, capCol: string, door = true) => {
    const g = new THREE.Group(); g.position.set(x, y, z); k.root.add(g);
    k.addCyl(g, r * 0.42, r * 0.58, h, 9, 0, h / 2, 0, '#efe0c2');
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 11, 6, 0, Math.PI * 2, 0, Math.PI / 2), k.mat(capCol, 0.72));
    cap.position.set(0, h - 0.08, 0); cap.scale.y = 0.62; cap.castShadow = true; g.add(cap);
    for (let i = 0; i < 7; i++) {
      const a = i * 1.9;
      const d = new THREE.Mesh(new THREE.SphereGeometry(r * 0.11, 5, 4), k.mat('#f7f0e2', 0.8));
      d.position.set(Math.cos(a) * r * 0.55, h + r * 0.38, Math.sin(a) * r * 0.55);
      g.add(d);
    }
    if (door) {
      k.addCyl(g, 0.2, 0.2, 0.06, 9, 0, 0.42, r * 0.48, '#7c5230', { rx: Math.PI / 2 });
      const pane = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 8), k.glassMat);
      pane.rotation.x = Math.PI / 2; pane.position.set(r * 0.28, h * 0.62, r * 0.42); g.add(pane);
    }
    return g;
  };
  mushroom(-3.3, 0.06, -1.6, 1.85, 1.35, '#d94438');
  mushroom(-0.75, 1.35, -2.2, 1.75, 1.15, '#3fb6c4');
  mushroom(1.85, 1.55, -1.9, 2.1, 1.35, '#e8a840');
  mushroom(4.15, 0.06, 0.4, 1.55, 0.95, '#a35ac8');
  F.addRopeBridge(k, -2.4, 1.5, -1.6, -1.35, 1.8, -2.1, 0.6);
  F.addRopeBridge(k, -0.1, 1.9, -2.2, 0.9, 2.0, -1.9, 0.6);
  // central pond + waterwheel + little bridges
  F.addPool(k, 0.0, 0.06, 1.65, 2.2, 1.5, '#4dc0cb', '#a5aa98');
  for (const [x, z] of [[-0.7, 1.4], [0.6, 2.0], [1.3, 1.2]] as Array<[number, number]>) k.addCyl(k.root, 0.18, 0.18, 0.03, 7, x, 0.1, z, '#5fa858', { cast: false });
  const wheel = new THREE.Group(); wheel.position.set(0.6, 0.55, -0.1); wheel.rotation.y = 0.6; k.root.add(wheel);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(wheel, 0.6, 0.06, 0.1, 0, Math.cos(a) * 0.6, Math.sin(a) * 0.6, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 5, 11), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.75; });
  for (const [x, z, ry] of [[-1.7, 2.4, 0.3], [1.8, 2.5, -0.3]] as Array<[number,number,number]>) {
    for (let i = 0; i < 5; i++) { const t = i / 4; k.addBox(k.root, 0.24, 0.05, 0.7, x - 0.6 + t * 1.2, 0.12 + Math.sin(t * Math.PI) * 0.25, z, '#a57442', { ry }); }
  }
  // market stalls, small windmill, tiny toadstools, lantern string
  F.addMarketStall(k, 2.85, 0.06, 1.4, '#5d9c54', -0.4);
  F.addMarketStall(k, 2.2, 0.06, 2.8, '#619e58', 0.2);
  F.addWindmill(k, 4.3, 0.06, -2.4, 1.4, '#e8dcb8', '#9c7a55', -0.3);
  for (const [x, z, c] of [[-3.8, 1.4, '#d94438'], [-3.4, 2.6, '#d94438'], [3.8, 2.8, '#a35ac8'], [1.2, 3.7, '#e8a840'], [-1.2, -3.6, '#3fb6c4']] as Array<[number, number, string]>) {
    k.addCyl(k.root, 0.05, 0.07, 0.3, 6, x, 0.18, z, '#efe0c2');
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), k.mat(c, 0.75));
    cap.position.set(x, 0.32, z); cap.scale.y = 0.65; k.root.add(cap);
  }
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    F.addLantern(k, k.root, -3.2 + t * 6.2, 2.2 + Math.sin(t * Math.PI) * 0.25, -0.5 + Math.sin(t * 3) * 0.4, 0.75);
  }
  F.addBoat(k, -0.5, 0.1, 1.6, 0.4, '#a57442', 0.7);

}

export function MushroomFairyVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MushroomFairyVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#d9d5e2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MushroomFairyVillage diorama" />;
}

export default MushroomFairyVillage;
