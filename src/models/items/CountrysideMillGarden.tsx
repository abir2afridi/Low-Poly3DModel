import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface CountrysideMillGardenProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#8eb85a', soil: '#a68054', rock: '#7e756a', waterfalls: [[-2.8, 5.6, 0.75, 2.3]] });
  F.addWindmill(k, -2.5, 0.08, -2.2, 2.1, '#e8dcc0', '#a27a52', 0.35);
  addGableHouse(k, 0.4, 0.08, -2.7, 1.8, 1.25, 1.4, '#c95640', '#e8dfcc', 0);
  F.addPool(k, -0.3, 0.05, 1.4, 1.9, 1.3, '#4db8c7', '#a99b78');
  const wheel = new THREE.Group(); wheel.position.set(-1.7, 0.55, 1.1); wheel.rotation.y = 0.5; k.root.add(wheel);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.addBox(wheel, 0.55, 0.06, 0.1, 0, Math.cos(a) * 0.58, Math.sin(a) * 0.58, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 5, 11), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.75; });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const x = 1.6 + c * 0.28, z = 0.2 + r * 0.3;
    k.addCyl(k.root, 0.03, 0.04, 0.24, 4, x, 0.15, z, (r + c) % 2 ? '#e06a4a' : '#e8c044', { cast: false });
    if ((r + c) % 3 === 0) k.addCyl(k.root, 0.09, 0.09, 0.04, 6, x, 0.3, z, '#f2c234', { cast: false });
  }
  for (const [x, z] of [[-3.6, 2.2], [3.3, 2.6]] as Array<[number,number]>) F.addMarketStall(k, x, 0.06, z, x < 0 ? '#d65a40' : '#e8c044', 0.2);
  F.addFence(k, 2.4, -1.0, 4.6, -1.0); F.addFence(k, 2.4, -1.0, 2.4, 0.2);
  for (const [x, z, s] of [[-4.8, -3.6, 0.85], [4.8, -3.6, 0.85], [-4.8, 3.6, 0.8], [4.8, 3.6, 0.8]] as Array<[number,number,number]>) addPuff(k, x, 0.55, z, s * 0.6, '#5e9c4a', x + z, 0.85);

}

export function CountrysideMillGarden({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: CountrysideMillGardenProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e9ece5' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly CountrysideMillGarden diorama" />;
}

export default CountrysideMillGarden;
