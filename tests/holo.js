const { createCanvas } = require('@napi-rs/canvas');
const CV=require('./cv.js'), D=require('./demo.js');
const K=12,w=63*K,h=88*K,c=createCanvas(w,h),x=c.getContext('2d');
let s=5; const R=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
x.beginPath(); x.roundRect(0,0,w,h,3*K); x.clip();
x.fillStyle='#b9bcc4'; x.fillRect(0,0,w,h);                      // silver border
for(let i=0;i<9000;i++){ const v=180+R()*75|0; x.fillStyle=`rgb(${v},${v},${v+5})`; x.fillRect(R()*w,R()*h,1+R()*2,1+R()*2); } // holo sparkle
const L=2.4*K,T=2.6*K; const g=x.createLinearGradient(0,0,w,h); g.addColorStop(0,'#6b3fa0'); g.addColorStop(.5,'#f0c040'); g.addColorStop(1,'#d04060');
x.fillStyle=g; x.fillRect(L,T,w-2*L+0.3*K,h-2*T);                  // art inside
for(let i=0;i<400;i++){ x.fillStyle=`hsl(${R()*360},70%,${40+R()*40}%)`; x.beginPath(); x.arc(L+R()*(w-2*L),T+R()*(h-2*T),2+R()*14,0,7); x.fill(); }
const id=x.getImageData(0,0,w,h); const card={width:w,height:h,data:id.data};
const q=[[220,200],[980,215],[970,1265],[210,1250]]; const ph=D.composePhoto(card,q,1200,1460,3,CV);
const det=CV.detectCard(ph); const cn=CV.toCanonical(ph,det.quad); const b=CV.measureBorders(cn); const cond=CV.analyzeCondition(cn,b);
console.log('borders mm', ['L','R','T','B'].map(k=>b[k].mm&&b[k].mm.toFixed(2)).join(' '), '(true 2.40 2.37 2.60 2.60)');
console.log('corners', cond.corners.map(c=>c.frac.toFixed(3)).join(' '), ' edges', cond.edges.map(e=>e.frac.toFixed(3)).join(' '), ' surface', cond.surface.frac.toFixed(4), ' skipped', cond.surface.sides.map(v=>v.skipped?1:0).join(''));
