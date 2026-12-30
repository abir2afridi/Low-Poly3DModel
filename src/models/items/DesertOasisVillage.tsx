import React from 'react';
import * as THREE from 'three';
import {
  DioramaShell, addGableHouse, addPalm, addPuff,
  hash2D, useDiorama, type DioramaProps, type Kit,
} from './dioramaKit';

export interface DesertOasisVillageProps extends DioramaProps {}

function buildDesertVillage(k: Kit) {
  const H = 6.2;
  // layered sandstone plinth with carved cave holes
  const c = 0.9;
  const poly: Array<[number, number]> = [
    [-H + c, -H], [H - c, -H], [H, -H + c], [H, H - c],
    [H - c, H], [-H + c, H], [-H, H - c], [-H, -H + c],
  ];
  const rows: Array<[number, number, string]> = [
    [0, 1.0, '#dfb983'], [-0.35, 1.02, '#d6a971'], [-0.72, 1.03, '#c48f5c'],
    [-1.05, 1.01, '#b88050'], [-1.4, 0.97, '#a56e44'],
  ];
  const pos: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const [ya, fa, ca] = rows[i];
    const [yb, fb, cb] = rows[i + 1];
    for (let e = 0; e < poly.length; e++) {
      const p0 = poly[e];
      const p1 = poly[(e + 1) % poly.length];
      for (let s = 0; s < 4; s++) {
        const t0 = s / 4, t1 = (s + 1) / 4;
        const ax = p0[0] + (p1[0] - p0[0]) * t0;
        const az = p0[1] + (p1[1] - p0[1]) * t0;
        const bx = p0[0] + (p1[0] - p0[0]) * t1;
        const bz = p0[1] + (p1[1] - p0[1]) * t1;
        const j = hash2D(e * 3.1 + s * 1.7, i * 2.3);
        const cc = new THREE.Color(s % 2 ? ca : cb).multiplyScalar(0.9 + j * 0.18);
        k.pushTri(pos, col, [ax * fa, ya, az * fa], [bx * fa, ya, bz * fa], [bx * fb, yb, bz * fb], cc);
        k.pushTri(pos, col, [ax * fa, ya, az * fa], [bx * fb, yb, bz * fb], [ax * fb, yb, az * fb], cc);
      }
    }
  }
  for (let e = 0; e < poly.length; e++) {
    k.pushTri(pos, col, [poly[e][0] * 0.97, -1.4, poly[e][1] * 0.97], [0, -1.46, 0], [poly[(e + 1) % poly.length][0] * 0.97, -1.4, poly[(e + 1) % poly.length][1] * 0.97], new THREE.Color('#a56e44'));
  }
  k.root.add(new THREE.Mesh(k.finishGeo(pos, col), k.vcMat));
  k.addShadow(0.72, 22);
  // top sand surface with faceted tone variation
  const sPos: number[] = [];
  const sCol: number[] = [];
  const N = 14;
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const x0 = -H + (2 * H * ix) / N, x1 = -H + (2 * H * (ix + 1)) / N;
      const z0 = -H + (2 * H * iz) / N, z1 = -H + (2 * H * (iz + 1)) / N;
      const j = hash2D(ix * 1.7, iz * 2.1);
      const cc = new THREE.Color(j > 0.7 ? '#e6c391' : j > 0.35 ? '#d8b17d' : '#cfa472');
      k.pushQuadUp(sPos, sCol, [x0, 0.02, z0], [x1, 0.02, z0], [x1, 0.02, z1], [x0, 0.02, z1], cc);
    }
  }
  k.root.add(new THREE.Mesh(k.finishGeo(sPos, sCol), k.vcMatDS));
  // cave openings along front edge
  for (const [x, z, r] of [[-3.2, 5.95, 0.55], [0.2, 6.05, 0.62], [3.4, 5.95, 0.5]]) {
    k.addCyl(k.root, r, r, 0.35, 7, x, -0.85, z, '#583c28', { rx: Math.PI / 2 });
    k.addRock(k.root, r * 0.9, x - r * 0.8, -0.75, z - 0.05, '#b7895a', 0.8, 0.8, 0.6, x);
    k.addRock(k.root, r * 0.9, x + r * 0.8, -0.75, z - 0.05, '#b7895a', 0.8, 0.8, 0.6, -x);
  }

  // elevated sandstone plateau at back-center with adobe fortress
  k.addCyl(k.root, 3.1, 3.7, 1.55, 8, -0.15, 0.78, -2.85, '#c48d5b', { rough: 0.94 });
  k.addCyl(k.root, 2.6, 2.9, 0.25, 8, -0.15, 1.65, -2.85, '#e0bb88');
  const fort = new THREE.Group();
  fort.position.set(-0.15, 1.78, -2.85);
  k.root.add(fort);
  k.addBox(fort, 2.2, 1.85, 1.8, 0, 0.92, 0, '#d9b282');
  k.addBox(fort, 1.45, 2.7, 1.45, -0.15, 1.35, -0.35, '#e4c398');
  k.addBox(fort, 1.6, 0.2, 1.6, -0.15, 2.75, -0.35, '#c89a67');
  for (const sx of [-1, 1]) {
    k.addBox(fort, 0.42, 0.42, 0.42, sx * 0.95, 2.02, 0.72, '#d9b282');
    k.addBox(fort, 0.55, 0.12, 0.55, sx * 0.95, 2.3, 0.72, '#b88452');
  }
  // arch windows & banners
  for (const wx of [-0.55, 0.45]) {
    k.addCyl(fort, 0.2, 0.2, 0.12, 8, wx, 1.25, 0.92, '#5b3d2a', { rx: Math.PI / 2 });
    k.addBox(fort, 0.4, 0.7, 0.08, wx, 0.85, 0.92, '#4a3122', { cast: false });
  }
  k.addBox(fort, 0.12, 0.65, 0.04, 0.65, 2.1, 0.75, '#3f8fb0', { cast: false });
  k.addBox(fort, 0.12, 0.55, 0.04, -0.8, 1.6, 0.75, '#d95a3d', { cast: false });
  // ladder leaning on fortress
  for (const sx of [-0.16, 0.16]) k.addRod(fort, 0.9 + sx, 0.1, 1.2, 0.9 + sx, 2.6, 0.8, 0.035, '#8a5f37');
  for (let i = 0; i < 7; i++) k.addBox(fort, 0.36, 0.04, 0.05, 0.9, 0.35 + i * 0.32, 1.2 - i * 0.055, '#a57442', { cast: false });

  // adobe village houses with domes on left
  const addAdobe = (x: number, y: number, z: number, w: number, h: number, d: number, dome = false, ry = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    k.root.add(g);
    k.addBox(g, w, h, d, 0, h / 2, 0, '#e3c398');
    k.addBox(g, w + 0.12, 0.1, d + 0.12, 0, h + 0.05, 0, '#c99969');
    if (dome) {
      const domeM = new THREE.Mesh(new THREE.SphereGeometry(w * 0.38, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), k.mat('#efe0c2', 0.85));
      domeM.position.set(0, h + 0.08, 0);
      domeM.castShadow = true;
      g.add(domeM);
    }
    k.addBox(g, 0.42, 0.72, 0.08, 0, 0.36, d / 2 + 0.04, '#6b452e');
    k.addBox(g, 0.36, 0.34, 0.08, w * 0.28, h * 0.62, d / 2 + 0.04, '#4a5a68', { cast: false });
    k.addCyl(g, 0.22, 0.22, 0.14, 8, -w * 0.28, h * 0.7, d / 2 + 0.05, '#c95a3d', { rx: Math.PI / 2 });
    return g;
  };
  addAdobe(-3.25, 0.65, -2.1, 1.55, 1.25, 1.35, true, 0.25);
  addAdobe(-4.4, 0.12, -0.25, 1.35, 1.05, 1.15, false, 0.4);
  addAdobe(-2.2, 0.65, -0.8, 1.2, 0.95, 1.05, false, -0.3);
  // colorful awnings & rugs
  for (const [x, z, c] of [[-3.0, -1.2, '#d65a40'], [-4.15, 0.6, '#3f8ea8']] as Array<[number, number, string]>) {
    k.addBox(k.root, 1.15, 0.04, 0.8, x, 1.05, z, c, { rx: 0.25 });
    k.addBox(k.root, 0.04, 0.9, 0.04, x - 0.5, 0.6, z + 0.3, '#8a5f37');
    k.addBox(k.root, 0.04, 0.9, 0.04, x + 0.5, 0.6, z + 0.3, '#8a5f37');
  }

  // oasis pool with waterfalls
  k.addCyl(k.root, 2.35, 2.35, 0.08, 16, -0.3, 0.07, 1.55, '#45bcc4', { rough: 0.16 });
  k.addCyl(k.root, 2.55, 2.55, 0.04, 16, -0.3, 0.04, 1.55, '#c9a06c');
  const lotus = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const a = i * 2.3;
    k.addCyl(lotus, 0.12, 0.12, 0.02, 7, Math.cos(a) * 1.5, 0.13, Math.sin(a) * 1.1, '#5d9c56', { cast: false });
  }
  lotus.position.set(-0.3, 0, 1.55);
  k.root.add(lotus);
  // waterfall cascades from upper right cliff into pool
  for (const [x, z, y0, hgt] of [[1.65, -0.45, 1.25, 1.2], [2.35, 0.15, 0.95, 0.9]]) {
    const p: number[] = [];
    const c: number[] = [];
    for (let i = 0; i < 6; i++) {
      const ya = y0 - (i / 6) * hgt;
      const yb = y0 - ((i + 1) / 6) * hgt;
      const cc = i % 2 ? new THREE.Color('#d7f4f4') : new THREE.Color('#5fc6d1');
      k.pushQuadUp(p, c, [x - 0.35, ya, z], [x + 0.35, ya, z], [x + 0.35, yb, z + 0.15], [x - 0.35, yb, z + 0.15], cc);
    }
    k.root.add(new THREE.Mesh(k.finishGeo(p, c), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.85, side: THREE.DoubleSide })));
  }
  // waterwheel on right
  const wheel = new THREE.Group();
  wheel.position.set(2.4, 0.65, 1.1);
  wheel.rotation.y = 0.6;
  k.root.add(wheel);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.addBox(wheel, 0.62, 0.06, 0.1, 0, Math.cos(a) * 0.75, Math.sin(a) * 0.75, '#8a5f37', { rz: -a });
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 5, 12), k.mat('#a57442', 0.88));
  wheel.add(rim);
  k.addBox(k.root, 0.1, 1.2, 0.1, 2.4, 0.6, 1.1, '#6b4729');
  k.ticks.push(({ t }) => { wheel.rotation.x = t * 0.9; });

  // palm trees
  for (const [x, z, s, lean] of [
    [-4.8, -1.9, 0.95, 0.08], [-3.9, 0.85, 1.05, -0.06], [-2.5, 1.6, 0.85, 0.1],
    [-1.7, 3.55, 0.95, 0.05], [1.55, -1.9, 0.9, -0.1], [2.95, -0.45, 1.0, 0.06],
    [3.2, 2.45, 0.9, -0.08], [-0.4, -3.95, 0.8, 0.04], [4.4, -2.2, 0.75, 0.1],
    [-4.7, 3.4, 0.75, -0.05],
  ]) addPalm(k, x, 0.06, z, s, lean);

  // right stairs & ruined sandstone arches
  for (let i = 0; i < 9; i++) {
    k.addBox(k.root, 1.1, 0.14, 0.32, 4.2 + i * 0.14, 0.12 + i * 0.14, -1.2 + i * 0.32, i % 2 ? '#d6ae7b' : '#c99c68');
  }
  for (const [x, z, h] of [[4.4, -3.9, 1.5], [5.15, -2.8, 1.1]]) {
    k.addBox(k.root, 0.35, h, 0.35, x - 0.45, h / 2, z, '#cfa06c');
    k.addBox(k.root, 0.35, h, 0.35, x + 0.45, h / 2, z, '#cfa06c');
    k.addBox(k.root, 1.25, 0.3, 0.38, x, h + 0.1, z, '#dcb381');
  }

  // tent, market rugs, jars, cacti, campfire
  const tent = new THREE.Group();
  tent.position.set(1.0, 0.05, 3.85);
  tent.rotation.y = -0.35;
  k.root.add(tent);
  const tp: number[] = [];
  const tc: number[] = [];
  k.pushTri(tp, tc, [-0.75, 0, -0.55], [0.75, 0, -0.55], [0, 0.9, -0.55], new THREE.Color('#e8dcc5'));
  k.pushTri(tp, tc, [-0.75, 0, 0.55], [0, 0.9, 0.55], [0.75, 0, 0.55], new THREE.Color('#e8dcc5'));
  k.pushQuadUp(tp, tc, [-0.75, 0, -0.55], [0, 0.9, -0.55], [0, 0.9, 0.55], [-0.75, 0, 0.55], new THREE.Color('#f3ead8'));
  k.pushQuadUp(tp, tc, [0, 0.9, -0.55], [0.75, 0, -0.55], [0.75, 0, 0.55], [0, 0.9, 0.55], new THREE.Color('#e0d1b6'));
  tent.add(new THREE.Mesh(k.finishGeo(tp, tc), k.vcMatDS));
  for (const [x, z, c] of [[-2.1, 3.2, '#c95640'], [3.3, 3.5, '#3e8fa6']] as Array<[number, number, string]>) {
    k.addBox(k.root, 1.05, 0.025, 0.75, x, 0.05, z, c, { ry: 0.3, cast: false });
  }
  for (const [x, z] of [[-3.2, 2.6], [-2.8, 2.9], [2.6, 3.9], [4.5, 1.1]]) {
    k.addCyl(k.root, 0.11, 0.15, 0.32, 7, x, 0.18, z, '#b8683e');
  }
  for (const [x, z] of [[5.1, 3.6], [4.7, 4.6], [-5.1, 1.5]]) {
    k.addCyl(k.root, 0.11, 0.13, 0.8, 6, x, 0.42, z, '#578a48');
    k.addBox(k.root, 0.36, 0.1, 0.1, x, 0.55, z, '#578a48', { cast: false });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.addRock(k.root, 0.11, 2.1 + Math.cos(a) * 0.35, 0.1, 4.2 + Math.sin(a) * 0.35, '#a28362');
  }
  k.addCyl(k.root, 0.02, 0.18, 0.36, 6, 2.1, 0.28, 4.2, '#ff9b2c', { emissive: 0.4 });
  k.addGlow(2.1, 0.4, 4.2, 0.9, 0.35);
  // small birds
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    k.addBox(g, 0.22, 0.02, 0.06, -0.06, 0, 0, '#50423a', { cast: false, rz: 0.3 });
    k.addBox(g, 0.22, 0.02, 0.06, 0.06, 0, 0, '#50423a', { cast: false, rz: -0.3 });
    g.position.set(-4.5 + i * 0.6, 4.2 + i * 0.3, -3.0);
    k.root.add(g);
  }
}

export function DesertOasisVillage({ className = '', playing = true, speed = 1, skyMode = 'day', weather = 'clear', stageTheme = 'light', resetSignal = 0 }: DesertOasisVillageProps) {
  const { containerRef, error } = useDiorama(
    { playing, speed, skyMode, weather, stageTheme, resetSignal },
    { pos: [27, 22, 30], target: [0, 1.6, 0], fov: 20, bg: '#eee9e1' },
    buildDesertVillage,
  );
  return <DioramaShell containerRef={containerRef} error={error} className={className} label="Interactive low-poly Desert Oasis Village diorama" />;
}

export default DesertOasisVillage;
