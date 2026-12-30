import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface GlassGreenhouseGardenProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#8ab45a', soil: '#9c7a54', rock: '#7a7267', waterfalls: [[-2.4, 5.6, 0.8, 2.3], [2.5, 5.6, 0.8, 2.3]] });
  k.addCyl(k.root, 2.0, 2.2, 0.4, 10, -0.2, 0.2, -2.1, '#8d8b80');
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.85, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cfe9e2', roughness: 0.15, transparent: true, opacity: 0.48, flatShading: true, side: THREE.DoubleSide }));
  glass.position.set(-0.2, 0.4, -2.1); k.root.add(glass);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.addRod(k.root, -0.2 + Math.cos(a) * 1.8, 0.4, -2.1 + Math.sin(a) * 1.8, -0.2 + Math.cos(a) * 0.1, 2.2, -2.1 + Math.sin(a) * 0.1, 0.035, '#a57442', false); }
  for (const [x, z, c] of [[-0.8, -1.8, '#68a858'], [0.4, -2.4, '#e0a848'], [0.1, -1.4, '#a866c8'], [-1.0, -2.5, '#5fa86e']] as Array<[number,number,string]>) k.addCyl(k.root, 0.16, 0.22, 0.55, 6, x, 0.32, z, c);
  F.addPool(k, 0.0, 0.05, 1.6, 2.4, 1.8, '#4db8c4', '#a4aa98');
  const br = new THREE.Group(); br.position.set(0.0, 0.15, 1.5); k.root.add(br);
  for (let i = 0; i < 9; i++) { const t = i / 8; k.addBox(br, 0.24, 0.05, 0.65, -1.0 + t * 2, Math.sin(t * Math.PI) * 0.35, 0, '#a57442'); }
  for (const [x, z] of [[-3.4, 0.5], [3.2, 0.2], [2.6, 2.8], [-3.5, 2.6]] as Array<[number,number]>) {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) k.addCyl(k.root, 0.03, 0.04, 0.24, 4, x + c * 0.25, 0.15, z + r * 0.28, (r + c) % 2 ? '#e8c044' : '#5a9c48', { cast: false });
  }
  for (const [x, z, s] of [[-4.7, -3.5, 0.85], [4.7, -3.5, 0.85], [-4.8, 3.6, 0.75], [4.8, 3.6, 0.75]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, false, 1);
  F.addCampfire(k, 3.6, 0.06, 1.2, 0.65);

}

export function GlassGreenhouseGarden({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: GlassGreenhouseGardenProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ece6' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly GlassGreenhouseGarden diorama" />;
}

export default GlassGreenhouseGarden;
