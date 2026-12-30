import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SkullPirateCoveProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#cfa87c', soil: '#a88258', rock: '#7f756a', waterfalls: [[-2.2, 5.6, 0.8, 2.2], [2.6, 5.6, 0.8, 2.2]] });
  F.addPool(k, 0, 0.05, 1.5, 4.4, 3.0, '#48b9c4', '#b99e72');
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 1), k.mat('#d9ceba', 0.92));
  skull.position.set(-2.3, 2.6, -2.7); skull.scale.set(1.1, 1.05, 0.9); skull.castShadow = true; k.root.add(skull);
  for (const sx of [-0.72, 0.72]) k.addCyl(k.root, 0.44, 0.44, 0.35, 8, -2.3 + sx, 2.5, -1.05, '#2e2925', { rx: Math.PI / 2 });
  k.addCyl(k.root, 0.2, 0.28, 0.25, 3, -2.3, 1.75, -1.05, '#2e2925', { rx: Math.PI / 2, rz: Math.PI });
  k.addBox(k.root, 1.5, 0.7, 1.1, -2.3, 1.1, -2.1, '#cfc4ae');
  k.addCyl(k.root, 0.03, 0.03, 0.85, 5, -2.3, 4.8, -2.7, '#4a3526');
  k.addBox(k.root, 0.55, 0.3, 0.03, -2.02, 5.0, -2.7, '#2c2b30', { cast: false });
  F.addRopeBridge(k, -0.7, 2.5, -2.4, 1.4, 2.1, -2.3, 0.65);
  const ship = new THREE.Group(); ship.position.set(1.4, 0.15, 1.3); ship.rotation.y = 0.35; k.root.add(ship);
  k.addBox(ship, 0.8, 0.34, 1.9, 0, 0.05, 0, '#8a5a34');
  k.addBox(ship, 0.74, 0.1, 1.75, 0, 0.24, 0, '#a57442');
  k.addCyl(ship, 0.04, 0.05, 2.0, 6, 0, 1.1, -0.3, '#6b4729');
  const sail: number[] = []; const sc: number[] = [];
  k.pushQuadUp(sail, sc, [-0.7, 1.95, -0.3], [0.7, 1.95, -0.3], [0.6, 0.55, -0.1], [-0.6, 0.55, -0.1], new THREE.Color('#f1e6d0'));
  ship.add(new THREE.Mesh(k.finishGeo(sail, sc), k.vcMatDS));
  k.addBox(ship, 0.45, 0.25, 0.03, 0.22, 2.25, -0.3, '#2c2b30', { cast: false });
  k.ticks.push(({ t }) => { ship.position.y = 0.15 + Math.sin(t * 1.4) * 0.04; });
  addGableHouse(k, 3.7, 0.1, -1.2, 1.3, 1.0, 1.1, '#a97748', '#c99754', -0.3);
  F.addCampfire(k, 3.3, 0.06, 2.2, 0.8);
  F.addPool(k, -3.4, 0.05, 2.6, 1.1, 0.7, '#e8b53e', '#8a5a34');
  for (const [x, z, s] of [[-4.7, -0.4, 0.85], [-3.8, 3.9, 0.8], [4.4, -3.5, 0.8], [4.6, 0.8, 0.8]] as Array<[number,number,number]>) addPalm(k, x, 0.06, z, s, 0.08);

}

export function SkullPirateCove({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SkullPirateCoveProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e7e2d9' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SkullPirateCove diorama" />;
}

export default SkullPirateCove;
