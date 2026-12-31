import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import * as L from './landmarksKit';
import * as S from './southAsiaKit';

export interface ColonialHaveliPondProps extends DioramaProps {}

function build(k: Kit) {
  const { addLandSlab, addWaterSlab, addIslandPatch, addPagoda, addTorii, addArchBridge, addTower, addCableBridge, addTree, addAnimal, addCactus, addSportsField, addCampusBlock, addLamp } = L;
S.addGhatBase(k, { waterZ: 2.0, boatCount: 1, palms: 2 });
  S.addHaveli(k, -0.5, 0.08, -2.7, 3.2, 1.9, 1.8, "#c46a52", "#e8ded0", 2);
  S.addHaveli(k, 3.4, 0.08, -2.4, 1.6, 1.6, 1.5, "#b55c48", "#e8ded0", 2, -0.2);
  k.addCyl(k.root, 1.55, 1.6, 0.04, 14, 0.2, 0.09, 0.5, "#3faab8");
  k.root.children[k.root.children.length - 1].scale.z = 0.62;
  for (const [x, z] of [[-0.3, 0.3], [0.8, 0.7]]) k.addCyl(k.root, 0.16, 0.16, 0.02, 8, x, 0.12, z, "#6daa58", { cast: false });
  S.addCrowd(k, 10, -0.5, 1.6);
}

export function ColonialHaveliPond({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: ColonialHaveliPondProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [22, 17, 25], target: [0, 1.15, 0], fov: 20, bg: '#efe7da' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly ColonialHaveliPond diorama" />;
}

export default ColonialHaveliPond;
