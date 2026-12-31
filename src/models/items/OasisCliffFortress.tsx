import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, addSquarePlinth, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface OasisCliffFortressProps extends DioramaProps {}

function build(k: Kit) {

  addSquarePlinth(k, 5.9, { top: '#dfb785', soil: '#c48f5c', deep: '#7d4f36' });
  k.addCyl(k.root, 2.4, 2.9, 1.5, 8, -0.6, 0.75, -2.4, '#c98858', { rough: 0.95 });
  k.addBox(k.root, 2.4, 1.9, 1.8, -0.6, 2.45, -2.4, '#d8a674');
  for (const sx of [-1.0, 1.0]) { k.addBox(k.root, 0.45, 2.5, 0.45, -0.6 + sx, 2.75, -1.7, '#cfa06c'); k.addBox(k.root, 0.58, 0.16, 0.58, -0.6 + sx, 4.05, -1.7, '#b58250'); }
  k.addBox(k.root, 0.7, 1.2, 0.1, -0.6, 2.05, -1.48, '#6b452e');
  F.addStairRun(k, -0.6, 0.06, 0.1, -0.6, 1.5, -1.2, 8, 0.9, '#d8a978');
  F.addPool(k, 0.5, 0.05, 1.5, 2.6, 1.8, '#45bcc6', '#c99f6a');
  for (const [x, z, s] of [[-4.5, -2.5, 0.9], [-4.2, 1.0, 0.85], [2.6, -1.2, 0.9], [4.4, 0.4, 0.85], [-2.0, 3.4, 0.8]] as Array<[number,number,number]>) addPalm(k, x, 0.06, z, s, 0.08);
  F.addMarketStall(k, 3.2, 0.06, 2.4, '#c95640', -0.3);
  F.addCampfire(k, -2.4, 0.06, 2.6, 0.7);

}

export function OasisCliffFortress({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: OasisCliffFortressProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe4d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly OasisCliffFortress diorama" />;
}

export default OasisCliffFortress;
