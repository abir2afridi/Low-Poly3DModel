import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface TempleVillageFairProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 3, palms: 2 });
  S.addShikharaTemple(k, -0.2, 0.08, -2.6, 1.05, "#b86b4a");
  F.addMarketStall(k, -3.6, 0.08, 0.4, "#d64a38", 0.2);
  F.addMarketStall(k, 3.4, 0.08, 0.5, "#e0a63c", -0.2);
  k.addCyl(k.root, 0.08, 0.1, 1.15, 6, 3.9, 0.65, -2.6, "#a57442");
  const wheel = k.addCyl(k.root, 0.9, 0.9, 0.08, 12, 3.9, 1.35, -2.6, "#d65a40", { rx: Math.PI / 2 });
  k.ticks.push(({ t }) => { wheel.rotation.z = t * 0.5; });
  S.addCrowd(k, 16, -0.5, 1.8);
}

export function TempleVillageFair({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: TempleVillageFairProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly TempleVillageFair diorama" />;
}

export default TempleVillageFair;
