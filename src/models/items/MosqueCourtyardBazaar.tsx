import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface MosqueCourtyardBazaarProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.3, boatCount: 2, palms: 3 });
  S.addMughalBuilding(k, { x: -0.6, z: -2.9, w: 3.6, h: 1.9, d: 2.0, wall: '#e6e0d5', dome: '#e6e0d5', domes: 3, chhatris: false });
  k.addCyl(k.root, 0.14, 0.18, 3.4, 8, 2.1, 1.8, -2.6, "#e6e0d5");
  S.addOnionDome(k, k.root, 2.1, 3.5, -2.6, 0.26, "#e6e0d5");
  k.addCyl(k.root, 0.14, 0.18, 3.4, 8, -3.2, 1.8, -2.6, "#e6e0d5");
  S.addOnionDome(k, k.root, -3.2, 3.5, -2.6, 0.26, "#e6e0d5");
  S.addCharbagh(k, -0.6, 0.1, 1.5, "#7fa854", "#d4b896");
  F.addMarketStall(k, 3.4, 0.08, 0.8, "#d65a40", -0.2);
  F.addMarketStall(k, -3.8, 0.08, 0.6, "#e0a63c", 0.25);
  S.addCrowd(k, 12, -0.5, 1.9);
}

export function MosqueCourtyardBazaar({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MosqueCourtyardBazaarProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MosqueCourtyardBazaar diorama" />;
}

export default MosqueCourtyardBazaar;
