import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface CrystalDomeGardenProps extends DioramaProps {}

function build(k: Kit) {

  F.addRoundBase(k, { top: '#89b35a', soil: '#9c7a54', rock: '#7a7267', waterfalls: [[-3.5, 3.5, 0.7, 2.3], [3.5, 3.5, 0.7, 2.3]] });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.0, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cdeae4', roughness: 0.15, transparent: true, opacity: 0.45, flatShading: true, side: THREE.DoubleSide }));
  dome.position.set(0, 0.08, -1.3); k.root.add(dome);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.addRod(k.root, Math.cos(a) * 1.95, 0.08, -1.3 + Math.sin(a) * 1.95, Math.cos(a) * 0.1, 2.1, -1.3 + Math.sin(a) * 0.1, 0.035, '#a57442', false); }
  for (const [x, z, c] of [[-0.8, -1.6, '#68a858'], [0.5, -1.9, '#e0a848'], [0.1, -0.8, '#a866c8'], [-1.0, -0.6, '#5fa86e']] as Array<[number,number,string]>) k.addCyl(k.root, 0.16, 0.22, 0.55, 6, x, 0.32, z, c);
  F.addPool(k, 0.0, 0.05, 2.2, 2.4, 1.7, '#4db8c4', '#a4aa98');
  const br = new THREE.Group(); br.position.set(0, 0.15, 1.7); k.root.add(br);
  for (let i = 0; i < 9; i++) { const t = i / 8; k.addBox(br, 0.25, 0.05, 0.7, -1.0 + t * 2, Math.sin(t * Math.PI) * 0.4, 0, '#a57442'); }
  for (const [x, z] of [[-3.4, 1.0], [3.3, 0.6], [2.6, 2.8], [-3.2, 2.8]] as Array<[number,number]>) {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) k.addCyl(k.root, 0.03, 0.04, 0.24, 4, x + c * 0.25, 0.15, z + r * 0.28, (r + c) % 2 ? '#e8c044' : '#5a9c48', { cast: false });
  }
  F.addCampfire(k, 3.5, 0.06, 1.6, 0.65);

}

export function CrystalDomeGarden({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CrystalDomeGardenProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e8ece6' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CrystalDomeGarden diorama" />;
}

export default CrystalDomeGarden;
