import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface OasisPalaceBazaarProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#e2bc89', soil: '#c48f5c', rock: '#a67048', deep: '#7d4f36', waterfalls: [[2.8, 5.6, 0.7, 2.2]] });
  k.addBox(k.root, 3.6, 2.2, 2.2, -0.8, 1.1, -2.3, '#dfb684');
  for (const sx of [-1.6, 1.6]) { k.addCyl(k.root, 0.6, 0.65, 2.9, 8, -0.8 + sx, 1.45, -2.3, '#e4c398'); k.addCyl(k.root, 0.7, 0.7, 0.2, 8, -0.8 + sx, 3.0, -2.3, '#c7935f'); }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#f0e2c8', 0.85));
  dome.position.set(-0.8, 2.2, -2.3); k.root.add(dome);
  k.addBox(k.root, 0.7, 1.3, 0.1, -0.8, 0.65, -1.17, '#6b452e');
  for (const wx of [-1.8, 0.2]) k.addCyl(k.root, 0.22, 0.22, 0.12, 8, wx, 1.45, -1.17, '#4a5a68', { rx: Math.PI / 2 });
  F.addPool(k, -0.5, 0.06, 1.2, 2.3, 1.6, '#45bcc6', '#c99f6a');
  F.addMarketStall(k, 2.8, 0.06, 0.5, '#c95640', -0.3);
  F.addMarketStall(k, 3.4, 0.06, 2.0, '#3f8fa6', 0.2);
  F.addMarketStall(k, -3.4, 0.06, 1.6, '#d8a646', 0.3);
  for (const [x, z, s, lean] of [[-4.4, -1.8, 0.9, 0.08], [-3.9, 2.8, 0.85, -0.08], [1.8, -0.6, 0.9, 0.06], [4.4, -2.5, 0.8, -0.08], [2.2, 3.2, 0.8, 0.05]] as Array<[number,number,number,number]>) addPalm(k, x, 0.06, z, s, lean);
  F.addStairRun(k, 1.4, 0.08, -0.6, 0.5, 2.2, -1.6, 8, 0.9, '#d8a978');
  F.addCampfire(k, 0.2, 0.06, 3.4, 0.75);
  for (const [x, z] of [[4.0, -0.8], [-2.6, 3.4]]) F.addBarrelCrate(k, x, 0.06, z, true);

}

export function OasisPalaceBazaar({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: OasisPalaceBazaarProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe4d8' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly OasisPalaceBazaar diorama" />;
}

export default OasisPalaceBazaar;
