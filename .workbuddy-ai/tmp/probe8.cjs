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
console.log('flat',flat.toFixed(4),'ramp',ramp.toFixed(4),'L',L.toFixed(2));
const t2=flat-0.018/L;
const p=curve.getPointAt(t2);
console.log('portal', p.x.toFixed(2), p.z.toFixed(2));
// chord direction from portal to the ramp-underground point
const under=curve.getPointAt((flat+ramp)/2);
console.log('mid-underground', under.x.toFixed(2), under.y.toFixed(2), under.z.toFixed(2));
const dx=under.x-p.x, dz=under.z-p.z;
const dl=Math.hypot(dx,dz);
console.log('chord dir', (dx/dl).toFixed(3), (dz/dl).toFixed(3), 'len', dl.toFixed(2));
const chordYaw=Math.atan2(dx,dz);
console.log('chordYaw', chordYaw.toFixed(3));
// face must point back up the road: incoming tangent at portal reversed
const tg=curve.getTangentAt(t2);
console.log('tan at portal', tg.x.toFixed(3), tg.z.toFixed(3));
// local +Z after yaw = chordYaw+PI  -> points opposite of chord (back toward road)
const yaw=chordYaw+Math.PI;
const lz={x:Math.sin(yaw),z:Math.cos(yaw)};
console.log('localZ(world)', lz.x.toFixed(3), lz.z.toFixed(3));
const cam={x:20.64,z:18.61};
const cdx=cam.x-p.x, cdz=cam.z-p.z, cl=Math.hypot(cdx,cdz);
console.log('dot(face,toCam)', (lz.x*cdx/cl+lz.z*cdz/cl).toFixed(3));
// bore axis = -localZ = chord dir
console.log('bore end (portal + 2.6*chord)', (p.x+dx/dl*2.6).toFixed(2), (p.z+dz/dl*2.6).toFixed(2));
console.log('monkey 5.25,-3.05 | palm 5.15,-3.55 | cliffR 4.35,-3.15');
