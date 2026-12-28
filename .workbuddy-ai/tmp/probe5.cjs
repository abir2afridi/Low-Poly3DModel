const fs=require('fs');
const THREE=require('three');
const src=fs.readFileSync('src/models/items/JourneyDiorama.tsx','utf8');
const m=src.match(/const LOOP_POINTS: V3\[\] = \[([\s\S]*?)\];/);
let body=m[1].replace(/ROAD_Y/g,'0.185');
const pts=[...body.matchAll(/\[(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)\]/g)].map(a=>[+a[1],+a[2],+a[3]]);
console.log('pts',pts.length);
const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),true,'catmullrom',0.5);
curve.arcLengthDivisions=800;
const L=curve.getLength();
console.log('len',L.toFixed(3));
let flat=0.46, ramp=0.56, ex=false;
for(let i=0;i<=800;i++){const t=i/800;const y=curve.getPointAt(t).y;
 if(!ex&&t>0.15&&y<0.17){ex=true;flat=t;}
 if(ex&&y<-0.58){ramp=t;break;}}
console.log('FLAT_END_T',flat.toFixed(4),'RAMP_END_T',ramp.toFixed(4));
for(const t of [0.38,0.40,0.42,0.425,0.43,0.435,0.44,0.4437,0.45,0.455,0.46]){
  const p=curve.getPointAt(t), tg=curve.getTangentAt(t);
  console.log(t.toFixed(4),'x',p.x.toFixed(3),'y',p.y.toFixed(3),'z',p.z.toFixed(3),'tanx',tg.x.toFixed(3),'tanz',tg.z.toFixed(3),'yaw',(Math.atan2(tg.x,tg.z)).toFixed(3));
}
