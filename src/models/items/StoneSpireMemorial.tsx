import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface StoneSpireMemorialProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 1.8, boatCount: 1, palms: 3 });
  k.addBox(k.root, 4.4, 0.22, 3.4, 0, 0.2, -2.2, "#c4b9a8");
  for (let i = 0; i < 8; i++) {
    const r = 1.4 * (1 - i * 0.11);
    k.addCyl(k.root, r * 0.88, r, 0.5, 8, 0, 0.42 + i * 0.48, -2.2, i % 2 ? "#8a8b88" : "#a4a39d");
  }
  k.addCyl(k.root, 0.02, 0.12, 0.55, 6, 0, 4.4, -2.2, "#d4a950");
  k.addBox(k.root, 1.0, 0.02, 3.1, 0, 0.1, 0.6, "#42b0be", { cast: false });
  for (const s of [-1, 1]) k.addBox(k.root, 0.2, 0.12, 3.2, s * 0.58, 0.12, 0.6, "#c8bca8", { cast: false });
  S.addCrowd(k, 12, -0.5, 1.6);
}

export function StoneSpireMemorial({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: StoneSpireMemorialProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly StoneSpireMemorial diorama" />;
}

export default StoneSpireMemorial;
