const { createCanvas } = require('@napi-rs/canvas'); const fs=require('fs');
const CV=require('./cv.js'), D=require('./demo.js');
const card=D.makeCardCanvas(createCanvas,'front',{L:3.6,R:2.4,T:3,B:3.05});
const id=card.getContext('2d').getImageData(0,0,card.width,card.height);
const q=[[220,200],[980,215],[970,1265],[210,1250]]; const ph=D.composePhoto({width:card.width,height:card.height,data:id.data},q,1200,1460,3,CV);
const c=createCanvas(1200,1460); const x=c.getContext('2d'); const im=x.createImageData(1200,1460); im.data.set(ph.data); x.putImageData(im,0,0);
fs.writeFileSync('/tmp/c60.png', c.toBuffer('image/png')); console.log('ok');
