import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface JunglePyramidTempleProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#79a84e', soil: '#8c7250', rock: '#736c60', waterfalls: [[-2.4, 5.6, 0.8, 2.3], [2.4, 5.6, 0.8, 2.3]] });
  for (let t = 0; t < 5; t++) {
    const w = 3.8 - t * 0.6;
    k.addBox(k.root, w, 0.5, w, -0.8, 0.25 + t * 0.5, -2.0, t % 2 ? '#8d987c' : '#9ba88a');
  }
  k.addBox(k.root, 1.5, 0.9, 1.4, -0.8, 3.0, -2.0, '#96a286');
  k.addBox(k.root, 0.65, 0.35, 0.65, -0.8, 3.6, -2.0, '#e8b548', { emissive: 0.3 });
  F.addStairRun(k, -0.8, 0.05, -0.1, -0.8, 2.5, -1.2, 10, 1.0, '#9da88c');
  F.addPool(k, 0.2, 0.05, 2.3, 3.4, 2.2, '#4bb8c4', '#a99b78');
  for (const [x, z] of [[-1.6, 2.0], [0.3, 2.8], [2.2, 2.2]] as Array<[number,number]>) k.addCyl(k.root, 0.2, 0.2, 0.03, 7, x, 0.1, z, '#5da05a', { cast: false });
  const t = new THREE.Group(); t.position.set(3.6, 0.06, 2.6); t.rotation.y = -0.3; k.root.add(t);
  const tp: number[] = []; const tc: number[] = [];
  k.pushTri(tp, tc, [-0.65, 0, -0.5], [0.65, 0, -0.5], [0, 0.8, -0.5], new THREE.Color('#e7dbc4'));
  k.pushQuadUp(tp, tc, [-0.65, 0, -0.5], [0, 0.8, -0.5], [0, 0.8, 0.5], [-0.65, 0, 0.5], new THREE.Color('#f1e8d6'));
  k.pushQuadUp(tp, tc, [0, 0.8, -0.5], [0.65, 0, -0.5], [0.65, 0, 0.5], [0, 0.8, 0.5], new THREE.Color('#dfd0b4'));
  t.add(new THREE.Mesh(k.finishGeo(tp, tc), k.vcMatDS));
  F.addCampfire(k, 2.2, 0.06, 3.2, 0.7);
  for (const [x, z, s, lean] of [[-4.6, -2.8, 0.95, 0.08], [-4.3, 0.5, 0.9, -0.08], [2.8, -3.4, 0.9, 0.08], [4.6, 0.2, 0.85, -0.08], [-3.5, 3.5, 0.8, 0.06]] as Array<[number,number,number,number]>) addPalm(k, x, 0.06, z, s, lean);

}

export function JunglePyramidTemple({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: JunglePyramidTempleProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e9e5d9' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly JunglePyramidTemple diorama" />;
}

export default JunglePyramidTemple;
