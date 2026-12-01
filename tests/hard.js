const { createCanvas } = require('@napi-rs/canvas');
const CV=require('./cv.js'), D=require('./demo.js');
function rnd(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function bg(kind,w,h,seed){
  const c=createCanvas(w,h), x=c.getContext('2d'), R=rnd(seed);
  if(kind==='wood'){ x.fillStyle='#b98a5a'; x.fillRect(0,0,w,h); for(let i=0;i<220;i++){ x.strokeStyle=`rgba(${80+R()*60|0},${50+R()*30|0},${20+R()*20|0},${0.15+R()*0.25})`; x.lineWidth=1+R()*5; const y=R()*h; x.beginPath(); x.moveTo(0,y); x.bezierCurveTo(w*.3,y+R()*30-15,w*.6,y+R()*30-15,w,y+R()*20-10); x.stroke(); } }
  else if(kind==='clutter'){ x.fillStyle='#3a3f47'; x.fillRect(0,0,w,h);
    x.fillStyle='#f4f2ec'; x.save(); x.translate(w*0.05,h*0.62); x.rotate(-0.2); x.fillRect(0,0,w*0.5,h*0.6); x.restore(); // paper sheet
    x.fillStyle='#111'; x.beginPath(); x.roundRect(w*0.78,h*0.05,w*0.3,h*0.45,40); x.fill(); // phone
    x.fillStyle='#E9C12F'; x.save(); x.translate(w*0.86,h*0.6); x.rotate(0.35); x.fillRect(0,0,w*0.45,h*0.6); x.restore(); // another card, partly off-frame
    x.strokeStyle='#aab'; x.lineWidth=3; for(let i=0;i<6;i++){x.beginPath();x.moveTo(R()*w,R()*h);x.lineTo(R()*w,R()*h);x.stroke();} }
  else if(kind==='white'){ x.fillStyle='#ecebe7'; x.fillRect(0,0,w,h); x.fillStyle='rgba(0,0,0,.18)'; }
  else { x.fillStyle='#2b2f36'; x.fillRect(0,0,w,h); }
  const id=x.getImageData(0,0,w,h); return {width:w,height:h,data:id.data};
}
function shadow(img,q,dx,dy){ // darken a soft offset quad region
  const xs=q.map(p=>p[0]), ys=q.map(p=>p[1]); const x0=Math.min(...xs)+dx,x1=Math.max(...xs)+dx,y0=Math.min(...ys)+dy,y1=Math.max(...ys)+dy;
  for(let y=0;y<img.height;y++)for(let x=0;x<img.width;x++){ const ex=Math.max(x0-x,0,x-x1), ey=Math.max(y0-y,0,y-y1), e=Math.hypot(ex,ey); const f=e<1?0.55:Math.max(0,0.55-e/40); if(f>0){const p=(y*img.width+x)*4; for(let c=0;c<3;c++) img.data[p+c]*=1-f;} }
}
function hand(img,cx,cy,r){ for(let y=0;y<img.height;y++)for(let x=0;x<img.width;x++){ if(Math.hypot((x-cx)/1.4,y-cy)<r){const p=(y*img.width+x)*4; img.data[p]=214;img.data[p+1]=160;img.data[p+2]=130;} } }
const spec={L:3.6,R:2.4,T:3.0,B:3.2,wear:[]};
const cardC=D.makeCardCanvas(createCanvas,'front',spec); const cid=cardC.getContext('2d').getImageData(0,0,cardC.width,cardC.height); const card={width:cid.width,height:cid.height,data:cid.data};
const backC=D.makeCardCanvas(createCanvas,'back',{L:4,R:4,T:4.4,B:3.8}); const bid=backC.getContext('2d').getImageData(0,0,backC.width,backC.height); const back={width:bid.width,height:bid.height,data:bid.data};
const cases=[
 ['wood table', 'wood', [[420,330],[1180,370],[1150,1420],[380,1380]],1600,1800,card],
 ['cluttered desk','clutter',[[520,260],[1180,300],[1170,1230],[500,1200]],1600,1700,card],
 ['white desk + shadow','white',[[400,300],[1150,320],[1140,1370],[390,1350]],1500,1700,card,{shadow:[14,18]}],
 ['fills frame','dark',[[40,50],[1030,70],[1010,1440],[30,1420]],1080,1480,card],
 ['small in frame','wood',[[700,800],[1060,810],[1050,1310],[690,1300]],1800,2000,card],
 ['steep angle + rotate','clutter',[[560,300],[1150,420],[1060,1300],[430,1150]],1600,1700,card],
 ['hand over corner','dark',[[400,300],[1150,320],[1140,1370],[390,1350]],1500,1700,card,{hand:[1150,1390,150]}],
 ['back on wood','wood',[[420,330],[1180,370],[1150,1420],[380,1380]],1600,1800,back],
 ['landscape orientation','dark',[[250,500],[1300,520],[1290,1270],[240,1250]].map((p,i,a)=>a[(i+3)%4]),1600,1700,card],
];
let pass=0;
for(const [name,kind,q,pw,ph,cd,o] of cases){
  const B=bg(kind,pw,ph,7); if(o&&o.shadow) shadow(B,q,o.shadow[0],o.shadow[1]);
  const photo=D.composePhoto(cd,q,pw,ph,3,CV,B); if(o&&o.hand) hand(photo,...o.hand);
  const t0=Date.now(); const det=CV.detectCard(photo); const ms=Date.now()-t0;
  if(!det.quad){console.log(name.padEnd(24),'FAIL',det.reason);continue;}
  const truth=CV.orderPortrait(q.map(p=>[p[0]-0.5,p[1]-0.5]));
  const err=Math.max(...det.quad.map((p,i)=>Math.hypot(p[0]-truth[i][0],p[1]-truth[i][1])));
  const c=CV.toCanonical(photo,det.quad), b=CV.measureBorders(c), cen=CV.centering({L:b.L.px,R:b.R.px,T:b.T.px,B:b.B.px});
  const sp=cd===card?spec:{L:4,R:4,T:4.4,B:3.8}; const tc=CV.centering(sp);
  const ok=err<4; if(ok)pass++;
  console.log(name.padEnd(24), ok?'ok  ':'BAD ', 'cornerErr', err.toFixed(1).padStart(6),'px', ' LR', cen.lr[0].toFixed(1),'(true',tc.lr[0].toFixed(1)+')', ' TB', cen.tb[0].toFixed(1),'(true',tc.tb[0].toFixed(1)+')', ' conf',det.conf.toFixed(2), ms+'ms');
}
console.log(`${pass}/${cases.length} outlines within 4px`);
