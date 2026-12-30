import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SnowyZenOnsenProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#e9f1f6', soil: '#9a9086', rock: '#72767d', deep: '#525861', snow: true, waterfalls: [[-2.8, 5.6, 0.75, 2.3], [2.8, 5.6, 0.75, 2.3]] });
  k.addBox(k.root, 3.0, 0.2, 2.5, -0.2, 0.1, -1.8, '#8a623c');
  addGableHouse(k, -0.2, 0.2, -1.8, 2.3, 1.4, 1.8, '#a97748', '#505861', 0);
  for (const wx of [-0.6, 0.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.06), k.glassMat); p.position.set(wx, 0.85, -0.88); k.root.add(p); }
  const pag = new THREE.Group(); pag.position.set(2.9, 0.06, -2.2); k.root.add(pag);
  for (let t = 0; t < 3; t++) { const w = 1.1 - t * 0.25; k.addBox(pag, w, 0.55, w, 0, 0.3 + t * 0.6, 0, '#cf4838'); k.addCyl(pag, 0.04, w * 0.85, 0.35, 4, 0, 0.75 + t * 0.6, 0, '#3d424a', { ry: Math.PI / 4 }); k.addBox(pag, w + 0.1, 0.06, w + 0.1, 0, 0.62 + t * 0.6, 0, '#eef5fa'); }
  for (const [x, z, r] of [[-1.4, 1.2, 1.5], [1.2, 2.2, 1.3], [-3.0, 2.8, 0.9]] as Array<[number,number,number]>) {
    F.addPool(k, x, 0.06, z, r, r * 0.8, '#66c3ce', '#a3a9ad');
    F.addCloud(k, x, 0.65, z, r * 0.45);
  }
  F.addStairRun(k, -2.0, 0.06, 0.4, -2.8, 0.7, -1.4, 8, 0.65, '#a57442');
  for (const [x, z] of [[-2.4, 2.0], [0.4, 3.4], [2.8, 1.6]] as Array<[number,number]>) {
    k.addCyl(k.root, 0.07, 0.1, 0.42, 6, x, 0.25, z, '#8b9096');
    k.addBox(k.root, 0.2, 0.18, 0.2, x, 0.54, z, k.glassMat);
    k.addCyl(k.root, 0.04, 0.22, 0.2, 4, x, 0.72, z, '#7c8288', { ry: Math.PI / 4 });
  }
  for (const [x, z, s] of [[-4.7, -1.0, 0.95], [-4.6, -3.7, 0.85], [4.6, -3.7, 0.95], [4.8, 0.6, 0.85], [-4.6, 3.6, 0.75]] as Array<[number,number,number]>) addPine(k, x, 0.05, z, s, true);

}

export function SnowyZenOnsen({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SnowyZenOnsenProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6ebf2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SnowyZenOnsen diorama" />;
}

export default SnowyZenOnsen;
