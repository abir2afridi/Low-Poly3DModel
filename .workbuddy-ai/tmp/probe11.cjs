const fs=require('fs');
const THREE=require('three');
const src=fs.readFileSync('src/models/items/JourneyDiorama.tsx','utf8');
const m=src.match(/const LOOP_POINTS: V3\[\] = \[([\s\S]*?)\];/);
let body=m[1].replace(/ROAD_Y/g,'0.185');
const pts=[...body.matchAll(/\[(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)\]/g)].map(a=>[+a[1],+a[2],+a[3]]);
const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),true,'catmullrom',0.5);
curve.arcLengthDivisions=800;
const samp=[];for(let i=0;i<=300;i++){const q=curve.getPointAt(i/300);samp.push([q.x,q.z]);}
function roadDist(x,z){let best=1e9;for(let i=0;i<samp.length-1;i++){const a=samp[i],b=samp[i+1];const dx=b[0]-a[0],dz=b[1]-a[1];const l2=dx*dx+dz*dz||1;const u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2));const d=Math.hypot(x-(a[0]+dx*u),z-(a[1]+dz*u));if(d<best)best=d;}return best;}
let flat=0.46,ramp=0.56,ex=false;
for(let i=0;i<=800;i++){const t=i/800;const y=curve.getPointAt(t).y;
 if(!ex&&t>0.15&&y<0.17){ex=true;flat=t;}
 if(ex&&y<-0.58){ramp=t;break;}}
const L=curve.getLength();
console.log('flat',flat.toFixed(4),'ramp',ramp.toFixed(4),'L',L.toFixed(2));
const t2=flat-0.02/L;const p=curve.getPointAt(t2);
const under=curve.getPointAt((flat+ramp)/2);
const dx=under.x-p.x,dz=under.z-p.z,dl=Math.hypot(dx,dz);
console.log('portal',p.x.toFixed(2),p.z.toFixed(2),'chordDir',(dx/dl).toFixed(3),(dz/dl).toFixed(3));
console.log('boreEnd',(p.x+dx/dl*2.5).toFixed(2),(p.z+dz/dl*2.5).toFixed(2));
const POOL={x:3.7,z:-1.45,bx:2.12,bz:1.68};
for(const [x,z] of [[5.9,1.5],[5.75,0.6],[5.6,-0.4],[4.35,1.55],[4.0,1.9],[5.2,2.0],[5.55,1.75],[3.9,0.55],[4.6,-0.6]]){
  const pr=Math.hypot((x-POOL.x)/POOL.bx,(z-POOL.z)/POOL.bz);
  const rn=Math.pow((Math.abs(x)/5.95)**4+(Math.abs(z)/5.2)**4,0.25);
  console.log(x,z,'poolPr',pr.toFixed(2),'rn',rn.toFixed(3),'roadD',roadDist(x,z).toFixed(2));
}
