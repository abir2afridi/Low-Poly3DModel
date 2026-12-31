import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';
import { addFishingVillage } from './fishingVillageKit';
export interface MoonlitFishingVillageProps extends DioramaProps {}

function build(k: Kit) {
  addFishingVillage(k, 'moonlit', true);

}

export function MoonlitFishingVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: MoonlitFishingVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#131c30' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly MoonlitFishingVillage diorama" />;
}

export default MoonlitFishingVillage;
