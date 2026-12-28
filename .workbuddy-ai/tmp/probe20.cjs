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
const t2=flat-0.02/L;const p=curve.getPointAt(t2),tg=curve.getTangentAt(t2);
console.log('portal',p.x.toFixed(2),p.z.toFixed(2),'tan',tg.x.toFixed(2),tg.z.toFixed(2));
for(const t of [flat-0.01,flat,flat+0.01,flat+0.02,flat+0.03,flat+0.04,flat+0.05]){
 const q=curve.getPointAt(t);console.log('t',t.toFixed(4),'x',q.x.toFixed(2),'y',q.y.toFixed(2),'z',q.z.toFixed(2),'distFromPortal',((t-t2)*L).toFixed(2));
}
const under=curve.getPointAt((flat+ramp)/2);const dx=under.x-p.x,dz=under.z-p.z,dl=Math.hypot(dx,dz);
console.log('chord',(dx/dl).toFixed(3),(dz/dl).toFixed(3));
