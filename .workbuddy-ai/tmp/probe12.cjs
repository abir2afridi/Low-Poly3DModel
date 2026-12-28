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
const t2=flat-0.02/L;const p=curve.getPointAt(t2), tg=curve.getTangentAt(t2);
console.log('portal',p.x.toFixed(2),p.z.toFixed(2),'tan',tg.x.toFixed(2),tg.z.toFixed(2));
console.log('bore dir (local -Z) should equal tan:',tg.x.toFixed(3),tg.z.toFixed(3));
// chord
const under=curve.getPointAt((flat+ramp)/2);const dx=under.x-p.x,dz=under.z-p.z,dl=Math.hypot(dx,dz);
console.log('chordDir',(dx/dl).toFixed(3),(dz/dl).toFixed(3),'boreEnd',(p.x+dx/dl*2.5).toFixed(2),(p.z+dz/dl*2.5).toFixed(2));
const POOL={x:3.7,z:-1.45,bx:2.12,bz:1.68};
const rng=(x,z)=>Math.pow((Math.abs(x)/5.95)**4+(Math.abs(z)/5.2)**4,0.25);
const pr=(x,z)=>Math.hypot((x-POOL.x)/POOL.bx,(z-POOL.z)/POOL.bz);
for(const [x,z] of [[5.28,-2.4],[5.1,-2.95],[4.5,-3.2],[3.5,-3.15],[5.6,-1.2],[5.7,1.5],[6.1,0.4],[6.2,-0.6],[5.9,-1.6]]){
  console.log(x,z,'poolPr',pr(x,z).toFixed(2),'rn',rng(x,z).toFixed(3));
}
