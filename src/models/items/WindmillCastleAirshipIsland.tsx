import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface WindmillCastleAirshipIslandProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp, addGiantTree, addWaterwheel } = L;
F.addRoundBase(k, { top: '#80a856', soil: '#9e7c58', waterfalls: [[-3.2, 3.8, 0.55, 2.2], [3.0, 4.0, 0.45, 2.0]] });
  k.addCyl(k.root, 1.5, 1.9, 1.1, 8, 1.2, 0.6, -1.8, '#9c9385', { rough: 0.94 });
  k.addBox(k.root, 2.0, 1.8, 1.8, 1.2, 1.8, -1.8, '#c8c1b2');
  for (const [x, z, h] of [[0.3, -2.6, 3.1], [2.1, -2.6, 3.3], [0.3, -1.0, 2.8], [2.1, -1.0, 3.0]] as Array<[number, number, number]>) {
    k.addCyl(k.root, 0.34, 0.4, h, 8, x, h / 2 + 0.3, z, '#c8c1b2');
    k.addCyl(k.root, 0.02, 0.48, 0.72, 8, x, h + 0.65, z, '#3f6f8c');
  }
  F.addWindmill(k, -2.6, 0.08, -1.8, 2.3, '#efe6d0', '#a07a55', 0.3);
  addGableHouse(k, -1.2, 0.08, 1.6, 1.2, 0.75, 1.0, '#d8c6a6', '#7b5a42', -0.2);
  // small airship
  const ship = new THREE.Group(); ship.position.set(-1.2, 4.4, -0.6); k.root.add(ship);
  const hull = k.addCyl(ship, 0.42, 0.42, 1.9, 10, 0, 0, 0, '#d9c39b', { rz: Math.PI / 2 });
  k.addBox(ship, 0.55, 0.25, 0.45, 0, -0.42, 0, '#8c623e');
  k.addCyl(ship, 0.02, 0.3, 0.2, 6, 1.05, 0, 0, '#b54a36', { rz: Math.PI / 2 });
  k.ticks.push(({ t }) => { ship.position.y = 4.4 + Math.sin(t * 0.9) * 0.14; hull.position.y = Math.sin(t * 0.7) * 0.03; });
  for (const [x, z] of [[-4.0, 1.2], [4.0, 1.4], [-3.4, -3.4]]) addPine(k, x, 0.08, z, 0.75);
}

export function WindmillCastleAirshipIsland({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: WindmillCastleAirshipIslandProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly WindmillCastleAirshipIsland diorama" />;
}

export default WindmillCastleAirshipIsland;
