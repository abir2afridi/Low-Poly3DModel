import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface DesertCanyonVillageProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#dfb785', soil: '#c48f5c', rock: '#a86f48', deep: '#7d4f36', waterfalls: [[-4.8, 2.0, 0.65, 2.1]] });
  for (const [x, z, r, h] of [[-2.4, -2.6, 1.3, 2.1], [2.2, -2.5, 1.4, 2.4], [3.8, -0.2, 1.0, 1.4]] as Array<[number,number,number,number]>) {
    k.addCyl(k.root, r * 0.8, r, h, 7, x, h / 2, z, '#c98858', { rough: 0.95 });
    k.addCyl(k.root, r * 0.85, r * 0.9, 0.2, 7, x, h, z, '#dfab78');
  }
  addGableHouse(k, -0.4, 0.1, -1.4, 1.6, 1.15, 1.3, '#d8a674', '#b58250', 0.2);
  addGableHouse(k, 2.6, 0.1, 1.2, 1.2, 0.9, 1.0, '#e0c090', '#a87a4c', -0.3);
  F.addPool(k, -0.3, 0.05, 1.6, 2.0, 1.3, '#45bcc6', '#c99f6a');
  F.addStairRun(k, -0.3, 0.06, 0.2, -0.4, 1.6, -1.0, 8, 0.85, '#d8a978');
  for (const [x, z, s, lean] of [[-3.9, -0.3, 0.85, 0.08], [-2.6, 2.8, 0.9, -0.08], [1.5, -0.4, 0.85, 0.08], [3.3, 2.6, 0.8, -0.06]] as Array<[number,number,number,number]>) addPalm(k, x, 0.06, z, s, lean);
  F.addMarketStall(k, -2.6, 0.06, 1.5, '#c95640', 0.2);
  F.addCampfire(k, 1.6, 0.06, 2.8, 0.75);

}

export function DesertCanyonVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: DesertCanyonVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe4d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly DesertCanyonVillage diorama" />;
}

export default DesertCanyonVillage;
