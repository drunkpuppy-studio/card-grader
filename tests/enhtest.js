const s=require('fs').readFileSync('app.html','utf8');
const src=s.slice(s.indexOf('function enhanceData'), s.indexOf('// Draw src['));
const enhanceData=new Function(src+';return enhanceData;')();
const hsrc=s.slice(s.indexOf('function edgeHints'), s.indexOf('/* step 1: outline */'));
const edgeHints=new Function(hsrc+';return edgeHints;')();
function mk(w,h,edge,blur,lo,hi,noise){const d=new Uint8ClampedArray(w*h*4);let seed=1;const r=()=>((seed=seed*16807%2147483647)/2147483647-.5);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const t=1/(1+Math.exp(-(x+0.5-edge)/blur));const v=lo+(hi-lo)*t+noise*r();const p=(y*w+x)*4;d[p]=d[p+1]=d[p+2]=v;d[p+3]=255;}return{width:w,height:h,data:d};}
function mid(im){const w=im.width,h=im.height,d=im.data;const row=new Float64Array(w);for(let y=0;y<h;y++)for(let x=0;x<w;x++)row[x]+=d[(y*w+x)*4]/h;
 const L=(row[2]+row[3])/2,R=(row[w-3]+row[w-4])/2,m=(L+R)/2;for(let x=0;x<w-1;x++){if((row[x]-m)*(row[x+1]-m)<=0&&row[x]!==row[x+1])return x+0.5+(m-row[x])/(row[x+1]-row[x]);}return NaN;}
let worst=0;
for(const blur of [0.8,1.5,3]) for(const edge of [20.3,25.75,31.1]) for(const [lo,hi] of [[40,200],[150,190],[20,60]]){
 const a=mk(60,30,edge,blur,lo,hi,0), b=enhanceData(mk(60,30,edge,blur,lo,hi,0));
 const ma=mid(a), mb=mid(b); worst=Math.max(worst,Math.abs(ma-mb));
 const hn=edgeHints(mk(60,30,edge,blur,lo,hi,2),true); const hp=hn[0]?hn[0].t*60:NaN;
 console.log(`blur ${blur} edge ${edge} ${lo}-${hi}: before ${ma.toFixed(3)} after ${mb.toFixed(3)} hint ${hp.toFixed(2)}`);
}
console.log('worst shift px', worst.toFixed(4));
