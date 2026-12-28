const fs=require('fs');
const src=fs.readFileSync('src/models/items/JourneyDiorama.tsx','utf8');
// find edgeFade + FOOT constants
const em=src.match(/const FOOT_RX[^;]*;/); console.log(em&&em[0]);
const e2=src.match(/const FOOT_RZ[^;]*;/); console.log(e2&&e2[0]);
const e3=src.match(/function edgeFade[\s\S]{0,400}?\n}/); console.log(e3&&e3[0]);
