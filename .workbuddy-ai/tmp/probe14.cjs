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
const rng=(x,z)=>Math.pow((Math.abs(x)/6.75)**4+(Math.abs(z)/5.75)**4,0.25);
// trace the road during the bore depth (first 2.4 units after portal) to check straightness
const dStart=t2;
for(let d=0;d<=2.6;d+=0.4){
  const t=dStart+d/L;const q=curve.getPointAt(t);
  console.log('  +'+d.toFixed(1),'x',q.x.toFixed(2),'y',q.y.toFixed(2),'z',q.z.toFixed(2),'rn',rng(q.x,q.z).toFixed(3));
}
// right corner candidates for monkey/palm
for(const [x,z] of [[6.35,0.35],[6.45,0.15],[6.3,-0.1],[6.5,0.5],[6.2,0.3],[6.6,-0.2]]){
  console.log('spot',x,z,'rn',rng(x,z).toFixed(3));
}
// road distance helper
const samp=[];for(let i=0;i<=300;i++){const q=curve.getPointAt(i/300);samp.push([q.x,q.z]);}
function roadDist(x,z){let best=1e9;for(let i=0;i<samp.length-1;i++){const a=samp[i],b=samp[i+1];const dx=b[0]-a[0],dz=b[1]-a[1];const l2=dx*dx+dz*dz||1;const u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2));const d=Math.hypot(x-(a[0]+dx*u),z-(a[1]+dz*u));if(d<best)best=d;}return best;}
const POOL={x:3.7,z:-1.45,bx:2.12,bz:1.68};
const pr=(x,z)=>Math.hypot((x-POOL.x)/POOL.bx,(z-POOL.z)/POOL.bz);
console.log('--- candidates (need rn<0.93, roadDist>1.3, poolPr>1.15) ---');
for(const [x,z] of [[6.45,1.85],[6.55,1.6],[6.4,2.1],[5.6,0.6],[5.3,0.9],[5.5,1.1],[5.25,0.3],[5.1,1.4],[5.7,-0.3],[5.45,-0.6],[5.9,-0.9]]){
  console.log(x,z,'rn',rng(x,z).toFixed(3),'roadD',roadDist(x,z).toFixed(2),'poolPr',pr(x,z).toFixed(2));
}
