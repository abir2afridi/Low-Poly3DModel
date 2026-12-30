import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SandstoneOasisKeepProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#dfb785', soil: '#c48f5c', rock: '#a86f48', deep: '#7d4f36', waterfalls: [[-2.7, 5.6, 0.7, 2.2]] });
  for (const [x, z, r, h] of [[3.4, -3.0, 1.4, 2.2], [-4.1, -2.5, 1.3, 1.8], [4.3, 0.3, 1.0, 1.3]] as Array<[number,number,number,number]>) {
    k.addCyl(k.root, r * 0.85, r, h, 7, x, h / 2, z, '#c98858', { rough: 0.95 });
    k.addCyl(k.root, r * 0.9, r * 0.94, 0.2, 7, x, h, z, '#dfab78');
  }
  k.addBox(k.root, 3.0, 2.3, 2.2, -0.5, 1.15, -2.0, '#d8a674');
  k.addCyl(k.root, 0.85, 0.95, 1.2, 8, -1.3, 2.85, -2.1, '#dfb684');
  for (const sx of [-1.2, 1.2]) { k.addBox(k.root, 0.5, 2.9, 0.5, -0.5 + sx, 1.45, -1.2, '#cfa06c'); k.addBox(k.root, 0.62, 0.18, 0.62, -0.5 + sx, 2.95, -1.2, '#b58250'); }
  k.addBox(k.root, 0.7, 1.2, 0.1, -0.5, 0.6, -0.87, '#6b452e');
  F.addPool(k, 0.1, 0.06, 1.4, 2.4, 1.6, '#45bcc6', '#c99f6a');
  // aqueduct arches right
  for (let i = 0; i < 5; i++) { const x = 1.6 + i * 0.72; k.addBox(k.root, 0.22, 1.3, 0.4, x, 0.65, 0.1, '#cfa06c'); k.addBox(k.root, 0.4, 0.16, 0.5, x + 0.36, 1.35, 0.1, '#dfb785'); }
  k.addBox(k.root, 3.8, 0.18, 0.55, 3.0, 1.45, 0.1, '#dfb785');
  F.addStairRun(k, -0.6, 0.08, -0.1, -0.5, 2.2, -1.0, 9, 0.95, '#d8a978');
  for (const [x, z, s, lean] of [[-3.4, 0.4, 0.85, 0.08], [-2.3, 2.9, 0.9, -0.06], [1.8, -0.5, 0.85, 0.08], [3.5, 1.9, 0.8, -0.08]] as Array<[number,number,number,number]>) addPalm(k, x, 0.06, z, s, lean);
  F.addMarketStall(k, 2.6, 0.06, 2.5, '#c95640', 0.3);
  F.addCampfire(k, -2.0, 0.06, 2.3, 0.8);

}

export function SandstoneOasisKeep({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SandstoneOasisKeepProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe4d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SandstoneOasisKeep diorama" />;
}

export default SandstoneOasisKeep;
