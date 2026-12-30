import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface SnowyOnsenRetreatProps extends DioramaProps {}

function build(k: Kit) {

  F.addFloatingBase(k, { top: '#e8f1f6', soil: '#9a8f84', rock: '#72767d', deep: '#525861', snow: true, waterfalls: [[-2.7, 5.6, 0.75, 2.4], [2.6, 5.6, 0.75, 2.4]] });
  // central Japanese bathhouse with snowy layered roofs
  k.addBox(k.root, 3.2, 0.22, 2.6, 0, 0.12, -1.1, '#8a623c');
  addGableHouse(k, 0, 0.22, -1.1, 2.5, 1.6, 1.9, '#a97748', '#505861', 0);
  k.addBox(k.root, 2.9, 0.12, 0.5, 0, 1.05, 0.05, '#eef5fa');
  k.addBox(k.root, 2.6, 0.12, 2.2, 0, 1.95, -1.1, '#eef5fa', { ry: 0 });
  for (const wx of [-0.65, 0.65]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.06), k.glassMat); p.position.set(wx, 0.95, -0.12); k.root.add(p); }
  k.addBox(k.root, 0.22, 0.6, 0.22, -0.8, 2.35, -1.5, '#8d8378');
  // upper pavilion left
  k.addCyl(k.root, 1.45, 1.65, 0.7, 8, -3.1, 0.35, -2.3, '#7f858b');
  k.addBox(k.root, 1.35, 0.95, 1.35, -3.1, 1.2, -2.3, '#a97748');
  k.addCyl(k.root, 0.08, 1.15, 0.65, 4, -3.1, 2.0, -2.3, '#525861', { ry: Math.PI / 4 });
  k.addBox(k.root, 1.5, 0.08, 1.5, -3.1, 1.72, -2.3, '#eef5fa');
  // terraced steaming hot spring pools
  for (const [x, z, r] of [[-1.4, 1.0, 1.5], [1.1, 2.3, 1.35], [-2.8, 3.0, 0.95]] as Array<[number, number, number]>) {
    F.addPool(k, x, 0.06, z, r, r * 0.85, '#66c3ce', '#a3a9ad');
    F.addCloud(k, x, 0.65, z, r * 0.5);
    for (let i = 0; i < 4; i++) { const a = i * 1.6; k.addRock(k.root, 0.18, x + Math.cos(a) * (r + 0.2), 0.1, z + Math.sin(a) * (r + 0.2), '#9da3a8'); }
  }
  F.addRopeBridge(k, -1.4, 0.2, 2.1, -0.2, 0.2, 3.2, 0.55, '#a57442');
  F.addRopeBridge(k, 2.1, 0.2, 2.7, 1.2, 0.2, 3.4, 0.55, '#a57442');
  // big waterwheel left + stairs + lanterns
  const wheel = new THREE.Group(); wheel.position.set(-3.4, 0.7, -0.3); wheel.rotation.y = 0.5; k.root.add(wheel);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.addBox(wheel, 0.65, 0.06, 0.1, 0, Math.cos(a) * 0.75, Math.sin(a) * 0.75, '#8a5f37', { rz: -a }); }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 5, 12), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.7; });
  F.addStairRun(k, -2.0, 0.06, 0.4, -2.9, 0.7, -1.6, 8, 0.7, '#a57442');
  F.addStairRun(k, 1.9, 0.06, 0.2, 2.9, 0.7, -1.5, 8, 0.7, '#a57442');
  for (const [x, z] of [[-2.2, 2.0], [0.3, 3.5], [2.6, 1.8]] as Array<[number, number]>) {
    k.addCyl(k.root, 0.07, 0.1, 0.45, 6, x, 0.25, z, '#8b9096');
    k.addBox(k.root, 0.2, 0.2, 0.2, x, 0.56, z, k.glassMat);
    k.addCyl(k.root, 0.04, 0.22, 0.2, 4, x, 0.76, z, '#7c8288', { ry: Math.PI / 4 });
  }
  F.addCampfire(k, 3.3, 0.08, -1.0, 0.7);
  for (const [x, z, s] of [[-4.5, 0.8, 0.95], [-4.7, -3.7, 0.85], [3.9, -3.7, 1.0], [4.8, -1.6, 0.9], [4.7, 2.3, 0.8], [-4.6, 3.8, 0.75]] as Array<[number, number, number]>) addPine(k, x, 0.06, z, s, true);
  for (const [x, z] of [[-4.5, 5.0], [-0.4, 5.5], [3.8, 5.2]] as Array<[number, number]>) k.addCyl(k.root, 0.05, 0.12, 0.45, 5, x, -0.35, z, '#d8eef6', { cast: false });

}

export function SnowyOnsenRetreat({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SnowyOnsenRetreatProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 21, 30], target: [0, 1.35, 0], fov: 20, bg: '#e6ebf2' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly SnowyOnsenRetreat diorama" />;
}

export default SnowyOnsenRetreat;
