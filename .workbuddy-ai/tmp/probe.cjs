const fs=require('fs');
const src=fs.readFileSync('src/models/items/JourneyDiorama.tsx','utf8');
const m=src.match(/const LOOP_POINTS: V3\[\] = \[([\s\S]*?)\n\];/);
const body=m[1].replace(/ROAD_Y/g,'0.185');
// LOOP_POINTS start after the ramp (underground) -> flat part is near the END of the array.
// Reproduce the real curve: it starts at the left tunnel and runs flat to the right ramp.
const pts=[];
const re=/\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]/g;
let mm;
while((mm=re.exec(body))){pts.push([parseFloat(mm[1]),parseFloat(mm[2]),parseFloat(mm[3])]);}
console.log('points parsed:',pts.length);
const THREE=require('three');
const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(p[0],p[1],p[2])),true,'catmullrom',0.5);
curve.arcLengthDivisions=800;
const L=curve.getLength();
console.log('loop length',L.toFixed(2));
let exited=false, flat=0, ramp=0;
for(let i=0;i<=800;i++){
  const t=i/800; const y=curve.getPointAt(t).y;
  if(!exited && t>0.15 && y<0.17){exited=true; flat=t;}
  if(exited && y<-0.58){ramp=t;break;}
}
console.log('FLAT_END_T',flat.toFixed(4),'RAMP_END_T',ramp.toFixed(4));
for(const tt of [flat-0.02,flat,flat+0.01,flat+0.02,flat+0.04]){
  const p=curve.getPointAt(tt), tan=curve.getTangentAt(tt);
  console.log('t',tt.toFixed(3),'pos',p.x.toFixed(2),p.y.toFixed(2),p.z.toFixed(2),'tan',tan.x.toFixed(2),tan.z.toFixed(2));
}
for(let i=0;i<=44;i++){
  const t=i/44;
  const p=curve.getPointAt(t);
  const tan=curve.getTangentAt(t);
  console.log(t.toFixed(3),'y='+p.y.toFixed(2),'x='+p.x.toFixed(2),'z='+p.z.toFixed(2),'tan=('+tan.x.toFixed(2)+','+tan.z.toFixed(2)+')');
}
