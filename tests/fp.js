// False-positive test: rainbow holo border with sparkle right up to the edge, plus a broad glare over one corner. No real whitening.
// Then the same card WITH real whitening on one corner and a nick, to make sure those are still found.
const { createCanvas } = require('@napi-rs/canvas');
const CV=require(process.env.CVF||'./cv.js'), D=require('./demo.js');
function make(wear){
const K=12,w=63*K,h=88*K,c=createCanvas(w,h),x=c.getContext('2d');
let s=11; const R=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
x.save(); x.beginPath(); x.roundRect(0,0,w,h,3*K); x.clip();
const g0=x.createLinearGradient(0,0,w,h); g0.addColorStop(0,'#d9b8e8'); g0.addColorStop(.5,'#b8e0d0'); g0.addColorStop(1,'#e8d0a8'); x.fillStyle=g0; x.fillRect(0,0,w,h);
for(let i=0;i<14000;i++){ x.fillStyle=`hsl(${R()*360},85%,${70+R()*22}%)`; x.fillRect(R()*w,R()*h,1+R()*2.5,1+R()*2.5); } // colourful holo sparkle everywhere incl. edges
const L=2.4*K,T=2.6*K; x.fillStyle='#5a4a80'; x.fillRect(L,T,w-2*L,h-2*T);
// broad glare over the top-right corner
const gl=x.createRadialGradient(w-2*K,2*K,0,w-2*K,2*K,14*K); gl.addColorStop(0,'rgba(255,255,255,.85)'); gl.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=gl; x.fillRect(0,0,w,h);
if(wear){ x.strokeStyle='#f7f6f2'; x.lineWidth=1.0*K; const r=3*K; x.beginPath(); x.arc(r,h-r,r,0.5*Math.PI+0.15,Math.PI-0.15); x.stroke(); x.fillStyle='#f7f6f2'; x.fillRect(w-0.45*K,40*K,0.45*K,1.4*K); }
x.restore();
const id=x.getImageData(0,0,w,h); const card={width:w,height:h,data:id.data};
const q=[[220,200],[980,215],[970,1265],[210,1250]]; const ph=D.composePhoto(card,q,1200,1460,3,CV);
const det=CV.detectCard(ph); const cn=CV.toCanonical(ph,det.quad); const b=CV.measureBorders(cn); const cond=CV.analyzeCondition(cn,b);
console.log(wear?'WITH wear  ':'NO wear    ','corners', cond.corners.map(c=>c.frac.toFixed(3)+(c.light?'L':'')).join(' '), ' edges', cond.edges.map(e=>e.frac.toFixed(3)+(e.light?'L':'')).join(' '), ' spots', (cond.spots||[]).slice(0,3).map(s=>s.key+':'+s.n).join(' '));
}
make(false); make(true);
