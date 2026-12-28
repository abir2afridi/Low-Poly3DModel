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
const rng=(x,z)=>Math.pow((Math.abs(x)/6.75)**4+(Math.abs(z)/5.75)**4,0.25);
const POOL={x:3.7,z:-1.45,bx:2.12,bz:1.68};
const pr=(x,z)=>Math.hypot((x-POOL.x)/POOL.bx,(z-POOL.z)/POOL.bz);
console.log('portal at 5.76,1.31');
for(const [x,z] of [[6.15,0.7],[6.3,0.45],[6.25,1.05],[6.1,1.6],[6.35,1.5],[6.05,0.1],[6.4,0.9],[6.0,2.1],[6.45,0.2]]){
  console.log(x,z,'rn',rng(x,z).toFixed(3),'roadD',roadDist(x,z).toFixed(2),'poolPr',pr(x,z).toFixed(2));
}
console.log('--- final picks ---');
for(const [x,z] of [[6.2,0.75],[6.42,1.45],[6.35,1.35],[6.15,0.85],[6.5,0.95],[6.3,1.2]]){
  console.log(x,z,'rn',rng(x,z).toFixed(3),'roadD',roadDist(x,z).toFixed(2),'poolPr',pr(x,z).toFixed(2));
}
