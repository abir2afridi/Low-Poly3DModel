import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface IronworksMiningFortProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#6c645c', soil: '#5a4d45', rock: '#484243', deep: '#343033', waterfalls: [[-3.5, 3.5, 0.65, 2.2]] });
  k.addCyl(k.root, 2.0, 2.5, 1.5, 8, -0.6, 0.75, -1.5, '#5b504b');
  k.addBox(k.root, 2.4, 2.6, 2.0, -0.6, 2.55, -1.5, '#6a5c54');
  for (const sx of [-0.9, 0.9]) { k.addCyl(k.root, 0.2, 0.24, 1.6, 7, -0.6 + sx, 4.4, -1.8, '#4b423e'); F.addCloud(k, -0.6 + sx, 5.4, -1.8, 0.4); }
  k.addCyl(k.root, 0.08, 0.7, 0.8, 6, -0.6, 4.4, -1.5, '#4b423e', { ry: Math.PI / 4 });
  addGableHouse(k, 2.8, 0.08, -0.4, 1.4, 1.05, 1.2, '#6e6058', '#49403d', -0.25);
  const gear = new THREE.Group(); gear.position.set(-2.8, 0.6, 1.2); gear.rotation.y = 0.5; k.root.add(gear);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.addBox(gear, 0.8, 0.08, 0.12, 0, Math.cos(a) * 0.85, Math.sin(a) * 0.85, '#8a6c46', { rz: -a }); }
  gear.add(new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 5, 12), k.mat('#b5834e')));
  k.ticks.push(({ t }) => { gear.rotation.x = t * 0.55; });
  F.addStairRun(k, -0.6, 0.06, 0.6, -0.6, 1.5, -0.5, 8, 0.9, '#786c62');
  F.addPool(k, 1.2, 0.05, 2.4, 1.5, 1.0, '#4b8fa0', '#5a514a');
  F.addCampfire(k, 2.4, 0.06, 2.6, 0.7);

}

export function IronworksMiningFort({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: IronworksMiningFortProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#d7d2cc' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly IronworksMiningFort diorama" />;
}

export default IronworksMiningFort;
