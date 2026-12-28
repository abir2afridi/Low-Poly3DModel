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
for(const [x,z] of [[p.x,p.z],[5.23,2.63],[6.3,0.9],[6.4,0.2],[6.2,1.6],[6.6,0.6],[6.2,-0.6],[6.4,-1.2],[5.8,-2.0],[5.6,2.4]]){
  console.log(x.toFixed(2),z.toFixed(2),'rn',rng(x,z).toFixed(3));
}
