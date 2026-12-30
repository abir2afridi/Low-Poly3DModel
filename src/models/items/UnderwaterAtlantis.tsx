import React from 'react';
import * as THREE from 'three';
import { DioramaShell, addGableHouse, addPalm, addPine, addPuff, hash2D, useDiorama, type DioramaProps, type Kit } from './dioramaKit';
import * as F from './floatingKit';

export interface UnderwaterAtlantisProps extends DioramaProps {}

function build(k: Kit) {

  // translucent ocean cutaway cube
  const box = new THREE.Mesh(new THREE.BoxGeometry(11.4, 5.2, 11.4), new THREE.MeshStandardMaterial({ color: '#2b95ad', roughness: 0.18, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }));
  box.position.set(0, 1.25, 0);
  k.root.add(box);
  const surface = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.1, 11.4), new THREE.MeshStandardMaterial({ color: '#7dd0dc', roughness: 0.15, transparent: true, opacity: 0.55, flatShading: true }));
  surface.position.set(0, 3.85, 0);
  k.root.add(surface);
  // seabed layers
  k.addBox(k.root, 11.3, 0.9, 11.3, 0, -1.4, 0, '#4a6c70');
  k.addBox(k.root, 10.2, 0.32, 10.2, 0, -0.82, 0, '#c8b28c');
  k.addShadow(0.55, 18);
  // sunken temple on back terrace
  k.addCyl(k.root, 2.8, 3.3, 1.1, 8, 0, -0.25, -2.4, '#6f8c83');
  for (let i = 0; i < 5; i++) {
    const x = -1.8 + i * 0.9;
    k.addCyl(k.root, 0.16, 0.2, 1.9, 8, x, 1.25, -3.0, '#a6b8a8');
    k.addBox(k.root, 0.45, 0.16, 0.45, x, 0.35, -3.0, '#8fa394');
  }
  k.addBox(k.root, 4.1, 0.32, 1.1, 0, 2.3, -3.0, '#99ac9d');
  const ped = new THREE.Shape(); ped.moveTo(-2.1, 0); ped.lineTo(2.1, 0); ped.lineTo(0, 1.0); ped.closePath();
  const pedM = new THREE.Mesh(new THREE.ExtrudeGeometry(ped, { depth: 1.15, bevelEnabled: false }), k.mat('#8ba394', 0.9));
  pedM.position.set(0, 2.45, -3.55); k.root.add(pedM);
  k.addBox(k.root, 0.6, 0.4, 0.45, 0, 0.55, -2.1, '#e8be48', { emissive: 0.4 });
  F.addStairRun(k, 0, 0.3, -0.5, 0, 0.3, -2.2, 7, 1.6, '#8fa394');
  // domed underwater habitat + connecting tubes
  k.addCyl(k.root, 1.35, 1.45, 0.9, 10, -0.6, -0.4, 0.8, '#5e7f86');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#cfe8e6', 0.35));
  dome.position.set(-0.6, 0.05, 0.8); k.root.add(dome);
  for (const [x, z, r] of [[-2.5, 0.3, 0.55], [1.4, 0.9, 0.6]] as Array<[number, number, number]>) {
    k.addCyl(k.root, r, r, 1.1, 8, x, -0.3, z, '#6b8d93');
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#c8e6e4', 0.35));
    d.position.set(x, 0.25, z); k.root.add(d);
    k.addRod(k.root, x, -0.3, z, -0.6, -0.3, 0.8, 0.25, '#7f9fa4', false);
  }
  // yellow submarine animated
  const sub = new THREE.Group(); k.root.add(sub);
  k.addCyl(sub, 0.28, 0.28, 1.15, 9, 0, 0, 0, '#e8b83c', { rz: Math.PI / 2 });
  k.addCyl(sub, 0.12, 0.12, 0.45, 7, 0, 0.32, 0, '#b8892c');
  k.addCyl(sub, 0.18, 0.18, 0.05, 8, 0, 0, 0.58, k.glassMat, { rx: Math.PI / 2 });
  k.ticks.push(({ t }) => { sub.position.set(2.6 + Math.sin(t * 0.5) * 0.9, 1.35 + Math.sin(t * 0.8) * 0.25, 0.2 + Math.cos(t * 0.5) * 0.7); sub.rotation.y = -t * 0.5; });
  // shipwreck + broken columns + coral + kelp + fish
  const wreck = new THREE.Group(); wreck.position.set(1.6, -0.65, 3.0); wreck.rotation.set(0.15, -0.5, -0.18); k.root.add(wreck);
  k.addBox(wreck, 0.95, 0.42, 2.1, 0, 0.1, 0, '#8a5f3c');
  k.addCyl(wreck, 0.04, 0.05, 1.4, 5, 0, 0.8, -0.3, '#6b4729', { rz: 0.35 });
  for (const [x, z, c] of [[-4.2, -1.8, '#e07b8e'], [-3.4, 1.8, '#d99a4e'], [3.9, -1.4, '#c46a94'], [4.0, 2.4, '#e08a52'], [-1.8, 3.9, '#72b3a0']] as Array<[number, number, string]>) {
    k.addRock(k.root, 0.34, x, -0.62, z, c, 1.1, 0.8, 1.1, x);
    k.addRock(k.root, 0.2, x + 0.35, -0.68, z - 0.2, c, 1, 0.7, 1, -x);
  }
  for (const [x, z] of [[-4.7, -3.3], [-4.4, 3.7], [4.6, -3.6], [4.8, 1.2]] as Array<[number, number]>) for (let i = 0; i < 3; i++) k.addCyl(k.root, 0.05, 0.07, 1.1 + i * 0.25, 5, x + i * 0.16, -0.2, z, '#3f8c6d');
  const fish: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    k.addCyl(g, 0.02, 0.12, 0.32, 5, 0, 0, 0, i % 2 ? '#f0b44a' : '#5a9fb8', { rz: Math.PI / 2 });
    k.addBox(g, 0.03, 0.12, 0.1, -0.2, 0, 0, '#f0b44a', { cast: false });
    k.root.add(g); fish.push(g);
  }
  k.ticks.push(({ t }) => {
    for (let i = 0; i < fish.length; i++) {
      const a = t * 0.35 + i * 1.05;
      fish[i].position.set(Math.cos(a) * 3.8, 0.9 + Math.sin(t + i) * 0.4, Math.sin(a) * 3.8);
      fish[i].rotation.y = -a + Math.PI / 2;
    }
  });

}

export function UnderwaterAtlantis({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: UnderwaterAtlantisProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 20, 30], target: [0, 1.35, 0], fov: 20, bg: '#dbe7ec' },
    build,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly UnderwaterAtlantis diorama" />;
}

export default UnderwaterAtlantis;
