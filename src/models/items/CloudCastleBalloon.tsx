import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface CloudCastleBalloonProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#8fb35e', soil: '#a17d58', rock: '#7e756e', waterfalls: [[-2.6, 5.6, 0.75, 2.3], [2.6, 5.6, 0.75, 2.3]] });
  for (const [x, y, z, s] of [[-4.8, -1.9, 3.8, 1.0], [4.9, -2.2, 3.2, 0.9], [-5.0, -1.7, -0.5, 0.85], [5.1, -1.8, -0.2, 0.95]] as Array<[number,number,number,number]>) F.addCloud(k, x, y, z, s);
  // central stone keep + towers
  k.addBox(k.root, 2.6, 2.6, 2.3, -0.2, 1.3, -1.9, '#b5b0a6');
  for (const [x, z, h] of [[-1.7, -2.9, 3.5], [1.3, -2.9, 3.2], [-1.7, -0.9, 2.8], [1.3, -0.9, 2.6]] as Array<[number,number,number]>) {
    k.addCyl(k.root, 0.52, 0.6, h, 8, x, h / 2, z, '#aaa69d');
    k.addCyl(k.root, 0.08, 0.7, 0.9, 6, x, h + 0.45, z, '#6f7d8e', { ry: Math.PI / 4 });
    k.addBox(k.root, 0.06, 0.5, 0.28, x, h * 0.55, z + 0.55, '#d64032', { cast: false });
  }
  for (const wx of [-0.6, 0.2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.5, 0.06), k.glassMat); p.position.set(wx, 1.6, -0.72); k.root.add(p); }
  F.addStairRun(k, -0.2, 0.06, 0.4, -0.2, 0.9, -0.8, 7, 0.9, '#b5b0a6');
  // hot air balloon
  const bal = new THREE.Group(); bal.position.set(3.2, 3.2, 0.8); k.root.add(bal);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 7), k.mat('#d96a48', 0.75)); b.scale.set(1, 1.25, 1); bal.add(b);
  k.addCyl(bal, 0.55, 0.65, 0.18, 8, 0, -0.9, 0, '#e8c46a');
  k.addBox(bal, 0.42, 0.26, 0.42, 0, -1.25, 0, '#8a5f37');
  k.ticks.push(({ t }) => { bal.position.y = 3.2 + Math.sin(t * 0.7) * 0.2; bal.rotation.y = t * 0.15; });
  F.addPool(k, 0.0, 0.05, 2.2, 1.8, 1.1, '#53b9c4', '#a5aa96');
  F.addBoat(k, -2.2, 0.1, 2.5, 0.4, '#a57442', 0.9);
  for (const [x, z, s] of [[-4.8, -3.4, 0.85], [4.7, -3.4, 0.85], [-4.7, 2.4, 0.75], [4.6, 2.6, 0.75]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 1);

}

export function CloudCastleBalloon({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CloudCastleBalloonProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e7ebf3' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CloudCastleBalloon diorama" />;
}

export default CloudCastleBalloon;
