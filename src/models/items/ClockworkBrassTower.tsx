import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface ClockworkBrassTowerProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#b89568', soil: '#9a724c', rock: '#6f5b48', deep: '#4e4036', waterfalls: [[-3.5, 3.5, 0.65, 2.2]] });
  k.addCyl(k.root, 1.15, 1.45, 3.6, 10, 0, 1.8, -1.2, '#b5834e');
  k.addCyl(k.root, 1.25, 1.25, 0.25, 10, 0, 3.65, -1.2, '#d8ae52');
  k.addCyl(k.root, 0.9, 1.0, 1.0, 10, 0, 4.2, -1.2, '#8a6238');
  k.addCyl(k.root, 0.08, 1.05, 0.9, 6, 0, 5.1, -1.2, '#c99a48', { ry: Math.PI / 4 });
  k.addCyl(k.root, 0.65, 0.65, 0.12, 12, 0, 2.7, -0.1, '#f0e2c4', { rx: Math.PI / 2 });
  k.addBox(k.root, 0.06, 0.5, 0.06, 0, 2.9, -0.02, '#3c3630', { cast: false, rz: -0.5 });
  for (const [x, z] of [[-2.7, 0.8], [2.7, 0.6]] as Array<[number,number]>) {
    const g = new THREE.Group(); g.position.set(x, 0.8, z); g.rotation.y = 0.4; k.root.add(g);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(g, 0.9, 0.08, 0.12, 0, Math.cos(a) * 0.85, Math.sin(a) * 0.85, '#c99a48', { rz: -a }); }
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 5, 12), k.mat('#8a6238')));
    k.ticks.push(({ t }) => { g.rotation.x = t * 0.5; });
  }
  addGableHouse(k, 3.0, 0.08, -2.0, 1.25, 1.0, 1.05, '#a97748', '#6b4c34', -0.3);
  F.addRopeBridge(k, -1.0, 2.4, -1.2, -2.4, 0.8, 0.6, 0.55, '#8a6238');
  F.addCampfire(k, -2.2, 0.06, 2.6, 0.7);

}

export function ClockworkBrassTower({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: ClockworkBrassTowerProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#efe4d6' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly ClockworkBrassTower diorama" />;
}

export default ClockworkBrassTower;
