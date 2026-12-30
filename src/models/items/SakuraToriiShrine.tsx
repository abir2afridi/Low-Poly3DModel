import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, addGableHouse, addPuff, addSquarePlinth,
  hash2D, useDiorama, type DioramaProps, type Kit,
} from './dioramaKit';

export interface SakuraToriiShrineProps extends DioramaProps {}

function buildSakuraShrine(k: Kit) {
  const H = 6.2;
  addSquarePlinth(k, H, { top: '#79a752', soil: '#8d6f56', deep: '#665549' });
  k.addShadow(0.72, 22);
  // hanging roots under the floating island
  for (const [x, z, len] of [[-4.8, 4.8, 1.0], [-2.1, 5.9, 0.7], [3.6, 5.5, 0.9], [5.9, 3.1, 0.8], [5.7, -2.4, 0.7]]) {
    k.addRod(k.root, x, -1.15, z, x + 0.25, -1.15 - len, z + 0.15, 0.045, '#6b4c34');
  }
  for (const p of [[-5.5, -4.6, 0.3], [5.4, -4.2, 0.25], [-5.1, 2.2, 0.28], [5.5, 1.4, 0.3]]) {
    k.addRock(k.root, p[2], p[0], -1.65, p[1], '#74665a', 1, 0.8, 1, p[0]);
  }

  // elevated rocky shrine hill at back-center
  k.addCyl(k.root, 2.9, 3.6, 1.9, 8, 0.15, 0.95, -2.65, '#7d8378', { rough: 0.94 });
  k.addCyl(k.root, 2.45, 2.75, 0.32, 8, 0.15, 2.02, -2.65, '#7ea852');
  for (const [x, z, r] of [[-2.1, -1.8, 0.65], [2.2, -1.9, 0.6], [-1.6, -3.9, 0.7], [1.9, -3.8, 0.55]]) {
    k.addRock(k.root, r, x, 0.7, z, '#8a8d84', 1.1, 1.0, 1.0, x);
  }

  // red torii gate helper
  const addTorii = (x: number, y: number, z: number, s: number, ry = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.scale.setScalar(s);
    k.root.add(g);
    for (const sx of [-0.85, 0.85]) {
      k.addCyl(g, 0.09, 0.11, 1.75, 7, sx, 0.87, 0, '#d64032');
      k.addCyl(g, 0.14, 0.14, 0.12, 7, sx, 0.06, 0, '#333c3d');
    }
    k.addBox(g, 2.35, 0.14, 0.18, 0, 1.75, 0, '#d64032');
    k.addBox(g, 2.55, 0.14, 0.22, 0, 2.0, 0, '#b83228');
    k.addBox(g, 1.9, 0.11, 0.14, 0, 1.42, 0, '#d64032');
    k.addBox(g, 0.22, 0.3, 0.16, 0, 1.62, 0, '#333c3d');
    return g;
  };
  addTorii(0.15, 2.15, -1.55, 0.85);

  // Japanese shrine pavilion at summit
  const shrine = new THREE.Group();
  shrine.position.set(0.15, 2.18, -3.0);
  k.root.add(shrine);
  k.addBox(shrine, 2.3, 0.24, 2.0, 0, 0.12, 0, '#8a5f38');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.addCyl(shrine, 0.09, 0.1, 1.35, 6, sx * 0.92, 0.9, sz * 0.78, '#d13d2e');
  }
  k.addBox(shrine, 2.15, 1.1, 1.8, 0, 0.82, 0, '#e6d7b8');
  k.addBox(shrine, 2.4, 0.16, 2.1, 0, 1.46, 0, '#c53a2c');
  // double-tier curved dark roof
  for (const [w, d, y, ridge] of [[3.4, 2.7, 1.55, 0.9], [2.5, 2.0, 2.25, 0.7]] as Array<[number, number, number, number]>) {
    const slopeLen = Math.hypot(d / 2, ridge);
    const ang = Math.atan2(ridge, d / 2);
    for (const sz of [-1, 1]) {
      k.addBox(shrine, w, 0.12, slopeLen + 0.1, 0, y + ridge / 2, sz * (d / 4), '#3d4046', { rx: sz * ang, rough: 0.8 });
    }
    k.addBox(shrine, w + 0.15, 0.1, 0.18, 0, y + ridge, 0, '#52565c');
  }
  for (const sx of [-1.1, 1.1]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.06), k.glassMat);
    pane.position.set(sx, 0.85, 0.94);
    shrine.add(pane);
  }
  // hanging lanterns
  for (const sx of [-1.28, 1.28]) {
    k.addBox(shrine, 0.04, 0.25, 0.04, sx, 1.28, 0.9, '#4a4238', { cast: false });
    k.addCyl(shrine, 0.11, 0.11, 0.22, 6, sx, 1.02, 0.9, k.glassMat);
  }
  k.addGlow(0.15, 3.3, -2.1, 1.4, 0.3);

  // red stairs with railings from ground to shrine
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    const x = -1.65 + t * 1.5;
    const z = 0.45 - t * 2.05;
    const y = 0.06 + t * 2.05;
    k.addBox(k.root, 1.05, 0.12, 0.3, x, y, z, i % 2 ? '#c94736' : '#d95843');
    if (i % 2 === 0) {
      for (const s of [-0.52, 0.52]) {
        k.addBox(k.root, 0.06, 0.55, 0.06, x + s, y + 0.32, z, '#d64032');
      }
    }
  }
  // side branching stairs
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    k.addBox(k.root, 0.28, 0.12, 0.8, -1.9 - t * 0.55, 0.06 + t * 1.4, -0.4 - t * 0.85, i % 2 ? '#c94736' : '#d95843');
  }

  // cherry blossom trees
  const blossom = (x: number, y: number, z: number, s: number, seed: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    k.root.add(g);
    k.addRod(g, 0, 0, 0, 0.15, 1.2, 0, 0.11, '#5a4036');
    k.addRod(g, 0.12, 1.05, 0, -0.55, 1.7, 0.25, 0.07, '#5a4036');
    k.addRod(g, 0.12, 1.05, 0, 0.6, 1.65, -0.2, 0.07, '#5a4036');
    const pinks = ['#f3b3c6', '#f7c6d5', '#e99bb4', '#fad7e2'];
    for (const [px, py, pz, r] of [
      [0, 1.95, 0, 0.65], [-0.65, 1.8, 0.25, 0.5], [0.65, 1.75, -0.2, 0.52],
      [0.1, 1.65, 0.55, 0.45], [-0.25, 2.2, -0.35, 0.42],
    ]) addPuff(k, x + px * s, y + py * s, z + pz * s, r * s, pinks[(seed + Math.round(px * 3) + 4) % 4], seed + px * 2, 0.8);
    return g;
  };
  blossom(-2.35, 2.15, -2.5, 0.9, 1);
  blossom(2.35, 2.15, -2.3, 0.85, 2);
  blossom(-4.35, 0.05, 0.45, 1.1, 3);
  blossom(-2.85, 0.05, 1.5, 0.8, 4);
  blossom(1.65, 0.05, -0.25, 0.82, 5);
  blossom(-1.55, 0.05, -1.55, 0.65, 6);

  // falling petals
  const petals = new THREE.Points(
    (() => {
      const N = 90;
      const arr = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        arr[i * 3] = (hash2D(i, 1) - 0.5) * 11;
        arr[i * 3 + 1] = hash2D(i, 2) * 6;
        arr[i * 3 + 2] = (hash2D(i, 3) - 0.5) * 11;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      return geo;
    })(),
    new THREE.PointsMaterial({ color: '#f7c2d2', size: 0.11, transparent: true, opacity: 0.85 }),
  );
  k.root.add(petals);
  k.ticks.push(({ t }) => {
    const a = petals.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      let y = a.getY(i) - 0.004;
      if (y < 0.1) y = 5.5 + hash2D(i, 7) * 1.5;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(t * 0.9 + i) * 0.003);
    }
    a.needsUpdate = true;
  });

  // koi pond + waterfall + arched bridge + waterwheel
  k.addCyl(k.root, 2.35, 2.35, 0.08, 14, 0.2, 0.06, 3.2, '#4db5c0', { rough: 0.16 });
  k.addCyl(k.root, 2.55, 2.55, 0.04, 14, 0.2, 0.03, 3.2, '#9ba99a');
  for (const [x, z, c] of [[0.9, 3.0, '#f08a3c'], [-0.4, 3.7, '#f2f0e8'], [1.2, 3.8, '#ee8640']] as Array<[number, number, string]>) {
    k.addCyl(k.root, 0.09, 0.13, 0.28, 6, x, 0.12, z, c, { ry: 0.6 });
    k.addBox(k.root, 0.12, 0.02, 0.07, x + 0.1, 0.14, z, c, { cast: false });
  }
  // waterfall from left cliff
  const wf: number[] = [];
  const wc: number[] = [];
  for (let i = 0; i < 6; i++) {
    const ya = 1.2 - i * 0.19;
    const yb = ya - 0.19;
    k.pushQuadUp(wf, wc, [-1.85, ya, 0.2], [-1.25, ya, 0.2], [-1.25, yb, 0.45], [-1.85, yb, 0.45], i % 2 ? new THREE.Color('#dcf4f4') : new THREE.Color('#5ec4d1'));
  }
  k.root.add(new THREE.Mesh(k.finishGeo(wf, wc), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.85, side: THREE.DoubleSide })));
  // arched wooden bridge
  const bridge = new THREE.Group();
  bridge.position.set(-0.35, 0.22, 1.6);
  bridge.rotation.y = 0.18;
  k.root.add(bridge);
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const x = -1.1 + t * 2.2;
    const y = Math.sin(t * Math.PI) * 0.45;
    k.addBox(bridge, 0.24, 0.06, 0.95, x, y, 0, i % 2 ? '#a57442' : '#b88452');
  }
  for (const sz of [-0.45, 0.45]) {
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      k.addBox(bridge, 0.05, 0.42, 0.05, -1.0 + t * 2.0, Math.sin(t * Math.PI) * 0.45 + 0.24, sz, '#9d6c3d');
    }
  }
  // waterwheel
  const wheel = new THREE.Group();
  wheel.position.set(-1.45, 0.52, 2.35);
  wheel.rotation.y = 0.7;
  k.root.add(wheel);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    k.addBox(wheel, 0.5, 0.06, 0.1, 0, Math.cos(a) * 0.55, Math.sin(a) * 0.55, '#8a6238', { rz: -a });
  }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 5, 11), k.mat('#a57442')));
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.8; });

  // stone wall + tea house + bamboo + watchtower + front torii
  for (let i = 0; i < 8; i++) k.addBox(k.root, 0.45, 0.42, 0.3, -2.1 + i * 0.45, 0.2, 2.5, i % 2 ? '#9ba19b' : '#8d958e', { rough: 0.95 });
  addGableHouse(k, -4.25, 0.05, 2.65, 1.55, 1.1, 1.3, '#d9c39b', '#6c5a42', 0.3);
  k.addBox(k.root, 1.45, 0.05, 1.1, -4.05, 0.95, 3.55, '#d95a3d', { rx: 0.25 });
  // bamboo grove
  for (const [x, z, h] of [[3.6, 0.1, 2.0], [3.95, -0.35, 2.2], [4.3, 0.35, 1.8], [4.65, -0.15, 2.1], [3.55, 0.8, 1.6]]) {
    k.addCyl(k.root, 0.045, 0.055, h, 5, x, h / 2, z, '#6ea24c');
    k.addBox(k.root, 0.28, 0.03, 0.08, x + 0.12, h * 0.72, z, '#5a8f42', { rz: -0.3, cast: false });
  }
  // wooden watchtower right
  const tw = new THREE.Group();
  tw.position.set(4.55, 0.05, -1.8);
  k.root.add(tw);
  for (const sx of [-0.42, 0.42]) for (const sz of [-0.42, 0.42]) {
    k.addBox(tw, 0.07, 2.1, 0.07, sx, 1.05, sz, '#8a6238');
  }
  k.addBox(tw, 1.1, 0.12, 1.1, 0, 2.1, 0, '#a57442');
  k.addBox(tw, 1.25, 0.4, 1.25, 0, 2.36, 0, '#a57442');
  k.addBox(tw, 1.5, 0.1, 1.5, 0, 2.62, 0, '#6d5438');
  addTorii(3.95, 0.06, 2.2, 0.62, -0.3);
  // stone lanterns
  for (const [x, z] of [[-1.9, 0.7], [1.9, 0.85], [2.7, 2.4]]) {
    k.addCyl(k.root, 0.08, 0.12, 0.45, 6, x, 0.24, z, '#a2a69f');
    k.addBox(k.root, 0.24, 0.2, 0.24, x, 0.56, z, k.glassMat);
    k.addCyl(k.root, 0.05, 0.26, 0.22, 4, x, 0.76, z, '#91968e', { ry: Math.PI / 4 });
  }
}

export function SakuraToriiShrine({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: SakuraToriiShrineProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 22, 30], target: [0, 1.8, 0], fov: 20, bg: '#edecf2' },
    buildSakuraShrine,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Sakura Torii Shrine diorama" />;
}

export default SakuraToriiShrine;
