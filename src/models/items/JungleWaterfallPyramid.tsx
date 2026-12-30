import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface JungleWaterfallPyramidProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#79a84e', soil: '#8c7250', rock: '#736c60', waterfalls: [[-3.5, 3.5, 0.7, 2.3], [3.5, 3.5, 0.7, 2.3]] });
  for (let t = 0; t < 5; t++) { const w = 3.4 - t * 0.55; k.addBox(k.root, w, 0.48, w, -0.6, 0.24 + t * 0.48, -1.7, t % 2 ? '#8d987c' : '#9ba88a'); }
  k.addBox(k.root, 1.3, 0.75, 1.3, -0.6, 2.75, -1.7, '#96a286');
  k.addBox(k.root, 0.55, 0.3, 0.55, -0.6, 3.25, -1.7, '#e8b548', { emissive: 0.3 });
  F.addStairRun(k, -0.6, 0.05, -0.1, -0.6, 2.4, -1.0, 10, 0.9, '#9da88c');
  F.addPool(k, 0.2, 0.05, 2.1, 2.8, 1.8, '#4bb8c4', '#a99b78');
  for (const [x, z] of [[-1.4, 2.0], [0.4, 2.6], [2.0, 2.2]] as Array<[number,number]>) k.addCyl(k.root, 0.2, 0.2, 0.03, 7, x, 0.1, z, '#5da05a', { cast: false });
  const t = new THREE.Group(); t.position.set(3.2, 0.06, 0.8); t.rotation.y = -0.3; k.root.add(t);
  const tp: number[] = []; const tc: number[] = [];
  k.pushTri(tp, tc, [-0.6, 0, -0.45], [0.6, 0, -0.45], [0, 0.75, -0.45], new THREE.Color('#e7dbc4'));
  k.pushQuadUp(tp, tc, [-0.6, 0, -0.45], [0, 0.75, -0.45], [0, 0.75, 0.45], [-0.6, 0, 0.45], new THREE.Color('#f1e8d6'));
  k.pushQuadUp(tp, tc, [0, 0.75, -0.45], [0.6, 0, -0.45], [0.6, 0, 0.45], [0, 0.75, 0.45], new THREE.Color('#dfd0b4'));
  t.add(new THREE.Mesh(k.finishGeo(tp, tc), k.vcMatDS));
  for (const [x, z, s] of [[-4.3, -1.6, 0.9], [-3.9, 1.6, 0.85], [3.3, -2.8, 0.9], [4.2, 0.6, 0.8]] as Array<[number,number,number]>) addPalm(k, x, 0.06, z, s, 0.08);

}

export function JungleWaterfallPyramid({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: JungleWaterfallPyramidProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e9e5d9' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly JungleWaterfallPyramid diorama" />;
}

export default JungleWaterfallPyramid;
