const { createCanvas } = require('@napi-rs/canvas'); const fs=require('fs');
const CV=require('./cv.js'), D=require('./demo.js');
const card=D.makeCardCanvas(createCanvas,'front',D.DEMO?D.DEMO.front:{L:3.35,R:2.65,T:3,B:3.2,wear:[{corner:1,amt:1}],nick:{edge:2,at:40,len:1.2,depth:0.45}});
const cx=card.getContext('2d'), id=cx.getImageData(0,0,card.width,card.height);
// add a nick on the right edge 30 mm down
const K=card.width/63; cx.fillStyle='#f7f5ee'; cx.save(); cx.beginPath(); cx.roundRect(0,0,card.width,card.height,3*K); cx.clip(); cx.fillRect(card.width-0.5*K,30*K,0.5*K,1.2*K); cx.restore();
const id2=cx.getImageData(0,0,card.width,card.height);
const q=[[220,200],[980,215],[970,1265],[210,1250]]; const ph=D.composePhoto({width:card.width,height:card.height,data:id2.data},q,1200,1460,3,CV);
const c=createCanvas(1200,1460); const x=c.getContext('2d'); const im=x.createImageData(1200,1460); im.data.set(ph.data); x.putImageData(im,0,0);
fs.writeFileSync('/tmp/wear.png', c.toBuffer('image/png')); console.log('ok');
