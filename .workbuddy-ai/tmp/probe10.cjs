const fs=require('fs');
const THREE=require('three');
const src=fs.readFileSync('src/models/items/JourneyDiorama.tsx','utf8');
const m=src.match(/const LOOP_POINTS: V3\[\] = \[([\s\S]*?)\];/);
let body=m[1].replace(/ROAD_Y/g,'0.185');
const pts=[...body.matchAll(/\[(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)\]/g)].map(a=>[+a[1],+a[2],+a[3]]);
const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),true,'catmullrom',0.5);
curve.arcLengthDivisions=800;
// road polyline for distance
const samp=[];for(let i=0;i<=200;i++){const q=curve.getPointAt(i/200);samp.push([q.x,q.z]);}
function roadDist(x,z){let best=1e9;for(let i=0;i<samp.length-1;i++){const a=samp[i],b=samp[i+1];const dx=b[0]-a[0],dz=b[1]-a[1];const l2=dx*dx+dz*dz||1;const u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2));const d=Math.hypot(x-(a[0]+dx*u),z-(a[1]+dz*u));if(d<best)best=d;}return best;}
const POOL={x:3.7,z:-1.45,bx:2.12,bz:1.68};
for(const [x,z] of [[4.2,0.55],[4.55,0.3],[4.35,-0.15],[4.6,0.9],[5.0,0.4],[6.45,-1.5],[6.55,-0.55],[5.66,-1.59],[5.9,-0.9],[6.0,-1.0]]){
  const pr=Math.hypot((x-POOL.x)/POOL.bx,(z-POOL.z)/POOL.bz);
  const rn=Math.pow((Math.abs(x)/5.95)**4+(Math.abs(z)/5.2)**4,0.25);
  console.log(x,z,'| poolPr',pr.toFixed(2),'| islandRn',rn.toFixed(3),'| roadDist',roadDist(x,z).toFixed(2));
}
