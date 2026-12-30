import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface PirateSkullIslandProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#c9a272', soil: '#9c7a56', rock: '#7d7569', deep: '#5e574e', waterfalls: [[-2.4, 5.6, 0.85, 2.2], [3.0, 5.6, 0.85, 2.2]] });
  // skull-shaped rock mountain with glowing treasure cave
  const skullRock = new THREE.Group();
  skullRock.position.set(0.2, 2.2, -2.4);
  k.root.add(skullRock);
  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 1), k.mat('#d6ccb8', 0.93));
  cranium.scale.set(1.1, 1.05, 0.92);
  cranium.castShadow = true;
  skullRock.add(cranium);
  for (const sx of [-0.75, 0.75]) k.addCyl(skullRock, 0.46, 0.46, 0.35, 8, sx, -0.05, 1.7, '#2e2925', { rx: Math.PI / 2 });
  k.addCyl(skullRock, 0.22, 0.3, 0.25, 3, 0, -0.85, 1.75, '#2e2925', { rx: Math.PI / 2, rz: Math.PI });
  k.addBox(skullRock, 1.6, 0.75, 1.1, 0, -1.55, 0.5, '#cfc4ae');
  for (let i = -2; i <= 2; i++) k.addBox(skullRock, 0.2, 0.34, 0.2, i * 0.3, -1.8, 1.02, '#ebe1ce');
  k.addCyl(skullRock, 0.035, 0.04, 0.9, 5, 0.2, 2.3, 0, '#4a3526');
  k.addBox(skullRock, 0.6, 0.32, 0.03, 0.5, 2.5, 0, '#2c2b30', { cast: false });
  // treasure cave opening below the skull
  k.addCyl(k.root, 0.85, 0.85, 0.4, 8, 0.2, 0.5, -0.65, '#3d2c1e', { rx: Math.PI / 2 });
  k.addGlow(0.2, 0.55, -0.35, 1.3, 0.45, '#ffb838');
  k.addBox(k.root, 0.9, 0.15, 0.45, 0.2, 0.2, -0.3, '#e8b53e', { cast: false });
  // pirate ship in front lagoon
  F.addPool(k, -0.4, 0.05, 1.3, 3.8, 3.0, '#45b9c4', '#b99e72');
  const ship = new THREE.Group();
  ship.position.set(-1.6, 0.15, 1.2);
  ship.rotation.y = -0.3;
  k.root.add(ship);
  k.addBox(ship, 0.85, 0.35, 2.1, 0, 0.05, 0, '#8a5a34');
  k.addBox(ship, 0.78, 0.1, 1.95, 0, 0.24, 0, '#a57442');
  k.addBox(ship, 0.6, 0.4, 0.55, 0, 0.45, -0.75, '#7c5230');
  for (const [mz, mh] of [[-0.4, 2.2], [0.6, 1.7]] as Array<[number, number]>) {
    k.addCyl(ship, 0.04, 0.05, mh, 6, 0, mh / 2 + 0.25, mz, '#6b4729');
    const p: number[] = []; const c: number[] = [];
    k.pushQuadUp(p, c, [-0.75, mh + 0.05, mz], [0.75, mh + 0.05, mz], [0.65, 0.6, mz + 0.2], [-0.65, 0.6, mz + 0.2], new THREE.Color('#f1e6d0'));
    ship.add(new THREE.Mesh(k.finishGeo(p, c), k.vcMatDS));
  }
  k.addBox(ship, 0.5, 0.28, 0.03, 0.25, 2.65, -0.4, '#2c2b30', { cast: false });
  k.ticks.push(({ t }) => { ship.position.y = 0.15 + Math.sin(t * 1.4) * 0.04; ship.rotation.z = Math.sin(t * 1.1) * 0.03; });
  F.addBoat(k, 1.85, 0.12, 2.6, 0.5, '#a57442', 0.9);
  // cliff huts + rope bridges + watchtower
  addGableHouse(k, -3.7, 1.65, -2.3, 1.2, 0.95, 1.0, '#a97748', '#c99754', 0.25);
  addGableHouse(k, 3.6, 1.45, -1.4, 1.3, 0.95, 1.05, '#a97748', '#c99754', -0.3);
  addGableHouse(k, 3.9, 0.1, 1.5, 1.1, 0.85, 0.95, '#9c6b3f', '#b9894c', 0.3);
  F.addRopeBridge(k, -3.1, 1.7, -2.3, -1.2, 2.0, -2.1, 0.65);
  F.addRopeBridge(k, 1.4, 2.0, -2.1, 3.0, 1.5, -1.4, 0.65);
  const tw = new THREE.Group(); tw.position.set(0.2, 3.9, -2.4); k.root.add(tw);
  k.addBox(tw, 1.2, 0.12, 1.2, 0, 0, 0, '#8a5f37');
  k.addBox(tw, 1.25, 0.55, 1.25, 0, 0.35, 0, '#9c6b3f');
  k.addCyl(tw, 0.03, 0.03, 0.75, 5, 0, 1.0, 0, '#4a3526');
  k.addBox(tw, 0.5, 0.28, 0.03, 0.25, 1.2, 0, '#2c2b30', { cast: false });
  F.addCampfire(k, 0.2, 4.5, -2.4, 0.65);
  F.addPool(k, 1.4, 0.05, 2.4, 1.15, 0.65, '#b99e72', '#a57442');
  for (let i = 0; i < 8; i++) k.addBox(k.root, 0.2, 0.06, 0.95, 0.1 + i * 0.22, 0.2, 1.8, i % 2 ? '#b5834e' : '#a57442');
  for (const [x, z, s, lean] of [[-4.6, -0.5, 0.8, 0.1], [-3.3, -3.9, 0.75, -0.08], [2.7, -3.7, 0.8, 0.08], [4.5, 0.0, 0.75, -0.1]] as Array<[number, number, number, number]>) addPalm(k, x, 0.06, z, s, lean);

}

export function PirateSkullIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: PirateSkullIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6e3de' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly PirateSkullIsland diorama" />;
}

export default PirateSkullIsland;
