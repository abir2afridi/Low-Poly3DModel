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
console.log('FLAT_END_T',flat.toFixed(4));
const t2 = flat - 0.018/L;
const p=curve.getPointAt(t2), tg=curve.getTangentAt(t2);
console.log('t2',t2.toFixed(4),'pos',p.x.toFixed(3),p.y.toFixed(3),p.z.toFixed(3));
console.log('tan',tg.x.toFixed(3),tg.z.toFixed(3));
console.log('portalYaw(atan2+PI)',(Math.atan2(tg.x,tg.z)+Math.PI).toFixed(3));
// camera direction: camera at approx (20.6,13.8,18.6) looking at origin-ish
const cam={x:20.64,y:13.78,z:18.61};
const dx=cam.x-p.x, dz=cam.z-p.z;
const ndl=Math.hypot(dx,dz);
console.log('dirToCam', (dx/ndl).toFixed(3), (dz/ndl).toFixed(3));
// local +Z after yaw
const yaw=Math.atan2(tg.x,tg.z)+Math.PI;
const lz={x:Math.sin(yaw),z:Math.cos(yaw)};
console.log('localZ world',lz.x.toFixed(3),lz.z.toFixed(3));
console.log('dot with dirToCam', (lz.x*dx/ndl+lz.z*dz/ndl).toFixed(3));
