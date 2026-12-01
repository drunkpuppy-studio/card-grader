const s=require('fs').readFileSync('app.html','utf8');
const src=s.slice(s.indexOf('function frameShift'), s.indexOf('async function onFile'));
global.ImageData=class{constructor(w,h){this.width=w;this.height=h;this.data=new Uint8ClampedArray(w*h*4);}};
const {frameShift,stackFrames}=new Function(src+';return {frameShift,stackFrames};')();
let seed=7;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
const W=700,H=600;
function scene(x,y){const card=(x>200&&x<500&&y>150&&y<450)?1:0;const border=(x>212&&x<488&&y>162&&y<438)?1:0;return card?(border?60+40*Math.sin(x/9)*Math.cos(y/13):220):90+30*Math.sin(x/5+y/7);}
function frame(dx,dy,noise){const im=new ImageData(W,H),d=im.data;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=scene(x-dx,y-dy)+noise*(rnd()-.5)*2;const p=(y*W+x)*4;d[p]=d[p+1]=d[p+2]=v;d[p+3]=255;}return im;}
const mk=(dx,dy)=>({L:{img:frame(dx,dy,18),canvas:{getContext:()=>({putImageData(){}})}},sharp:100});
const shots=[mk(0,0),mk(3,-2),mk(-5,1),mk(7,4)];
for(const t of shots.slice(1))console.log(frameShift(shots[0].L.img,t.L.img));
const clean=frame(0,0,0);
const err=im=>{let s=0,n=0;for(let y=200;y<400;y++)for(let x=250;x<450;x++){s+=(im.data[(y*W+x)*4]-clean.data[(y*W+x)*4])**2;n++;}return Math.sqrt(s/n);};
const before=err(shots[0].L.img);const out=stackFrames(shots);console.log('frames used',out.stacked,'noise rms before',before.toFixed(2),'after',err(out.img).toFixed(2));
