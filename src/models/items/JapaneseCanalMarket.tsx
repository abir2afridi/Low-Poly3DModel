import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';

export interface JapaneseCanalMarketProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;

  addWaterSlab(k, { water: '#2f9aa8', waterDeep: '#51c1cb', soil: '#9b7d5c' });
  // two stone quays flanking diagonal canal
  k.addBox(k.root, 5.0, 0.42, 2.6, -3.0, 0.24, -2.7, '#8f8a7e', { ry: -0.32 });
  k.addBox(k.root, 4.8, 0.42, 2.6, 3.0, 0.24, 2.7, '#8f8a7e', { ry: -0.32 });
  k.addBox(k.root, 4.4, 0.06, 2.2, -3.0, 0.48, -2.7, '#b6a684', { ry: -0.32, cast: false });
  k.addBox(k.root, 4.2, 0.06, 2.2, 3.0, 0.48, 2.7, '#b6a684', { ry: -0.32, cast: false });
  // merchant houses (white walls, lattice, dark tiled roofs)
  const house = (x: number, y: number, z: number, s: number, ry: number) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); k.root.add(g);
    k.addBox(g, 1.25, 0.95, 1.1, 0, 0.48, 0, '#ece9e0');
    k.addCyl(g, 0.03, 0.96, 0.42, 4, 0, 1.16, 0, '#3e4346', { ry: Math.PI / 4 });
    k.addBox(g, 1.35, 0.08, 0.42, 0, 0.96, 0.42, '#3e4346', { cast: false });
    k.addBox(g, 0.85, 0.55, 0.04, 0, 0.36, 0.57, '#8a6a4c', { cast: false });
    k.addBox(g, 0.28, 0.42, 0.05, 0.35, 0.42, 0.58, k.glassMat, { cast: false });
  };
  for (const [x, z, s] of [[-4.3, -3.8, 0.95], [-3.0, -3.5, 1.05], [-1.7, -3.1, 0.9], [-3.8, -1.9, 0.85], [-2.5, -1.6, 0.9]] as Array<[number, number, number]>) house(x, 0.5, z, s, -0.32);
  for (const [x, z, s] of [[2.2, 1.7, 0.95], [3.5, 2.0, 1.0], [4.6, 2.4, 0.85], [2.9, 3.6, 0.9]] as Array<[number, number, number]>) house(x, 0.5, z, s, Math.PI - 0.32);
  // two arched stone bridges
  addArchBridge(k, -2.5, 0.5, -0.5, -0.8, 0.5, 1.2, 0.65, '#c9c2b4', 0.42);
  addArchBridge(k, 1.2, 0.5, -2.0, 3.0, 0.5, -0.2, 0.65, '#c9c2b4', 0.38);
  // cargo boats + willows + lanterns
  F.addBoat(k, -0.5, 0.1, 0.4, -0.6, '#9c6c40', 1.05);
  F.addBoat(k, 1.0, 0.1, 2.6, -0.5, '#a57442', 0.95);
  F.addBoat(k, -2.6, 0.1, 3.4, -0.35, '#a57442', 0.85);
  for (const [x, z] of [[-4.6, -0.2], [-1.2, -1.7], [4.4, 0.6], [1.6, 4.4]]) addTree(k, x, 0.5, z, 'willow', 0.8);
  for (const [x, z] of [[-3.1, -1.4], [-1.6, -2.0], [3.2, 1.2], [4.3, 1.6]]) F.addLantern(k, k.root, x, 0.52, z, 0.7);
  F.addMarketStall(k, 3.9, 0.52, 0.2, '#d64a38', -0.3);
}

export function JapaneseCanalMarket({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: JapaneseCanalMarketProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#ece5d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly JapaneseCanalMarket diorama" />;
}

export default JapaneseCanalMarket;
