const fs=require('fs');
const src=fs.readFileSync('src/models/items/JourneyDiorama.tsx','utf8');
const m=src.match(/const LOOP_POINTS: V3\[\] = \[([\s\S]*?)\n\];/);
const body=m[1].replace(/ROAD_Y/g,'0.185');
const re=/\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]/g;
const pts=[];let mm;while((mm=re.exec(body))){pts.push([parseFloat(mm[1]),parseFloat(mm[2]),parseFloat(mm[3])]);}
const THREE=require('three');
const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(p[0],p[1],p[2])),true,'catmullrom',0.5);
curve.arcLengthDivisions=800;
let exited=false,flat=0,ramp=0;
for(let i=0;i<=800;i++){const t=i/800,y=curve.getPointAt(t).y;
 if(!exited&&t>0.15&&y<0.17){exited=true;flat=t;}
 if(exited&&y<-0.58){ramp=t;break;}}
const L=curve.getLength();
console.log('len',L.toFixed(2),'flat',flat.toFixed(4),'ramp',ramp.toFixed(4));
console.log('--- near flat end ---');
for(let t=flat-0.06;t<=flat+0.03;t+=0.01){
  const p=curve.getPointAt(t), tan=curve.getTangentAt(t);
  console.log('t',t.toFixed(3),'pos',p.x.toFixed(2),p.y.toFixed(2),p.z.toFixed(2),'dir',tan.x.toFixed(2),tan.z.toFixed(2),'arcFromStart',(t*L).toFixed(2));
}
