const fs=require('fs');
const THREE=require('three');
const src=fs.readFileSync('src/models/items/JourneyDiorama.tsx','utf8');
const m=src.match(/const LOOP_POINTS: V3\[\] = \[([\s\S]*?)\];/);
let body=m[1].replace(/ROAD_Y/g,'0.185');
const pts=[...body.matchAll(/\[(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)\]/g)].map(a=>[+a[1],+a[2],+a[3]]);
const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),true,'catmullrom',0.5);
curve.arcLengthDivisions=800;
const L=curve.getLength();
let flat=0.46,ramp=0.56,ex=false;
for(let i=0;i<=800;i++){const t=i/800;const y=curve.getPointAt(t).y;
 if(!ex&&t>0.15&&y<0.17){ex=true;flat=t;}
 if(ex&&y<-0.58){ramp=t;break;}}
const t2=flat-0.018/L;
const p=curve.getPointAt(t2), tg=curve.getTangentAt(t2);
console.log('portal pos', p.x.toFixed(2), p.z.toFixed(2), 'tan', tg.x.toFixed(2), tg.z.toFixed(2));
console.log('bore world z range (local -Z):', (p.z-3.0).toFixed(2), '..', p.z.toFixed(2));
console.log('bore world x range:', (p.x-1.3).toFixed(2),'..',(p.x+1.3).toFixed(2));
// road centerline x/z at various t for the ramp region
for(const t of [0.46,0.47,0.4738,0.48,0.49,0.50,0.51,0.52,0.525]){
  const q=curve.getPointAt(t); console.log('t',t.toFixed(4),'x',q.x.toFixed(2),'y',q.y.toFixed(2),'z',q.z.toFixed(2));
}
console.log('POOL x3.7 z-1.45 rx2 rz1.55 -> x range 1.7..5.7, z range -3.0..0.1');
console.log('cliff towers z ~ -3.1 to -3.7, x 0.8..4.35');
console.log('monkey 5.25,-3.05  palm 5.15,-3.55');
