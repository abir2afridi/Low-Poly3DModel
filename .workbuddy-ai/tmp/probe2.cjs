const fs=require('fs');
const src=fs.readFileSync('src/models/items/JourneyDiorama.tsx','utf8');
const m=src.match(/const LOOP_POINTS: V3\[\] = \[([\s\S]*?)\n\];/);
const body=m[1].replace(/ROAD_Y/g,'0.185');
const re=/\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]/g;
const pts=[];let mm;
while((mm=re.exec(body))){pts.push([parseFloat(mm[1]),parseFloat(mm[2]),parseFloat(mm[3])]);}
const THREE=require('three');
const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(p[0],p[1],p[2])),true,'catmullrom',0.5);
curve.arcLengthDivisions=800;
let exited=false,flat=0,ramp=0;
for(let i=0;i<=800;i++){const t=i/800,y=curve.getPointAt(t).y;
 if(!exited&&t>0.15&&y<0.17){exited=true;flat=t;}
 if(exited&&y<-0.58){ramp=t;break;}}
const P=curve.getPointAt(flat), T=curve.getTangentAt(flat);
console.log('portal pos', P.x.toFixed(3), P.y.toFixed(3), P.z.toFixed(3));
console.log('travel dir (tangent)', T.x.toFixed(3), T.z.toFixed(3));
// yaw used in code
const tan=T;
const yaw=Math.atan2(tan.x,tan.z)+Math.PI;
console.log('yaw used', yaw.toFixed(3), '=', (yaw*180/Math.PI).toFixed(1)+'deg');
// local +Z direction after yaw rotation about Y: (sin(yaw), cos(yaw))
const fz={x:Math.sin(yaw),z:Math.cos(yaw)};
const fx={x:Math.cos(yaw),z:-Math.sin(yaw)};
console.log('local +Z (face) ->', fz.x.toFixed(3), fz.z.toFixed(3));
console.log('local +X (span) ->', fx.x.toFixed(3), fx.z.toFixed(3));
console.log('bore (local -Z) ->', (-fz.x).toFixed(3), (-fz.z).toFixed(3));
// camera position
const target=new THREE.Vector3(0.77,0.68,-1.26);
const az=45*Math.PI/180, el=25*Math.PI/180, d=31;
const cam=new THREE.Vector3(target.x+d*Math.sin(az)*Math.cos(el), target.y+d*Math.sin(el), target.z+d*Math.cos(az)*Math.cos(el));
console.log('camera', cam.x.toFixed(2), cam.y.toFixed(2), cam.z.toFixed(2));
const toCam={x:cam.x-P.x,z:cam.z-P.z};
console.log('dir portal->camera', toCam.x.toFixed(2), toCam.z.toFixed(2), 'normalized', (toCam.x/Math.hypot(toCam.x,toCam.z)).toFixed(3), (toCam.z/Math.hypot(toCam.x,toCam.z)).toFixed(3));
console.log('face dot toCam:', ((fz.x*toCam.x+fz.z*toCam.z)/Math.hypot(toCam.x,toCam.z)).toFixed(3));
